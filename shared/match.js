// A whole match of one of the games, with no clock and no network.
import { suitOf } from './cards.js'; import { legal, play, next } from './trick.js';
import { sueca } from './sueca.js'; import { copas } from './copas.js'; import { king } from './king.js';
export const GAMES = { sueca, copas, king };
export class Match {
  constructor(id, { len, rng = Math.random, dealer } = {}) {
    this.id = id; this.R = GAMES[id]; this.len = this.R.lens.includes(len) ? len : this.R.lens[0]; this.rng = rng;
    this.dealer = dealer ?? Math.floor(rng() * 4); this.hand = 0; this.scores = [0, 0, 0, 0]; this.extra = 0; this.sheet = [];
  }
  deal() {
    this.hand++; if (this.hand > 1) this.dealer = next(this.dealer, this.R.dir);
    this.shown = null; this.known = {}; this.gone = []; this.voids = [0, 1, 2, 3].map(() => [false, false, false, false]); this.last = null; this.pass = 0; this.passed = null; this.got = null; this.owner = -1; this.chooser = -1; this.auction = null; this.sale = null; this.result = null;
    this.R.deal(this);
  }
  options(p) { return this.stage === 'play' && !this.s.over && this.s.turn === p ? legal(this.R, this.s) : []; }
  play(p, id) {
    if (!this.options(p).includes(id)) return null; const { s } = this; const lead = s.trick.length ? suitOf(s.trick[0]) : -1;
    // What everybody at the table can work out, and nothing more.
    if (lead >= 0 && suitOf(id) !== lead) this.voids[p][lead] = true; this.gone.push(id);
    const t = play(this.R, s, id); if (t) this.last = t; return { p, id, t };
  }
  give(p, ids) {
    if (this.stage !== 'pass' || this.passed[p] || !Array.isArray(ids) || ids.length !== 3 || new Set(ids).size !== 3 || !ids.every((id) => this.s.hands[p].includes(id))) return false;
    this.passed[p] = [...ids]; return true;
  }
  exchange() { this.R.exchange(this); }
  // King: who has to speak, whether it is to bid, to answer the best bid or to choose.
  get speaker() { return { bid: this.auction?.turn, answer: this.owner, choose: this.chooser }[this.stage] ?? -1; }
  bid(p, x) { return this.stage === 'bid' && p === this.speaker && this.R.bid(this, p, x); }
  answer(p, yes) { return this.stage === 'answer' && p === this.owner && this.R.answer(this, yes); }
  choose(p, c) { return this.stage === 'choose' && p === this.chooser && this.R.choose(this, c); }
  finish() { this.result = { ...this.R.finish(this), won: [...this.s.won] }; this.sheet.push({ kind: this.s.kind ?? null, trump: this.s.trump, gain: this.result.gain }); return this.result; }
}
