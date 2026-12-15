/* Spelling Hive — screens and game flow. */
(function () {
  'use strict';
  var E = Hive.Engine, A = Hive.Audio, Art = Hive.Art, D = window.HIVE_DATA;
  var KEY = 'spelling-hive-v1';
  var S = null, app = null, sess = null, cur = null, place = null, idleTimer = null, greeted = false;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- saving ---------- */
  function load() {
    S = null;
    try { var raw = localStorage.getItem(KEY); if (raw) S = JSON.parse(raw); } catch (e) {}
    S = normalise(S);
    E.attachCustom(D, S);
  }
  function normalise(x) {
    var def = E.newState();
    if (!x || typeof x !== 'object' || !x.words) return def;
    Object.keys(def).forEach(function (k) { if (x[k] === undefined) x[k] = def[k]; });
    Object.keys(def.settings).forEach(function (k) { if (x.settings[k] === undefined) x.settings[k] = def.settings[k]; });
    if (x.cur >= D.levels.length) x.cur = D.levels.length - 1;
    return x;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- tiny DOM helpers ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function btn(cls, html, label) { var b = el('button', cls, html); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; }
  function tap(node, fn) { node.addEventListener('click', function (ev) { ev.preventDefault(); fn(ev); }); }
  function press(node, fn) {   // fires on touch-down so tiles feel instant
    node.addEventListener('pointerdown', function (ev) { if (ev.button) return; ev.preventDefault(); fn(ev); });
    node.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(ev); } });
  }
  function mount(node) { show(node); }
  function show(node) { A.stop(); clearIdle(); app.innerHTML = ''; app.appendChild(node); window.scrollTo(0, 0); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function isVowel(u) { return u.length === 1 && 'aeiou'.indexOf(u) >= 0; }
  function later(ms, fn) { return setTimeout(fn, ms); }

  function tileEl(u, extra) {
    var kind = isVowel(u) ? 'v' : (u.length > 1 ? 'team' : 'c');
    var b = btn('tile ' + kind + (extra ? ' ' + extra : ''), '<span class="face"><span class="lab">' + u + '</span></span>', u);
    b.dataset.u = u;
    if (u.length > 1) b.style.setProperty('--n', u.length);
    return b;
  }
  function staticTile(u, cls) {
    var kind = isVowel(u) ? 'v' : (u.length > 1 ? 'team' : 'c');
    var d = el('div', 'tile static ' + kind + (cls ? ' ' + cls : ''), '<span class="face"><span class="lab">' + u + '</span></span>');
    if (u.length > 1) d.style.setProperty('--n', u.length);
    return d;
  }

  /* ================= start ================= */
  function showStart() {
    var s = el('div', 'screen start');
    s.innerHTML =
      '<div class="start-sky"></div>' +
      '<div class="start-bee">' + Art.bee({ mood: 'happy' }) + '</div>' +
      '<h1 class="logo">Spelling Hive</h1>';
    var go = btn('play-big', Art.icon('play'), 'Start');
    tap(go, function () { A.unlock(); A.sfx('pop'); showHome(); });
    s.appendChild(go);
    var standalone = window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (!standalone) {
      var note = el('p', 'grownup-note', 'Grown-ups: add this page to the Home Screen so progress is kept safe. Hold the gear on the next screen for setup and progress.');
      s.appendChild(note);
    }
    show(s);
  }

  /* ================= home (the hive) ================= */
  function showHome() {
    sess = null; cur = null;
    var s = el('div', 'screen home');
    var top = el('header', 'topbar');
    var help = btn('ibtn', Art.icon('help'), 'Hear what to do');
    tap(help, function () { A.unlock(); A.say(['ui:home_help']); });
    var tally = el('div', 'tally');
    var sleepy = E.sleepyWords(S).length;
    tally.innerHTML = '<span class="chip honey">' + Art.icon('drop') + '<b>' + (S.honey || 0) + '</b></span>' +
      (sleepy ? '<span class="chip sleepy"><span class="mini-bee">' + Art.bee({ mood: 'sleepy' }) + '</span><b>' + sleepy + '</b></span>' : '');
    var gear = btn('ibtn gear', Art.icon('gear') + '<span class="hold-ring"></span>', 'Grown-ups: hold for settings');
    holdToOpen(gear, function () { Hive.Parent.open(); });
    top.appendChild(help); top.appendChild(tally); top.appendChild(gear);
    s.appendChild(top);

    var wrap = el('div', 'hive-scroll'), comb = el('div', 'comb');
    wrap.appendChild(comb); s.appendChild(wrap);

    var foot = el('footer', 'home-actions');
    var crown = btn('ibtn big crown', Art.icon('crown'), 'Queen bee lessons');
    tap(crown, function () { A.unlock(); showLessonShelf(); });
    var hasLessons = Object.keys(S.lessons).some(function (k) { return S.lessons[k].n; });
    if (!hasLessons) crown.classList.add('hidden');
    var play = btn('play-big pulse', '<span class="pb-bee">' + Art.bee({ mood: 'cheer' }) + '</span>' + Art.icon('play'), 'Play');
    tap(play, function () { A.unlock(); A.sfx('pop'); startPlay(); });
    var friends = el('div', 'friends');
    var nf = Math.min(S.friends || 0, 6), hats = ['#3A2412', '#7A3E9D', '#1F6F8B', '#B4432F', '#2E7D4F', '#8A5A00'];
    for (var i = 0; i < nf; i++) friends.innerHTML += '<span class="friend" style="animation-delay:' + (i * 0.35) + 's">' + Art.bee({ mood: 'happy', stripe: hats[i % hats.length] }) + '</span>';
    if (S.settings.game !== false && (S.tickets || 0) > 0 && S.placed) {
      var gb = btn('ibtn big gamebtn', Art.icon('game') + '<span class="badge">' + S.tickets + '</span>', 'Play the bubble game');
      tap(gb, function () { A.unlock(); A.sfx('pop'); playGame(); });
      foot.appendChild(gb);
    }
    foot.appendChild(crown); foot.appendChild(play); foot.appendChild(friends);
    s.appendChild(foot);
    show(s);
    buildComb(comb, wrap);
    if (!greeted) { greeted = true; later(350, function () { A.say([S.placed ? 'ui:back' : 'ui:hello', 150, 'ui:home_help']); }); }
  }

  function buildComb(comb, wrap) {
    var W = wrap.clientWidth || window.innerWidth, H = wrap.clientHeight || 400, n = D.levels.length;
    // pick the biggest cell size whose honeycomb fits without scrolling; fall back to scrolling on small phones
    var best = null;
    for (var cols = 3; cols <= 12; cols++) {
      var cw = Math.min(124, Math.floor((W - 16) / cols) - 6);
      if (cw < 54) break;
      var rows = 0, left = n, odd = false;
      while (left > 0) { left -= odd ? cols - 1 : cols; odd = !odd; rows++; }
      var ch = cw * 1.1547, total = ch + (rows - 1) * (ch * 0.75 + 5) + 12;
      if (total <= H && (!best || cw > best.cw)) best = { cols: cols, cw: cw };
    }
    if (!best) { var c2 = W < 520 ? 4 : 6; best = { cols: c2, cw: Math.min(110, Math.floor((W - 16) / c2) - 6) }; }
    comb.style.setProperty('--cw', best.cw + 'px');
    var i = 0, oddRow = false, curEl = null;
    while (i < n) {
      var row = el('div', 'comb-row'), k = oddRow ? best.cols - 1 : best.cols;
      for (var j = 0; j < k && i < n; j++, i++) {
        var st = E.levelStats(D, S, i), lv = D.levels[i];
        var open = st.status !== 'locked';
        var c = btn('lcell ' + st.status + (st.fill >= 0.999 ? ' full' : ''), '<span class="lface"><span class="lfill" style="height:' + Math.round(st.fill * 100) + '%"></span><span class="llab">' + lv.label.replace(/\|/g, '<br>') + '</span></span>', lv.title);
        c.dataset.i = i;
        (function (idx, isOpen, node) {
          tap(node, function () {
            A.unlock();
            if (!isOpen) { A.sfx('nope'); node.classList.remove('wob'); void node.offsetWidth; node.classList.add('wob'); return; }
            A.sfx('pop');
            if (!S.placed || idx === S.cur) return startPlay();
            beginSession({ level: idx });
          });
        })(i, open, c);
        if (st.status === 'current') curEl = c;
        row.appendChild(c);
      }
      for (; j < k; j++) row.appendChild(el('span', 'lcell blank'));
      comb.appendChild(row); oddRow = !oddRow;
    }
    if (curEl && curEl.scrollIntoView) later(50, function () { try { curEl.scrollIntoView({ block: 'center' }); } catch (e) {} });
  }

  function holdToOpen(node, fn) {
    var t = null;
    function start(ev) { ev.preventDefault(); node.classList.add('holding'); t = setTimeout(function () { node.classList.remove('holding'); t = null; fn(); }, 1300); }
    function end() { node.classList.remove('holding'); if (t) { clearTimeout(t); t = null; } }
    node.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (e) { node.addEventListener(e, end); });
    node.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* ================= lessons ================= */
  function lessonLabel(id) { for (var i = 0; i < D.levels.length; i++) if (D.levels[i].lesson === id) return D.levels[i].label; return id; }
  function showLessonShelf() {
    var s = el('div', 'screen shelf');
    var top = el('header', 'topbar'), back = btn('ibtn', Art.icon('home'), 'Back to the hive');
    tap(back, showHome); top.appendChild(back);
    top.appendChild(el('div', 'queen-mini', Art.bee({ mood: 'happy', queen: true })));
    top.appendChild(el('div', 'spacer'));
    s.appendChild(top);
    var grid = el('div', 'shelf-grid');
    Object.keys(D.lessons).forEach(function (id) {
      if (!(S.lessons[id] && S.lessons[id].n)) return;
      var b = btn('shelf-item', '<span class="shelf-lab">' + lessonLabel(id).replace(/\|/g, ' ') + '</span>', D.lessons[id].title);
      tap(b, function () { A.sfx('pop'); showLesson(id, showLessonShelf, true); });
      grid.appendChild(b);
    });
    s.appendChild(grid);
    show(s);
  }

  function stageRow(str) {
    var row = el('div', 'ls-row');
    str.split(' ').forEach(function (tok) {
      if (!tok) return;
      if (tok[0] === '=') {
        var wd = el('div', 'ls-word');
        tok.slice(1).split('-').forEach(function (p) {
          var hl = false, magic = false;
          if (p[0] === '[') { hl = true; p = p.slice(1, -1); }
          if (p[0] === '*') { magic = true; p = p.slice(1); }
          wd.appendChild(staticTile(p, (hl ? 'hl ' : '') + (magic ? 'magic' : '')));
        });
        row.appendChild(wd);
      } else if (tok[0] === ':') row.appendChild(el('div', 'ls-emoji', tok.slice(1)));
      else if (tok[0] === '~') row.appendChild(el('div', 'ls-sym', tok.slice(1)));
      else if (tok === '?') row.appendChild(el('div', 'ls-slot', '<span class="face"><span class="lab">?</span></span>'));
      else if (tok[0] === '*') row.appendChild(staticTile(tok.slice(1), 'magic hl'));
      else row.appendChild(staticTile(tok));
    });
    return row;
  }

  function showLesson(id, done, replay) {
    var L = D.lessons[id], i = 0;
    var s = el('div', 'screen lesson');
    var top = el('header', 'topbar');
    var exit = btn('ibtn', Art.icon('close'), 'Leave the lesson');
    tap(exit, function () { A.stop(); (replay ? showLessonShelf : showHome)(); });
    var dots = el('div', 'drops');
    L.steps.forEach(function () { dots.appendChild(el('span', 'd')); });
    var again = btn('ibtn', Art.icon('speaker'), 'Say it again');
    top.appendChild(exit); top.appendChild(dots); top.appendChild(again);
    var body = el('main', 'ls-body');
    var queen = el('div', 'queen', Art.bee({ mood: 'happy', queen: true }));
    var stage = el('div', 'ls-stage');
    var choices = el('div', 'ls-choices');
    var next = btn('round next hidden', Art.icon('next'), 'Next');
    body.appendChild(queen); body.appendChild(stage);
    s.appendChild(top); s.appendChild(body); s.appendChild(choices); s.appendChild(next);
    show(s);
    A.preload(['ls:' + id + '_0', 'ui:lesson_intro']);
    var locked = false, wrongs = 0;

    function clipId(sfx) { return 'ls:' + id + '_' + i + (sfx || ''); }
    function render(first) {
      var st = L.steps[i]; wrongs = 0; locked = false;
      Array.prototype.forEach.call(dots.children, function (d, k) { d.className = 'd' + (k < i ? ' on' : (k === i ? ' now' : '')); });
      stage.innerHTML = ''; choices.innerHTML = ''; next.classList.add('hidden'); next.classList.remove('pulse');
      (st.show || []).forEach(function (r) { stage.appendChild(stageRow(r)); });
      if (st.choices) {
        st.choices.forEach(function (c, k) {
          var b = btn('choice' + (c.length > 2 ? ' wordy' : ''), '<span class="lab">' + c + '</span>', c);
          press(b, function () { choose(k, b); });
          choices.appendChild(b);
        });
      } else next.classList.remove('hidden');
      var lines = first && !replay ? ['ui:lesson_intro', 250, clipId()] : [clipId()];
      A.say(lines).then(function (ok) { if (ok && !st.choices) next.classList.add('pulse'); });
    }
    function choose(k, b) {
      var st = L.steps[i];
      if (locked) return;
      A.unlock();
      if (k === st.ans) {
        locked = true; b.classList.add('right'); A.sfx('win');
        var slot = stage.querySelector('.ls-slot');
        if (slot) { slot.classList.add('filled'); slot.querySelector('.lab').textContent = st.choices[k]; }
        queen.innerHTML = Art.bee({ mood: 'cheer', queen: true });
        later(450, function () { A.say([clipId('a')]).then(function () { later(500, step); }); });
      } else {
        wrongs++; A.sfx('nope'); b.classList.remove('wob'); void b.offsetWidth; b.classList.add('wob');
        if (wrongs >= 2) choices.children[st.ans].classList.add('glow');
        later(250, function () { A.say(['ui:lesson_wrong']); });
      }
    }
    function step() {
      queen.innerHTML = Art.bee({ mood: 'happy', queen: true });
      i++;
      if (i >= L.steps.length) return finish();
      render(false);
    }
    function finish() {
      if (!replay) { E.lessonDone(S, id); save(); }
      A.sfx('big');
      A.say(['ui:lesson_done']).then(function () { later(300, done); });
    }
    tap(next, function () { A.unlock(); A.sfx('tap'); step(); });
    tap(again, function () { A.unlock(); A.say([clipId()]); });
    render(true);
  }

  /* ================= playing ================= */
  function startPlay() {
    if (!S.placed) return startPlacement();
    var pl = E.pendingLesson(D, S);
    if (pl) return showLesson(pl.id, function () { beginSession(); });
    beginSession();
  }

  function clipIds(items) {
    var ids = ['ui:p1', 'ls:vowels_0'];
    items.forEach(function (it) { ids.push('w:' + it.w); });
    return ids;
  }

  function beginSession(opts) {
    var items = E.buildSession(D, S, opts);
    sess = { items: items, i: 0, clean: 0, done: 0, requeues: 0, t0: Date.now(), marks: [], placement: false };
    renderPlay();
    A.preload(clipIds(items)).then(function () { nextWord(); A.preload(items.map(function (it) { return 'x:' + it.w + ':1'; })); });
  }

  function startPlacement() {
    place = { stage: 0, clean: [0] };
    var items = D.placement[0].words.map(function (w) { return { w: w, kind: 'place', mode: 'build' }; });
    sess = { items: items, i: 0, clean: 0, done: 0, requeues: 0, t0: Date.now(), marks: [], placement: true };
    renderPlay();
    A.preload(clipIds(items)).then(function () {
      A.say(['ui:place_intro']).then(function () { nextWord(); });
    });
  }

  var ui = {};
  function renderPlay() {
    var s = el('div', 'screen play');
    var top = el('header', 'topbar');
    var exit = btn('ibtn', Art.icon('home'), 'Back to the hive');
    tap(exit, function () { A.stop(); finishEarly(); });
    ui.drops = el('div', 'drops');
    var help = btn('ibtn', Art.icon('help'), 'Hear what to do');
    tap(help, function () { A.unlock(); if (cur) A.say([cur.mode === 'bee' ? 'ui:bee_help' : 'ui:build_help', 200, 'w:' + cur.w]); });
    top.appendChild(exit); top.appendChild(ui.drops); top.appendChild(help);

    var stage = el('main', 'stage');
    ui.bee = el('div', 'bee-wrap', Art.bee({ mood: 'happy' }));
    ui.pic = el('div', 'pic');
    var says = el('div', 'say-btns');
    ui.say = btn('round say', Art.icon('speaker'), 'Hear the word');
    ui.slow = btn('round slow', Art.icon('turtle'), 'Hear it slowly');
    tap(ui.say, function () { A.unlock(); if (cur) { poke(ui.say); A.say(['w:' + cur.w]); armIdle(); } });
    tap(ui.slow, function () { A.unlock(); if (cur) { poke(ui.slow); A.say(['s:' + cur.w]); armIdle(); } });
    ui.sent = btn('round sent', Art.icon('bubble'), 'Hear it in a sentence');
    tap(ui.sent, function () {
      A.unlock(); if (!cur) return;
      cur.sn = cur.sn === 1 ? 2 : 1; poke(ui.sent);
      A.say(['x:' + cur.w + ':' + cur.sn, 250, 'w:' + cur.w]); armIdle();
    });
    says.appendChild(ui.say); says.appendChild(ui.slow); says.appendChild(ui.sent);
    tap(ui.pic, function () { A.unlock(); A.sfx('pop'); ui.pic.classList.remove('pop', 'spin'); void ui.pic.offsetWidth; ui.pic.classList.add('spin'); });
    tap(ui.bee, function () { A.unlock(); A.sfx('tap'); ui.bee.classList.remove('cheer'); void ui.bee.offsetWidth; ui.bee.classList.add('cheer'); });
    stage.appendChild(ui.bee); stage.appendChild(ui.pic); stage.appendChild(says);

    var ans = el('section', 'answer');
    ui.cells = el('div', 'cells');
    ui.tools = el('div', 'bee-tools');
    ui.erase = btn('round erase', Art.icon('erase'), 'Erase a letter');
    ui.check = btn('round check', Art.icon('check'), 'Check my spelling');
    press(ui.erase, onErase); press(ui.check, onCheck);
    ui.tools.appendChild(ui.erase); ui.tools.appendChild(ui.check);
    ans.appendChild(ui.cells); ans.appendChild(ui.tools);

    ui.tray = el('section', 'tray');
    s.appendChild(top); s.appendChild(stage); s.appendChild(ans); s.appendChild(ui.tray);
    ui.screen = s;
    show(s);
    drawDrops();
  }
  function poke(node) { node.classList.remove('poke'); void node.offsetWidth; node.classList.add('poke'); }
  function drawDrops() {
    ui.drops.innerHTML = '';
    var n = Math.max(sess.items.length, sess.marks.length);
    if (n > 16) ui.drops.classList.add('tight');
    for (var k = 0; k < n; k++) ui.drops.appendChild(el('span', 'd' + (sess.marks[k] === 2 ? ' on gold' : sess.marks[k] === 1 ? ' on' : (k === sess.marks.length ? ' now' : ''))));
  }

  function nextWord() {
    if (!sess) return;
    if (sess.i >= sess.items.length) return finishSession();
    var it = sess.items[sess.i], w = it.w, info = D.words[w];
    var x = S.words[w];
    cur = { it: it, w: w, mode: it.mode, units: E.unitsFor(D, w, it.mode), pos: 0, miss: 0, clean: true, conf: [], typed: [], locked: false,
      wrong: null, magicE: false, idle: 0, sleepy: !!(x && x.s), guide: sess.placement && !S.flags.tut };
    drawWord();
    var intro = [];
    if (cur.guide) intro.push('ui:tut_listen', 150);
    if (it.kind === 'stretch') intro.push('ui:stretch', 150);
    if (cur.sleepy && !S.flags.sleepy) { intro.push('ui:sleepy', 150); S.flags.sleepy = 1; }
    if (cur.mode === 'bee' && !S.flags.bee) { intro.push('ui:bee_intro', 200); S.flags.bee = 1; }
    intro.push('w:' + w);
    if (cur.guide) intro.push(250, 'ui:tut_tap');
    var mine = cur;
    A.say(intro).then(function (ok) {
      if (cur !== mine) return;
      if (cur.guide) hintTile(cur.units[0]);
      armIdle();
    });
  }

  function drawWord() {
    var info = D.words[cur.w];
    ui.screen.classList.toggle('mode-bee', cur.mode === 'bee');
    ui.screen.classList.toggle('mode-build', cur.mode !== 'bee');
    ui.pic.innerHTML = info.e ? '<span class="emoji">' + info.e + '</span>' : '<span class="no-pic">' + Art.icon('ear') + '</span>';
    ui.pic.classList.remove('pop'); void ui.pic.offsetWidth; ui.pic.classList.add('pop');
    ui.bee.innerHTML = Art.bee({ mood: cur.sleepy ? 'sleepy' : 'happy' });
    ui.bee.className = 'bee-wrap' + (cur.sleepy ? ' asleep' : '');
    ui.sent.classList.toggle('hidden', !A.has('x:' + cur.w + ':1'));
    drawCells(); drawTray();
  }

  function cellEl(u, magic) {
    var c = el('div', 'cell' + (u && u.length > 1 ? ' wide' : '') + (magic ? ' magic' : ''), '<span class="face"><span class="lab"></span></span>');
    if (u && u.length > 1) c.style.setProperty('--n', u.length);
    return c;
  }
  function drawCells() {
    ui.cells.innerHTML = '';
    if (cur.mode === 'bee') {
      cur.typed.forEach(function (u) { var c = cellEl(u); c.classList.add('filled'); c.querySelector('.lab').textContent = u; ui.cells.appendChild(c); });
      if (cur.typed.length < 14) ui.cells.appendChild(el('div', 'cell caret', '<span class="face"><span class="lab"></span></span>'));
      ui.erase.disabled = !cur.typed.length; ui.check.disabled = !cur.typed.length;
      ui.check.classList.toggle('ready', cur.typed.length > 0);
      ui.cells.classList.toggle('long', cur.typed.length > 6);
    } else {
      var info = D.words[cur.w], k = 0;
      info.g.forEach(function (u, gi) {
        var silent = info.k && info.k[gi] === '' && gi === info.g.length - 1;
        var c = cellEl(u, silent), done = Math.max(0, Math.min(u.length, cur.pos - k)), lab = c.querySelector('.lab');
        if (u.length === 1) lab.textContent = done ? u : '';
        else { var h = ''; for (var j = 0; j < u.length; j++) h += '<span class="sl' + (j < done ? ' on' : '') + '">' + (j < done ? u[j] : '') + '</span>'; lab.innerHTML = h; }
        if (done >= u.length) c.classList.add('filled'); else if (done > 0) c.classList.add('part');
        if (cur.pos >= k && cur.pos < k + u.length) c.classList.add('now');
        ui.cells.appendChild(c); k += u.length;
      });
      ui.cells.classList.toggle('long', info.g.length > 6);
    }
  }
  function drawTray() {
    var t = E.tray(D, S, cur.w, cur.mode);
    ui.tray.innerHTML = '';
    ui.tray.classList.toggle('dense', t.cons.length > 10);
    function addRow(kind, list) {
      var row = el('div', 'row ' + kind);
      list.forEach(function (u) { var b = tileEl(u); press(b, function () { onTile(u, b); }); row.appendChild(b); });
      ui.tray.appendChild(row); return row;
    }
    var first = addRow('vowels', t.vowels);
    var w = first.firstChild.getBoundingClientRect().width || 80;
    var cap = Math.max(4, Math.floor((ui.tray.clientWidth - 12) / (w * 1.1)));
    var rows = Math.ceil(t.cons.length / cap), per = Math.ceil(t.cons.length / rows);
    for (var r = 0; r < rows; r++) addRow('cons', t.cons.slice(r * per, (r + 1) * per));
  }

  function clearIdle() { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } }
  function armIdle() {
    clearIdle();
    if (!cur) return;
    var mine = cur;
    idleTimer = setTimeout(function () {
      if (cur !== mine || cur.locked || cur.idle >= 2) return;
      cur.idle++; poke(ui.say); A.say(['w:' + cur.w]).then(function () { if (cur === mine) armIdle(); });
    }, 11000);
  }
  function hintTile(u) {
    var all = ui.tray.querySelectorAll('.tile');
    for (var k = 0; k < all.length; k++) all[k].classList.toggle('glow', all[k].dataset.u === u);
  }
  function clearHint() { var g = ui.tray.querySelectorAll('.tile.glow'); for (var k = 0; k < g.length; k++) g[k].classList.remove('glow'); }

  function letterSound(k) {
    if (!k || S.settings.sounds === 'off') return false;
    var id = 'ph:' + k;
    if (A.Rec.has(id) || (S.settings.sounds === 'synth' && A.has(id))) { A.say([id]); return true; }
    return false;
  }

  function fly(fromEl, toEl, u, then) {
    if (reduceMotion) return then();
    var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    var ghost = staticTile(u, 'ghost');
    ghost.style.cssText += ';position:fixed;left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px;margin:0;z-index:50;transition:transform .2s cubic-bezier(.3,.8,.4,1);pointer-events:none;';
    if (u.length > 1) ghost.style.setProperty('--n', u.length);
    document.body.appendChild(ghost);
    var dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    requestAnimationFrame(function () { ghost.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + (b.height / a.height) + ')'; });
    setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); then(); }, 210);
  }

  function onTile(u, node) {
    if (!cur || cur.locked) return;
    A.unlock(); armIdle();
    if (cur.mode === 'bee') {
      if (cur.typed.length >= 14) return;
      cur.typed.push(u); A.sfx('pop'); drawCells();
      return;
    }
    var want = cur.units[cur.pos], mine = cur, loc = E.locate(D, cur.w, cur.pos);
    if (u === want) {
      var info = D.words[cur.w], groupDone = loc.off === loc.g.length - 1;
      cur.pos++; cur.miss = 0; clearHint();
      A.sfx('place');
      var last = cur.pos >= cur.units.length;
      if (!last && groupDone) letterSound(info.k && info.k[loc.gi]);
      if (last) cur.locked = true;
      fly(node, ui.cells.children[loc.gi], u, function () {
        if (cur !== mine) return;
        drawCells();
        var cell = ui.cells.children[loc.gi];
        if (cell && groupDone) cell.classList.add('drip');
        if (last) complete();
      });
    } else {
      cur.clean = false; cur.miss++; cur.conf.push(E.tapConf(D, cur.w, cur.pos, u));
      A.sfx('nope'); node.classList.remove('wob'); void node.offsetWidth; node.classList.add('wob');
      ui.bee.innerHTML = Art.bee({ mood: 'think' });
      if (cur.miss === 2) { var c = ui.cells.children[loc.gi]; if (c) { c.classList.remove('ping'); void c.offsetWidth; c.classList.add('ping'); } A.say(['ui:try2', 150, 's:' + cur.w]); }
      else if (cur.miss >= 3) { hintTile(want); A.say(['ui:hint']); }
      else if (Math.random() < 0.4) A.say([pick(['ui:try1', 'ui:try3'])]);
    }
  }

  function onErase() {
    if (!cur || cur.locked || cur.mode !== 'bee' || !cur.typed.length) return;
    cur.typed.pop(); A.sfx('tap'); drawCells(); armIdle();
  }
  function onCheck() {
    if (!cur || cur.locked || cur.mode !== 'bee' || !cur.typed.length) return;
    A.unlock();
    var typed = cur.typed.join('');
    if (typed === cur.w) {
      cur.locked = true;
      Array.prototype.forEach.call(ui.cells.querySelectorAll('.caret'), function (c) { c.remove(); });
      return complete();
    }
    // not yet: show it kindly, then build it together with the sound boxes
    cur.locked = true; cur.clean = false; cur.wrong = typed;
    var dg = E.diagnose(D, cur.w, typed); cur.conf = dg.conf; cur.magicE = dg.magicE;
    A.sfx('nope'); ui.bee.innerHTML = Art.bee({ mood: 'think' });
    ui.cells.classList.remove('wob'); void ui.cells.offsetWidth; ui.cells.classList.add('wob');
    var mine = cur;
    A.say(['ui:almost']).then(function () {
      if (cur !== mine) return;
      cur.mode = 'build'; cur.units = E.unitsFor(D, cur.w, 'build'); cur.pos = 0; cur.miss = 0; cur.typed = []; cur.locked = false;
      ui.cells.classList.remove('wob');
      drawWord();
      A.say(['w:' + cur.w]).then(function () { if (cur === mine) armIdle(); });
    });
  }

  function complete() {
    clearIdle(); clearHint();
    var it = cur.it, w = cur.w, mine = cur;
    var out = E.record(D, S, w, { clean: cur.clean, kind: it.kind, conf: cur.conf, wrong: cur.wrong, magicE: cur.magicE });
    S.flags.tut = 1;
    sess.done++; if (cur.clean) sess.clean++;
    sess.marks.push(cur.clean ? 2 : 1);
    if (sess.placement) place.clean[place.stage] += cur.clean ? 1 : 0;
    if (!cur.clean && it.kind !== 'retry' && it.kind !== 'stretch' && it.kind !== 'place' && sess.requeues < 3) {
      sess.items.splice(Math.min(sess.items.length, sess.i + 3), 0, { w: w, kind: 'retry', mode: 'build' });
      sess.requeues++;
    }
    save(); drawDrops();
    ui.cells.classList.add('done');
    ui.bee.className = 'bee-wrap ' + (cur.clean ? 'cheer' : 'nod');
    ui.bee.innerHTML = Art.bee({ mood: 'cheer' });
    ui.pic.classList.remove('pop'); void ui.pic.offsetWidth; ui.pic.classList.add('pop');
    A.sfx(cur.clean ? 'win' : 'ok');
    var lines = ['w:' + w];
    if (out.woke) lines.push(120, 'ui:woke');
    else if (out.mastered && Math.random() < 0.6) lines.push(120, 'ui:heart');
    else if (cur.clean) { if (Math.random() < 0.7) lines.push(120, pick(['ui:p1', 'ui:p2', 'ui:p3', 'ui:p4', 'ui:p5', 'ui:p6', 'ui:p7', 'ui:p8'])); }
    else lines.push(120, pick(['ui:h1', 'ui:h2', 'ui:h3']));
    later(420, function () {
      if (cur !== mine) return;
      A.say(lines).then(function () { if (cur === mine) later(380, advance); });
    });
  }

  function advance() {
    if (!sess) return;
    sess.i++;
    ui.cells.classList.remove('done');
    if (sess.placement && sess.i >= sess.items.length) {
      var c = place.clean[place.stage];
      if (c >= 2 && place.stage + 1 < D.placement.length) {
        place.stage++; place.clean.push(0);
        var more = D.placement[place.stage].words.map(function (w) { return { w: w, kind: 'place', mode: 'build' }; });
        sess.items = sess.items.concat(more); drawDrops();
        return A.preload(clipIds(more)).then(nextWord);
      }
      return finishPlacement();
    }
    nextWord();
  }

  function finishEarly() {
    if (sess && !sess.placement && sess.done >= 3) { E.endSession(D, S, { n: sess.done, clean: sess.clean, ms: Date.now() - sess.t0 }); stamp(); save(); }
    showHome();
  }
  function stamp() { var last = S.sessions[S.sessions.length - 1]; if (last) last.ts = Date.now(); }

  function finishPlacement() {
    var start = E.applyPlacement(D, S, place.clean);
    save();
    showEnd({ placement: true, start: start });
  }
  function finishSession() {
    var res = E.endSession(D, S, { n: sess.done, clean: sess.clean, ms: Date.now() - sess.t0 });
    stamp(); save();
    showEnd(res);
  }

  /* ================= end of a session ================= */
  function showEnd(res) {
    var marks = sess ? sess.marks : [];
    var s = el('div', 'screen end');
    var jar = el('div', 'end-comb');
    marks.forEach(function (m, k) { var c = el('span', 'd big' + (m === 2 ? ' gold' : ''), ''); c.style.animationDelay = (0.25 + k * 0.12) + 's'; jar.appendChild(c); });
    var beeBox = el('div', 'end-bee', Art.bee({ mood: 'cheer' }));
    s.appendChild(beeBox); s.appendChild(jar);
    var total = el('div', 'end-total', '<span class="chip honey big">' + Art.icon('drop') + '<b>' + (S.honey || 0) + '</b></span>');
    s.appendChild(total);
    if (res.levelUp || res.placement) {
      var lv = D.levels[S.cur];
      var card = el('div', 'new-cell');
      card.innerHTML = '<span class="lcell current demo"><span class="lface"><span class="llab">' + lv.label.replace(/\|/g, '<br>') + '</span></span></span>' +
        (res.levelUp ? '<span class="friend new">' + Art.bee({ mood: 'happy', stripe: '#7A3E9D' }) + '</span>' : '');
      s.appendChild(card);
    }
    var row = el('div', 'end-actions');
    var again = btn('play-big', Art.icon('play'), 'Play again');
    var home = btn('ibtn big', Art.icon('home'), 'Back to the hive');
    tap(again, function () { A.unlock(); A.sfx('pop'); startPlay(); });
    tap(home, function () { A.unlock(); showHome(); });
    row.appendChild(home);
    var earned = !res.placement && S.settings.game !== false && (S.tickets || 0) > 0;
    if (earned) {
      var gb = btn('play-big gamebig pulse', Art.icon('game'), 'Play the bubble game');
      tap(gb, function () { A.unlock(); A.sfx('pop'); playGame(); });
      row.appendChild(gb); again.classList.add('small');
    }
    row.appendChild(again);
    s.appendChild(row);
    sess = null; cur = null;
    show(s);
    A.sfx('big');
    later(500, function () {
      var lines = [res.placement ? 'ui:place_done' : (res.levelUp ? 'ui:levelup' : pick(['ui:end1', 'ui:end2']))];
      if (earned && (S.flags.gameSaid || 0) < 3) { lines.push(250, 'ui:game_earned'); S.flags.gameSaid = (S.flags.gameSaid || 0) + 1; save(); }
      A.say(lines);
    });
  }

  function playGame() {
    if ((S.tickets || 0) > 0) { S.tickets--; save(); }
    sess = null; cur = null;
    Hive.Game.start(function () { showHome(); });
  }

  /* ================= boot ================= */
  function boot() {
    app = document.getElementById('app');
    load();
    A.Rec.init();
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('dblclick', function (e) { e.preventDefault(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { A.stop(); save(); } else A.resume(); });
    var rz = null;
    window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (document.querySelector('.screen.home') && !document.querySelector('.parent')) showHome(); }, 250); });
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
    showStart();
  }

  Hive.App = {
    boot: boot, mount: mount, playGame: playGame, showHome: showHome, showStart: showStart, startPlay: startPlay, beginSession: beginSession, showLesson: showLesson,
    state: function () { return S; }, setState: function (x) { S = normalise(x); E.attachCustom(D, S); save(); }, save: save, reload: load, data: D,
    debug: function () { return { sess: sess, cur: cur, place: place }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
