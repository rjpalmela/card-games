// King: six hands to lose, then four "festas" to win. The ten hands add up to zero.
import { FULL, HEARTS, KING_OF_HEARTS, suitOf, rankOf, shuffle, J, Q, K } from './cards.js'; import { newHand, next, LEFT } from './trick.js';
export const HANDS = ['vazas', 'copas', 'homens', 'damas', 'rei', 'ultimas', 'festa', 'festa', 'festa', 'festa'];
export const UP = ['0', '1', '2', '3', 'sem']; // a trump suit or no trumps
// Bids from low to high: tricks offered for a positive (+) or a negative (-) hand. One negative trick is worth three positive ones.
export const LEVELS = ['1+', '2+', '3+', '1-', '4+', '5+', '6+', '2-', '7+', '8+']; const TOP = LEVELS.length - 1;
export const isDown = (i) => LEVELS[i][1] === '-'; export const price = (i) => Number(LEVELS[i][0]) * (isDown(i) ? 75 : 25);
const man = (id) => rankOf(id) === K || rankOf(id) === J; const sum = (l) => l.reduce((a, b) => a + b, 0);
const TOTAL = { copas: -260, homens: -240, damas: -200, rei: -160 };
const COST = { copas: (id) => (suitOf(id) === HEARTS ? 20 : 0), homens: (id) => (man(id) ? 30 : 0), damas: (id) => (rankOf(id) === Q ? 50 : 0), rei: (id) => (id === KING_OF_HEARTS ? 160 : 0) };
export const king = {
  id: 'king', dir: LEFT, lens: [10], deck: FULL,
  rank: rankOf, bad: (s, id) => COST[s.kind]?.(id) ?? 0,
  points(s, ids) { const f = COST[s.kind]; if (f) return -sum(ids.map(f)); return s.kind === 'vazas' ? -20 : s.kind === 'ultimas' ? (s.n >= 11 ? -90 : 0) : s.kind === 'nulos' ? -75 : 25; },
  // Hearts may not be led in "copas" and "rei de copas" while another suit is held.
  lead(s, h) { if (s.kind !== 'copas' && s.kind !== 'rei') return h; const l = h.filter((id) => suitOf(id) !== HEARTS); return l.length ? l : h; },
  // The king of hearts has to go at the first chance.
  discard: (s, h) => (s.kind === 'rei' && h.includes(KING_OF_HEARTS) ? [KING_OF_HEARTS] : h),
  done: (s) => s.kind in TOTAL && sum(s.pts) === TOTAL[s.kind],
  util: (s, p) => s.pts[p] / 100,
  // The dealer plays first and, in the last four hands, owns the festa.
  deal(m) {
    const d = shuffle(FULL, m.rng); const kind = HANDS[m.hand - 1]; const festa = kind === 'festa'; m.owner = festa ? m.dealer : -1;
    m.s = newHand([0, 1, 2, 3].map((i) => d.slice(i * 13, i * 13 + 13)), m.dealer, LEFT, { kind }); m.stage = festa ? 'bid' : 'play';
    if (festa) m.auction = { bids: [null, null, null, null], out: [0, 1, 2, 3].map((p) => p === m.owner), turn: next(m.owner, LEFT), top: null, high: -1 };
  },
  // Each bid must beat the last one. Whoever sits closer to the owner's left may also equal it.
  levels(m, p) { const { top } = m.auction; const at = (q) => (m.owner - q) & 3; const from = !top ? 0 : top.p !== p && at(p) < at(top.p) ? top.i : top.i + 1; return LEVELS.map((_, i) => i).filter((i) => i >= from); },
  bid(m, p, i) {
    const a = m.auction; if (i === null) { a.out[p] = true; if (a.top?.p === p) a.top = null; } else { if (!king.levels(m, p).includes(i)) return false; a.bids[p] = i; a.top = { p, i }; a.high = Math.max(a.high, i); }
    let q = p; for (let k = 0; k < 4; k++) { q = next(q, LEFT); if (!a.out[q] && a.top?.p !== q) { a.turn = q; return true; } }
    if (!a.top) { m.stage = 'choose'; m.chooser = m.owner; } else if (a.top.i === TOP) king.answer(m, true); else m.stage = 'answer';
    return true;
  },
  // Turned down, the bidder may still offer more. Eight tricks cannot be refused.
  answer(m, yes) {
    const { top } = m.auction; if (!yes) { m.auction.turn = top.p; m.stage = 'bid'; return true; }
    m.sale = { p: top.p, i: top.i }; if (isDown(top.i)) { king.contract(m.s, 'nulos'); m.stage = 'play'; } else { m.chooser = top.p; m.stage = 'choose'; } return true;
  },
  // The owner may call the hand off when nobody offered more than three positive tricks.
  choices: (m) => (m.sale ? UP : [...UP, 'nulos', ...(m.auction.high <= 2 ? ['fechar'] : [])]),
  choose(m, c) {
    if (!king.choices(m).includes(c)) return false; m.stage = 'play';
    if (c === 'fechar') { const { s } = m; s.kind = 'fechada'; s.won = [0, 1, 2, 3].map((p) => (p === m.owner ? 4 : 3)); s.pts = s.won.map((n) => n * 25); s.over = true; } else king.contract(m.s, c); return true;
  },
  contract(s, c) { if (c === 'nulos') { s.kind = 'nulos'; s.pts = [325, 325, 325, 325]; } else { s.kind = 'festa'; s.trump = c === 'sem' ? -1 : Number(c); } },
  finish(m) {
    const gain = [...m.s.pts]; if (m.sale) { const n = price(m.sale.i); gain[m.sale.p] -= n; gain[m.owner] += n; } m.scores = m.scores.map((x, i) => x + gain[i]); const top = Math.max(...m.scores);
    return { gain, points: [...m.s.pts], kind: m.s.kind, winners: m.hand >= HANDS.length ? [0, 1, 2, 3].filter((i) => m.scores[i] === top) : null };
  },
};
