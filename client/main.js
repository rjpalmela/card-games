import './style.css';
import { suitOf, rankOf, NAMES } from '../shared/cards.js'; import { GAMES } from '../shared/match.js'; import { HANDS, LEVELS, isDown, price } from '../shared/king.js'; import { seatOf } from '../shared/trick.js';
import { translator, LANGS, LANG_NAMES } from './i18n.js'; import { you3, termsUrl, nickInput, langSelect } from './you3.js'; import { GUIDE } from './guide.js'; import { h, children } from './dom.js';
import { Table } from './scene.js'; import { Demo } from './demo.js';
import { PLAYER_COLORS, TEAM_COLORS, SHAPES, COLS, ROWS, BACK, suitColor, drawSheet } from './textures.js';
import { play, unlock } from './sound.js';

const AI_NAMES = { bold: 'Rocco', careful: 'Ada', dealer: 'Milo' }; const SEATS = [0, 1, 2, 3];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }, drop(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } } };
// Language, nickname and sound are the same in every You+3 game: see you3.js. The names on the right are where this game kept them before.
const oldSound = store.get('sound');
you3.init({ game: 'cards', old: { lang: store.get('lang'), nick: store.get('name'), music: oldSound === 'fx' || oldSound === 'off' ? 0 : null, fx: oldSound === 'off' ? 0 : null }, busy: () => live(S) && S.phase !== 'over', how: () => openGuide(S?.opts.game ?? opts.game), full: () => goFull(), extra: () => (live(S) && S.host === S.you ? [{ text: t('endGame'), run: () => send({ t: 'end' }) }] : []),
  leave: () => (S ? { text: t('leave'), note: S.phase === 'lobby' || S.phase === 'over' ? null : t(S.seats.some((s, i) => !s?.ai && s?.on && i !== S.you) ? 'leaveNote' : 'leaveAlone'), run: leave } : null) });
for (const k of ['lang', 'name', 'sound']) store.drop(k);
const el = (id) => document.getElementById(id); const ui = el('ui');
const ICON = {
  say: 'M4 4h16v12H10l-5 4v-4H4z',
};
const path = (d, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
const svg = (n) => path(ICON[n]); const suit = (c) => path(SHAPES[c], 'suit s' + c);

let S = null; // the last state the server sent
let lang = you3.lang; let t;
// King players in Portugal say "casa" for a trick.
function applyLocale() { const base = translator(lang); t = (k, v) => { const x = base(k, v); return lang === 'pt' && S?.opts.game === 'king' ? x.replace(/vaza/g, 'casa').replace(/Vaza/g, 'Casa') : x; }; document.documentElement.lang = lang; el('rotate').textContent = t('rotate'); } applyLocale();

// ---- connection ---------------------------------------------------------------
let ws; let stateAt = 0; let code = new URLSearchParams(location.search).get('m')?.toUpperCase() ?? null;
let error = null; let lost = false; let retry = 0; let joined = false; let away = null; let first = null;
const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => { retry = 0; lost = false; const at = code ?? store.get('last'); const token = at && store.get('seat-' + at); if (token) send({ t: code ? 'join' : 'look', code: at, token, peek: true }); if (first) { send(first); first = null; } render(); };
  ws.onmessage = (e) => receive(JSON.parse(e.data));
  ws.onclose = () => { lost = true; render(); setTimeout(connect, Math.min(5000, 400 * 2 ** retry++)); };
}
function enter(m) { error = null; unlock(); if (ws?.readyState === 1) send(m); else { first = m; render(); } }
function receive(m) {
  if (m.t === 'joined') { code = m.code; joined = true; store.set('seat-' + code, m.token); store.set('last', code); away = null; error = null; history.replaceState(null, '', location.pathname + '?m=' + code); }
  else if (m.t === 'error') { error = t(m.k); if (S) demoTable(); S = null; joined = false; code = null; history.replaceState(null, '', '/'); render(); }
  // The table this browser was last at: the first screen offers the way back.
  else if (m.t === 'seat') { away = m.there && !code ? m.code : null; if (!m.there) store.drop('last'); render(); }
  else if (m.t === 'state') { const before = S; S = m; stateAt = performance.now(); follow(before); render(); }
  else if (m.t === 'say') { bubble(m.i, t('q_' + m.phrase)); if (m.i !== S?.you) play.ping(); }
}
function leave() { send({ t: 'leave' }); store.drop('seat-' + code); store.drop('last'); setTimeout(() => { location.href = '/'; }, 150); }

