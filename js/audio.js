/* Spelling Hive — sound. Voice clips live in a few "pack" files; each clip is cut out and decoded when needed.
   A parent recording for the same clip id always wins. Words with no clip fall back to the device voice. */
(function () {
  'use strict';
  var IDX = window.HIVE_AUDIO || { packs: [], clips: {} };
  var ctx = null, master = null, voiceGain = null, sfxGain = null;
  var packs = {}, packPromise = {}, decoded = new Map();
  var current = null, token = 0, recIds = {};

  /* ---------- parent recordings (IndexedDB) ---------- */
  var DB_NAME = 'spelling-hive-rec', dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('no indexedDB'));
      var rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('clips'); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction('clips', mode), st = t.objectStore('clips'), out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  var Rec = {
    init: function () { return tx('readonly', function (s) { return s.getAllKeys(); }).then(function (keys) { recIds = {}; (keys || []).forEach(function (k) { recIds[k] = 1; }); }).catch(function () { recIds = {}; }); },
    has: function (id) { return !!recIds[id]; },
    ids: function () { return Object.keys(recIds); },
    get: function (id) { return tx('readonly', function (s) { return s.get(id); }); },
    put: function (id, buf) { return tx('readwrite', function (s) { return s.put(buf, id); }).then(function () { recIds[id] = 1; decoded.delete(id); }); },
    del: function (id) { return tx('readwrite', function (s) { return s.delete(id); }).then(function () { delete recIds[id]; decoded.delete(id); }); },
    clear: function () { return tx('readwrite', function (s) { return s.clear(); }).then(function () { recIds = {}; decoded.clear(); }); }
  };

  /* ---------- engine ---------- */
  function init() {
    if (ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    voiceGain = ctx.createGain(); voiceGain.gain.value = 1.0; voiceGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // play even with the ringer switch off
  }
  // must be called from a tap: iOS only starts audio after a user gesture
  function unlock() {
    init();
    if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} }
    try { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(master); s.start(0); } catch (e) {}
  }
  function loadPack(i) {
    if (!packPromise[i]) {
      packPromise[i] = fetch('audio/' + IDX.packs[i]).then(function (r) {
        if (!r.ok) throw new Error('pack ' + IDX.packs[i]);
        return r.arrayBuffer();
      }).then(function (b) { packs[i] = b; return b; }).catch(function (e) { delete packPromise[i]; throw e; });
    }
    return packPromise[i];
  }
  function preload(ids) {
    var need = {};
    (ids || []).forEach(function (id) { var c = IDX.clips[id]; if (c) need[c[0]] = 1; });
    return Promise.all(Object.keys(need).map(function (i) { return loadPack(+i).catch(function () {}); }));
  }
  function decode(ab) {
    return new Promise(function (res, rej) {
      var p = ctx.decodeAudioData(ab, res, rej);
      if (p && p.catch) p.catch(rej);
    });
  }
  function has(id) { return Rec.has(id) || !!IDX.clips[id]; }
  function buffer(id) {
    init();
    if (decoded.has(id)) return Promise.resolve(decoded.get(id));
    var src;
    if (Rec.has(id)) src = Rec.get(id).then(function (b) { return b ? b.slice(0) : null; });
    else if (IDX.clips[id]) { var c = IDX.clips[id]; src = loadPack(c[0]).then(function (p) { return p.slice(c[1], c[1] + c[2]); }); }
    else return Promise.resolve(null);
    return src.then(function (ab) { return ab ? decode(ab) : null; }).then(function (buf) {
      if (buf) { decoded.set(id, buf); if (decoded.size > 80) decoded.delete(decoded.keys().next().value); }
      return buf;
    });
  }

  function stop() {
    token++;
    if (current) { try { current.onended = null; current.stop(); } catch (e) {} current = null; }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
  }
  function wait(ms, my) { return new Promise(function (res) { setTimeout(function () { res(my === token); }, ms); }); }

  function tts(text, slow, my) {
    return new Promise(function (res) {
      try {
        if (!window.speechSynthesis) return res(true);
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US'; u.rate = slow ? 0.45 : 0.8;
        u.onend = u.onerror = function () { res(true); };
        window.speechSynthesis.speak(u);
        setTimeout(function () { res(true); }, 4000);
      } catch (e) { res(true); }
    });
  }

  function playOne(id, my) {
    var rate = 1, real = id;
    // a parent-recorded word with no slow take: play the normal take a little slower
    if (id.indexOf('s:') === 0 && !Rec.has(id) && Rec.has('w:' + id.slice(2))) { real = 'w:' + id.slice(2); rate = 0.72; }
    return buffer(real).catch(function () { return null; }).then(function (buf) {
      if (my !== token) return false;
      if (!buf) {
        if (id.indexOf('w:') === 0) return tts(id.slice(2), false, my);
        if (id.indexOf('s:') === 0) return tts(id.slice(2), true, my);
        return true;
      }
      return new Promise(function (res) {
        var s = ctx.createBufferSource(), done = false;
        function fin() { if (done) return; done = true; if (current === s) current = null; res(true); }
        s.buffer = buf; s.playbackRate.value = rate; s.connect(voiceGain); current = s;
        s.onended = fin;
        // never let the game hang if the audio system was interrupted (phone call, app switch)
        setTimeout(fin, (buf.duration / rate) * 1000 + 1200);
        try { if (ctx.state !== 'running') ctx.resume(); } catch (e) {}
        s.start();
      });
    });
  }

  // say(['ui:hello', 300, 'w:cat']) — plays in order; numbers are pauses in ms. Resolves true if it finished, false if interrupted.
  function say(ids) {
    if (!Array.isArray(ids)) ids = [ids];
    init(); stop();
    var my = ++token, i = 0;
    function step() {
      if (my !== token) return Promise.resolve(false);
      if (i >= ids.length) return Promise.resolve(true);
      var id = ids[i++];
      if (id == null) return step();
      var p = typeof id === 'number' ? wait(id, my) : playOne(id, my).then(function () { return wait(120, my); });
      return p.then(function (ok) { return ok === false ? false : step(); });
    }
    return step();
  }

  /* ---------- little synthesised sound effects ---------- */
  function tone(freq, t0, dur, type, vol, slideTo) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.5, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(sfxGain); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function sfx(name) {
    try {
      init(); if (ctx.state !== 'running') return;
      var t = ctx.currentTime + 0.005;
      if (name === 'pop') tone(520, t, 0.09, 'sine', 0.5, 760);
      else if (name === 'place') { tone(660, t, 0.1, 'triangle', 0.5, 880); tone(1320, t + 0.05, 0.12, 'sine', 0.18); }
      else if (name === 'nope') tone(240, t, 0.2, 'sine', 0.45, 170);
      else if (name === 'win') [523, 659, 784, 1047].forEach(function (f, i) { tone(f, t + i * 0.085, 0.26, 'triangle', 0.42); });
      else if (name === 'ok') [523, 659].forEach(function (f, i) { tone(f, t + i * 0.1, 0.22, 'triangle', 0.36); });
      else if (name === 'big') [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f, t + i * 0.09, 0.34, 'triangle', 0.4); });
      else if (name === 'drop') tone(900, t, 0.16, 'sine', 0.35, 420);
      else if (name === 'tap') tone(420, t, 0.05, 'sine', 0.3);
    } catch (e) {}
  }

  /* ---------- microphone recording for the parent area ---------- */
  var recState = null;
  function canRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
  function startRecording(maxMs) {
    if (recState) return Promise.reject(new Error('busy'));
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mr = new MediaRecorder(stream), chunks = [];
      recState = { mr: mr, stream: stream };
      var done = new Promise(function (res) {
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          recState = null;
          new Blob(chunks, { type: mr.mimeType || 'audio/mp4' }).arrayBuffer().then(res);
        };
      });
      mr.start();
      setTimeout(function () { if (recState && recState.mr === mr && mr.state === 'recording') mr.stop(); }, maxMs || 3500);
      return { done: done, stop: function () { if (mr.state === 'recording') mr.stop(); } };
    });
  }

  window.Hive = window.Hive || {};
  window.Hive.Audio = {
    init: init, unlock: unlock, resume: function () { try { if (ctx && ctx.state !== 'running') ctx.resume(); } catch (e) {} }, preload: preload, say: say, stop: stop, sfx: sfx, has: has, Rec: Rec,
    canRecord: canRecord, startRecording: startRecording, index: IDX
  };
})();
