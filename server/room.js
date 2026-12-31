// One table. Owns the clock and who may act when; the rules live in Match.
import { Match, GAMES } from '../shared/match.js'; import { TIMES } from '../shared/cards.js'; import * as ai from '../shared/ai.js';
export const PHRASES = ['nice', 'thanks', 'hurry', 'ouch', 'close', 'mean', 'wc', 'gg'];
const SEATS = [0, 1, 2, 3]; const JOIN = [0, 2, 1, 3]; // the second person sits opposite the first, so two friends are a pair

export class Room {
  constructor(code, { now = Date.now, rng = Math.random, times = {} } = {}) {
    this.code = code; this.now = now; this.rng = rng; this.times = { ...TIMES, ...times };
    this.phase = 'lobby'; this.opts = { game: 'sueca', len: GAMES.sueca.lens[0] }; this.seats = [null, null, null, null]; this.jobs = [];
    this.touched = now(); this.clock = now(); this.dirty = false;
  }

  // ---- people -------------------------------------------------------------
  addHuman({ name, token }) {
    const i = JOIN.find((k) => !this.seats[k]); if (this.phase !== 'lobby' || i === undefined) return -1;
    this.seats[i] = { name, token, ai: null, send: null, auto: false, ready: false, misses: 0, since: this.now() + SEATS.filter((k) => this.seats[k]).length * 1e-3 };
    this.dirty = true; return i;
  }
  attach(i, send) { const s = this.seats[i]; s.send = send; s.auto = false; s.misses = 0; this.touched = this.now(); this.dirty = true; }
  detach(i, send) { if (this.seats[i]?.send === send) { this.seats[i].send = null; this.touched = this.now(); this.dirty = true; } }
  // Whoever has been here longest runs the lobby, so it never gets stuck.
  get host() { return SEATS.filter((i) => this.seats[i]?.send).sort((a, b) => this.seats[a].since - this.seats[b].since)[0] ?? 0; }
  people() { return SEATS.filter((i) => this.seats[i] && !this.seats[i].ai && !this.seats[i].auto); }
  connected() { return this.seats.some((s) => s?.send); }
  emit(m) { for (const s of this.seats) s?.send?.(m); }
  later(ms, fn) { this.jobs.push({ at: this.now() + ms, fn }); }

  // ---- flow ---------------------------------------------------------------
  start() {
    if (this.phase !== 'lobby') return;
    this.seats = this.seats.map((s) => (s?.send ? s : null)); if (!this.connected()) return;
    const kinds = Object.keys(ai.KINDS).sort(() => this.rng() - 0.5);
    this.seats = this.seats.map((s) => s ?? { name: '', ai: kinds.pop(), send: null, auto: false, ready: false, misses: 0 });
    this.m = new Match(this.opts.game, { len: this.opts.len, rng: this.rng }); this.deal();
  }
  // Back to the lobby: people keep their seats and may pick another game.
  toLobby() {
    this.seats = this.seats.map((s) => (s && !s.ai && s.send ? Object.assign(s, { auto: false, ready: false, misses: 0 }) : null));
    this.m = null; this.phase = 'lobby'; this.jobs = []; this.deadline = null; this.dirty = true;
  }
  setPhase(name, ms) { this.phase = name; this.began = this.now(); this.span = ms; this.deadline = ms == null ? null : this.began + ms; this.jobs = []; this.dirty = true; }
  deal() { for (const s of this.seats) s.ready = false; this.m.deal(); this.setPhase('deal', this.times.dealMs); }
  bot(i) { return !!(this.seats[i].ai || this.seats[i].auto); }
  think() { return this.times.thinkMs * (0.7 + this.rng() * 0.9); }