// ---- table --------------------------------------------------------------------
const low = matchMedia('(pointer:coarse)').matches || innerHeight < 500; let table = null; let demo = null;
const bubbles = {}; const bubbleT = {};
function bubble(i, text) { bubbles[i] = text; clearTimeout(bubbleT[i]); bubbleT[i] = setTimeout(() => { delete bubbles[i]; render(); }, 4000); render(); }
const nameOf = (i) => { const s = S.seats[i]; return s.ai ? AI_NAMES[s.ai] : s.name || t('playerN', { n: i + 1 }); }; const who = (i) => (i === S.you ? t('you') : nameOf(i)); const names = (l) => l.map(who).join(', ');
const demoTable = () => { if (table) demo.start(matchMedia('(prefers-reduced-motion:reduce)').matches); };
const pairs = () => S.opts.game === 'sueca'; const colors = () => (pairs() ? TEAM_COLORS : PLAYER_COLORS); const live = (s) => !!s && s.phase !== 'lobby';
const mateOf = (i) => (i + 2) & 3; const ours = (i) => (i & 1) === (S.you & 1);

// Bring the table in line with a new state.
function follow(before) {
  if (!live(S)) { panel = null; picked = []; if (live(before)) demoTable(); return; }
  if (S.phase !== before?.phase) { if (S.phase !== 'pass') picked = []; if (S.phase === 'over' && S.result.winners.includes(S.you)) setTimeout(() => play.win(), 300); }
  if (S.turn === S.you && !(before?.phase === S.phase && before.turn === S.you && before.n === S.n)) play.lead();
  if (!table) return;
  if (!live(before) || before.hand !== S.hand || before.you !== S.you) {
    demo.stop(); table.setup(S.you, colors()); if (S.phase === 'deal') { table.sync({ ...S, counts: [0, 0, 0, 0] }); table.dealOut(S.dealer, S.dir, S.counts[0], play.card); } else table.sync(S);
    return;
  }
  const pickUp = before.phase === 'deal' && S.phase !== 'deal'; if (pickUp) table.gather(S.counts);
  if (before.phase === 'trick' && S.phase !== 'trick') { table.take(before.winner); play.whoosh(); }
  if (table.trick.some((c, i) => c.userData.id !== S.trick[i])) table.sync(S);
  else for (let i = table.trick.length; i < S.trick.length; i++) { table.put(seatOf(S, i), S.trick[i]); play.card(); }
  if (S.phase === 'swap' && before.phase !== 'swap') { table.swap(S.pass); play.flip(); }
  if (S.phase !== 'deal' && !pickUp) table.setCounts(S.counts); table.setTurn(S.turn);
  if ((S.phase === 'scores' || S.phase === 'over') && before.phase === 'trick') { const { gain, winners } = S.result; const top = Math.max(...gain); table.win(winners ?? (pairs() ? SEATS.filter((i) => gain[i] > 0) : S.opts.game === 'king' ? SEATS.filter((i) => gain[i] === top) : [])); }
}

// ---- acting -------------------------------------------------------------------
let panel = null; let picked = []; let toast = null; let toastT;
function showToast(x) { toast = x; render(); clearTimeout(toastT); toastT = setTimeout(() => { toast = null; render(); }, 2600); }
const awake = () => !S.seats[S.you].auto; const passing = () => S.phase === 'pass' && !S.gave && awake(); const myTurn = () => S.phase === 'play' && S.turn === S.you && awake();
function tap(id) {
  unlock();
  if (passing()) { if (picked.includes(id)) picked = picked.filter((x) => x !== id); else if (picked.length < 3) picked = [...picked, id]; return render(); }
  if (!myTurn()) return;
  if (S.can.includes(id)) { panel = null; send({ t: 'play', id }); S.can = []; return render(); }
  const lead = S.trick.length ? suitOf(S.trick[0]) : -1; if (S.can.length) showToast(S.can.every((x) => suitOf(x) === lead) ? t('follow', { c: t('s' + lead) }) : t('cannot'));
}

