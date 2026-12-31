// The table behind the first screen: four computers playing Sueca by the real rules, silently, with no server.
import { Match } from '../shared/match.js'; import { quick } from '../shared/ai.js'; import { TEAM_COLORS } from './textures.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export class Demo {
  constructor(table) { this.table = table; this.run = 0; }
  stop() { this.run++; }
  view() { const { s } = this.m; return { counts: s.hands.map((h) => h.length), trick: s.trick, leader: s.leader, dir: s.dir, won: s.won, turn: s.turn }; }
  start(still) { const run = ++this.run; this.m = new Match('sueca'); this.m.deal(); this.table.setup(0, TEAM_COLORS); for (let i = 0; i < 6; i++) this.m.play(this.m.s.turn, quick(this.m.R, this.m.s)); this.table.sync(this.view()); if (!still) this.loop(run).catch((e) => console.error('demo stopped', e)); }
  async loop(run) {
    const live = () => run === this.run; await wait(900);
    while (live()) {
      await this.table.tween(1, () => {}); if (!live()) return; const { m } = this; // with the page in the background nothing moves, so the game waits too
      const p = m.s.turn; const r = m.play(p, quick(m.R, m.s)); this.table.put(p, r.id); this.table.setCounts(m.s.hands.map((h) => h.length)); this.table.setTurn(r.t ? -1 : m.s.turn); await wait(850); if (!live()) return;
      if (r.t) { await wait(500); if (!live()) return; this.table.take(r.t.w); await wait(750); if (!live()) return; this.table.setTurn(m.s.turn); }
      if (m.s.over) { m.deal(); await wait(600); if (!live()) return; this.table.sync(this.view()); }
    }
  }
}
