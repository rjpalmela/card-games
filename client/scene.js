import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as TX from './textures.js';
import { seatOf } from '../shared/trick.js';

const { PLAYER_COLORS, COLS, ROWS, BACK } = TX; const SEATS = [0, 1, 2, 3];
const UP = new THREE.Vector3(0, 1, 0); const CW = 1.3; const CH = 1.82; const MAXFAN = 13;
// How big the cards of a trick are and how far from the middle: on a small screen they fill the mat.
const TRICK = { size: 1.38, x: 2.02, z: 1.34 }; const TRICK_LOW = { size: 1.86, x: 2.6, z: 1.74 };
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const flat = (yaw, faceUp) => new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(faceUp ? -Math.PI / 2 : Math.PI / 2, 0, faceUp ? 0 : Math.PI)));

export class Table {
  constructor(el, { low = false } = {}) {
    this.low = low; this.lay = low ? TRICK_LOW : TRICK; this.sharp = Math.min(devicePixelRatio, low ? 2.5 : 2); this.slow = 0;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#120F22'); this.scene.fog = new THREE.Fog('#120F22', 20, 40);
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.4;
    this.cam = new THREE.PerspectiveCamera(36, 1, 0.1, 100); this.camPos = new THREE.Vector3(0, 13, 13); this.orbit = { a: 0, p: 0 };
    this.tweens = new Set(); this.me = 0; this.last = 0; this.trick = [];
    this.lights(); this.furniture(); this.input(el); this.resize(); addEventListener('resize', () => this.resize());
    r.setAnimationLoop((t) => this.frame(t));
  }
  lights() {
    const s = new THREE.SpotLight('#FFE6C4', 520, 60, 0.7, 0.65, 1.9); s.position.set(2.5, 15, 3); s.castShadow = true;
    s.shadow.mapSize.setScalar(this.low ? 1024 : 2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 4; s.shadow.camera.near = 6; s.shadow.camera.far = 26;
    const fill = new THREE.DirectionalLight('#A9A2FF', 0.7); fill.position.set(-8, 9, -10); this.scene.add(s, s.target, fill);
  }
  tex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.renderer.capabilities.getMaxAnisotropy(); return t; }
  mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
  // My seat is nearest; seat + 1 sits on my right.
  yaw(seat) { return ((seat - this.me) * Math.PI) / 2; }
  place(seat, x, y, z) { return new THREE.Vector3(x, y, z).applyAxisAngle(UP, this.yaw(seat)); }

  furniture() {
    const wood = this.tex(TX.drawWood(1024)); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(1.3, 1.3);
    const top = this.mesh(new THREE.CylinderGeometry(7.3, 7.05, 0.6, 96), [new THREE.MeshStandardMaterial({ color: '#4A2A1A', roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.48 }), new THREE.MeshStandardMaterial({ color: '#2a170d' })], false);
    top.position.y = -0.3; this.scene.add(top);
    const mat = this.mesh(new THREE.CylinderGeometry(4.75, 4.75, 0.04, 96), new THREE.MeshStandardMaterial({ color: '#17614A', roughness: 0.95 }), false); mat.position.y = 0.02; this.scene.add(mat);
    // The ring wears the colour of whoever is to play.
    this.ringMat = new THREE.MeshStandardMaterial({ color: '#FFF6E4', roughness: 0.5, emissive: '#FFF6E4', emissiveIntensity: 0.2 }); this.ringColor = new THREE.Color('#FFF6E4');
    const band = this.mesh(new THREE.RingGeometry(4.36, 4.5, 96), this.ringMat, false); band.rotation.x = -Math.PI / 2; band.position.y = 0.045; this.scene.add(band);
    this.cardMat = new THREE.MeshStandardMaterial({ map: this.tex(TX.drawSheet(this.low)), roughness: 0.75, color: '#D6D2CC' }); this.geos = {};
  }
  geo(n) {
    if (this.geos[n]) return this.geos[n];
    const r = 0.13; const w = CW / 2; const h = CH / 2; const s = new THREE.Shape();
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new THREE.ShapeGeometry(s, 6); const p = g.attributes.position; const uv = g.attributes.uv; const c = n % COLS; const row = Math.floor(n / COLS);
    for (let i = 0; i < p.count; i++) uv.setXY(i, (c + p.getX(i) / CW + 0.5) / COLS, 1 - (row + 0.5 - p.getY(i) / CH) / ROWS);
    return (this.geos[n] = g);
  }
  // A card is two thin sheets; -1 shows a back on both sides.
  card(face) { const g = new THREE.Group(); const f = this.mesh(this.geo(face < 0 ? BACK : face), this.cardMat); f.position.z = 0.006; const b = this.mesh(this.geo(BACK), this.cardMat); b.position.z = -0.006; b.rotation.y = Math.PI; g.add(f, b); return g; }

