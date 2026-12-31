// The computers. They see their own hand and what has been played, imagine the hidden cards
// several ways, play each idea out and keep the card that does best on average.
import { suitOf, rankOf, shuffle, HEARTS, SPADES, Q } from './cards.js'; import { legal, play, copy, power, best } from './trick.js';
import { worth } from './sueca.js'; import { king, UP, isDown, price } from './king.js';
export const KINDS = { bold: 40, careful: 120, dealer: 80 }; // how many layouts each one imagines
const low = (l, f) => l.reduce((a, b) => (f(b) < f(a) ? b : a)); const high = (l, f) => l.reduce((a, b) => (f(b) > f(a) ? b : a));

// A quick, sensible card: used to finish the imagined hands and by the table on the first screen.
export function quick(R, s, rng = Math.random) {
  const l = legal(R, s); if (l.length === 1) return l[0]; if (rng() < 0.04) return l[Math.floor(rng() * l.length)];
  const last = s.trick.length === 3; const r = R.rank;
  const cheap = (id) => r(id) + (suitOf(id) === s.trump ? 20 : 0);
  if (R.id === 'sueca') return pairs(R, s, l, last, cheap, rng);
  if (s.kind === 'festa') {
    if (!s.trick.length) return rng() < 0.6 ? high(l, (id) => r(id) + (suitOf(id) === s.trump ? 0.5 : 0)) : low(l, cheap);
    const top = power(R, s, s.trick[best(R, s)]); const w = l.filter((id) => power(R, s, id) > top); if (!w.length) return low(l, cheap); return last || suitOf(w[0]) === s.trump ? low(w, cheap) : high(w, r);
  }
  // Every other hand is about not winning tricks.
  const early = s.kind === 'ultimas' && s.n < 10; const bad = (id) => (R.bad?.(s, id) ?? 0) * 3 + r(id);
  if (!s.trick.length) return early ? high(l, (id) => r(id) + rng() * 3) : low(l, (id) => r(id) + rng() * 3);
  if (suitOf(l[0]) !== suitOf(s.trick[0])) return high(l, bad);
  const top = power(R, s, s.trick[best(R, s)]); const under = l.filter((id) => power(R, s, id) < top); if (early) return high(l, r);
  if (under.length) return high(under, bad); return last ? high(l, (id) => r(id) - (R.bad?.(s, id) ?? 0) * 3) : low(l, bad);
}
function pairs(R, s, l, last, cheap, rng) {
  const cost = (id) => worth(id) * 2 + cheap(id);
  if (!s.trick.length) { const aces = l.filter((id) => rankOf(id) === 12 && suitOf(id) !== s.trump); return aces.length && rng() < 0.8 ? aces[0] : low(l, cost); }
  const b = best(R, s); const top = power(R, s, s.trick[b]); const mate = s.trick.length - b === 2; const w = l.filter((id) => power(R, s, id) > top);
  const safe = last || top >= 107 || (top >= 9 && top < 100);
  if (mate && safe) { const plain = l.filter((id) => suitOf(id) !== s.trump); return high(plain.length ? plain : l, plain.length ? worth : (id) => -cheap(id)); }
  if (w.length) { const plain = w.filter((id) => suitOf(id) !== s.trump); if (last) return plain.length ? high(plain, worth) : low(w, cost); if (plain.length && R.rank(high(plain, R.rank)) === 9) return high(plain, R.rank); const pot = s.trick.reduce((n, id) => n + worth(id), 0); if (!plain.length && pot >= 4) return low(w, cost); }
  return low(l, cost);
}

