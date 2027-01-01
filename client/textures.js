// Everything printed is drawn here: the pack, its back, the table.
import { suitOf, rankOf, NAMES, J, Q, K } from '../shared/cards.js';
export const PLAYER_COLORS = ['#FFCF33', '#FF6A5A', '#35CF91', '#AE93FF']; export const TEAM_COLORS = ['#FFCF33', '#35B8E0', '#FFCF33', '#35B8E0'];
export const RED = '#CF2140'; export const INK = '#17142B'; export const CREAM = '#FFF6E4'; const GOLD = '#F2A516';
export const suitColor = (s) => (s === 1 || s === 3 ? RED : INK);
// On a 24 x 24 grid: clubs, diamonds, spades, hearts.
export const SHAPES = [
  'M12 2a4.700 4.700 0 0 0-4.300 6.600A4.800 4.800 0 1 0 11 16.300c-.200 2.300-1 4-2.600 5.700h7.200c-1.600-1.700-2.400-3.400-2.600-5.700a4.800 4.800 0 1 0 3.300-7.700A4.700 4.700 0 0 0 12 2z',
  'M12 1.500c2 3.800 4.700 7.200 8 10.500-3.300 3.300-6 6.700-8 10.500-2-3.800-4.700-7.200-8-10.500 3.300-3.300 6-6.700 8-10.500z',
  'M12 1.500C10.500 5.500 3 9 3 14a4.500 4.500 0 0 0 8 2.800c-.200 2.100-1 3.700-2.500 5.200h7c-1.500-1.500-2.300-3.100-2.500-5.200a4.500 4.500 0 0 0 8-2.800c0-5-7.500-8.500-9-12.500z',
  'M12 22C10 18 2.500 13.500 2.500 7.700A4.900 4.900 0 0 1 12 5.800a4.900 4.900 0 0 1 9.500 1.900C21.500 13.500 14 18 12 22z',
];
const PATHS = SHAPES.map((d) => new Path2D(d));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const COLS = 9; export const ROWS = 6; export const BACK = 53; // 52 faces, one spare cell, the back
const W = 240; const H = 336;
function pip(c, s, x, y, size, turned) { c.save(); c.translate(x, y); if (turned) c.rotate(Math.PI); c.scale(size / 24, size / 24); c.translate(-12, -12); c.fill(PATHS[s]); c.restore(); }
// Where the pips go, as on any pack: columns 0 to 2, rows 0 to 1.
const L = [0, 1 / 3, 2 / 3, 1]; const SPOTS = {
  2: [[1, 0], [1, 1]], 3: [[1, 0], [1, 0.5], [1, 1]], 4: [[0, 0], [2, 0], [0, 1], [2, 1]], 5: [[0, 0], [2, 0], [1, 0.5], [0, 1], [2, 1]], 6: [[0, 0], [2, 0], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  7: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [0, 1], [2, 1]], 8: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [1, 0.75], [0, 1], [2, 1]],
  9: [...L.flatMap((y) => [[0, y], [2, y]]), [1, 0.5]], 10: [...L.flatMap((y) => [[0, y], [2, y]]), [1, 1 / 6], [1, 5 / 6]],
};
const poly = (c, l, fill) => { c.fillStyle = fill; c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
// A court card is one half drawn twice: plain shapes, like the people round the table.
function court(c, s, r, bare) {
  const main = suitColor(s); const skin = '#E3B283'; const hair = r === J ? '#B5642A' : r === Q ? '#3A2418' : '#8C8799';
  const w = 142; const top = 52; const mid = H / 2; const x = W / 2;
  c.save(); c.beginPath(); c.rect(x - w / 2, top, w, mid - top); c.clip(); c.fillStyle = '#F4E3C2'; c.fillRect(0, 0, W, H);
  // Robe, with the collar and the sash that crosses to the other half.
  poly(c, [[x - 71, mid], [x - 62, 128], [x - 24, 112], [x + 24, 112], [x + 62, 128], [x + 71, mid]], main); poly(c, [[x - 26, 110], [x, 152], [x + 26, 110]], CREAM); poly(c, [[x - 14, 112], [x, 136], [x + 14, 112]], skin);
  poly(c, [[x - 71, mid], [x - 71, mid - 20], [x + 71, mid - 2], [x + 71, mid]], GOLD); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) disc(c, x + k * (40 + i * 3), 134 + i * 8, 2.6, GOLD);
  if (r === Q) { c.fillStyle = hair; c.beginPath(); c.roundRect(x - 34, 66, 68, 60, 24); c.fill(); }
  if (r === K) { c.fillStyle = hair; c.beginPath(); c.roundRect(x - 28, 84, 56, 48, 22); c.fill(); }
  if (r === J) { c.fillStyle = hair; c.beginPath(); c.roundRect(x - 30, 72, 60, 38, 14); c.fill(); }
  c.fillStyle = skin; c.beginPath(); c.ellipse(x, 91, 23, 26, 0, 0, 7); c.fill();
  if (r === K) { c.fillStyle = hair; c.beginPath(); c.moveTo(x - 23, 94); c.quadraticCurveTo(x, 104, x + 23, 94); c.quadraticCurveTo(x + 18, 126, x, 130); c.quadraticCurveTo(x - 18, 126, x - 23, 94); c.fill(); disc(c, x, 107, 4, '#A33B32'); } else { c.fillStyle = '#B3392F'; c.beginPath(); c.ellipse(x, 105, 6, 2.6, 0, 0, 7); c.fill(); }
  for (const k of [-9, 9]) disc(c, x + k, 88, 2.8, INK);
  if (r === K) { poly(c, [[x - 28, 74], [x - 32, 50], [x - 15, 63], [x, 44], [x + 15, 63], [x + 32, 50], [x + 28, 74]], GOLD); disc(c, x, 67, 4, main); }
  if (r === Q) { poly(c, [[x - 27, 74], [x - 22, 60], [x - 11, 68], [x, 54], [x + 11, 68], [x + 22, 60], [x + 27, 74]], GOLD); for (const k of [-22, 0, 22]) disc(c, x + k, k ? 60 : 55, 4, CREAM); }
  if (r === J) { poly(c, [[x - 33, 75], [x - 26, 57], [x + 28, 55], [x + 35, 75]], main); poly(c, [[x - 34, 76], [x - 34, 70], [x + 36, 70], [x + 36, 76]], GOLD); c.strokeStyle = GOLD; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 22, 70); c.quadraticCurveTo(x + 42, 60, x + 52, 74); c.stroke(); }
  c.restore(); if (!bare) { c.fillStyle = main; pip(c, s, x - 51, top + 23, 32); }
}
// The pack for small screens: an index twice the size and, in place of the pips, one large suit.
function drawLarge(c, id) {
  const s = suitOf(id); const r = rankOf(id); const col = suitColor(s); const name = NAMES[r]; const paper = '#FFFBF2'; c.fillStyle = paper; c.fillRect(0, 0, W, H); const turn = (fn) => { for (const t of [0, 1]) { c.save(); if (t) { c.translate(W, H); c.rotate(Math.PI); } fn(); c.restore(); } };
  if (r >= J && r <= K) { turn(() => court(c, s, r, true)); c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(W / 2 - 71, 52, 142, H - 104); turn(() => { c.fillStyle = paper; c.fillRect(0, 0, 76, 142); }); }
  else { c.fillStyle = col; pip(c, s, W / 2 + 12, H / 2, 128); }
  turn(() => { c.fillStyle = col; c.font = '800 86px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.save(); c.translate(39, 70); if (name === '10') c.scale(0.84, 1); c.fillText(name, 0, 0); c.restore(); pip(c, s, 39, 107, 62); });
}
function drawFace(c, id) {
  const s = suitOf(id); const r = rankOf(id); const col = suitColor(s); c.fillStyle = '#FFFBF2'; c.fillRect(0, 0, W, H); const name = NAMES[r];
  if (r >= J && r <= K) { for (const t of [0, 1]) { c.save(); if (t) { c.translate(W, H); c.rotate(Math.PI); } court(c, s, r); c.restore(); } c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(W / 2 - 71, 52, 142, H - 104); }
  else if (r === 12) { c.fillStyle = col; pip(c, s, W / 2, H / 2, s === 2 ? 156 : 122); if (s === 2) { c.fillStyle = CREAM; pip(c, s, W / 2, H / 2 + 2, 58); } }
  else { c.fillStyle = col; for (const [px, py] of SPOTS[r + 2]) pip(c, s, W / 2 + (px - 1) * 45, 74 + py * (H - 148), 46, py > 0.5); }
  for (const t of [0, 1]) { c.save(); if (t) { c.translate(W, H); c.rotate(Math.PI); } c.fillStyle = col; c.font = '800 60px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; if (name === '10') { c.translate(27, 0); c.scale(0.8, 1); c.fillText(name, 0, 53); c.scale(1.25, 1); c.translate(-27, 0); } else c.fillText(name, 27, 53); pip(c, s, 27, 78, 34); c.restore(); }
}
function drawBack(c) {
  c.fillStyle = CREAM; c.fillRect(0, 0, W, H); c.save(); c.beginPath(); c.roundRect(13, 13, W - 26, H - 26, 14); c.clip(); c.fillStyle = '#1F3F8F'; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,246,228,.32)'; c.lineWidth = 3; for (let k = -H; k < W + H; k += 26) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + H, H); c.moveTo(k, H); c.lineTo(k + H, 0); c.stroke(); }
  poly(c, [[W / 2, H / 2 - 92], [W / 2 + 74, H / 2], [W / 2, H / 2 + 92], [W / 2 - 74, H / 2]], CREAM); [[0, -40], [34, 0], [0, 40], [-34, 0]].forEach(([x, y], i) => { c.fillStyle = suitColor(i); pip(c, i, W / 2 + x, H / 2 + y, 38); }); c.restore();
}
export function drawSheet(large = false) {
  const cv = canvas(COLS * W, ROWS * H); const c = cv.getContext('2d');
  const cell = (n, fn) => { c.save(); c.translate((n % COLS) * W, Math.floor(n / COLS) * H); c.beginPath(); c.rect(0, 0, W, H); c.clip(); fn(); c.restore(); };
  for (let id = 0; id < 52; id++) cell(id, () => (large ? drawLarge : drawFace)(c, id)); cell(BACK, () => drawBack(c)); return cv;
}
export function drawWood(size) {
  const cv = canvas(size, size); const c = cv.getContext('2d');
  c.fillStyle = '#6B4128'; c.fillRect(0, 0, size, size);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const planks = 6; const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    c.fillStyle = `rgba(${rnd() < 0.5 ? '40,18,6' : '190,125,75'},${0.05 + rnd() * 0.1})`; c.fillRect(0, p * ph, size, ph);
    for (let k = 0; k < 60; k++) {
      const y = p * ph + rnd() * ph; const amp = rnd() * 5; const f = 0.004 + rnd() * 0.006;
      c.strokeStyle = `rgba(35,14,4,${0.04 + rnd() * 0.13})`; c.lineWidth = 0.6 + rnd() * 1.800;
      c.beginPath(); for (let x = 0; x <= size; x += 16) c.lineTo(x, Math.min((p + 1) * ph, Math.max(p * ph, y + Math.sin(x * f + k) * amp))); c.stroke();
    }
    c.fillStyle = 'rgba(20,8,2,.55)'; c.fillRect(0, p * ph, size, 2);
  }
  return cv;
}
