import test from 'node:test'; import assert from 'node:assert/strict';
import { Match, GAMES } from '../shared/match.js'; import { newHand as hand, legal, play, LEFT, RIGHT } from '../shared/trick.js'; import { gamesFor } from '../shared/sueca.js'; import * as ai from '../shared/ai.js'; import { NAMES, suitOf } from '../shared/cards.js';
const newHand = (h, l, x, dir = RIGHT) => hand(h, l, dir, x);
const c = (t) => 'cdsh'.indexOf(t.at(-1)) * 13 + NAMES.indexOf(t.slice(0, -1)); const cs = (t) => t.split(' ').map(c);
const { sueca, copas, king } = GAMES; const run = (R, s, t) => cs(t).map((id) => { assert.ok(legal(R, s).includes(id), 'illegal ' + id); return play(R, s, id); }).at(-1);
const hands = (...l) => l.map(cs); const sum = (l) => l.reduce((a, b) => a + b, 0);
const mid = (id, s, extra = {}) => { const m = new Match(id, { dealer: 0 }); m.deal(); Object.assign(m.s, s); Object.assign(m, extra); return m; };

test('Sueca: ace, seven, king, jack, queen; trumps beat all', () => {
  const t = (lead, trump = 3) => { const s = newHand(lead.split(' ').map((x) => [c(x)]), 0, { trump }); return run(sueca, s, lead); };
  assert.deepEqual([t('Kc 7c Ac Jc').w, t('Kc 7c Ac Jc').pts], [2, 28]); assert.equal(t('Qc Jc 6c 2c').w, 1); assert.equal(t('Ac 2h 7c 3h').w, 3); assert.equal(t('Ad 2c 7s 3h', 0).w, 1);
});
test('Sueca: must follow suit, free otherwise', () => { const s = newHand(hands('Ac 2d', '2c Ah', '3d 4h', '3c 4c'), 0, { trump: 3 }); play(sueca, s, c('Ac')); assert.deepEqual(legal(sueca, s), [c('2c')]); play(sueca, s, c('2c')); assert.equal(legal(sueca, s).length, 2); });
test('Sueca: the shown card is trumps, is the dealer’s, and the next player leads', () => { const m = new Match('sueca', { dealer: 2 }); m.deal(); assert.ok(m.s.hands[2].includes(m.shown)); assert.equal(m.s.trump, suitOf(m.shown)); assert.equal(m.s.turn, 3); assert.equal(new Set(m.s.hands.flat()).size, 40); m.deal(); assert.equal(m.dealer, 3); });
test('Sueca: games won', () => {
  assert.deepEqual([60, 61, 90, 91, 120].map((n) => gamesFor(n, 9)), [0, 1, 1, 2, 2]); assert.equal(gamesFor(120, 10), 4);
  let m = mid('sueca', { pts: [40, 30, 20, 30], won: [3, 2, 2, 3] }); let r = m.finish(); assert.ok(r.tie); assert.deepEqual(m.scores, [0, 0, 0, 0]); m.deal(); Object.assign(m.s, { pts: [40, 30, 25, 25], won: [3, 2, 2, 3] }); m.finish(); assert.deepEqual(m.scores, [2, 0, 2, 0]);
  m.deal(); Object.assign(m.s, { pts: [40, 30, 25, 25], won: [3, 2, 2, 3] }); m.finish(); assert.equal(m.scores[0], 3);
  m = mid('sueca', { pts: [0, 60, 0, 60], won: [0, 5, 0, 5] }); r = m.finish(); assert.deepEqual(r.winners, [1, 3]); assert.ok(r.all);
});
test('Hearts: opening, first trick, breaking hearts', () => {
  const s = newHand(hands('2c Ah 5d', 'Ac 3h 6d', 'Qs 4h 7d', '5c 6h 8d'), 0, { broken: false }); assert.deepEqual(legal(copas, s), [c('2c')]); play(copas, s, c('2c')); play(copas, s, c('Ac'));
  assert.deepEqual(legal(copas, s), [c('7d')]); play(copas, s, c('7d')); play(copas, s, c('5c')); assert.equal(s.turn, 1); assert.deepEqual(legal(copas, s), [c('6d')]); s.broken = true; assert.equal(legal(copas, s).length, 2);
});
test('Hearts: pass left, right, across, keep; moon; end', () => {
  const m = new Match('copas', { dealer: 0, len: 4 }); const dirs = []; for (let i = 0; i < 4; i++) { m.deal(); dirs.push(m.pass); assert.equal(m.stage, m.pass ? 'pass' : 'play'); } assert.deepEqual(dirs, [3, 1, 2, 0]);
  m.hand = 0; m.deal(); const three = m.s.hands[0].slice(0, 3); assert.ok(!m.give(0, [three[0], three[0], three[1]])); assert.ok(!m.give(0, m.s.hands[1].slice(0, 3))); for (let p = 0; p < 4; p++) assert.ok(m.give(p, m.s.hands[p].slice(0, 3))); m.exchange();
  assert.ok(three.every((id) => m.s.hands[3].includes(id))); assert.ok(m.s.hands.every((h) => h.length === 13)); assert.deepEqual(m.options(m.s.turn), [c('2c')]);
  m.s.pts = [26, 0, 0, 0]; assert.equal(m.finish().winners, null); assert.deepEqual(m.scores, [0, 26, 26, 26]); m.hand = 4; m.scores = [40, 45, 10, 10]; m.s.pts = [5, 5, 8, 8]; assert.deepEqual(m.finish().winners, [2, 3]); m.scores = [40, 45, 10, 10]; m.s.pts = [5, 5, 7, 9]; assert.deepEqual(m.finish().winners, [2]); assert.equal(new Match('copas', { len: 10 }).len, 10);
});
test('King: what each hand costs', () => {
  const go = (kind, t, n = 0, extra = {}) => { const s = newHand(t.split(' ').map((x) => [c(x)]), 0, { kind, n, size: 13, ...extra }); return run(king, s, t).pts; };
  assert.equal(go('vazas', 'Ac 3c 4c 5c'), -20); assert.equal(go('copas', 'Ah 3h 4c 5h'), -60); assert.equal(go('homens', 'Kc Jc Qc 5c'), -60); assert.equal(go('damas', 'Kc Qc Qd 5c'), -100); assert.equal(go('rei', 'Ac 3c Kh 5c'), -160);
  assert.equal(go('ultimas', 'Ac 3c 4c 5c', 10), 0); assert.equal(go('ultimas', 'Ac 3c 4c 5c', 11), -90); assert.equal(go('ultimas', 'Ac 3c 4c 5c', 12), -90); assert.equal(go('festa', 'Ac 3c 4c 5c', 0, { trump: 1 }), 25); assert.equal(go('nulos', 'Ac 3c 4c 5c'), -75);
});
test('King: hearts may not be led, the king of hearts goes at once', () => {
  let s = newHand(hands('Ah 2d', 'Kh 3s', '4h 4d', '5h 5d'), 0, { kind: 'rei' }); assert.deepEqual(legal(king, s), [c('2d')]); play(king, s, c('2d')); assert.deepEqual(legal(king, s), [c('Kh')]); run(king, s, 'Kh 4d 5d'); assert.ok(s.over);
  s = newHand(hands('Ah 2d', 'Kh 3s', '4h 4d', '5h 5d'), 0, { kind: 'vazas' }); assert.equal(legal(king, s).length, 2);
});
test('whole matches: all cards played by the rules, sums right, no computer sees hidden cards', () => {
  for (const id of ['sueca', 'copas', 'king']) for (let k = 0; k < 3; k++) {
    const m = new Match(id, {}); let r = null; let guard = 0; const owners = [];
    while (!r?.winners) {
      assert.ok(++guard < 200); m.deal(); if (m.stage === 'pass') { for (let p = 0; p < 4; p++) assert.ok(m.give(p, ai.give(m, p))); m.exchange(); } if (m.owner >= 0) { owners.push(m.owner); assert.equal(m.options(m.owner).length, 0); } while (m.speaker >= 0) { const p = m.speaker; if (m.stage === 'bid') assert.ok(m.bid(p, ai.bid(m, p, 'bold'))); else if (m.stage === 'answer') assert.ok(m.answer(p, ai.answer(m, p, 'bold'))); else assert.ok(m.choose(p, ai.contract(m, p, 'bold'))); }
      while (!m.s.over) { const p = m.s.turn; const h = ai.imagine(m, p, Math.random); assert.deepEqual(h.map((x) => x.length), m.s.hands.map((x) => x.length)); assert.equal(new Set([...h.flat(), ...m.gone]).size, m.R.deck.length); assert.ok(m.play(p, guard === 1 ? ai.pick(m, p, 'bold') : ai.quick(m.R, m.s))); }
      if (id === 'sueca') assert.equal(sum(m.s.pts), 120); if (id === 'copas') assert.equal(sum(m.s.pts), 26); r = m.finish();
    }
    if (id === 'king') { assert.equal(m.hand, 10); assert.equal(sum(m.scores), 0); assert.equal(new Set(owners).size, 4); }
  }
});
test('King and Hearts run to the left; the dealer of a King hand plays first', () => {
  const s = newHand(['Kc', 'Ac', '2c', '3c'].map((x) => [c(x)]), 0, { kind: 'vazas' }, LEFT); play(king, s, c('Kc')); assert.equal(s.turn, 3); run(king, s, '3c 2c'); assert.equal(play(king, s, c('Ac')).w, 1);
  const m = new Match('king', { dealer: 2 }); m.deal(); assert.equal(m.s.turn, 2); m.deal(); assert.equal(m.s.turn, 1);
});
const auction = () => { const m = new Match('king', { dealer: 3 }); for (let i = 0; i < 7; i++) m.deal(); assert.equal(m.owner, 1); return m; }; const L = (x) => ['1+', '2+', '3+', '1-', '4+', '5+', '6+', '2-', '7+', '8+'].indexOf(x);
test('King: bidding starts on the owner’s left, goes up, and the first in line may equal', () => {
  const m = auction(); assert.equal(m.speaker, 0); assert.ok(!m.bid(3, 0)); assert.ok(m.bid(0, L('3+'))); assert.ok(!m.bid(3, L('3+'))); assert.ok(!m.bid(3, L('2+'))); assert.ok(m.bid(3, L('1-'))); assert.ok(m.bid(2, null)); assert.equal(m.speaker, 0); assert.ok(m.bid(0, L('1-'))); assert.equal(m.speaker, 3); assert.ok(m.bid(3, null));
  assert.equal(m.stage, 'answer'); assert.ok(m.answer(1, false)); assert.equal(m.speaker, 0); assert.ok(!m.bid(0, L('1-'))); assert.ok(m.bid(0, L('4+'))); assert.ok(m.answer(1, true)); assert.equal(m.chooser, 0); assert.ok(!m.choose(0, 'nulos')); assert.ok(!m.choose(1, '0')); assert.ok(m.choose(0, 'sem')); assert.equal(m.s.turn, 1);
  m.s.pts = [50, 150, 75, 50]; assert.deepEqual(m.finish().gain, [-50, 250, 75, 50]);
});
test('King: a negative bid needs no trumps; eight cannot be refused; refusing for good leaves the owner to choose', () => {
  let m = auction(); m.bid(0, null); m.bid(3, L('2-')); m.bid(2, null); m.answer(1, true); assert.equal(m.stage, 'play'); assert.equal(m.s.kind, 'nulos'); m.s.pts = [100, 25, 25, 175]; assert.deepEqual(m.finish().gain, [100, 175, 25, 25]);
  m = auction(); m.bid(0, L('8+')); assert.equal(m.speaker, 3); m.bid(3, null); m.bid(2, null); assert.equal(m.stage, 'choose'); assert.equal(m.chooser, 0);
  m = auction(); m.bid(0, L('5+')); m.bid(3, null); m.bid(2, null); m.answer(1, false); m.bid(0, null); assert.equal(m.chooser, 1); assert.equal(m.sale, null); assert.ok(!m.choose(1, 'fechar')); assert.ok(m.choose(1, 'nulos'));
  m = auction(); for (const p of [0, 3, 2]) m.bid(p, null); assert.ok(m.choose(1, 'fechar')); assert.ok(m.s.over); assert.deepEqual(m.finish().gain, [75, 100, 75, 75]);
});
