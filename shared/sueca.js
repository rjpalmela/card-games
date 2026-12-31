// Sueca: two pairs, forty cards, 120 points. Seats 0 and 2 play against 1 and 3.
import { SHORT, rankOf, shuffle, A, K, J, Q, SEVEN } from './cards.js'; import { newHand, next, RIGHT } from './trick.js';
const ORDER = [0, 1, 2, 3, 4, Q, J, K, SEVEN, A]; const RANK = Array.from({ length: 13 }, (_, r) => ORDER.indexOf(r));
export const VALUE = Array(13).fill(0); VALUE[A] = 11; VALUE[SEVEN] = 10; VALUE[K] = 4; VALUE[J] = 3; VALUE[Q] = 2;
export const worth = (id) => VALUE[rankOf(id)];
// Games won by a pair: more than 60 is one, from 91 two, every trick four.
export const gamesFor = (points, tricks) => (tricks === 10 ? 4 : points > 90 ? 2 : points > 60 ? 1 : 0);
export const sueca = {
  id: 'sueca', dir: RIGHT, pairs: true, lens: [4], deck: SHORT, take: true,
  rank: (id) => RANK[rankOf(id)], points: (s, ids) => ids.reduce((n, id) => n + worth(id), 0),
  util(s, p) { const q = (p + 2) & 3; const mine = s.pts[p] + s.pts[q]; const t = s.won[p] + s.won[q]; return (mine - 60) / 60 + gamesFor(mine, t) - gamesFor(120 - mine, 10 - t); },
  deal(m) {
    // The dealer's last card is shown: its suit is trumps and it belongs to the dealer.
    const d = shuffle(SHORT, m.rng); const hands = [[], [], [], []]; for (let k = 1; k <= 4; k++) hands[(m.dealer + k) & 3] = d.slice((k - 1) * 10, k * 10);
    const shown = d[39]; m.shown = shown; m.known = { [shown]: m.dealer }; m.s = newHand(hands, next(m.dealer, RIGHT), RIGHT, { trump: Math.floor(shown / 13) }); m.stage = 'play';
  },
  finish(m) {
    const { s } = m; const pts = [s.pts[0] + s.pts[2], s.pts[1] + s.pts[3]]; const won = [s.won[0] + s.won[2], s.won[1] + s.won[3]];
    const games = pts.map((n, i) => gamesFor(n, won[i])); const tie = pts[0] === 60 && won[0] < 10 && won[1] < 10; const all = won.findIndex((n) => n === 10);
    // After 60-60 nobody scores and the next hand is worth one game more.
    const gain = games.map((g) => (g ? (g === 4 ? 4 : g + m.extra) : 0)); m.extra = tie ? m.extra + 1 : 0;
    m.scores = m.scores.map((x, i) => (gain[i & 1] === 4 && all === (i & 1) ? Math.max(4, x + 4) : x + gain[i & 1]));
    const w = [0, 1].filter((i) => m.scores[i] >= m.len); return { gain: [0, 1, 2, 3].map((i) => gain[i & 1]), points: [0, 1, 2, 3].map((i) => pts[i & 1]), tie, all: all >= 0, winners: w.length ? [w[0], w[0] + 2] : null };
  },
};
