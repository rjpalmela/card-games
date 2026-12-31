// Balance and strength: node tools/sim.js [matches]
import { Match, GAMES } from '../shared/match.js'; import { LEVELS } from '../shared/king.js'; import * as ai from '../shared/ai.js';
const bids = {}; const kinds = {}; let sold = 0; const N = Number(process.argv[2] ?? 20);
for (const id of Object.keys(GAMES)) {
  // Seats 0 and 2 think; 1 and 3 play the quick card.
  let think = 0; let hands = 0; let worst = 0; let spent = 0; let moves = 0; const quick = (p) => p & 1;
  for (let k = 0; k < N; k++) {
    const m = new Match(id, { len: GAMES[id].lens[0] }); let r = null;
    while (!r?.winners) {
      m.deal(); if (m.stage === 'pass') { for (let p = 0; p < 4; p++) m.give(p, ai.give(m, p)); m.exchange(); }
      while (m.speaker >= 0) { const p = m.speaker; if (m.stage === 'bid') { const x = quick(p) ? null : ai.bid(m, p); if (x !== null) bids[LEVELS[x]] = (bids[LEVELS[x]] ?? 0) + 1; m.bid(p, x); } else if (m.stage === 'answer') m.answer(p, !quick(p) && ai.answer(m, p)); else m.choose(p, quick(p) ? String(Math.floor(Math.random() * 4)) : ai.contract(m, p)); } if (m.sale) sold++; if (m.owner >= 0) kinds[m.s.kind] = (kinds[m.s.kind] ?? 0) + 1;
      while (!m.s.over) { const p = m.s.turn; const t = performance.now(); const c = quick(p) ? ai.quick(m.R, m.s) : ai.pick(m, p); const d = performance.now() - t; if (!quick(p)) { worst = Math.max(worst, d); spent += d; moves++; } m.play(p, c); }
      r = m.finish(); hands++;
    }
    think += r.winners.filter((p) => !quick(p)).length / r.winners.length;
  }
  console.log(`${id}: thinking seats win ${((think / N) * 100).toFixed(0)}%, ${(hands / N).toFixed(1)} hands a match, ${(spent / moves).toFixed(1)} ms a move, worst ${worst.toFixed(0)} ms`);
}
console.log('festas', kinds, 'sold', sold, 'bids', bids);