  next() {
    const { m } = this;
    if (m.stage === 'pass') { this.setPhase('pass', this.times.passMs); for (const i of SEATS) if (this.bot(i)) this.later(this.think() * 2, () => this.computer(i)); }
    else if (m.speaker >= 0) { const i = m.speaker; this.setPhase(m.stage, this.times.chooseMs); if (this.bot(i)) this.later(this.think() * 2, () => this.computer(i)); }
    else this.turn();
  }
  turn() { const i = this.m.s.turn; this.setPhase('play', this.times.playMs); if (this.bot(i)) this.later(this.think(), () => this.computer(i)); }
  computer(i) {
    const { m } = this; const kind = this.seats[i].ai ?? 'dealer';
    if (this.phase === 'pass') { m.give(i, ai.give(m, i)); this.dirty = true; this.passed(); }
    else if (i === m.speaker) {
      // Nobody's points are promised for them: whoever is away passes.
      if (this.phase === 'bid') m.bid(i, this.seats[i].ai ? ai.bid(m, i, kind, this.rng) : null); else if (this.phase === 'answer') m.answer(i, ai.answer(m, i, kind, this.rng)); else m.choose(i, ai.contract(m, i, kind, this.rng));
      this.spoken();
    }
    else if (this.phase === 'play' && i === m.s.turn) this.put(i, ai.pick(m, i, kind, this.rng));
  }
  passed() { if (this.m.stage === 'pass' && this.m.passed.every(Boolean)) { this.m.exchange(); this.setPhase('swap', this.times.trickMs * 2); } }
  spoken() { if (this.m.stage === 'play') this.setPhase('chosen', this.times.trickMs * 1.6); else this.next(); }
  put(i, id) { const r = this.m.play(i, id); if (!r) return false; if (r.t) this.setPhase('trick', this.times.trickMs); else this.turn(); return true; }
  afterTrick() {
    if (!this.m.s.over) return this.turn();
    this.setPhase(this.m.finish().winners ? 'over' : 'scores', this.m.result.winners ? null : this.times.scoresMs);
  }
  say(i, phrase) {
    const s = this.seats[i]; if (!PHRASES.includes(phrase) || this.now() - (s.said ?? 0) < 900) return;
    s.said = this.now(); this.emit({ t: 'say', i, phrase });
  }
  late(i) { const s = this.seats[i]; if (!s.ai && !s.auto && ++s.misses >= this.times.missesToAuto) s.auto = true; this.computer(i); }

  tick() {
    const t = this.now(); const gone = t - this.clock; this.clock = t;
    if (this.phase === 'lobby' || this.phase === 'over') return this.flush();
    // Nobody is watching: the table waits.
    if (!this.connected()) { if (this.deadline) { this.deadline += gone; this.began += gone; } for (const j of this.jobs) j.at += gone; return; }
    for (const j of this.jobs.filter((x) => x.at <= t)) { if (!this.jobs.includes(j)) continue; this.jobs = this.jobs.filter((x) => x !== j); j.fn(); }
    const due = t >= this.deadline;
    if (this.phase === 'deal' && due) this.next();
    else if (this.phase === 'pass' && due) { for (const i of SEATS) if (this.phase === 'pass' && !this.m.passed[i]) this.late(i); }
    else if (this.phase === this.m.stage && this.m.speaker >= 0 && due) this.late(this.m.speaker);
    else if (this.phase === 'play' && due) this.late(this.m.s.turn);
    else if ((this.phase === 'swap' || this.phase === 'chosen') && due) this.afterTrick();
    else if (this.phase === 'trick' && due) this.afterTrick();
    else if (this.phase === 'scores' && (due || this.people().every((i) => this.seats[i].ready))) this.deal();
    this.flush();
  }

