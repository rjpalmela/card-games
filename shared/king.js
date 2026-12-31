// King: six hands to lose, then four "festas" to win. The ten hands add up to zero.
import { FULL, HEARTS, KING_OF_HEARTS, suitOf, rankOf, shuffle, J, Q, K } from './cards.js'; import { newHand } from './trick.js';
export const HANDS = ['vazas', 'copas', 'homens', 'damas', 'rei', 'ultimas', 'festa', 'festa', 'festa', 'festa'];
export const CHOICES = ['0', '1', '2', '3', 'sem', 'nulos']; // a trump suit, no trumps, or nulos
const man = (id) => rankOf(id) === K || rankOf(id) === J; const sum = (l) => l.reduce((a, b) => a + b, 0);
const TOTAL = { copas: -260, homens: -240, damas: -200, rei: -160 };
const COST = { copas: (id) => (suitOf(id) === HEARTS ? 20 : 0), homens: (id) => (man(id) ? 30 : 0), damas: (id) => (rankOf(id) === Q ? 50 : 0), rei: (id) => (id === KING_OF_HEARTS ? 160 : 0) };
export const king = {
  id: 'king', lens: [10], deck: FULL,
  rank: rankOf, bad: (s, id) => COST[s.kind]?.(id) ?? 0,
  points(s, ids) { const f = COST[s.kind]; if (f) return -sum(ids.map(f)); return s.kind === 'vazas' ? -20 : s.kind === 'ultimas' ? (s.n >= 11 ? -90 : 0) : s.kind === 'nulos' ? -75 : 25; },
  // Hearts may not be led in "copas" and "rei de copas" while another suit is held.
  lead(s, h) { if (s.kind !== 'copas' && s.kind !== 'rei') return h; const l = h.filter((id) => suitOf(id) !== HEARTS); return l.length ? l : h; },
  // The king of hearts has to go at the first chance.
  discard: (s, h) => (s.kind === 'rei' && h.includes(KING_OF_HEARTS) ? [KING_OF_HEARTS] : h),
  done: (s) => s.kind in TOTAL && sum(s.pts) === TOTAL[s.kind],
  util: (s, p) => s.pts[p] / 100,
  deal(m) {
    const d = shuffle(FULL, m.rng); const kind = HANDS[m.hand - 1]; const first = (m.dealer + 1) & 3; m.owner = kind === 'festa' ? first : -1;
    m.s = newHand([0, 1, 2, 3].map((i) => d.slice(i * 13, i * 13 + 13)), first, { kind }); m.stage = kind === 'festa' ? 'choose' : 'play';
  },
  choose(m, c) { if (!CHOICES.includes(c)) return false; king.contract(m.s, c); m.stage = 'play'; return true; },
  contract(s, c) { if (c === 'nulos') { s.kind = 'nulos'; s.pts = [325, 325, 325, 325]; } else { s.kind = 'festa'; s.trump = c === 'sem' ? -1 : Number(c); } },
  finish(m) {
    const gain = [...m.s.pts]; m.scores = m.scores.map((x, i) => x + gain[i]); const top = Math.max(...m.scores);
    return { gain, points: gain, kind: m.s.kind, winners: m.hand >= HANDS.length ? [0, 1, 2, 3].filter((i) => m.scores[i] === top) : null };
  },
};
