// Hearts: everyone alone, fewest points wins.
import { FULL, HEARTS, QUEEN_OF_SPADES, TWO_OF_CLUBS, suitOf, rankOf, shuffle } from './cards.js'; import { newHand } from './trick.js';
export const penalty = (id) => (suitOf(id) === HEARTS ? 1 : id === QUEEN_OF_SPADES ? 13 : 0);
const sum = (l) => l.reduce((a, b) => a + b, 0); const PASS = [3, 1, 2, 0]; // left, right, across, keep
export const copas = {
  id: 'copas', lens: [50, 100], deck: FULL, low: true,
  rank: rankOf, points: (s, ids) => ids.reduce((n, id) => n + penalty(id), 0), bad: (s, id) => penalty(id),
  lead(s, h) { if (s.n === 0 && h.includes(TWO_OF_CLUBS)) return [TWO_OF_CLUBS]; if (s.broken) return h; const l = h.filter((id) => suitOf(id) !== HEARTS); return l.length ? l : h; },
  // No points in the first trick, unless there is nothing else.
  discard(s, h) { if (s.n) return h; const l = h.filter((id) => !penalty(id)); return l.length ? l : h; },
  seen(s, id) { if (suitOf(id) === HEARTS) s.broken = true; },
  done: (s) => sum(s.pts) === 26,
  util(s, p) { const moon = s.pts.indexOf(26); if (moon >= 0) return moon === p ? 26 : -26; return -s.pts[p]; },
  deal(m) {
    const d = shuffle(FULL, m.rng); const hands = [0, 1, 2, 3].map((i) => d.slice(i * 13, i * 13 + 13)); m.pass = PASS[(m.hand - 1) % 4]; m.passed = [null, null, null, null];
    m.s = newHand(hands, 0, { broken: false }); m.stage = m.pass ? 'pass' : 'play'; if (!m.pass) copas.open(m);
  },
  open(m) { m.s.leader = m.s.turn = m.s.hands.findIndex((h) => h.includes(TWO_OF_CLUBS)); m.stage = 'play'; },
  exchange(m) { m.passed.forEach((l, p) => { const to = (p + m.pass) & 3; m.s.hands[p] = m.s.hands[p].filter((id) => !l.includes(id)); m.s.hands[to].push(...l); }); m.got = [0, 1, 2, 3].map((p) => m.passed[(p - m.pass) & 3]); copas.open(m); },
  finish(m) {
    const { pts } = m.s; const moon = pts.indexOf(26); const gain = moon >= 0 ? pts.map((_, i) => (i === moon ? 0 : 26)) : [...pts];
    m.scores = m.scores.map((x, i) => x + gain[i]); const low = Math.min(...m.scores); const w = [0, 1, 2, 3].filter((i) => m.scores[i] === low);
    return { gain, points: [...pts], moon, winners: Math.max(...m.scores) >= m.len && w.length === 1 ? w : null };
  },
};
