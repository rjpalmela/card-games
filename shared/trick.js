// What Sueca, Hearts and King have in common: one hand of tricks, played to the right (Sueca) or to the left.
// `s` is plain data, so the computers can copy it and try things out.
import { suitOf } from './cards.js';
export const RIGHT = 1; export const LEFT = 3; // seat p + 1 sits on the right of seat p
export const next = (p, dir) => (p + dir) & 3; export const seatOf = (s, i) => (s.leader + i * s.dir) & 3; // who played card i of the trick
export const newHand = (hands, leader, dir, extra = {}) => ({ hands, dir, leader, turn: leader, trick: [], n: 0, size: hands[0].length, pts: [0, 0, 0, 0], won: [0, 0, 0, 0], trump: -1, over: false, ...extra });
export const copy = (s) => ({ ...s, hands: s.hands.map((h) => h.slice()), trick: s.trick.slice(), pts: s.pts.slice(), won: s.won.slice() });
export function power(R, s, id) { const c = suitOf(id); const lead = s.trick.length ? suitOf(s.trick[0]) : c; return c === s.trump ? 100 + R.rank(id) : c === lead ? R.rank(id) : -1; }
// Position in the trick of the card that is winning so far.
export function best(R, s) { let b = 0; let top = -2; s.trick.forEach((id, i) => { const v = power(R, s, id); if (v > top) { top = v; b = i; } }); return b; }
// Follow suit if you can; each game adds its own limits.
export function legal(R, s, p = s.turn) {
  const h = s.hands[p];
  if (s.trick.length) { const lead = suitOf(s.trick[0]); const same = h.filter((id) => suitOf(id) === lead); if (same.length) return R.follow?.(s, same, h) ?? same; return R.discard?.(s, h) ?? h; }
  return R.lead?.(s, h) ?? h;
}
export function play(R, s, id) {
  const p = s.turn; s.hands[p].splice(s.hands[p].indexOf(id), 1); s.trick.push(id); R.seen?.(s, id);
  if (s.trick.length < 4) { s.turn = next(p, s.dir); return null; }
  const w = seatOf(s, best(R, s)); const pts = R.points(s, s.trick); const done = { w, ids: s.trick, leader: s.leader, pts };
  s.pts[w] += pts; s.won[w]++; s.n++; s.trick = []; s.leader = s.turn = w; s.over = s.n === s.size || !!R.done?.(s);
  return done;
}
