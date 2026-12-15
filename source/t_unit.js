const E = require('../site/js/engine.js'); const assert = require('assert');
const D = JSON.parse(require('fs').readFileSync(__dirname + '/content.json', 'utf8'));
const eq = (a, b, m) => assert.deepStrictEqual(a, b, m);
// mix-up diagnosis for whole-word (spelling-bee) attempts
eq(E.diagnose(D, 'duck', 'duk').conf, [['ck', 'k']]);
eq(E.diagnose(D, 'duck', 'duc').conf, [['ck', 'c']]);
eq(E.diagnose(D, 'cake', 'cak').magicE, true);
eq(E.diagnose(D, 'bell', 'bel').conf, [['ll', 'l']]);
eq(E.diagnose(D, 'kid', 'cid').conf, [['k', 'c']]);
eq(E.diagnose(D, 'rain', 'rayn').conf, [['ai', 'ay']]);
eq(E.diagnose(D, 'ship', 'chip').conf, [['sh', 'ch']]);
eq(E.diagnose(D, 'bird', 'burd').conf, [['ir', 'ur']]);
eq(E.diagnose(D, 'cat', 'kat').conf, [['c', 'k']]);
// lesson triggers
let S = E.newState(); E.attachCustom(D, S); S.placed = true;
eq(E.pendingLesson(D, S).id, 'vowels'); E.lessonDone(S, 'vowels'); eq(E.pendingLesson(D, S), null);
S.conf['c>k'] = 2; eq(E.pendingLesson(D, S), null); S.conf['k>c'] = 1; eq(E.pendingLesson(D, S), { id: 'c-k', why: 'mixup' });
E.lessonDone(S, 'c-k'); eq(E.pendingLesson(D, S), null); S.conf['c>k'] = 5; eq(E.pendingLesson(D, S), null, 'not again within 2 sessions'); S.nSessions = 3; eq(E.pendingLesson(D, S).id, 'c-k');
// word schedule: right first time -> box 2 (+2 days) -> bee clean -> box 3 (by heart)
S = E.newState(); E.attachCustom(D, S); S.placed = true;
let o = E.record(D, S, 'cat', { clean: true, kind: 'new' }); eq([S.words.cat.b, S.words.cat.d - E.today(S), o.mastered], [2, 2, false]);
o = E.record(D, S, 'cat', { clean: true, kind: 'review' }); eq(S.words.cat.b, 2, 'no second promotion on the same day');
S.dayOffset = 2; eq(E.modeFor(S, 'cat', 'review'), 'bee'); o = E.record(D, S, 'cat', { clean: true, kind: 'review' }); eq([S.words.cat.b, o.mastered, S.words.cat.d - E.today(S)], [3, true, 5]);
// a miss: sleepy, back to box 0/1, needs three clean days to be by heart again
o = E.record(D, S, 'hat', { clean: false, kind: 'new', wrong: null, conf: [['h', 'n']] }); eq([S.words.hat.b, S.words.hat.s, S.words.hat.d - E.today(S)], [0, 1, 0]);
E.record(D, S, 'hat', { clean: true, kind: 'retry' }); eq([S.words.hat.b, S.words.hat.d - E.today(S), S.words.hat.s], [0, 1, 1], 'retry does not promote');
let days = 0; while (S.words.hat.b < 3) { S.dayOffset += Math.max(1, S.words.hat.d - E.today(S)); o = E.record(D, S, 'hat', { clean: true, kind: 'review' }); days++; } eq(days, 3); eq(S.words.hat.s, 0);
S.dayOffset += 1; E.record(D, S, 'hat', { clean: false, kind: 'review', wrong: 'het' }); eq([S.words.hat.b, S.words.hat.s, S.words.hat.w], [1, 1, 'het']);
// placement: pass 2 stages, fail the 3rd -> start at 'sh'; probes that were missed leave no mark
S = E.newState(); E.attachCustom(D, S);
E.record(D, S, 'star', { clean: false, kind: 'place' }); eq(S.words.star, undefined);
eq(D.levels[E.applyPlacement(D, S, [3, 2, 1])].id, 'sh'); eq(S.levels[0].out, 1); eq(E.levelStats(D, S, 0).status, 'skipped');
S = E.newState(); eq(D.levels[E.applyPlacement(D, S, [1])].id, 'a');
S = E.newState(); eq(D.levels[E.applyPlacement(D, S, [3, 3, 3, 3, 3, 3, 3])].id, 'ar');
// trays: single letters only, everything the word needs, all five vowels, the look-alike letters, and plenty of consonants
S = E.newState(); E.attachCustom(D, S);
for (const w of Object.keys(D.words)) for (const mode of ['build', 'bee']) {
  const t = E.tray(D, S, w, mode), all = t.vowels.concat(t.cons);
  eq(E.unitsFor(D, w, mode), w.split(''));
  for (const u of w.split('')) assert(all.includes(u), `${w} ${mode} lacks ${u}`);
  assert(t.vowels.length === 5 && t.teams.length === 0); assert(all.every(x => x.length === 1)); assert(new Set(all).size === all.length);
  assert(t.cons.length >= 9, w + ' too few consonants');
}
let t = E.tray(D, S, 'cat', 'build'); assert(t.cons.includes('k') && t.cons.includes('c'), 'k offered for c'); t = E.tray(D, S, 'kid', 'build'); assert(t.cons.includes('c'));
t = E.tray(D, S, 'duck', 'build'); assert(t.cons.includes('k') && t.cons.includes('c'));
t = E.tray(D, S, 'rain', 'build'); assert(t.cons.includes('y'), 'y offered so ay is possible');
t = E.tray(D, S, 'boat', 'build'); assert(t.cons.includes('w'));
t = E.tray(D, S, 'ship', 'build'); assert(t.cons.includes('c') && t.cons.includes('h') && t.cons.includes('s'));
// wrong taps inside a two-letter sound are named as the pattern mix-up
eq(E.tapConf(D, 'duck', 2, 'k'), ['ck', 'k']); eq(E.tapConf(D, 'rain', 2, 'y'), ['ai', 'ay']); eq(E.tapConf(D, 'ship', 0, 'c'), ['sh', 'ch']);
eq(E.tapConf(D, 'bell', 3, 't'), ['ll', 'l']); eq(E.tapConf(D, 'bird', 1, 'u'), ['ir', 'ur']); eq(E.tapConf(D, 'feet', 2, 'a'), ['ee', 'ea']); eq(E.tapConf(D, 'cat', 0, 'k'), ['c', 'k']);
eq(E.locate(D, 'ship', 1), { gi: 0, off: 1, g: 'sh' }); eq(E.locate(D, 'ship', 2), { gi: 1, off: 0, g: 'i' });
// custom words
S = E.newState(); S.custom.push({ w: 'yak', e: '🐂' }); E.attachCustom(D, S); S.placed = true;
assert(E.buildSession(D, S).some(x => x.w === 'yak')); eq(E.unitsFor(D, 'yak', 'build'), ['y', 'a', 'k']);
// level-up rule
S = E.newState(); E.attachCustom(D, S); S.placed = true;
D.levels[0].words.slice(0, 12).forEach((w, i) => E.record(D, S, w, { clean: i !== 3, kind: 'new' }));
eq(E.endSession(D, S, { n: 12, clean: 11 }).levelUp, true); eq(S.cur, 1); eq(S.friends, 1); eq(S.tickets, 1);
console.log('UNIT OK');