  // ---- what each player sees ----------------------------------------------
  view(i) {
    const { m } = this;
    const v = { t: 'state', code: this.code, you: i, host: this.host, phase: this.phase, opts: this.opts, span: this.span,
      left: this.deadline == null ? null : Math.max(0, this.deadline - this.now()),
      seats: this.seats.map((s) => s && { name: s.name, ai: s.ai, on: !!s.ai || !!s.send, auto: s.auto, ready: s.ready }) };
    if (!m) return v;
    const { s } = m; const done = this.phase === 'trick'; const end = this.phase === 'scores' || this.phase === 'over';
    // The deal ends before the contract is known, and the last trick stays on the table for a moment.
    Object.assign(v, { hand: m.hand, dir: s.dir, dealer: m.dealer, scores: m.scores, sheet: m.sheet, counts: s.hands.map((h) => h.length), cards: s.hands[i], won: s.won, n: s.n,
      turn: this.phase === 'play' ? s.turn : this.phase === m.stage ? m.speaker : -1, trick: done ? m.last.ids : s.trick, leader: done ? m.last.leader : s.leader, winner: done ? m.last.w : -1,
      last: m.last, trump: s.trump, kind: s.kind ?? null, shown: m.shown, owner: m.owner, chooser: m.chooser, sale: m.sale, can: this.phase === 'play' ? m.options(i) : [] });
    if (m.auction) { const { bids, out, top } = m.auction; v.auction = { bids, out, top }; if (m.speaker === i && this.phase === m.stage) v.choices = m.stage === 'bid' ? m.R.levels(m, i) : m.stage === 'choose' ? m.R.choices(m) : []; }
    // In Sueca the points are counted at the end, as at a real table.
    if (!m.R.pairs) v.pts = s.pts;
    if (m.pass) { v.pass = m.pass; v.done = m.passed.map(Boolean); v.gave = m.passed[i]; if (m.got) v.got = m.got[i]; }
    if (end) v.result = m.result;
    return v;
  }
  flush() { if (!this.dirty) return; this.dirty = false; this.seats.forEach((s, i) => s?.send?.(this.view(i))); }

  // ---- messages from a player ----------------------------------------------
  handle(i, m) {
    this.touched = this.now(); const s = this.seats[i]; const host = i === this.host;
    if (m.t === 'me') { s.name = m.name ?? s.name; this.dirty = true; }
    else if (this.phase === 'lobby') {
      if (m.t === 'leave') { this.seats[i] = null; this.dirty = true; }
      else if (m.t === 'opts' && host) { if (Object.hasOwn(GAMES, m.game)) this.opts = { game: m.game, len: GAMES[m.game].lens[0] }; if (GAMES[this.opts.game].lens.includes(m.len)) this.opts.len = m.len; this.dirty = true; }
      else if (m.t === 'seat' && SEATS.includes(m.i) && !this.seats[m.i]) { this.seats[m.i] = s; this.seats[i] = null; this.dirty = true; }
      // Turn the other three around: every way of pairing up comes by.
      else if (m.t === 'turn' && host) { const o = SEATS.filter((k) => k !== i); const x = o.map((k) => this.seats[k]); o.forEach((k, n) => { this.seats[k] = x[(n + 1) % 3]; }); this.dirty = true; }
      else if (m.t === 'start' && host) this.start();
    } else if (m.t === 'rematch') { if (this.phase === 'over') this.toLobby(); }
    else if (m.t === 'end') { if (host) this.toLobby(); }
    else if (m.t === 'say') this.say(i, m.phrase);
    // Gone for good: the computer takes over at once.
    else if (m.t === 'leave') { s.auto = true; s.token = null; this.dirty = true; if (this.phase !== 'deal') this.later(this.think(), () => this.computer(i)); }
    else if (m.t === 'back') { s.auto = false; s.misses = 0; this.dirty = true; }
    else if (m.t === 'ready') { if (this.phase === 'scores') { s.ready = true; this.dirty = true; } }
    else if (s.auto) return;
    else if (m.t === 'play' && this.phase === 'play') { if (Number.isInteger(m.id) && this.put(i, m.id)) s.misses = 0; }
    else if (m.t === 'give' && this.phase === 'pass') { if (this.m.give(i, m.ids)) { s.misses = 0; this.dirty = true; this.passed(); } }
    else if (m.t === 'bid' && this.phase === 'bid') { if ((m.i === null || Number.isInteger(m.i)) && this.m.bid(i, m.i)) { s.misses = 0; this.spoken(); } }
    else if (m.t === 'answer' && this.phase === 'answer') { if (typeof m.yes === 'boolean' && this.m.answer(i, m.yes)) { s.misses = 0; this.spoken(); } }
    else if (m.t === 'choose' && this.phase === 'choose') { if (this.m.choose(i, m.c)) { s.misses = 0; this.spoken(); } }
    this.tick();
  }
}