const cell = (n) => `${((n % COLS) / (COLS - 1)) * 100}% ${(Math.floor(n / COLS) / (ROWS - 1)) * 100}%`;
const mini = (id, cls = '') => h('span', { class: 'face ' + cls, k: 'f' + id, 'aria-label': id == null ? null : cardName(id), style: { 'background-position': cell(id ?? BACK) } });
const cardName = (id) => `${NAMES[rankOf(id)]} ${t('s' + suitOf(id))}`;
const sorted = (l) => { const { rank } = GAMES[S.opts.game]; return [...l].sort((a, b) => suitOf(a) - suitOf(b) || rank(a) - rank(b)); };

function hand() {
  const l = sorted(S.cards); const small = innerHeight < 480; const cw = small ? Math.min(80, innerHeight * 0.205) : Math.min(122, innerHeight * 0.155);
  const room = innerWidth - 2 * (small ? 116 : Math.min(210, innerWidth * 0.15)) - cw; const gap = Math.min(cw * 0.86, room / Math.max(1, l.length - 1)); const x0 = (innerWidth - gap * (l.length - 1) - cw) / 2;
  const turn = myTurn() && S.can.length > 0; const pass = passing();
  return h('div', { class: 'hand', k: 'hand', style: { '--cw': cw + 'px' } }, l.map((id, i) => {
    const ok = turn ? S.can.includes(id) : pass; const on = picked.includes(id) || (S.phase === 'swap' && S.got?.includes(id)); const off = i - (l.length - 1) / 2;
    return h('button', { k: 'c' + id, class: 'card' + (turn && ok ? ' ok' : '') + (on ? ' on' : '') + (turn && !ok ? ' no' : ''), 'aria-label': cardName(id), 'aria-pressed': pass ? String(on) : null, 'aria-disabled': String(!ok), style: { '--x': (x0 + gap * i).toFixed(1) + 'px', '--y': (off * off * (small ? 0.35 : 0.6)).toFixed(1) + 'px', '--r': (off * 1.1).toFixed(2) + 'deg', 'z-index': i, 'background-position': cell(id) }, onclick: () => tap(id) });
  }));
}
const choiceName = (c) => (c === 'fechar' ? t('fechar') : c === 'nulos' ? t('k_nulos') : c === 'sem' ? t('sem') : t('s' + c));
const offer = (i) => t(isDown(i) ? 'nDown' : 'nUp', { n: LEVELS[i][0] });
const speaking = () => S.turn === S.you && ['bid', 'answer', 'choose'].includes(S.phase) && awake();
// The auction: offer tricks to the owner for the right to choose.
function bidder() {
  const { top } = S.auction; const say = (i) => { unlock(); send({ t: 'bid', i }); }; const row = (down) => h('div', { class: 'bids' }, h('span', {}, t(down ? 'down' : 'up')), LEVELS.map((_, i) => i).filter((i) => isDown(i) === down).map((i) => h('button', { k: 'b' + i, disabled: !S.choices.includes(i), 'aria-label': offer(i), onclick: () => say(i) }, LEVELS[i][0])));
  return h('div', { class: 'choose', k: 'bid', role: 'group', 'aria-label': t('bidYou', { p: who(S.owner) }) }, h('b', {}, t('bidYou', { p: who(S.owner) })), h('p', { class: 'small' }, top ? (top.p === S.you ? t('refused', { p: who(S.owner) }) : t('topBid', { p: who(top.p), b: offer(top.i) })) : t('bidHelp')), row(false), h('div', { class: 'last' }, row(true), h('button', { class: 'go', onclick: () => say(null) }, t('pass'))));
}
function answerer() {
  const { top } = S.auction; const say = (yes) => { unlock(); send({ t: 'answer', yes }); };
  return h('div', { class: 'choose', k: 'answer', role: 'group', 'aria-label': t('festaYou') }, h('b', {}, t('offers', { p: who(top.p), b: offer(top.i) })), h('p', { class: 'small' }, t('offerWorth', { n: price(top.i) })), h('div', {}, h('button', { class: 'go word', onclick: () => say(true) }, t('accept')), h('button', { class: 'word', onclick: () => say(false) }, t('refuse'))));
}
const chooser = () => h('div', { class: 'choose', k: 'choose', role: 'group', 'aria-label': t('chooseYou') }, h('b', {}, t('chooseYou')), h('div', {}, S.choices.map((c) => h('button', { k: 'ch' + c, class: c.length > 1 ? 'word' : null, 'aria-label': choiceName(c), onclick: () => { unlock(); send({ t: 'choose', c }); } }, c.length > 1 ? null : suit(+c), h('span', {}, choiceName(c)), c === 'nulos' ? h('small', {}, t('kc_nulos')) : c === 'fechar' ? h('small', {}, t('closeNote')) : null))));