// Hand out the unseen cards in a way that fits everything seen so far.
export function imagine(m, p, rng) {
  const { s } = m; const need = [0, 1, 2, 3].map((q) => (q === p ? 0 : s.hands[q].length)); const hands = [[], [], [], []]; hands[p] = s.hands[p].slice();
  const out = new Set([...hands[p], ...m.gone]); const known = { ...m.known }; if (m.passed?.[p] && m.pass) for (const id of m.passed[p]) known[id] = (p + m.pass) & 3;
  for (const [id, q] of Object.entries(known)) if (!out.has(+id) && q !== p && need[q] > 0) { hands[q].push(+id); need[q]--; out.add(+id); }
  const rest = m.R.deck.filter((id) => !out.has(id));
  for (let tries = 0; tries < 12; tries++) {
    const strict = tries < 11; const left = [...need]; const h = hands.map((x) => x.slice()); let ok = true;
    const can = (id) => [0, 1, 2, 3].filter((q) => left[q] > 0 && !(strict && m.voids[q][suitOf(id)]));
    const free = [0, 1, 2, 3].map((c) => [0, 1, 2, 3].filter((q) => need[q] > 0 && !m.voids[q][c]).length);
    const order = shuffle(rest, rng).sort((a, b) => free[suitOf(a)] - free[suitOf(b)]);
    for (const id of order) { const c = can(id); if (!c.length) { ok = false; break; } let x = rng() * c.reduce((n, q) => n + left[q], 0); const q = c.find((k) => (x -= left[k]) < 0) ?? c[0]; h[q].push(id); left[q]--; }
    if (ok) return h;
  }
  return null;
}
function runOut(R, s, rng) { while (!s.over) play(R, s, quick(R, s, rng)); return s; }

export function pick(m, p, kind = 'dealer', rng = Math.random) {
  const l = m.options(p); if (l.length < 2) return l[0]; const total = l.map(() => 0); const n = KINDS[kind] ?? 60;
  for (let k = 0; k < n; k++) {
    const hands = imagine(m, p, rng); if (!hands) break;
    l.forEach((id, i) => { const s = copy({ ...m.s, hands }); play(m.R, s, id); total[i] += m.R.util(runOut(m.R, s, rng), p); });
  }
  let b = 0; total.forEach((x, i) => { if (x > total[b]) b = i; }); return l[b];
}
// King: what each kind of festa is worth to this hand, on average.
export function festa(m, p, kind = 'dealer', rng = Math.random) {
  const all = [...UP, 'nulos']; const total = all.map(() => 0); const n = Math.ceil((KINDS[kind] ?? 60) / 2);
  for (let k = 0; k < n; k++) { const hands = imagine(m, p, rng); all.forEach((c, i) => { const s = copy({ ...m.s, hands }); king.contract(s, c); total[i] += runOut(m.R, s, rng).pts[p]; }); }
  const w = Object.fromEntries(all.map((c, i) => [c, total[i] / n])); return { ...w, best: UP.reduce((a, b) => (w[b] > w[a] ? b : a)) };
}
const OTHERS = 60; // roughly what a festa brings when somebody else picks the trumps
export function contract(m, p, kind, rng) { const w = festa(m, p, kind, rng); const l = king.choices(m).filter((c) => c === w.best || c === 'nulos' || c === 'fechar'); const v = (c) => (c === 'fechar' ? 100 : w[c]); return l.reduce((a, b) => (v(b) > v(a) ? b : a)); }
export function bid(m, p, kind, rng) { const w = festa(m, p, kind, rng); const fair = (i) => (isDown(i) ? w.nulos : w[w.best]) - price(i) > OTHERS; return king.levels(m, p).find(fair) ?? null; }
export function answer(m, p, kind, rng) { const w = festa(m, p, kind, rng); const { i } = m.auction.top; const keep = Math.max(w[w.best], w.nulos, m.auction.high <= 2 ? 100 : 0); return price(i) + (isDown(i) ? w.nulos : OTHERS) > keep; }
// Hearts: the three cards to give away.
export function give(m, p) {
  const h = m.s.hands[p]; const count = [0, 1, 2, 3].map((c) => h.filter((id) => suitOf(id) === c).length); const lowSpades = h.filter((id) => suitOf(id) === SPADES && rankOf(id) < Q).length;
  const risk = (id) => { const c = suitOf(id); const r = rankOf(id); if (c === SPADES) return r >= Q ? (lowSpades >= 4 ? 2 : r === Q ? 30 : 24) : 0; return r + (c === HEARTS ? 4 : 0) + (count[c] <= 3 ? 5 - count[c] : 0) * (r > 4 ? 1.5 : 0.3); };
  return [...h].sort((a, b) => risk(b) - risk(a)).slice(0, 3);
}
