/* Spelling Hive — the bubble game. A short reward earned by finishing a session:
   bubbles float up carrying letters, and he pops the ones that match the queen's letter.
   No way to lose; wrong bubbles just wobble. Targets lean on letters he has mixed up. */
(function () {
  'use strict';
  var E = Hive.Engine, A = Hive.Audio, Art = Hive.Art;
  var PER_ROUND = 5, ROUNDS = 3, MAX_MS = 75000;

  function pickTargets(S, D) {
    var score = {};
    Object.keys(S.conf || {}).forEach(function (k) {
      var p = k.split('>');
      if (p.length === 2 && p[0].length === 1 && p[1].length === 1) { score[p[0]] = (score[p[0]] || 0) + S.conf[k]; score[p[1]] = (score[p[1]] || 0) + S.conf[k]; }
    });
    var out = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; }).slice(0, 2);
    var pool = D.levels[S.cur].words.join('').split('').concat('bdpqmnsc'.split(''));
    for (var guard = 0; out.length < ROUNDS && guard < 200; guard++) {
      var c = pool[Math.floor(Math.random() * pool.length)];
      if (out.indexOf(c) < 0) out.push(c);
    }
    return out.sort(function () { return Math.random() - 0.5; });
  }
  function distractors(t) {
    var look = { b: 'dpq', d: 'bpq', p: 'bdq', q: 'pdb', m: 'nw', n: 'mu', u: 'nv', c: 'eo', e: 'ca', a: 'oe', o: 'ac', i: 'lj', l: 'it', t: 'lf', f: 't', s: 'z', z: 's', v: 'wu', w: 'vm', g: 'qy', y: 'gv', h: 'nb', k: 'xh', r: 'n', j: 'i', x: 'k' };
    var d = (look[t] || '').split('').concat((E.FOILS[t] || []).filter(function (x) { return x.length === 1; }));
    'aeioumstr'.split('').forEach(function (x) { if (x !== t && d.indexOf(x) < 0) d.push(x); });
    return d.filter(function (x) { return x !== t; });
  }

  function start(onDone) {
    var S = Hive.App.state(), D = Hive.App.data;
    var targets = pickTargets(S, D), round = 0, got = 0, total = PER_ROUND * ROUNDS, alive = [], over = false, raf = 0, lastT = 0, spawnIn = 0, t0 = Date.now();

    var s = document.createElement('div'); s.className = 'screen game';
    s.innerHTML =
      '<header class="topbar"><button type="button" class="ibtn g-exit" aria-label="Back to the hive">' + Art.icon('home') + '</button>' +
      '<div class="drops g-drops"></div>' +
      '<button type="button" class="ibtn g-help" aria-label="Hear what to do">' + Art.icon('help') + '</button></header>' +
      '<div class="g-sign"><span class="g-queen">' + Art.bee({ mood: 'happy', queen: true }) + '</span><span class="g-target"></span></div>' +
      '<div class="g-field"></div>';
    Hive.App.mount(s);
    var field = s.querySelector('.g-field'), sign = s.querySelector('.g-target'), drops = s.querySelector('.g-drops');
    for (var i = 0; i < total; i++) drops.appendChild(document.createElement('span')).className = 'd';

    function setTarget() {
      var t = targets[round];
      sign.innerHTML = '<span class="tile static ' + ('aeiou'.indexOf(t) >= 0 ? 'v' : 'c') + '"><span class="face"><span class="lab">' + t + '</span></span></span>';
      sign.classList.remove('flip'); void sign.offsetWidth; sign.classList.add('flip');
    }
    function spawn() {
      var t = targets[round], W = field.clientWidth, H = field.clientHeight;
      var size = Math.max(64, Math.min(124, Math.min(W, H) * 0.17));
      var targetsAlive = alive.filter(function (b) { return b.letter === t; }).length;
      var isT = targetsAlive < 2 || Math.random() < 0.42, ds = distractors(t);
      var letter = isT ? t : ds[Math.floor(Math.random() * Math.min(ds.length, 6))];
      var el = document.createElement('button'); el.type = 'button'; el.className = 'bubble'; el.setAttribute('aria-label', letter);
      el.style.width = el.style.height = size + 'px'; el.style.fontSize = (size * 0.56) + 'px';
      el.innerHTML = '<span>' + letter + '</span>';
      var b = { el: el, letter: letter, x: size * 0.2 + Math.random() * Math.max(1, W - size * 1.4), y: H + size * 0.2, vy: (H / 6.5) * (0.85 + Math.random() * 0.4), ph: Math.random() * 6.28, size: size, dead: false };
      el.addEventListener('pointerdown', function (ev) { ev.preventDefault(); hit(b); });
      field.appendChild(el); alive.push(b); place(b, 0);
    }
    function place(b, t) { b.el.style.transform = 'translate(' + (b.x + Math.sin(b.ph + t / 700) * b.size * 0.16) + 'px,' + b.y + 'px)'; }
    function hit(b) {
      if (over || b.dead) return;
      A.unlock();
      if (b.letter !== targets[round]) {
        A.sfx('tap'); b.el.classList.remove('wob'); void b.el.offsetWidth; b.el.classList.add('wob');
        return;
      }
      b.dead = true; b.el.classList.add('pop'); A.sfx(got % PER_ROUND === PER_ROUND - 1 ? 'win' : 'place');
      setTimeout(function () { if (b.el.parentNode) b.el.parentNode.removeChild(b.el); }, 260);
      alive = alive.filter(function (x) { return x !== b; });
      if (drops.children[got]) drops.children[got].className = 'd on gold';
      got++;
      if (got >= total) return finish();
      if (got % PER_ROUND === 0) {
        round++; setTarget(); A.say(['ui:game_next']);
        alive.forEach(function (x) { x.el.classList.add('fade'); x.dead = true; (function (e) { setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 400); })(x.el); });
        alive = []; spawnIn = 500;
      }
    }
    function frame(ts) {
      if (over) return;
      var dt = Math.min(60, lastT ? ts - lastT : 16); lastT = ts;
      spawnIn -= dt;
      if (spawnIn <= 0 && alive.length < 9) { spawn(); spawnIn = 520 + Math.random() * 380; }
      for (var i = alive.length - 1; i >= 0; i--) {
        var b = alive[i]; b.y -= b.vy * dt / 1000; place(b, ts);
        if (b.y < -b.size * 1.2) { if (b.el.parentNode) b.el.parentNode.removeChild(b.el); alive.splice(i, 1); }
      }
      if (Date.now() - t0 > MAX_MS) return finish();
      raf = requestAnimationFrame(frame);
    }
    function stop() { over = true; cancelAnimationFrame(raf); }
    function finish() {
      if (over) return;
      stop();
      alive.forEach(function (x) { x.el.classList.add('pop'); });
      s.classList.add('won');
      s.querySelector('.g-queen').innerHTML = Art.bee({ mood: 'cheer', queen: true });
      A.sfx('big');
      A.say(['ui:game_done']).then(function () { setTimeout(onDone, 500); });
    }
    s.querySelector('.g-exit').addEventListener('click', function () { stop(); A.stop(); onDone(); });
    s.querySelector('.g-help').addEventListener('click', function () { A.unlock(); A.say(['ui:game_intro']); });
    setTarget();
    A.preload(['ui:game_intro']).then(function () { A.say(['ui:game_intro']); });
    spawnIn = 300;
    raf = requestAnimationFrame(frame);
    var api = { stop: stop, state: function () { return { got: got, total: total, target: targets[round], over: over }; } };
    window.Hive.Game.current = api;
    return api;
  }

  window.Hive.Game = { start: start };
})();