// ---- screens --------------------------------------------------------------------
let guide = null; const openGuide = (g) => { guide = g; store.set('guide', 'seen'); render(); }; const closeGuide = () => { guide = null; render(); };
const legalLink = () => h('a', { href: termsUrl(), target: '_blank', rel: 'noopener' }, t('legal'));
const guidePage = () => h('div', { class: 'end', k: 'guide', onclick: (e) => { if (e.target === e.currentTarget) closeGuide(); } }, h('div', { class: 'form guide', role: 'dialog', 'aria-label': t('how') }, h('div', { class: 'head' }, h('div', { class: 'seg' }, Object.keys(GAMES).map((g) => h('button', { class: g === guide ? 'on' : null, 'aria-pressed': String(g === guide), onclick: () => openGuide(g) }, t('g_' + g)))), h('button', { class: 'x', 'aria-label': t('close'), onclick: closeGuide }, '×')),
  h('div', { class: 'cards', k: guide }, GUIDE[guide][lang].map(([a, b], n) => h('section', { k: n }, h('h3', {}, a), h('p', {}, b)))), h('p', { class: 'small' }, legalLink())));
const helpRow = (g) => h('div', { class: 'helprow' }, h('button', { type: 'button', class: store.get('guide') ? null : 'new', onclick: () => openGuide(g) }, t('how')), legalLink());
const brand = () => h('div', { class: 'brand' }, h('h1', {}, 'Last', h('br'), 'Trick'), h('p', {}, t('tagline')));

// What the table plays: chosen on the first screen or in the lobby, and remembered in this browser.
let opts = { game: 'sueca' }; try { const o = JSON.parse(store.get('opts')); if (GAMES[o?.game]) opts = o; } catch { /* nothing kept yet */ }
const setOpts = (o) => { opts = o.game ? o : { ...opts, ...o }; store.set('opts', JSON.stringify(opts)); if (S) send({ t: 'opts', ...o }); else render(); };
const choices = ({ game, len }, can, set) => { const { lens } = GAMES[game]; const now = lens.includes(len) ? len : lens[0];
  return h('div', { class: 'games', k: 'games' }, h('div', { class: 'small dim' }, t('game')), h('div', { class: 'seg' }, Object.keys(GAMES).map((g) => h('button', { type: 'button', class: game === g ? 'on' : null, 'aria-pressed': String(game === g), disabled: !can, onclick: () => set({ game: g }) }, t('g_' + g)))), h('p', { class: 'small' }, t('gd_' + game)),
    lens.length > 1 ? h('div', { class: 'seg' }, [...lens].sort((a, b) => a - b).map((n) => h('button', { type: 'button', class: now === n ? 'on' : null, 'aria-pressed': String(now === n), disabled: !can, onclick: () => set({ len: n }) }, t(n === 1 ? 'series1' : 'seriesN', { n })))) : null); };
