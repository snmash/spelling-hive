/* Spelling Hive — the grown-ups' area: progress, words, voice recording, settings, backup. */
(function () {
  'use strict';
  var E = Hive.Engine, A = Hive.Audio, Art = Hive.Art;
  var root = null, tab = 'progress', recBusy = false;
  function S() { return Hive.App.state(); }
  function D() { return Hive.App.data; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pct(x) { return x == null ? '–' : Math.round(x * 100) + '%'; }

  function open() {
    A.stop();
    if (root) root.remove();
    root = document.createElement('div');
    root.className = 'parent';
    root.innerHTML =
      '<div class="p-head"><h2>Grown-ups</h2><button type="button" class="p-close" data-act="close">Back to the hive</button></div>' +
      '<nav class="p-tabs">' + [['progress', 'Progress'], ['words', 'Words'], ['voice', 'Voice'], ['settings', 'Settings'], ['help', 'How it works']].map(function (t) {
        return '<button type="button" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</nav><div class="p-body"></div>';
    document.body.appendChild(root);
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    render();
  }
  function close() { if (root) { root.remove(); root = null; } Hive.App.save(); Hive.App.showHome(); }

  function render() {
    Array.prototype.forEach.call(root.querySelectorAll('.p-tabs button'), function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    var body = root.querySelector('.p-body');
    body.innerHTML = ({ progress: vProgress, words: vWords, voice: vVoice, settings: vSettings, help: vHelp }[tab])();
    body.scrollTop = 0;
  }

  /* ---------- Progress ---------- */
  function vProgress() {
    var s = S(), d = D(), all = Object.keys(s.words).filter(function (w) { return d.words[w] && s.words[w].n > 0; });
    var heart = all.filter(function (w) { return s.words[w].b >= E.MASTER_BOX; }).length;
    var sleepy = E.sleepyWords(s).length, total = Object.keys(d.words).length;
    var h = '';
    if (!s.placed) h += '<p class="p-note">No progress yet. The first time Play is tapped, a short placement game finds the right starting level.</p>';
    h += '<div class="p-cards">' +
      card('Working on', esc(d.levels[s.cur].title), 'level ' + (s.cur + 1) + ' of ' + d.levels.length) +
      card('Known by heart', heart, 'of ' + total + ' words') +
      card('Still learning', all.length - heart, 'seen, not yet mastered') +
      card('Sleepy bees', sleepy, 'missed, coming back') +
      card('Sessions', s.nSessions || 0, 'played so far') + '</div>';

    var ses = s.sessions.slice(-8).reverse();
    if (ses.length) {
      h += '<h3>Recent sessions</h3><table class="p-table"><tr><th>When</th><th>Words</th><th>Right first try</th><th>Minutes</th></tr>' + ses.map(function (x) {
        return '<tr><td>' + (x.ts ? new Date(x.ts).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'day ' + x.d) + '</td><td>' + x.n + '</td><td>' + pct(x.n ? x.clean / x.n : null) + '</td><td>' + (x.ms ? Math.max(1, Math.round(x.ms / 60000)) : '–') + '</td></tr>';
      }).join('') + '</table>';
    }

    var trouble = all.filter(function (w) { return s.words[w].m >= 1; }).sort(function (a, b) { return (s.words[b].s - s.words[a].s) || (s.words[b].m - s.words[a].m); }).slice(0, 30);
    h += '<h3>Words that needed another try</h3>';
    if (!trouble.length) h += '<p class="p-note">None yet.</p>';
    else h += '<table class="p-table"><tr><th>Word</th><th>Misses</th><th>He spelled</th><th>Now</th></tr>' + trouble.map(function (w) {
      var x = s.words[w];
      return '<tr><td><b>' + esc(w) + '</b></td><td>' + x.m + '</td><td>' + (x.w ? esc(x.w) : '–') + '</td><td>' + (x.s ? 'sleepy: comes back next session' : (x.b >= E.MASTER_BOX ? 'known by heart' : 'recovering')) + '</td></tr>';
    }).join('') + '</table>';

    var conf = Object.keys(s.conf).filter(function (k) { return k.indexOf('>') > 0; }).sort(function (a, b) { return s.conf[b] - s.conf[a]; }).slice(0, 10);
    if (conf.length) {
      h += '<h3>Most common mix-ups</h3><p class="p-chips">' + conf.map(function (k) { var p = k.split('>'); return '<span>needed <b>' + esc(p[0]) + '</b>, tapped <b>' + esc(p[1]) + '</b> × ' + s.conf[k] + '</span>'; }).join('') + '</p>';
    }

    h += '<h3>Levels</h3><table class="p-table levels"><tr><th>#</th><th>Pattern</th><th>Status</th><th>First-try (last 12)</th><th>By heart</th><th></th></tr>';
    d.levels.forEach(function (lv, i) {
      var st = E.levelStats(d, s, i);
      var status = { current: 'working on it', passed: 'passed', skipped: 'skipped by placement', locked: 'locked' }[st.status];
      h += '<tr class="' + st.status + '"><td>' + (i + 1) + '</td><td><b>' + esc(lv.title) + '</b></td><td>' + status + '</td><td>' + pct(st.acc) + '</td><td>' + st.mastered + ' / ' + st.total + '</td><td>' +
        (i === s.cur ? '' : '<button type="button" class="p-mini" data-act="goto" data-i="' + i + '">Start here</button>') + '</td></tr>';
    });
    h += '</table>';
    return h;
  }
  function card(label, big, small) { return '<div class="p-card"><span>' + label + '</span><b>' + big + '</b><small>' + small + '</small></div>'; }

  /* ---------- Words ---------- */
  function vWords() {
    var s = S(), h = '';
    h += '<h3>Add your own words</h3><p class="p-note">Names, sight words, anything he asks about. They are slipped into sessions one at a time. Record your voice for each one on the Voice tab; otherwise the iPad\'s built-in voice says it.</p>';
    h += '<div class="p-row"><input id="cw" type="text" inputmode="text" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="word" maxlength="14"> <input id="ce" type="text" placeholder="picture emoji (optional)" maxlength="8"> <button type="button" class="p-btn" data-act="addword">Add word</button></div><p class="p-msg" id="cmsg"></p>';
    if (s.custom.length) {
      h += '<table class="p-table"><tr><th>Word</th><th>Picture</th><th>Status</th><th></th></tr>' + s.custom.map(function (c) {
        var x = s.words[c.w];
        return '<tr><td><b>' + esc(c.w) + '</b></td><td>' + esc(c.e || '') + '</td><td>' + (x && x.n ? (x.b >= E.MASTER_BOX ? 'known by heart' : 'learning') : 'not seen yet') + '</td><td><button type="button" class="p-mini" data-act="play" data-id="w:' + esc(c.w) + '">Hear</button> <button type="button" class="p-mini" data-act="delword" data-w="' + esc(c.w) + '">Remove</button></td></tr>';
      }).join('') + '</table>';
    }
    var flagged = (A.index.check || []);
    h += '<h3>Clips worth a listen</h3>';
    if (!flagged.length) h += '<p class="p-note">Every word clip passed the automatic pronunciation check.</p>';
    else {
      h += '<p class="p-note">These ' + flagged.length + ' clips were not recognised cleanly by the automatic check. Many will be fine. Listen, and re-record any that sound off.</p><div class="p-list">' + flagged.map(function (w) { return wordRow(w); }).join('') + '</div>';
    }
    var fx = (A.index.checkx || []);
    if (fx.length) {
      h += '<p class="p-note">In these ' + fx.length + ' sentences the automatic check heard a slightly different form of the word (for example "hills" for "hill").</p><div class="p-list">' + fx.map(function (x) {
        return '<div class="p-rec"><b>' + esc(x[0].split(':')[1]) + '</b><span>' + esc(x[1]) + '</span><button type="button" class="p-mini" data-act="play" data-id="' + esc(x[0]) + '">Hear</button></div>';
      }).join('') + '</div>';
    }
    return h;
  }
  function wordRow(w) {
    var has = A.Rec.has('w:' + w), hasS = A.Rec.has('s:' + w);
    return '<div class="p-rec" data-w="' + esc(w) + '"><b>' + esc(w) + '</b>' +
      '<button type="button" class="p-mini" data-act="play" data-id="w:' + esc(w) + '">Hear</button>' +
      '<button type="button" class="p-mini" data-act="play" data-id="s:' + esc(w) + '">Hear slow</button>' +
      (A.has('x:' + w + ':1') ? '<button type="button" class="p-mini" data-act="play" data-id="x:' + esc(w) + ':1">Sentence 1</button><button type="button" class="p-mini" data-act="play" data-id="x:' + esc(w) + ':2">Sentence 2</button>' : '') +
      '<button type="button" class="p-mini rec" data-act="rec" data-id="w:' + esc(w) + '">' + (has ? 'Re-record' : 'Record') + '</button>' +
      '<button type="button" class="p-mini rec" data-act="rec" data-id="s:' + esc(w) + '">' + (hasS ? 'Re-record slow' : 'Record slow') + '</button>' +
      (has || hasS ? '<button type="button" class="p-mini" data-act="delrec" data-ids="w:' + esc(w) + ',s:' + esc(w) + '">Use built-in</button>' : '') + '</div>';
  }

  /* ---------- Voice ---------- */
  function vVoice() {
    var s = S(), d = D(), h = '';
    h += '<h3>Letter sounds</h3><p class="p-note">When he places a letter, the game can say its sound. A human voice does this far better than a computer, so the best set is yours: about five minutes, once. Say the pure sound, short and clean ("mmm", not "muh").</p>';
    h += '<div class="p-row"><label>Letter sounds: <select data-set="sounds">' + opt('off', 'Off (a soft pop only)', s.settings.sounds) + opt('mine', 'My recordings', s.settings.sounds) + opt('synth', 'My recordings, else computer-made (rough)', s.settings.sounds) + '</select></label></div>';
    if (!A.canRecord()) h += '<p class="p-msg warn">Recording is not available in this browser. On an iPad, open the game from the Home Screen icon and allow the microphone.</p>';
    var done = d.sounds.filter(function (x) { return A.Rec.has('ph:' + x.k); }).length;
    h += '<p class="p-note">Recorded ' + done + ' of ' + d.sounds.length + '.</p><div class="p-list">' + d.sounds.map(function (x) {
      var has = A.Rec.has('ph:' + x.k);
      return '<div class="p-rec' + (has ? ' has' : '') + '"><b>' + esc(x.ex) + '</b>' +
        '<button type="button" class="p-mini" data-act="play" data-id="ph:' + x.k + '">Hear</button>' +
        '<button type="button" class="p-mini rec" data-act="rec" data-id="ph:' + x.k + '">' + (has ? 'Re-record' : 'Record') + '</button>' +
        (has ? '<button type="button" class="p-mini" data-act="delrec" data-ids="ph:' + x.k + '">Delete</button>' : '') + '</div>';
    }).join('') + '</div>';
    h += '<h3>Re-record any word</h3><p class="p-note">Your recording replaces the built-in voice for that word on this device.</p>' +
      '<div class="p-row"><input id="rw" type="text" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="type a word" maxlength="14"> <button type="button" class="p-btn" data-act="findword">Find</button></div><div id="rwout"></div>';
    var mine = A.Rec.ids().filter(function (k) { return k.indexOf('w:') === 0; }).map(function (k) { return k.slice(2); });
    if (mine.length) h += '<h4>Words in your voice</h4><div class="p-list">' + mine.map(wordRow).join('') + '</div>';
    return h;
  }
  function opt(v, label, curv) { return '<option value="' + v + '"' + (String(curv) === String(v) ? ' selected' : '') + '>' + label + '</option>'; }

  /* ---------- Settings ---------- */
  function vSettings() {
    var s = S(), d = D(), h = '';
    h += '<h3>Play</h3>' +
      '<div class="p-row"><label>Words per session: <select data-set="len" data-num="1">' + [6, 8, 10, 12, 15].map(function (n) { return opt(n, n, s.settings.len); }).join('') + '</select></label></div>' +
      '<div class="p-row"><label>Spelling-bee rounds (review words spelled with no boxes and no hints): <select data-set="bee" data-bool="1">' + opt(true, 'On', s.settings.bee) + opt(false, 'Off', s.settings.bee) + '</select></label></div>' +
      '<div class="p-row"><label>Letters on offer: <select data-set="kb">' + opt('auto', 'All vowels and 9 to 15 consonants, growing with his level', s.settings.kb) + opt('full', 'Every consonant, always', s.settings.kb) + '</select></label></div>' +
      '<div class="p-row"><label>Bubble game after each finished session: <select data-set="game" data-bool="1">' + opt(true, 'On', s.settings.game !== false) + opt(false, 'Off', s.settings.game !== false) + '</select></label></div>' +
      '<div class="p-row"><label>Working level: <select data-act-change="level">' + d.levels.map(function (lv, i) { return opt(i, (i + 1) + '. ' + lv.title, s.cur); }).join('') + '</select></label></div>' +
      '<div class="p-row"><button type="button" class="p-btn" data-act="replace">Run the placement game again</button></div>';
    h += '<h3>Backup</h3><p class="p-note">Progress lives on this device only. Copy the backup code somewhere safe now and then (Notes, email to yourself). Voice recordings are not included.</p>' +
      '<div class="p-row"><button type="button" class="p-btn" data-act="export">Show backup code</button> <button type="button" class="p-btn" data-act="download">Save as file</button></div>' +
      '<textarea id="bk" rows="4" placeholder="Paste a backup code here to restore"></textarea>' +
      '<div class="p-row"><button type="button" class="p-btn" data-act="copy">Copy</button> <button type="button" class="p-btn" data-act="import">Restore from this code</button></div><p class="p-msg" id="bmsg"></p>';
    h += '<h3>Start over</h3><div class="p-row"><button type="button" class="p-btn danger" data-act="reset">Erase all progress</button> <button type="button" class="p-btn danger" data-act="resetrec">Delete all my recordings</button></div><p class="p-msg" id="rmsg"></p>';
    if (/debug/.test(location.search)) h += '<h3>Testing</h3><div class="p-row"><button type="button" class="p-btn" data-act="day">Pretend a day has passed</button> <span>day offset: ' + (s.dayOffset || 0) + '</span></div>';
    h += '<p class="p-note small">Spelling Hive ' + (A.index.version || '') + '. Voice: Kokoro (Apache 2.0). Letters: Andika (SIL OFL).</p>';
    return h;
  }

  /* ---------- Help ---------- */
  function vHelp() {
    return '<h3>How a word works</h3><ul>' +
      '<li>He always spells <b>one letter at a time</b>. Letter pairs such as <i>sh</i>, <i>ee</i> or <i>ar</i> appear as pairs only in the queen bee lessons.</li>' +
      '<li><b>New words</b> show one box per sound, so "ship" has three boxes and the first box is wide because that sound takes two letters. A wrong letter just wobbles; a second miss replays the word slowly; a third makes the right letter glow.</li>' +
      '<li><b>Review words</b> are spelling-bee rounds: no boxes, and nothing is checked until he taps the green check. If it is not right, the game rebuilds the word with him straight away.</li>' +
      '<li>The speaker repeats the word. The turtle says it slowly. The speech bubble uses it in a sentence (two per word, taking turns). The speaker with a question mark repeats the instructions.</li>' +
      '<li>Finishing a session earns one <b>bubble game</b>: he pops the bubbles that match the queen bee\'s letter. It leans on letters he has mixed up, and it can be switched off in Settings.</li></ul>' +
      '<h3>How mastery works</h3><ul>' +
      '<li>A word spelled right the first time comes back two days later as a bee round. Right again, and it is known by heart.</li>' +
      '<li>A missed word becomes a <b>sleepy bee</b>. It returns a few words later, again the next day, and needs three clean spellings on different days to be known by heart.</li>' +
      '<li>Known words still come back now and then (after 5, 12, 30 and 60 days) to make sure they stick.</li>' +
      '<li>He moves to the next honeycomb at about 85% right-first-try over his last dozen words there. When reviews pile up, fewer new words are introduced.</li></ul>' +
      '<h3>Lessons</h3><p>The queen bee teaches a short rule when a new pattern opens, and brings a lesson back if he keeps making the same mix-up (for example c and k). He can replay any lesson he has seen from the crown on the hive screen.</p>' +
      '<h3>Keeping progress safe</h3><p>On an iPad or iPhone, open the game in Safari, tap Share, then <b>Add to Home Screen</b>, and always play from that icon. Safari can clear the saved data of ordinary web pages that are not visited for a week; Home Screen apps are exempt. Use the backup code in Settings as a second copy.</p>' +
      '<h3>No sound?</h3><p>Turn the volume up, and check the iPad is not muted in Control Centre. Sound starts only after the first tap on the yellow button.</p>';
  }

  /* ---------- actions ---------- */
  function msg(id, text, warn) { var m = root.querySelector('#' + id); if (m) { m.textContent = text; m.classList.toggle('warn', !!warn); } }
  function onChange(ev) {
    var t = ev.target, s = S();
    if (t.dataset.set) {
      var v = t.value;
      if (t.dataset.num) v = +v;
      if (t.dataset.bool) v = v === 'true';
      s.settings[t.dataset.set] = v; Hive.App.save();
    } else if (t.dataset.actChange === 'level') {
      setLevel(+t.value); render();
    }
  }
  function setLevel(i) {
    var s = S();
    s.cur = i; s.placed = true;
    Hive.App.save();
  }
  function onClick(ev) {
    var t = ev.target.closest('button'); if (!t) return;
    A.unlock();
    if (t.dataset.tab) { tab = t.dataset.tab; return render(); }
    var act = t.dataset.act, s = S(), d = D();
    if (act === 'close') return close();
    if (act === 'goto') { setLevel(+t.dataset.i); return render(); }
    if (act === 'play') return A.say([t.dataset.id]);
    if (act === 'rec') return record(t);
    if (act === 'delrec') { return Promise.all(t.dataset.ids.split(',').map(function (id) { return A.Rec.del(id).catch(function () {}); })).then(render); }
    if (act === 'findword') {
      var w = (root.querySelector('#rw').value || '').trim().toLowerCase(), out = root.querySelector('#rwout');
      out.innerHTML = d.words[w] ? '<div class="p-list">' + wordRow(w) + '</div>' : '<p class="p-msg warn">That word is not in the game. You can add it on the Words tab.</p>';
      return;
    }
    if (act === 'addword') {
      var cw = (root.querySelector('#cw').value || '').trim().toLowerCase(), ce = (root.querySelector('#ce').value || '').trim();
      if (!/^[a-z]{2,14}$/.test(cw)) return msg('cmsg', 'Use 2 to 14 letters, a to z only.', true);
      if (d.words[cw]) return msg('cmsg', 'That word is already in the game.', true);
      s.custom.push({ w: cw, e: ce }); E.attachCustom(d, s); Hive.App.save(); return render();
    }
    if (act === 'delword') {
      s.custom = s.custom.filter(function (c) { return c.w !== t.dataset.w; }); delete s.words[t.dataset.w];
      E.attachCustom(d, s); Hive.App.save(); return render();
    }
    if (act === 'replace') { s.placed = false; s.flags.tut = 0; Hive.App.save(); return close(); }
    if (act === 'export') { root.querySelector('#bk').value = JSON.stringify(s); return msg('bmsg', 'This is the backup code. Tap Copy, then paste it somewhere safe.'); }
    if (act === 'copy') {
      var ta = root.querySelector('#bk'); if (!ta.value) ta.value = JSON.stringify(s);
      ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(function () { msg('bmsg', 'Copied.'); }, function () { msg('bmsg', ok ? 'Copied.' : 'Select the text and copy it by hand.', !ok); });
      else msg('bmsg', ok ? 'Copied.' : 'Select the text and copy it by hand.', !ok);
      return;
    }
    if (act === 'download') {
      try {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
        a.download = 'spelling-hive-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        msg('bmsg', 'Saved. If nothing downloaded, use Show backup code and Copy instead.');
      } catch (e) { msg('bmsg', 'Could not save a file here. Use Show backup code and Copy instead.', true); }
      return;
    }
    if (act === 'import') {
      try {
        var x = JSON.parse(root.querySelector('#bk').value);
        if (!x || !x.words || !x.settings) throw new Error('shape');
        Hive.App.setState(x); msg('bmsg', 'Restored.'); return;
      } catch (e) { return msg('bmsg', 'That does not look like a backup code. Nothing was changed.', true); }
    }
    if (act === 'reset') {
      if (t.dataset.sure) { Hive.App.setState(null); return render(); }
      t.dataset.sure = '1'; t.textContent = 'Tap again to erase everything'; return msg('rmsg', 'This cannot be undone. Consider making a backup first.', true);
    }
    if (act === 'resetrec') {
      if (t.dataset.sure) { return A.Rec.clear().then(render, render); }
      t.dataset.sure = '1'; t.textContent = 'Tap again to delete recordings'; return;
    }
    if (act === 'day') { s.dayOffset = (s.dayOffset || 0) + 1; Hive.App.save(); return render(); }
  }

  function record(button) {
    if (recBusy) return;
    if (!A.canRecord()) { button.textContent = 'No microphone'; return; }
    var id = button.dataset.id, isSound = id.indexOf('ph:') === 0;
    recBusy = true; button.classList.add('live'); button.textContent = 'Get ready…';
    A.startRecording(isSound ? 2200 : 3500).then(function (r) {
      button.textContent = 'Recording… tap to stop';
      var stopNow = function (e) { e.stopPropagation(); r.stop(); };
      button.addEventListener('click', stopNow, { once: true, capture: true });
      return r.done.then(function (buf) {
        button.removeEventListener('click', stopNow, { capture: true });
        return A.Rec.put(id, buf);
      });
    }).then(function () {
      recBusy = false; button.classList.remove('live');
      A.say([id]);
      var keep = root.querySelector('.p-body').scrollTop;
      var typed = root.querySelector('#rw') ? root.querySelector('#rw').value : '';
      render();
      root.querySelector('.p-body').scrollTop = keep;
      if (typed && root.querySelector('#rw')) { root.querySelector('#rw').value = typed; var w = typed.trim().toLowerCase(); if (D().words[w]) root.querySelector('#rwout').innerHTML = '<div class="p-list">' + wordRow(w) + '</div>'; }
    }).catch(function () {
      recBusy = false; button.classList.remove('live'); button.textContent = 'Microphone blocked';
    });
  }

  window.Hive = window.Hive || {};
  window.Hive.Parent = { open: open, close: close };
})();
