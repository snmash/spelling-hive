/* Spelling Hive — learning engine (pure logic, no DOM). Works in the browser and in Node for tests. */
(function (root) {
  'use strict';

  // Days until a word comes back, indexed by the box it has just moved into.
  var INTERVALS = [0, 1, 2, 5, 12, 30, 60];
  var MASTER_BOX = 3;      // box 3+ = "known by heart"
  var VOWELS = ['a', 'e', 'i', 'o', 'u'];

  // Look-alike / sound-alike neighbours offered as wrong choices next to the right tile.
  var FOILS = {
    c: ['k', 's'], k: ['c', 'g'], s: ['z', 'c'], z: ['s'], b: ['d', 'p'], d: ['b', 't'], p: ['b', 'q'], t: ['d'],
    g: ['j', 'k'], j: ['g'], f: ['v'], v: ['f', 'w'], w: ['v'], m: ['n'], n: ['m'], l: ['r'], r: ['l', 'w'],
    h: [], x: ['s', 'k'], y: ['w'], q: ['k'],
    ck: ['k', 'c'], ll: ['l'], ss: ['s'], ff: ['f'], zz: ['z'], sh: ['ch', 's'], ch: ['sh', 'j'], th: ['f', 't'],
    wh: ['w'], ng: ['n', 'g'], qu: ['k', 'w'],
    ee: ['ea'], ea: ['ee'], ai: ['ay'], ay: ['ai'], oa: ['ow'], ow: ['oa', 'ou'], ar: ['or', 'r'], or: ['ar', 'r'],
    er: ['ir', 'ur'], ir: ['er', 'ur'], ur: ['er', 'ir'], oo: ['ou'], ou: ['ow', 'oo'], oi: ['oy'], oy: ['oi']
  };

  // Which confusions bring a rule lesson back.
  var TRIGGERS = {
    'c-k': ['c>k', 'k>c'],
    'ck': ['ck>k', 'ck>c'],
    'doubles': ['ll>l', 'ss>s', 'ff>f', 'zz>z'],
    'digraphs': ['sh>ch', 'ch>sh', 'th>sh', 'sh>th', 'ch>th', 'th>ch', 'sh>s', 'th>t', 'th>f'],
    'ng': ['ng>n', 'ng>g'],
    'magic-e': ['magic-e'],
    'ai-ay': ['ai>ay', 'ay>ai'],
    'oa-ow': ['oa>ow', 'ow>oa'],
    'ar-or': ['ar>or', 'or>ar'],
    'er-ir-ur': ['er>ir', 'er>ur', 'ir>er', 'ir>ur', 'ur>er', 'ur>ir'],
    'ou-ow': ['ou>ow', 'ow>ou'],
    'oi-oy': ['oi>oy', 'oy>oi']
  };

  function newState() {
    return {
      v: 1, created: Date.now(), dayOffset: 0,
      settings: { len: 8, bee: true, sounds: 'off', kb: 'auto', game: true },
      placed: false, cur: 0,
      words: {}, levels: {}, conf: {}, lessons: {}, sessions: [],
      honey: 0, friends: 0, nSessions: 0, tickets: 0, custom: [], flags: {}
    };
  }

  function today(S) {
    var now = Date.now();
    var off = new Date(now).getTimezoneOffset() * 60000;
    return Math.floor((now - off) / 86400000) + (S.dayOffset || 0);
  }
  function avg(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }
  function lvl(S, i) { return S.levels[i] || (S.levels[i] = { att: [], out: 0, passed: 0 }); }
  function ws(S, w) { return S.words[w]; }
  function seen(S, w) { return !!(S.words[w] && S.words[w].n > 0); }

  /* Custom words (added by a parent) join the data as level -1. */
  function attachCustom(D, S) {
    D.customWords = [];
    Object.keys(D.words).forEach(function (w) { if (D.words[w].custom) delete D.words[w]; });
    (S.custom || []).forEach(function (c) {
      if (D.words[c.w]) return;
      D.words[c.w] = { g: c.w.split(''), k: [], l: -1, e: c.e || '', custom: true };
      D.customWords.push(c.w);
    });
  }

  function levelStats(D, S, i) {
    var words = D.levels[i].words, st = lvl(S, i), nSeen = 0, nMaster = 0, fill = 0, sleepy = 0;
    for (var j = 0; j < words.length; j++) {
      var x = S.words[words[j]];
      if (x && x.n > 0) { nSeen++; fill += Math.min(x.b, MASTER_BOX) / MASTER_BOX; if (x.b >= MASTER_BOX) nMaster++; if (x.s) sleepy++; }
    }
    var recent = st.att.slice(-12);
    return {
      total: words.length, seen: nSeen, mastered: nMaster, sleepy: sleepy, fill: fill / words.length,
      acc: recent.length ? avg(recent) : null, attempts: st.att.length,
      status: i === S.cur ? 'current' : (i < S.cur ? (st.out && !st.passed ? 'skipped' : 'passed') : 'locked')
    };
  }

  function sleepyWords(S) { return Object.keys(S.words).filter(function (w) { return S.words[w].s; }); }
  function dueWords(D, S) {
    var t = today(S);
    return Object.keys(S.words).filter(function (w) { return D.words[w] && S.words[w].n > 0 && S.words[w].d <= t; });
  }

  /* ---------- session building ---------- */
  function buildSession(D, S, opts) {
    opts = opts || {};
    var N = S.settings.len || 8, t = today(S);
    var L = opts.level != null ? opts.level : S.cur;
    var items = [], used = {};
    function add(w, kind) { if (used[w] || !D.words[w]) return false; used[w] = 1; items.push({ w: w, kind: kind }); return true; }

    var cur = D.levels[L].words;
    var fresh = cur.filter(function (w) { return !seen(S, w); });
    var due = dueWords(D, S);
    function byNeed(a, b) { var x = S.words[a], y = S.words[b]; return (y.s - x.s) || (x.b - y.b) || (x.d - y.d); }
    var learning = due.filter(function (w) { return S.words[w].b < MASTER_BOX; }).sort(byNeed);   // still being learned
    var keeping = due.filter(function (w) { return S.words[w].b >= MASTER_BOX; }).sort(function (a, b) { return S.words[a].d - S.words[b].d; });
    var st = lvl(S, L), recent = st.att.slice(-10);
    var doStretch = opts.level == null && recent.length >= 8 && avg(recent) >= 0.9 && L + 1 < D.levels.length && fresh.length <= 4 && learning.length < N;

    // The session budget: words still being learned come first, new words fill what is left,
    // and one slot keeps an already-known word fresh. A big backlog slows the intake of new words.
    var keepSlots = keeping.length && N >= 6 ? 1 : 0;
    var minNew = fresh.length ? (learning.length > 2 * N ? 1 : 2) : 0;
    var reviewSlots = Math.max(0, Math.min(learning.length, N - keepSlots - minNew - (doStretch ? 1 : 0)));
    learning.slice(0, reviewSlots).forEach(function (w) { add(w, 'review'); });
    keeping.slice(0, keepSlots).forEach(function (w) { add(w, 'review'); });

    // one never-seen word from a level that was skipped by the placement game
    if (items.length < N - minNew) {
      for (var i = 0; i < S.cur; i++) {
        if (!lvl(S, i).out) continue;
        var un = D.levels[i].words.filter(function (w) { return !seen(S, w) && !used[w]; });
        if (un.length) { add(un[(S.nSessions + i) % un.length], 'verify'); break; }
      }
    }
    // one never-seen custom word
    if (items.length < N && D.customWords) {
      var cu = D.customWords.filter(function (w) { return !seen(S, w); });
      if (cu.length) add(cu[0], 'new');
    }
    var room = N - (doStretch ? 1 : 0);
    for (var f = 0; f < fresh.length && items.length < room; f++) add(fresh[f], 'new');
    // room left over (nothing new to add)? take more of what is due
    for (var q = 0; q < learning.length && items.length < room; q++) add(learning[q], 'review');
    for (var q2 = 0; q2 < keeping.length && items.length < room; q2++) add(keeping[q2], 'review');

    // not enough? practise the weakest words of this level, then the least recently seen of earlier ones
    if (items.length < room) {
      var rest = cur.filter(function (w) { return !used[w]; }).sort(function (a, b) {
        var x = S.words[a] || { b: 0, ld: 0 }, y = S.words[b] || { b: 0, ld: 0 };
        return (x.b - y.b) || (x.ld - y.ld);
      });
      for (var r = 0; r < rest.length && items.length < room; r++) add(rest[r], 'practice');
    }
    if (items.length < room) {
      var older = [];
      for (var k = 0; k < L; k++) older = older.concat(D.levels[k].words);
      older = older.filter(function (w) { return !used[w]; }).sort(function (a, b) {
        var x = S.words[a] || { b: 0, ld: 0 }, y = S.words[b] || { b: 0, ld: 0 };
        return (x.b - y.b) || (x.ld - y.ld);
      });
      for (var o = 0; o < older.length && items.length < room; o++) add(older[o], seen(S, older[o]) ? 'practice' : 'verify');
    }
    if (doStretch) {
      var nxt = D.levels[L + 1].words.filter(function (w) { return !seen(S, w); });
      if (nxt.length) add(nxt[0], 'stretch');
    }

    // order: open with something he knows, then weave reviews between new words, stretch near the end
    var rev = items.filter(function (x) { return x.kind === 'review' || x.kind === 'verify'; });
    var neu = items.filter(function (x) { return x.kind === 'new' || x.kind === 'practice'; });
    var str = items.filter(function (x) { return x.kind === 'stretch'; });
    rev.sort(function (a, b) { return (S.words[b.w] ? S.words[b.w].b : 0) - (S.words[a.w] ? S.words[a.w].b : 0); });
    var out = [];
    if (rev.length) out.push(rev.shift());
    while (neu.length || rev.length) {
      if (neu.length) out.push(neu.shift());
      if (neu.length && rev.length < neu.length) out.push(neu.shift());
      if (rev.length) out.push(rev.shift());
    }
    if (str.length) out.splice(Math.max(0, out.length - 1), 0, str[0]);
    out.forEach(function (it) { it.mode = modeFor(S, it.w, it.kind); });
    return out;
  }

  function modeFor(S, w, kind) {
    if (kind === 'stretch' || kind === 'place' || kind === 'retry') return 'build';
    if (!S.settings.bee) return 'build';
    if (kind === 'verify') return 'bee';
    var x = S.words[w];
    return x && x.n > 0 && x.b >= 1 ? 'bee' : 'build';
  }

  /* ---------- recording a result ---------- */
  function record(D, S, w, res) {
    var t = today(S), info = D.words[w];
    var x = S.words[w] || (S.words[w] = { b: 0, d: t, n: 0, c: 0, m: 0, ld: 0, s: 0 });
    var outcome = { mastered: false, woke: false };
    (res.conf || []).forEach(function (c) { var k = c[0] + '>' + c[1]; S.conf[k] = (S.conf[k] || 0) + 1; });
    if (res.magicE) S.conf['magic-e'] = (S.conf['magic-e'] || 0) + 1;

    if (res.kind === 'retry') { x.d = t + 1; return outcome; }
    // stretch words and placement probes: a success counts, a miss leaves no mark
    if (res.kind === 'stretch' || res.kind === 'place') {
      if (res.clean) { x.n++; x.c++; x.b = res.kind === 'place' ? 2 : 1; x.ad = t; x.d = t + INTERVALS[x.b]; x.ld = t; S.honey++; }
      else if (x.n === 0) delete S.words[w];
      return outcome;
    }
    x.n++; x.ld = t;
    if (res.clean) {
      x.c++;
      var was = x.b;
      if (x.ad !== t) {
        if (x.n === 1 && res.kind === 'verify') x.b = MASTER_BOX;      // skipped level, proved with no help
        else if (x.n === 1) x.b = 2;                                    // right the very first time: fast track
        else x.b = Math.min(INTERVALS.length - 1, x.b + 1);
        x.ad = t;
      }
      x.d = t + INTERVALS[x.b];
      if (x.s) { x.s = 0; outcome.woke = true; }
      S.honey++;
      outcome.mastered = was < MASTER_BOX && x.b >= MASTER_BOX;
    } else {
      x.m++;
      x.b = Math.max(0, x.b - 2);
      x.d = t; x.s = 1;
      if (res.wrong) x.w = res.wrong;
    }
    if (info && info.l >= 0) {
      var st = lvl(S, info.l);
      st.att.push(res.clean ? 1 : 0);
      if (st.att.length > 24) st.att.shift();
    }
    return outcome;
  }

  /* After a session: has he earned the next honeycomb? */
  function checkAdvance(D, S) {
    var L = S.cur, st = lvl(S, L), words = D.levels[L].words;
    var nSeen = words.filter(function (w) { return seen(S, w); }).length;
    var recent = st.att.slice(-12);
    var strong = nSeen >= Math.min(10, words.length) && recent.length >= 10 && avg(recent) >= 0.85;
    var steady = nSeen >= words.length && st.att.length >= 20 && avg(st.att.slice(-16)) >= 0.7;
    if ((strong || steady) && L < D.levels.length - 1) {
      st.passed = today(S); S.cur = L + 1; S.friends = (S.friends || 0) + 1;
      return { levelUp: true, from: L, to: L + 1 };
    }
    return { levelUp: false };
  }

  function endSession(D, S, summary) {
    S.nSessions = (S.nSessions || 0) + 1;
    if (summary.n >= 3) S.tickets = Math.min(3, (S.tickets || 0) + 1);   // each finished session earns one bubble game
    S.sessions.push({ d: today(S), n: summary.n, clean: summary.clean, ms: summary.ms || 0 });
    if (S.sessions.length > 90) S.sessions.shift();
    return checkAdvance(D, S);
  }

  /* ---------- lessons ---------- */
  function confTotal(S, id) { return (TRIGGERS[id] || []).reduce(function (a, k) { return a + (S.conf[k] || 0); }, 0); }
  function pendingLesson(D, S) {
    var lv = D.levels[S.cur];
    if (lv.lesson && !(S.lessons[lv.lesson] && S.lessons[lv.lesson].n)) return { id: lv.lesson, why: 'level' };
    var ids = Object.keys(TRIGGERS);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], ls = S.lessons[id] || { n: 0, at: 0, sess: -99 };
      if (D.lessons[id] && confTotal(S, id) - ls.at >= 3 && S.nSessions - ls.sess >= 2) return { id: id, why: 'mixup' };
    }
    var st = lvl(S, S.cur), rec = st.att.slice(-8);
    if (lv.lesson && rec.length >= 8 && avg(rec) < 0.5) {
      var seenL = S.lessons[lv.lesson];
      if (seenL && S.nSessions - seenL.sess >= 4) return { id: lv.lesson, why: 'struggle' };
    }
    return null;
  }
  function lessonDone(S, id) {
    var prev = S.lessons[id] || { n: 0 };
    S.lessons[id] = { n: prev.n + 1, at: confTotal(S, id), sess: S.nSessions };
  }

  /* ---------- placement ---------- */
  // results: [{stage, clean}] in order. Stops at the first stage with fewer than 2 clean words.
  function applyPlacement(D, S, stageClean) {
    var plan = D.placement, start = plan[0].level;
    for (var i = 0; i < stageClean.length; i++) {
      if (stageClean[i] >= 2) start = i + 1 < plan.length ? plan[i + 1].level : plan[i].level;
      else { start = plan[i].level; break; }
    }
    S.cur = start;
    for (var k = 0; k < start; k++) lvl(S, k).out = 1;
    S.placed = true;
    return start;
  }

  /* ---------- tray (the letters on offer) ---------- */
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function consTarget(S, li, mode) {
    if (S.settings.kb === 'full') return 21;
    var i = li >= 0 ? li : S.cur;
    var n = i < 5 ? 9 : i < 9 ? 10 : i < 17 ? 11 : i < 24 ? 12 : 13;
    return Math.min(21, n + (mode === 'bee' ? 2 : 0));
  }
  // Spelling is always letter by letter. The sound groups (sh, ai, ck) only shape the boxes in build mode.
  function unitsFor(D, w, mode) { return w.split(''); }
  function locate(D, w, pos) {
    var g = D.words[w].g, k = 0;
    for (var i = 0; i < g.length; i++) { if (pos < k + g[i].length) return { gi: i, off: pos - k, g: g[i] }; k += g[i].length; }
    return null;
  }
  // Name the mix-up behind a wrong tap: inside a two-letter sound, "y for i" in rain is really "ay for ai".
  function tapConf(D, w, pos, t) {
    var loc = locate(D, w, pos), want = w[pos];
    if (!loc || loc.g.length === 1) return [want, t];
    var g = loc.g, cand = g.slice(0, loc.off) + t + g.slice(loc.off + 1), foils = FOILS[g] || [];
    if (foils.indexOf(cand) >= 0) return [g, cand];
    if (foils.indexOf(t) >= 0) return [g, t];
    if (g.length === 2 && g[0] === g[1] && loc.off === 1) return [g, g[0]];
    return [want, t];
  }

  function tray(D, S, w, mode) {
    var info = D.words[w], letters = w.split(''), cons = {};
    function put(u) { if (u.length === 1 && VOWELS.indexOf(u) < 0) cons[u] = 1; }
    letters.forEach(put);
    letters.forEach(function (u) { (FOILS[u] || []).forEach(put); });
    info.g.forEach(function (g) { (FOILS[g] || []).forEach(function (f) { f.split('').forEach(put); }); });
    // letters he has personally mixed up with these before
    Object.keys(S.conf).forEach(function (k) {
      var p = k.split('>');
      if (p.length === 2 && S.conf[k] > 0 && (letters.indexOf(p[0]) >= 0 || info.g.indexOf(p[0]) >= 0)) p[1].split('').forEach(put);
    });
    var target = Math.max(consTarget(S, info.l, mode), Object.keys(cons).length);
    var pool = 'tnsrlmdpbcgfhkwvjyzxq'.split(''), seed = hash(w + ':' + (S.nSessions || 0));
    for (var i = pool.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; var j = seed % (i + 1); var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp; }
    for (var p = 0; p < pool.length && Object.keys(cons).length < target; p++) cons[pool[p]] = 1;
    return { vowels: VOWELS.slice(), teams: [], cons: Object.keys(cons).sort() };
  }

  /* Compare a whole typed word with the target and name the mix-ups, sound by sound. */
  function diagnose(D, w, typed) {
    var info = D.words[w], g = info.g, conf = [], pos = 0, magicE = false;
    var lv = info.l >= 0 ? D.levels[info.l] : null;
    if (lv && lv.kind === 'magic' && typed === w.slice(0, -1)) return { conf: [], magicE: true };
    for (var i = 0; i < g.length; i++) {
      var u = g[i];
      if (typed.substr(pos, u.length) === u) { pos += u.length; continue; }
      var cands = (FOILS[u] || []).concat(u.length > 1 ? [u[0], u[u.length - 1]] : []), hit = null;
      for (var c = 0; c < cands.length; c++) if (cands[c] && typed.substr(pos, cands[c].length) === cands[c]) { if (!hit || cands[c].length > hit.length) hit = cands[c]; }
      if (hit) { conf.push([u, hit]); pos += hit.length; }
      else if (pos < typed.length) { conf.push([u, typed[pos]]); pos += 1; }
    }
    return { conf: conf.slice(0, 4), magicE: magicE };
  }

  var api = {
    INTERVALS: INTERVALS, MASTER_BOX: MASTER_BOX, VOWELS: VOWELS, FOILS: FOILS, TRIGGERS: TRIGGERS,
    newState: newState, today: today, attachCustom: attachCustom, levelStats: levelStats, sleepyWords: sleepyWords, dueWords: dueWords,
    buildSession: buildSession, modeFor: modeFor, record: record, checkAdvance: checkAdvance, endSession: endSession,
    pendingLesson: pendingLesson, lessonDone: lessonDone, applyPlacement: applyPlacement, tray: tray, unitsFor: unitsFor, locate: locate, tapConf: tapConf, diagnose: diagnose
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Hive = root.Hive || {};
  root.Hive.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