  setup(me = 0, colors = PLAYER_COLORS) {
    this.dyn?.removeFromParent(); this.dyn = new THREE.Group(); this.scene.add(this.dyn); this.tweens.clear();
    this.me = me; this.colors = colors; this.trick = []; this.counts = [0, 0, 0, 0]; this.piles = [[], [], [], []]; this.cheer = null; this.dealt = null; this.run = (this.run ?? 0) + 1;
    this.people(); this.fans = SEATS.map((seat) => {
      const g = new THREE.Group(); g.position.copy(this.place(seat, 0, 0.95, 6)); g.rotation.y = this.yaw(seat); g.visible = seat !== me; this.dyn.add(g);
      const l = Array.from({ length: MAXFAN }, () => { const c = this.card(-1); c.visible = false; g.add(c); return c; }); return { g, l };
    });
    this.deck = new THREE.Group(); for (let i = 0; i < 9; i++) { const c = this.card(-1); c.quaternion.copy(flat(0.02 * (i % 3), false)); c.position.y = 0.05 + i * 0.045; this.deck.add(c); }
    this.deck.visible = false; this.dyn.add(this.deck);
  }
  people() {
    const std = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
    const pts = [[0, 0], [1.45, 0], [1.55, 0.4], [1.3, 1.6], [0.95, 2.5], [0.5, 3.05], [0.42, 3.3]].map(([x, y]) => new THREE.Vector2(x, y)); const body = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36), 40);
    this.folk = this.colors.map((col, i) => {
      const g = new THREE.Group(); if (i === this.me) return g; const skin = std('#D9A877', 0.55); const hair = std(['#3A2418', '#C8742E', '#22252E', '#E8E2D4'][i], 0.7);
      const h = this.mesh(new THREE.SphereGeometry(0.92, 36, 28), skin); h.position.y = 4; g.add(this.mesh(body, std(col)), h);
      for (const x of [-0.3, 0.3]) { const e = this.mesh(new THREE.SphereGeometry(0.085, 12, 10), std('#16181D', 0.2), false); e.position.set(x, 4.1, 0.87); g.add(e); }
      const cap = this.mesh(new THREE.SphereGeometry(0.97, 32, 20, 0, Math.PI * 2, 0, [1.25, 1.5, 1.15, 1.35][i]), hair); cap.position.y = 4.04; cap.rotation.x = -0.35; g.add(cap);
      if (i === 1) { const bun = this.mesh(new THREE.SphereGeometry(0.38, 20, 16), hair); bun.position.set(0, 5.05, -0.3); g.add(bun); }
      if (i === 2) { const brim = this.mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.08, 36), std(col, 0.6)); brim.position.y = 4.6; const crown = this.mesh(new THREE.CylinderGeometry(0.72, 0.85, 0.6, 36), std(col, 0.6)); crown.position.y = 4.9; g.add(brim, crown); }
      g.scale.setScalar(0.72); g.position.copy(this.place(i, 0, -1.7, 8.4)); g.rotation.y = this.yaw(i) + Math.PI; g.userData.base = -1.7; this.dyn.add(g); return g;
    });
  }

  setCounts(n) {
    this.counts = [...n]; this.fans.forEach(({ l }, seat) => { const k = Math.min(MAXFAN, n[seat]); const step = Math.min(0.13, 1.25 / Math.max(1, k)); l.forEach((c, i) => { c.visible = i < k; if (i >= k) return; const a = (i - (k - 1) / 2) * step; c.position.set(Math.sin(a) * 2.6, Math.cos(a) * 2.6 - 2.6, i * 0.016); c.rotation.set(-0.28, 0, -a); c.scale.setScalar(0.82); }); });
  }
  setTurn(seat) { this.ringColor.set(seat >= 0 ? this.colors[seat] : '#FFF6E4'); }
  // Cards of a trick lie before their players, all readable from my seat.
  slot(seat, i) { const k = (seat - this.me) & 3; const { x, z } = this.lay; return new THREE.Vector3([0, x, 0, -x][k], 0.07 + i * 0.012, [z, 0, -z, 0][k]); }
  hold(seat) { return this.place(seat, 0, seat === this.me ? 1.8 : 1, seat === this.me ? 7 : 5.7); }
  put(seat, id, now = false) {
    const c = this.card(id); const i = this.trick.length; const to = this.slot(seat, i); const lean = [0, 0.07, -0.04, -0.07][(seat - this.me) & 3];
    c.userData = { id, seat }; c.quaternion.copy(flat(lean, true)); c.scale.setScalar(this.lay.size); this.dyn.add(c); this.trick.push(c); if (now) { c.position.copy(to); return; }
    const from = this.hold(seat); c.position.copy(from); this.tween(380, (k) => { const e = ease(k); c.position.lerpVectors(from, to, e); c.position.y += Math.sin(e * Math.PI) * 0.8; }, c);
  }
  pile(seat, i) { return this.place(seat, 2.75, 0.05 + i * 0.035, 3.05); }
  // The winner takes the trick: the four cards close up, turn over and go to the pile.
  take(seat) {
    const l = this.trick; this.trick = []; if (!l.length) return; const i = this.piles[seat].length; const to = this.pile(seat, i); const q1 = flat(this.yaw(seat) + (i % 2 ? Math.PI / 2 : 0), false); const run = this.run;
    const start = l.map((c) => [c.position.clone(), c.quaternion.clone()]);
    this.tween(560, (k) => { const e = ease(k); l.forEach((c, n) => { c.position.lerpVectors(start[n][0], to, e); c.position.y += Math.sin(e * Math.PI) * (0.5 + n * 0.05); c.quaternion.slerpQuaternions(start[n][1], q1, Math.max(0, e * 1.4 - 0.4)); c.scale.setScalar(this.lay.size - (this.lay.size - 0.7) * e); }); }).then(() => { l.forEach((c) => c.removeFromParent()); if (run === this.run) this.heap(seat); });
    this.piles[seat].push(null); // keeps the place until the cards land
  }
  heap(seat) { const at = this.piles[seat].indexOf(null); if (at < 0) return; const c = this.card(-1); c.scale.setScalar(0.7); c.position.copy(this.pile(seat, at)); c.quaternion.copy(flat(this.yaw(seat) + (at % 2 ? Math.PI / 2 : 0), false)); this.dyn.add(c); this.piles[seat][at] = c; }
  // Everything at once, with no movement: on arrival and for a new hand.
  sync(s) {
    for (const c of this.trick) c.removeFromParent(); this.trick = []; for (const l of this.piles) { for (const c of l) c?.removeFromParent(); l.length = 0; }
    this.setCounts(s.counts); s.trick.forEach((id, i) => this.put(seatOf(s, i), id, true)); s.won.forEach((n, p) => { for (let i = 0; i < n; i++) { this.piles[p].push(null); this.heap(p); } }); this.setTurn(s.turn);
  }
  fly(from, to, n = 1, done) { // face-down cards: from the deck, or from hand to hand
    const run = this.run;
    for (let i = 0; i < n; i++) setTimeout(() => { if (run !== this.run) return; const c = this.card(-1); c.quaternion.copy(flat(this.yaw(to), false)); this.dyn.add(c); this.tween(420, (k) => { const e = ease(k); c.position.lerpVectors(from, this.hold(to), e); c.position.y += Math.sin(e * Math.PI) * 1.3; }).then(() => { c.removeFromParent(); if (run === this.run && i === n - 1) done?.(); }); }, i * 90);
  }
  swap(by) { SEATS.forEach((p) => this.fly(this.hold(p), (p + by) & 3, 3)); }
  // One card at a time from the dealer, face down, into an untidy heap in front of each player.
  dealOut(dealer, dir, size, tick) {
    this.setCounts([0, 0, 0, 0]); const run = this.run; this.dealt = []; this.deck.visible = true; this.deck.position.copy(this.place(dealer, -2.7, 0, 2.75)); this.deck.rotation.y = this.yaw(dealer); const from = this.deck.position.clone().setY(0.5);
    const live = () => run === this.run && this.dealt; const off = (n) => (Math.random() - 0.5) * n; const total = size * 4;
    for (let n = 0; n < total; n++) setTimeout(() => {
      if (!live()) return; const s = (dealer + (n + 1) * dir) & 3; const k = Math.floor(n / 4); const c = this.card(-1); c.userData.seat = s; const to = this.place(s, off(1.1), 0.06 + k * 0.022, 3.15 + off(0.6)); const q0 = flat(this.yaw(dealer), false); const q1 = flat(this.yaw(s) + off(1.5), false);
      c.scale.setScalar(0.92); this.dyn.add(c); this.dealt.push(c); this.tween(420, (t) => { const e = ease(t); c.position.lerpVectors(from, to, e); c.position.y += Math.sin(e * Math.PI) * 0.55; c.quaternion.slerpQuaternions(q0, q1, e); }, c); if (n === total - 1) this.deck.visible = false; if (n % 4 === 0) tick?.();
    }, (n * 2050) / total);
  }
  // The deal is over: everyone picks up their heap.
  gather(counts) {
    const l = this.dealt; this.dealt = null; this.deck.visible = false; if (!l?.length) return this.setCounts(counts); this.counts = [...counts]; const run = this.run;
    for (const c of l) { const from = c.position.clone(); const to = this.hold(c.userData.seat); const q0 = c.quaternion.clone(); const q1 = flat(this.yaw(c.userData.seat), false); this.tween(380, (t) => { const e = ease(t); c.position.lerpVectors(from, to, e); c.quaternion.slerpQuaternions(q0, q1, e); }, c).then(() => c.removeFromParent()); }
    setTimeout(() => { if (run === this.run) this.setCounts(this.counts); }, 380);
  }
  win(seats) { this.cheer = { p: seats, t: performance.now() }; }

  tween(ms, fn, key) { return new Promise((done) => { if (key) for (const t of this.tweens) if (t.key === key) this.tweens.delete(t); this.tweens.add({ t0: performance.now(), ms, fn, done, key }); }); }
  resize() { const w = innerWidth; const h = innerHeight; this.renderer.setPixelRatio(this.sharp); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.setViewOffset(w, h, 0, h * 0.075, w, h); this.cam.updateProjectionMatrix(); }
  input(el) {
    let p = null; let moved = 0;
    el.addEventListener('pointerdown', (e) => { p = [e.clientX, e.clientY]; moved = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!p) return; const dx = e.clientX - p[0]; const dy = e.clientY - p[1]; p = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { this.orbit.a = Math.max(-0.7, Math.min(0.7, this.orbit.a - dx * 0.004)); this.orbit.p = Math.max(-0.5, Math.min(0.35, this.orbit.p - dy * 0.003)); } });
    for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, () => { p = null; });
  }
  // A phone that cannot keep up while cards move gets fewer pixels instead of a jerky table.
  pace(ms) { if (!this.low || this.sharp <= 1.7 || ms > 250) return; this.slow = Math.max(0, this.slow + (ms > 30 ? 1 : -1)); if (this.slow > 45) { this.slow = 0; this.sharp = Math.max(1.7, this.sharp - 0.4); this.resize(); } }
  frame(t) {
    const quiet = !this.tweens.size; if (quiet && t - this.last < (this.low ? 32 : 15)) return; if (!quiet && !this.still) this.pace(t - this.last); this.still = quiet; const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; const now = performance.now();
    for (const w of [...this.tweens]) { const k = Math.min(1, (now - w.t0) / w.ms); w.fn(k); if (k >= 1) { this.tweens.delete(w); w.done(); } }
    const z = 1 / Math.min(1, this.cam.aspect / 1.55); const s = new THREE.Spherical().setFromVector3(new THREE.Vector3(0, 11.3 * z, 12.6 * z)); s.theta += this.orbit.a; s.phi = Math.min(1.25, Math.max(0.1, s.phi + this.orbit.p));
    this.camPos.lerp(new THREE.Vector3().setFromSpherical(s), 1 - Math.exp(-dt * 5)); this.cam.position.copy(this.camPos); this.cam.lookAt(0, 0.3, 0);
    this.ringMat.color.lerp(this.ringColor, 1 - Math.exp(-dt * 6)); this.ringMat.emissive.copy(this.ringMat.color);
    this.folk?.forEach((g, i) => { if (g.userData.base === undefined) return; const c = this.cheer?.p.includes(i) ? Math.max(0, 1 - (now - this.cheer.t) / 1800) : 0; g.rotation.z = Math.sin(t / 1700 + i * 2) * 0.018; g.position.y = g.userData.base + Math.abs(Math.sin((now / 1000) * 9)) * 0.55 * c; });
    this.renderer.render(this.scene, this.cam);
  }
}
