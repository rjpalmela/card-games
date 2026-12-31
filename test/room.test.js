import test from 'node:test'; import assert from 'node:assert/strict'; import { Room } from '../server/room.js'; import * as ai from '../shared/ai.js'; import { GAMES } from '../shared/match.js';
for (const k of Object.keys(ai.KINDS)) ai.KINDS[k] = 2; // think briefly: these tests are about the table
function setup(n = 1) {
  let t = 1000; const got = Array.from({ length: n }, () => []); const r = new Room('AAAAA', { now: () => t }); const at = [];
  for (let i = 0; i < n; i++) { const k = r.addHuman({ name: 'P' + i, token: 't' + i }); at.push(k); r.attach(k, (m) => got[i].push(JSON.parse(JSON.stringify(m)))); }
  return { r, got, at, run: (ms, each) => { for (const end = t + ms; t < end;) { t += 100; each?.(); r.tick(); } }, get t() { return t; } };
}
const act = (r, i) => { const { m } = r; if (r.phase === 'scores') r.handle(i, { t: 'ready' }); else if (r.phase === 'pass' && !m.passed[i]) r.handle(i, { t: 'give', ids: m.s.hands[i].slice(0, 3) }); else if (r.phase === 'bid') r.handle(i, { t: 'bid', i: m.speaker === i && !m.auction.top ? 1 : null }); else if (r.phase === 'answer') r.handle(i, { t: 'answer', yes: true }); else if (r.phase === 'choose') r.handle(i, { t: 'choose', c: 'sem' }); else if (r.phase === 'play' && m.options(i).length) r.handle(i, { t: 'play', id: m.options(i)[0] }); };
const state = (l) => l.filter((m) => m.t === 'state').at(-1);

for (const game of Object.keys(GAMES)) test(`${game}: one person plays a whole match, then picks another game`, () => {
  const x = setup(); x.r.handle(0, { t: 'opts', game }); x.r.handle(0, { t: 'start' }); assert.equal(x.r.phase, 'deal'); x.run(2e7, () => act(x.r, 0)); assert.equal(x.r.phase, 'over'); assert.ok(state(x.got[0]).result.winners.length);
  x.r.handle(0, { t: 'rematch' }); assert.equal(x.r.phase, 'lobby'); assert.deepEqual(x.r.seats.map(Boolean), [true, false, false, false]); x.r.handle(0, { t: 'opts', game: 'king' }); x.r.handle(0, { t: 'start' }); assert.equal(x.r.m.id, 'king');
});
test('two friends sit opposite; seats can be changed; only the host sets things', () => {
  const x = setup(2); assert.deepEqual(x.at, [0, 2]); x.r.handle(2, { t: 'opts', game: 'king' }); assert.equal(x.r.opts.game, 'sueca'); x.r.handle(0, { t: 'opts', game: 'constructor' }); assert.equal(x.r.opts.game, 'sueca'); x.r.handle(2, { t: 'seat', i: 0 }); assert.equal(x.r.seats[0].name, 'P0');
  x.r.handle(2, { t: 'seat', i: 1 }); assert.equal(x.r.seats[1].name, 'P1'); assert.equal(x.r.seats[2], null); x.r.handle(0, { t: 'seat', i: 3 }); assert.equal(x.r.host, 3); x.r.handle(3, { t: 'turn' }); assert.equal(x.r.seats.filter(Boolean).length, 2); assert.equal(x.r.seats[3].name, 'P0');
});
test('nobody is sent another hand, what was passed, or the points in Sueca', () => {
  for (const game of Object.keys(GAMES)) {
    const x = setup(2); x.r.handle(0, { t: 'opts', game }); x.r.handle(0, { t: 'start' });
    x.run(60000, () => { act(x.r, 0); act(x.r, 2); const s = state(x.got[1]); if (!s.cards || s.phase === 'scores') return; assert.equal(s.you, 2); assert.equal(s.hands, undefined); assert.equal(s.passed, undefined); if (game === 'sueca') assert.equal(s.pts, undefined); });
  }
});
test('someone who left goes on autopilot and gets the seat back', () => { const x = setup(2); x.r.handle(0, { t: 'start' }); x.r.detach(2, x.r.seats[2].send); x.run(180000, () => act(x.r, 0)); assert.ok(x.r.seats[2].auto); x.r.attach(2, () => {}); assert.ok(!x.r.seats[2].auto); });
test('the table waits when nobody is connected', () => { const x = setup(); x.r.handle(0, { t: 'start' }); x.run(4000); const n = x.r.m.gone.length; const { phase } = x.r; x.r.detach(0, x.r.seats[0].send); x.run(600000); assert.equal(x.r.m.gone.length, n); assert.equal(x.r.phase, phase); });
test('bad messages change nothing', () => {
  const x = setup(); x.r.handle(0, { t: 'opts', game: 'copas' }); x.r.handle(0, { t: 'start' }); x.run(3000); assert.equal(x.r.phase, 'pass'); const h = x.r.m.s.hands;
  for (const m of [{ t: 'play', id: h[0][0] }, { t: 'give' }, { t: 'give', ids: [1, 1, 1] }, { t: 'give', ids: h[1].slice(0, 3) }, { t: 'give', ids: [null, 'x', {}] }, { t: 'choose', c: '0' }, { t: 'bid', i: 1 }, { t: 'answer', yes: true }, { t: 'seat', i: 1 }, { t: 'rematch' }, { t: 'say', phrase: 'x' }]) x.r.handle(0, m);
  assert.equal(x.r.phase, 'pass'); assert.equal(x.r.m.passed[0], null); assert.equal(x.r.seats[0].name, 'P0'); x.r.handle(0, { t: 'end' }); assert.equal(x.r.phase, 'lobby');
});
test('someone who leaves is replaced at once, and the seat is not given back', () => { const x = setup(2); x.r.handle(0, { t: 'start' }); let was = 0; x.run(60000, () => { if (x.r.phase === 'play' && x.r.m.s.turn === 2 && !was) { was = x.r.m.gone.length; x.r.handle(2, { t: 'leave' }); x.r.detach(2, x.r.seats[2].send); assert.equal(x.r.seats[2].token, null); x.run(1500); assert.ok(x.r.m.gone.length > was); } act(x.r, 0); }); assert.ok(was || x.r.seats[2].auto); x.r.handle(0, { t: 'end' }); assert.equal(x.r.seats[2], null); });