const nick = () => you3.nick; let nickT;
// The field stays the same element while someone types in it, and is made anew when the language changes what "You" says.
const field = (e, k, id) => { e._k = k; e.id = id; return e; };
const nickLabel = () => h('label', {}, t('name'), field(nickInput(), 'nick-' + lang, 'f-name'));
const who2 = () => h('div', { class: 'two' }, nickLabel(), h('label', {}, t('language'), field(langSelect(), 'lang', 'f-lang')));
you3.on((keys) => {
  if (keys.includes('lang')) { lang = you3.lang; applyLocale(); }
  // Typing a nickname at the table reaches the others a moment later.
  if (keys.includes('nick')) { const f = el('f-name'); if (f && document.activeElement !== f) f.value = nick() || t('you'); if (joined) { clearTimeout(nickT); nickT = setTimeout(() => send({ t: 'me', name: nick() }), 300); } }
  render();
});
const playNow = () => { goFull(true); enter({ t: 'create', name: nick(), opts, solo: true }); };
const openTable = () => enter({ t: 'create', name: nick(), opts });
const rejoin = () => { code = away; away = null; goFull(true); enter({ t: 'join', code, token: store.get('seat-' + code) }); };
function home() {
  const ios = /iPhone/.test(navigator.userAgent) && !navigator.standalone; const go = code ? () => enter({ t: 'join', code, name: nick() }) : playNow;
  const big = (cls, key, note, props) => h('button', { class: cls + ' big', ...props }, t(key), h('small', {}, t(note)));
  return h('div', { class: 'home', k: 'home' }, h('you3-button', { class: 'hub' }), brand(), h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); go(); } }, code ? h('h2', {}, t('invited')) : null,
    away ? h('button', { class: 'go', type: 'button', k: 'away', onclick: rejoin }, t('goBack')) : null, who2(),
    !table && ready ? h('p', { class: 'small dim' }, t('no3d')) : null, error ? h('p', { class: 'err', role: 'alert' }, error) : null,
    code ? h('button', { class: 'go', type: 'submit' }, t('sit')) : [h('div', { class: 'two start' }, big(away ? '' : 'go', 'playNow', 'playNote', { type: 'submit' }), big('', 'withFriends', 'friendsNote', { type: 'button', onclick: openTable })), choices(opts, true, setOpts)],
    ios ? h('p', { class: 'small dim' }, t('iphone')) : null, helpRow(opts.game)));
}
function lobby() {
  const host = S.host === S.you; const { game } = S.opts; const others = S.seats.filter(Boolean).length > 1;
  const invite = async () => { const url = `${location.origin}/?m=${S.code}`; if (low && navigator.share) { try { await navigator.share({ title: 'Last Trick', url }); } catch { /* closed */ } return; } try { await navigator.clipboard.writeText(url); showToast(t('copied')); } catch { prompt(t('invite'), url); } };
  const row = (i) => { const s = S.seats[i]; return h('li', { k: i, class: s ? null : 'empty' }, h('span', { class: 'dot', style: { '--c': colors()[i] } }), h('span', { class: 'nm' }, s ? who(i) + (i === S.you && s.name ? ` · ${s.name}` : '') : t('freeSeat')), !s && pairs() && others ? h('button', { class: 'mini', onclick: () => send({ t: 'seat', i }) }, t('sitHere')) : null); };
  return h('div', { class: 'home', k: 'lobby' }, brand(), h('div', { class: 'form lobby' }, h('div', { class: 'title' }, h('you3-button', { small: true }), h('h2', {}, t('table')), h('button', { class: 'invite', onclick: invite }, t('invite'))),
    h('div', { class: 'who' }, h('ul', { class: 'seats' }, pairs() ? [0, 1].flatMap((n) => [h('li', { k: 'p' + n, class: 'cap' }, t('pair', { n: n + 1 })), row(n), row(n + 2)]) : SEATS.map(row)), pairs() && host && others ? h('button', { onclick: () => send({ t: 'turn' }) }, t('swapPairs')) : null),
    choices(S.opts, host, setOpts),
    host ? h('button', { class: 'go', onclick: () => { unlock(); goFull(true); send({ t: 'start' }); } }, t('start')) : h('p', { class: 'info' }, t('hostStarts', { p: nameOf(S.host) })), h('div', { class: 'two self' }, nickLabel(), h('button', { type: 'button', onclick: leave }, t('leave')))));
}
function goFull(quiet) { const d = document.documentElement; try { if (document.fullscreenElement) { if (!quiet) document.exitFullscreen(); return; } if (quiet && !low) return; (d.requestFullscreen ?? d.webkitRequestFullscreen)?.call(d)?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch { /* unsupported */ } }
const pie = (size) => h('div', { class: 'pie ' + size, role: 'timer' }, h('b', {}));
const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
const num = (n) => (n < 0 ? '−' + -n : String(n));

function results() {
  const over = S.phase === 'over'; const r = S.result; const { ready: ok } = S.seats[S.you]; const kids = []; let title;
  if (pairs()) {
    const us = r.gain[S.you] > 0; title = over ? t(r.winners.includes(S.you) ? 'weAll' : 'theyAll') : r.tie ? t('ph_scores') : t(us ? 'weWin' : 'theyWin'); const top = r.tie ? -1 : r.gain[S.you] > 0 ? S.you & 1 : 1 - (S.you & 1);
    kids.push(h('ol', {}, [S.you & 1, 1 - (S.you & 1)].map((n) => h('li', { k: n, class: n === top ? 'best' : null }, h('span', { class: 'dot', style: { '--c': TEAM_COLORS[n] } }), h('b', {}, t(n === (S.you & 1) ? 'us' : 'them')), h('span', { class: 'left' }, `${names([n, n + 2])} · ${t('pointsN', { n: r.points[n] })}`), h('span', { class: 'gain' }, r.gain[n] ? t(r.gain[n] === 1 ? 'game1' : 'gamesN', { n: r.gain[n] }) : ''), h('span', { class: 'sum' }, String(S.scores[n]))))));
    if (r.tie) kids.push(h('p', {}, t('tie60'))); if (r.all) kids.push(h('p', { class: 'loud' }, t('bandeira')));
  } else {
    // The score sheet: a row for each player, a column for each hand.
    const isKing = S.opts.game === 'king'; title = over ? (r.winners.includes(S.you) && r.winners.length === 1 ? t('winsYou') : r.winners.length > 1 ? t('draw', { p: names(r.winners) }) : t('wins', { p: who(r.winners[0]) })) : isKing ? t('k_' + r.kind) : t('ph_scores');
    const cols = isKing ? HANDS.map((k, i) => S.sheet[i]?.kind ?? k) : S.sheet; const from = isKing ? 0 : S.sheet.length - cols.length;
    const lead = isKing ? Math.max(...S.scores) : Math.min(...S.scores);
    kids.push(h('div', { class: 'sheet' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}), cols.map((k, i) => h('th', { k: i, class: from + i === S.hand - 1 ? 'now' : null }, isKing ? t('k_' + k) : String(from + i + 1))), h('th', {}, t('total')))),
      h('tbody', {}, SEATS.map((n) => (S.you + n) & 3).map((p) => h('tr', { k: p, class: S.scores[p] === lead ? 'best' : null }, h('th', {}, h('span', { class: 'dot', style: { '--c': PLAYER_COLORS[p] } }), who(p)), cols.map((_, i) => { const x = S.sheet[from + i]; return h('td', { k: i, class: from + i === S.hand - 1 ? 'now' : null }, x ? num(x.gain[p]) : ''); }), h('td', { class: 'sum' }, num(S.scores[p]))))))));
    if (r.moon >= 0) kids.push(h('p', { class: 'loud' }, t('moon', { p: who(r.moon) }))); if (!isKing) kids.push(h('p', { class: 'small dim' }, t('lowWins')));
  }
  const missing = SEATS.filter((i) => !S.seats[i].ai && !S.seats[i].auto && !S.seats[i].ready);
  return h('div', { class: 'end', k: 'end' }, h('div', { class: 'form result' + (pairs() ? '' : ' wide') }, h('div', { class: 'head' }, h('h2', {}, title), over ? null : pie('mid-size')), kids,
    over ? [h('div', { class: 'two' }, h('button', { onclick: leave }, t('leave')), h('button', { class: 'go', onclick: () => send({ t: 'rematch' }) }, t('again'))), h('you3-more', {})] : ok ? h('p', { class: 'info' }, t('waitFor', { p: names(missing) })) : h('button', { class: 'go', onclick: () => { unlock(); send({ t: 'ready' }); } }, t('next'))));
}
// What this hand is about: the trump card, or what the hand costs.
function about() {
  const { game } = S.opts; const box = (c, ...kids) => h('div', { class: 'inplay', k: 'inplay', style: { '--c': c } }, kids);
  if (game === 'sueca') return box(S.trump & 1 ? suitColor(S.trump) : '#FFF6E4', mini(S.shown, 'sm'), h('div', {}, h('small', {}, t('trump')), h('span', {}, suit(S.trump), t('s' + S.trump)), S.n === 0 ? h('small', {}, t('trumpOf', { p: who(S.dealer) })) : null));
  if (game === 'copas') return null; const { kind } = S; const mine = S.owner >= 0 ? h('small', {}, t('festaOf', { p: who(S.owner) })) : null; if (S.owner >= 0 && kind === 'festa' && ['deal', 'bid', 'answer', 'choose'].includes(S.phase)) { const top = S.auction?.top; return box('#FFB224', h('div', {}, h('span', {}, t('k_festa')), mine, top ? h('small', { class: 'who' }, `${who(top.p)}: ${offer(top.i)}`) : null)); }
  return box('#FFB224', h('div', {}, h('span', {}, S.trump >= 0 ? suit(S.trump) : null, kind === 'festa' && (S.phase !== 'deal') ? (S.trump >= 0 ? `${t('trump')}: ${t('s' + S.trump)}` : t('sem')) : t('k_' + kind)), h('small', {}, t('kc_' + kind)), S.sale ? h('small', { class: 'who' }, t('pays', { p: who(S.sale.p), q: who(S.owner), n: price(S.sale.i) })) : null));
}
// What each bidder has said so far.
function said(i) { const a = S.auction; if (!a || !['bid', 'answer'].includes(S.phase) || i === S.owner) return ''; return a.out[i] ? t('passes') : a.bids[i] == null ? '' : LEVELS[a.bids[i]].replace('-', '−'); }
function title() {
  const { phase } = S; if (phase === 'play') return S.turn === S.you ? t('yourTurn') : t('turnOf', { p: who(S.turn) });
  if (phase === 'trick') return S.winner === S.you ? t('trickYou') : t('trickOf', { p: who(S.winner) }); if (phase === 'bid') return S.turn === S.you ? t('yourBid') : t('bidOf', { p: who(S.turn) }); if (phase === 'answer') return S.turn === S.you ? t('festaYou') : t('answerOf', { p: who(S.owner) }); if (phase === 'choose') return S.chooser === S.you ? t('chooseYou') : t('choosing', { p: who(S.chooser) });
  if (phase === 'swap') return t('ph_pass'); if (phase === 'chosen') return t('chose', { p: who(S.sale ? S.sale.p : S.owner), c: choiceName(S.kind === 'fechada' ? 'fechar' : S.kind === 'nulos' ? 'nulos' : S.trump < 0 ? 'sem' : String(S.trump)) }); return t('ph_' + phase);
}
function game() {
  const out = []; const me = S.you; const { phase } = S; const playing = phase !== 'scores' && phase !== 'over'; const kind = S.opts.game;
  const sub = kind === 'sueca' ? `${t('us')} ${S.scores[me]} · ${t('them')} ${S.scores[(me + 1) & 3]}` : kind === 'king' ? t('handN', { n: S.hand, m: 10 }) : t('serieN', { n: S.hand, m: S.opts.len }); const timed = phase === 'pass' || phase === 'choose' || phase === 'bid' || phase === 'answer' || phase === 'play';
  out.push(h('div', { class: 'top', k: 'top' }, h('div', { class: 'phase' }, timed ? pie('big') : null, h('div', {}, h('b', {}, title()), h('span', {}, sub))),
    h('div', { class: 'chips' }, [3, 2, 1, 0].map((k) => (me + k) & 3).map((i) => { const s = S.seats[i]; return h('div', { k: i, class: 'chip' + (S.turn === i || S.winner === i ? ' lead' : ''), style: { '--c': colors()[i] } }, h('div', { class: 'n' }, h('b', {}, who(i)), h('em', {}, s.auto ? t('auto') : said(i) ? said(i) : phase === 'pass' && S.done?.[i] ? '✓' : '')),
      h('div', { class: 'm' }, mini(null, 'tiny'), h('strong', { 'aria-label': t('tricksN', { n: S.won[i] }) }, String(S.won[i])), S.pts?.[i] ? h('i', {}, kind === 'king' ? signed(S.pts[i]) : '+' + S.pts[i]) : null, S.pts ? h('small', {}, num(S.scores[i])) : null), bubbles[i] ? h('div', { class: 'bubble' }, bubbles[i]) : null); })),
    h('you3-button', { small: true, k: 'you3' })));
  if (!playing) out.push(results());
  else {
    // Nobody sees a hand, or the trump card, before the deal is over.
    if (phase !== 'deal') out.push(hand()); if (phase !== 'deal' || kind === 'king') out.push(about());
    if (!awake()) out.push(h('div', { class: 'ask', k: 'auto' }, h('p', {}, t('autoYou')), h('button', { class: 'go', onclick: () => send({ t: 'back' }) }, t('back'))));
    else if (speaking()) out.push(phase === 'bid' ? bidder() : phase === 'answer' ? answerer() : chooser());
    else if (passing()) out.push(h('div', { class: 'ask high', k: 'pass' }, h('p', {}, t('passTo', { p: who((me + S.pass) & 3) })), h('button', { class: 'go', disabled: picked.length !== 3, onclick: () => { send({ t: 'give', ids: picked }); } }, `${t('passGo')} ${picked.length}/3`)));
    else if (phase === 'pass') out.push(h('p', { class: 'line', k: 'line' }, t('passed')));
    else if (phase === 'swap') out.push(h('p', { class: 'line', k: 'line' }, t('gotFrom', { p: who((me - S.pass) & 3) })));
    if (phase === 'chosen') out.push(h('div', { class: 'banner', k: 'b-chosen', role: 'status' }, title()));
    out.push(h('button', { class: 'talk', k: 'talk', 'aria-expanded': String(panel === 'say'), 'aria-label': t('say'), onclick: () => { panel = panel === 'say' ? null : 'say'; render(); } }, svg('say'), h('span', {}, t('say'))));
    if (panel === 'say') out.push(h('div', { class: 'panel', k: 'say' }, ['nice', 'ouch', 'close', 'mean', 'hurry', 'thanks', 'wc', 'gg'].map((q) => h('button', { onclick: () => { send({ t: 'say', phrase: q }); panel = null; render(); } }, t('q_' + q)))));
    if (S.last && phase !== 'trick') {
      out.push(h('button', { class: 'lastb', k: 'lastb', 'aria-expanded': String(panel === 'last'), onclick: () => { panel = panel === 'last' ? null : 'last'; render(); } }, t('lastTrick')));
      if (panel === 'last') out.push(h('div', { class: 'panel lastp', k: 'last' }, S.last.ids.map((id, i) => { const p = seatOf({ leader: S.last.leader, dir: S.dir }, i); return h('div', { k: i, class: p === S.last.w ? 'won' : null }, mini(id, 'sm'), h('small', {}, who(p))); })));
    }
  }
  return out;
}
let ready = false;
function render() {
  const nodes = [S ? (S.phase === 'lobby' ? lobby() : game()) : home()].flat().filter(Boolean); if (guide) nodes.push(guidePage());
  if (lost && (S || joined || first)) nodes.push(h('div', { class: 'toast', k: 'toast', role: 'status' }, t('lost'))); else if (toast) nodes.push(h('div', { class: 'toast', k: 'toast', role: 'status' }, toast));
  document.body.classList.toggle('playing', live(S)); children(ui, h('div', {}, nodes)); clock();
}
let lastTick = 0;
function clock() {
  if (!live(S) || S.left == null) return; const left = Math.max(0, S.left - (performance.now() - stateAt)); const secs = Math.ceil(left / 1000); const f = Math.min(1, left / S.span); const busy = myTurn() || passing() || speaking();
  for (const p of ui.querySelectorAll('.pie')) { p.style.setProperty('--f', f.toFixed(4)); const hot = secs <= 5; p.classList.toggle('hot', hot); p.classList.toggle('warm', !hot && f < 0.5); p.classList.toggle('beat', busy && hot && secs > 0); if (p.firstChild.textContent !== String(secs)) p.firstChild.textContent = secs; }
  if (secs !== lastTick) { lastTick = secs; if (busy && secs <= 5 && secs > 0) play.tick(); }
}
setInterval(clock, 50); addEventListener('resize', render);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (guide) closeGuide(); else { panel = null; render(); } } });

// The entry page can send people straight to a table with friends.
const straight = new URLSearchParams(location.search).has('friends') && !code; if (straight) history.replaceState(null, '', location.pathname);

// The numerals must be loaded before a card is drawn.
render();
Promise.all(['800 40px "Barlow Condensed"', 'italic 800 40px "Barlow Condensed"'].map((f) => document.fonts.load(f, '0123456789JQKA'))).catch(() => {}).then(() => {
  drawSheet(low ? 0.75 : 1).toBlob((b) => { document.documentElement.style.setProperty('--sheet', `url(${URL.createObjectURL(b)})`); });
  try { table = new Table(el('table'), { low }); demo = new Demo(table); demoTable(); } catch (e) { console.error('WebGL unavailable', e); table = null; }
  ready = true; render(); connect(); if (straight) openTable();
});
window.__game = { get S() { return S; }, get table() { return table; }, send }; // for automated tests
