// Simulated learner: plays one session a day and checks the engine never stalls.
const E = require('../site/js/engine.js');
const D = JSON.parse(require('fs').readFileSync(__dirname + '/content.json', 'utf8'));
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function run(name, skill, days, seed, startOpts) {
  const S = E.newState(), r = rng(seed); E.attachCustom(D, S);
  // placement
  const stage = []; for (const st of D.placement) { let c = 0; st.words.forEach(w => { const ok = r() < skill(D.words[w].l, 0, 'build'); c += ok; E.record(D, S, w, { clean: ok, kind: 'place' }); }); stage.push(c); if (c < 2) break; }
  const start = E.applyPlacement(D, S, stage);
  let lessons = 0, minLen = 99, maxDue = 0, ups = [], modes = { build: 0, bee: 0 }, kinds = {};
  for (let d = 0; d < days; d++) {
    const pl = E.pendingLesson(D, S); if (pl) { E.lessonDone(S, pl.id); lessons++; }
    const items = E.buildSession(D, S); minLen = Math.min(minLen, items.length);
    if (!items.length) throw new Error('empty session day ' + d);
    let clean = 0, queue = items.slice(), requeues = 0, played = 0;
    for (let i = 0; i < queue.length; i++) {
      const it = queue[i], x = S.words[it.w] || { b: 0 }; modes[it.mode]++; kinds[it.kind] = (kinds[it.kind] || 0) + 1;
      const ok = r() < skill(D.words[it.w].l, x.b, it.mode);
      const conf = ok ? [] : (D.words[it.w].g.includes('c') ? [['c', 'k']] : []);
      E.record(D, S, it.w, { clean: ok, kind: it.kind, conf, wrong: ok ? null : 'xx' }); clean += ok; played++;
      const t = E.tray(D, S, it.w, it.mode); const need = E.unitsFor(D, it.w, it.mode);
      for (const u of need) if (!t.vowels.includes(u) && !t.teams.includes(u) && !t.cons.includes(u)) throw new Error('tray missing ' + u + ' for ' + it.w + ' ' + it.mode);
      if (!ok && it.kind !== 'retry' && it.kind !== 'stretch' && requeues < 3) { queue.splice(Math.min(queue.length, i + 3), 0, { w: it.w, kind: 'retry', mode: 'build' }); requeues++; }
    }
    const adv = E.endSession(D, S, { n: played, clean }); if (adv.levelUp) ups.push(d + ':' + D.levels[adv.to].id);
    maxDue = Math.max(maxDue, E.dueWords(D, S).length);
    S.dayOffset++;
  }
  const all = Object.values(S.words), mastered = all.filter(x => x.b >= 3).length;
  console.log(`${name}: start=${D.levels[start].id} end=${D.levels[S.cur].id}(${S.cur}) seen=${all.filter(x => x.n).length} mastered=${mastered} sleepy=${E.sleepyWords(S).length} lessons=${lessons} minLen=${minLen} maxDue=${maxDue} modes=${JSON.stringify(modes)} kinds=${JSON.stringify(kinds)}`);
  console.log('   level-ups (day:level):', ups.slice(0, 14).join(' '), ups.length > 14 ? '… ' + ups.length + ' total' : '');
  return S;
}
// strong early speller: near-perfect on CVC, weaker further up, better with practice
run('strong 4yo, 240 days', (l, b, mode) => Math.min(0.97, (l < 6 ? 0.93 : l < 13 ? 0.82 : l < 18 ? 0.72 : 0.62) + b * 0.06 - (mode === 'bee' ? 0.05 : 0)), 240, 7);
run('struggler, 240 days', (l, b, mode) => Math.min(0.9, (l < 3 ? 0.7 : 0.5) + b * 0.08 - (mode === 'bee' ? 0.08 : 0)), 240, 11);
run('ace, 120 days', () => 0.98, 120, 3);
// a learner who skips a fortnight
(function () { const S = run('strong then 20-day break', (l, b) => 0.88, 60, 5); S.dayOffset += 20; const it = E.buildSession(D, S); console.log('   after break: due=' + E.dueWords(D, S).length + ' session=' + it.map(x => x.kind[0]).join('')); })();
