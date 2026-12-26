// Moteur : physique, économie, sauvegarde. Aucun accès au DOM, donc testable avec Node.
import { W, tierValue, radius, biome, GEYSERS, ROOTS } from './data.js';

export const MUSH_HALF = 46;
export const MAX_MUSH = 10;
// Où apparaît chaque nouveau champignon (ensuite on le fait glisser).
const SPOTS = [[195, 95], [75, 125], [315, 125], [195, 215], [80, 245], [310, 245], [135, 60], [255, 60], [135, 170], [255, 170]];
const POWER = 640;
export const SHAKE_MAX = 10;  // multiplicateur quand on secoue à fond
const HIT_GAP = 0.05;         // une bestiole rapporte au plus 20 fois par seconde
const BRANCH = { x0: 0, x1: 150, y: 235 };

export function freshSave() {
  return { v: 1, spores: 0, earned: 0, total: 0, pearls: 0, biome: 0, best: 0,
    bought: 0, fused: 0, manure: 0, gloups: [1], mush: [{ x: 195, h: 95 }],
    cage: { on: false, x: 195, h: 190 }, roots: {}, seen: [1], merges: 0, bounces: 0, rate: 0, last: Date.now(), tips: 0,
    opts: { sound: true, music: true } };
}

export class Game {
  constructor(save) {
    this.s = Object.assign(freshSave(), save || {});
    // Anciennes racines remplacées : les perles sont rendues.
    for (const [id, cost] of [['nose', l => 3 + l * 2], ['fuse', l => 8 + l * 6]]) {
      for (let l = 0; l < (this.s.roots[id] || 0); l++) this.s.pearls += cost(l);
      delete this.s.roots[id];
    }
    this.groundY = 600; this.top = 120;
    this.events = [];      // lus par le rendu et l'audio à chaque image
    this.t = 0; this.acc = 0;
    this.fusing = null; this.fly = null; this.flyT = 35; this.boost = 0;
    this.earnWin = 0; this.winT = 0;
    this.held = null;
    this.shake = 0; this.live = 0; this.liveWin = 0; this.liveT = 0; this.suck = 0;
    this.cg = null; if (this.caged) this.openCage();
    this.gs = [];
    this.loadGloups();
  }
  root(id) { return this.s.roots[id] || 0; }
  get b() { return biome(this.s.biome); }
  setBounds(groundY, top) {
    const dy = groundY - this.groundY;
    this.groundY = groundY; this.top = top;
    for (const g of this.gs) g.y += dy;
    if (this.cg) { this.cg.y += dy; this.cg.ty += dy; }
  }
  ground(x) { return this.groundY - this.b.ground(Math.max(0, Math.min(W, x))); }
  slope(x) { return (this.ground(x + 3) - this.ground(x - 3)) / 6; }
  mushY(m) { return Math.max(this.top + (m.a ? 0 : 30), this.ground(m.x) - m.h); }
  // Angle du chapeau : 0 au sol, 90 sur le mur gauche, 180 au plafond, 270 sur le mur droit.
  stem(m, y) { return m.a === 90 ? m.x : m.a === 270 ? W - m.x : m.a === 180 ? y : this.ground(m.x) - y; }
  turn(m) { m.a = ((m.a || 0) + 90) % 360; this.moveMush(m, m.x, this.mushY(m)); this.events.push({ k: 'turn', x: m.x, y: this.mushY(m) }); }
  // Les champignons encore libres : les quatre premiers forment la mini-case quand elle est ouverte.
  get freeMush() { return this.cg ? this.s.mush.slice(4) : this.s.mush; }

  // --- mini-case : quatre champignons tournés vers l'intérieur ---
  get caged() { return this.s.cage.on && this.s.mush.length >= 4; }
  openCage() {
    const c = this.s.cage, y = this.groundY - c.h;
    this.cg = { x: c.x, y, tx: c.x, ty: y, vx: 0, vy: 0, side: 116, hit: [-9, -9, -9, -9] };
  }
  toggleCage() {
    if (this.s.mush.length < 4) return false;
    this.s.cage.on = !this.s.cage.on;
    if (this.s.cage.on) { this.openCage(); this.suck = 1.6; } else { this.cg = null; for (const g of this.gs) { g.in = false; g.vy -= 200; } }
    this.events.push({ k: 'cage', on: this.s.cage.on }); return true;
  }
  moveCage(x, y) {
    const c = this.cg, m = c.side / 2 + 20;
    c.tx = Math.max(m, Math.min(W - m, x)); c.ty = Math.max(this.top + m - 24, Math.min(this.groundY - m - 34, y));
    this.s.cage.x = c.tx; this.s.cage.h = this.groundY - c.ty;
  }
  get shakeMult() { return 1 + (SHAKE_MAX - 1) * this.shake; }
  addShake(v) { this.shake = Math.min(1, this.shake + v); }
  // Le téléphone est secoué : tout le monde valse.
  jolt(ax, ay) {
    const a = Math.hypot(ax, ay); if (a < 2.5) return;
    this.addShake(a / 260);
    for (const g of this.gs) if (g !== this.held) { g.vx -= ax * 13; g.vy += ay * 13; }
  }
  stepCage(dt) {
    const c = this.cg; let area = 0;
    for (const g of this.gs) if (g.in) area += g.r * g.r * 3.14;
    c.side += (Math.max(116, Math.min(236, Math.sqrt(area / 0.4))) - c.side) * Math.min(1, 4 * dt);
    this.moveCage(c.tx, c.ty);
    const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), mv = Math.min(d, d * 26 * dt + 40 * dt, 1700 * dt), k = d ? mv / d : 0;
    c.vx = dx * k / dt; c.vy = dy * k / dt; c.x += dx * k; c.y += dy * k;
    const v = Math.hypot(c.vx, c.vy); if (v > 220) this.addShake(v / 1100 * dt);
  }
  // Rebond sur les quatre parois ; la case elle-même peut bouger, donc on raisonne en vitesse relative.
  bounceCage(g, dt) {
    const c = this.cg, h = c.side / 2 - g.r; g.heat = Math.min(1, (g.heat || 0) + dt * 0.5);
    const push = 330 + 260 * g.heat + 420 * this.shake;
    for (const [i, nx, ny, s] of [[0, 0, -1, 1.15], [1, 1, 0, 1], [2, 0, 1, 0.9], [3, -1, 0, 1]]) {
      const off = (g.x - c.x) * nx + (g.y - c.y) * ny; // distance au centre, le long de la normale
      if (off > -h) continue;
      g.x += nx * (-h - off); g.y += ny * (-h - off);
      const rv = (g.vx - c.vx) * nx + (g.vy - c.vy) * ny; if (rv >= 0) continue;
      const out = Math.min(1000, Math.max(push * s, -rv * 0.85));
      g.vx += nx * (out - rv); g.vy += ny * (out - rv);
      const j = (Math.random() - 0.5) * 220; g.vx += ny * j; g.vy += nx * j;
      c.hit[i] = this.t; this.hit(g, g.x - nx * g.r, g.y - ny * g.r, true);
    }
  }
  branch() { return this.b.branch ? { ...BRANCH, y: this.groundY - BRANCH.y } : null; }

  loadGloups() {
    this.gs = [];
    this.s.gloups.forEach((t, i) => this.add(t, 60 + (i * 83) % 270, this.top + 40 + (i % 4) * 30));
  }
  add(tier, x, y, vx = 0, vy = 0) {
    const g = { id: Math.random(), t: tier, x, y, vx, vy, r: radius(tier), combo: 0, sq: 0, rot: 0, air: 0, blink: Math.random() * 4, born: this.t };
    this.gs.push(g);
    if (!this.s.seen.includes(tier)) {
      this.s.seen.push(tier); this.s.pearls += 1;
      this.events.push({ k: 'new', t: tier });
    }
    return g;
  }

  // --- économie ---
  get cap() { return 14 + this.root('cap'); }
  get seedTier() { return 1 + this.root('seed'); }
  get comboMax() { return 3 + this.root('combo'); }
  value(t) {
    return tierValue(t) * this.b.mult * Math.pow(1.3, this.s.manure) * (1 + 0.3 * this.root('spore')) * (this.boost > 0 ? 3 : 1);
  }
  costGloup() { return Math.ceil(this.b.mult * 8 * Math.pow(1.075, this.s.bought) * tierValue(this.seedTier) ** 0.8); }
  costMush() { const n = this.s.mush.length; return n >= MAX_MUSH ? Infinity : Math.ceil(this.b.mult * 40 * Math.pow(5, n - 1)); }
  costManure() { return Math.ceil(this.b.mult * 45 * Math.pow(1.95, this.s.manure)); }
  costFuse() { return Math.ceil(this.b.mult * 14 * Math.pow(1.08, this.s.fused) * (1 - 0.1 * this.root('glue'))); }
  // Les deux plus petites bestioles identiques.
  pair() {
    const by = {};
    for (const g of [...this.gs].sort((a, b) => a.t - b.t)) { if (by[g.t]) return [by[g.t], g]; by[g.t] = g; }
    return null;
  }
  hasPair() { return !!this.pair(); }
  buyFuse() {
    if (this.fusing) return false;
    const p = this.pair(); if (!p || !this.pay(this.costFuse())) return false;
    this.s.fused++; if (this.held === p[0] || this.held === p[1]) this.held = null;
    this.fusing = { a: p[0], b: p[1], t: 0 }; return true;
  }
  // Plein : il faut fusionner. Sauf s'il n'y a rien à fusionner, pour ne jamais être coincé.
  full() { return this.gs.length >= this.cap && this.hasPair(); }
  pay(c) { if (this.s.spores < c) return false; this.s.spores -= c; return true; }
  buyGloup() {
    if (this.full() || !this.pay(this.costGloup())) return false;
    this.s.bought++; this.sneeze(this.seedTier); return true;
  }
  buyMush() {
    if (!this.pay(this.costMush())) return false;
    const [x, h] = SPOTS.find(([x, h]) => !this.s.mush.some(m => Math.abs(m.x - x) < 60 && Math.abs(m.h - h) < 45)) || SPOTS[this.s.mush.length];
    this.s.mush.push({ x, h: Math.min(h, this.ground(x) - this.top - 95), a: 0 });
    this.events.push({ k: 'mush', x }); return true;
  }
  buyManure() { if (!this.pay(this.costManure())) return false; this.s.manure++; this.events.push({ k: 'manure' }); return true; }
  buyRoot(id) {
    const r = ROOTS.find(r => r.id === id), l = this.root(id);
    if (l >= r.max || this.s.pearls < r.cost(l)) return false;
    this.s.pearls -= r.cost(l); this.s.roots[id] = l + 1; return true;
  }
  sneeze(tier) {
    this.events.push({ k: 'sneeze' });
    return this.add(tier, W / 2, this.top + 12, (Math.random() - 0.5) * 260, 60);
  }
  // Le rythme « normal » (hors ligne) ignore les secousses et la frénésie.
  earn(v, base = v) {
    this.s.spores += v; this.s.earned += v; this.s.total += v; this.earnWin += base; this.liveWin += v;
  }
  canTravel() { return this.s.earned >= this.b.goal; }
  travelReward() { return 6 + this.s.biome * 4; }
  // La somme gagnée depuis le début du niveau a atteint l'objectif : on recommence, plus haut.
  travel() {
    if (!this.canTravel()) return false;
    const s = this.s;
    s.pearls += this.travelReward(); s.biome++; s.best = Math.max(s.best, s.biome);
    Object.assign(s, { spores: 0, earned: 0, bought: 0, fused: 0, manure: 0, rate: 0, gloups: [this.seedTier], mush: [{ x: 195, h: 95 }] });
    s.spores = this.costGloup() * this.root('stash') * 2.5;
    this.boost = 0; this.held = null; this.fusing = null; this.fly = null; this.earnWin = this.winT = 0;
    s.cage.on = false; this.cg = null; this.shake = 0; this.live = this.liveWin = 0;
    this.loadGloups();
    this.events.push({ k: 'travel' });
    return true;
  }

  // --- luciole ---
  catchFly() {
    if (!this.fly) return null;
    const f = this.fly; this.fly = null; this.flyT = 50 + Math.random() * 45;
    this.boost = 20; this.events.push({ k: 'fly', x: f.x, y: f.y });
    return true;
  }

  // --- fusion ---
  merge(a, b) {
    const mine = this.held === a || this.held === b;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, t = a.t;
    this.gs = this.gs.filter(g => g !== a && g !== b);
    if (this.held === a || this.held === b) this.held = null;
    this.s.merges++;
    const n = this.add(t + 1, x, y, 0, -320);
    n.sq = 0.5; if (mine && this.fingers) this.hold(n); // on garde la nouvelle bestiole en main
    this.events.push({ k: 'merge', x, y, t: n.t });
    return n;
  }

  // --- boucle ---
  update(dt) {
    this.acc = Math.min(this.acc + dt, 0.1);
    const h = 1 / 120;
    while (this.acc >= h) { this.step(h); this.acc -= h; }
  }
  step(dt) {
    const s = this.s, b = this.b; this.t += dt;
    if (this.boost > 0) this.boost -= dt;
    this.winT += dt;
    if (this.winT > 5) {
      const r = this.earnWin / this.winT;
      s.rate = s.rate ? s.rate * 0.7 + r * 0.3 : r; this.winT = this.earnWin = 0;
    }
    this.shake = Math.max(0, this.shake - dt * (0.25 + this.shake * 0.45)); this.suck = Math.max(0, this.suck - dt);
    if ((this.liveT += dt) > 0.5) { this.live += (this.liveWin / this.liveT - this.live) * 0.55; this.liveT = this.liveWin = 0; }
    if (this.cg) this.stepCage(dt);
    if (this.held) this.stepHeld(dt);
    if (this.fusing) {
      const f = this.fusing, { a, b: q } = f; f.t += dt;
      const mx = (a.x + q.x) / 2, my = (a.y + q.y) / 2, k = 1 - Math.exp(-(6 + f.t * 30) * dt);
      for (const g of [a, q]) { g.x += (mx - g.x) * k; g.y += (my - g.y) * k; g.vx = g.vy = 0; }
      if (Math.hypot(a.x - q.x, a.y - q.y) < a.r * 0.9) { this.fusing = null; this.merge(a, q); }
    }
    if (this.fly) {
      const f = this.fly; f.age += dt; f.x += f.dir * 38 * dt; f.y = f.y0 + Math.sin(f.age * 2.3) * 26;
      if (f.x < -40 || f.x > W + 40) { this.fly = null; this.flyT = 40; }
    } else if ((this.flyT -= dt) <= 0) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const y0 = this.top + 60 + Math.random() * 110;
      this.fly = { x: dir > 0 ? -25 : W + 25, y: y0, y0, dir, age: 0 };
    }

    const wind = b.wind ? b.wind * Math.sin(this.t * 0.45) : 0;
    const magnet = 70 + this.root('magnet') * 35;
    const br = this.branch();
    for (const g of this.gs) {
      g.sq *= Math.exp(-9 * dt); g.air += dt;
      if (g === this.held || this.isFusing(g)) continue;
      const py = g.y;
      g.vy += b.g * dt; g.vx += wind * dt; g.vx *= 1 - 0.25 * dt;
      if (this.held && this.held.t === g.t) {
        const dx = this.held.x - g.x, dy = this.held.y - g.y, d = Math.hypot(dx, dy);
        if (d < magnet) { g.vx += dx / d * 2600 * dt; g.vy += dy / d * 2600 * dt; }
      }
      const sp = Math.hypot(g.vx, g.vy); if (sp > 1100) { g.vx *= 1100 / sp; g.vy *= 1100 / sp; }
      g.x += g.vx * dt; g.y += g.vy * dt; g.rot += g.vx * dt * 0.012; g.rot *= 1 - 1.2 * dt;
      const cage = this.cg;
      if (cage) {
        const dx = cage.x - g.x, dy = cage.y - g.y, h = cage.side / 2;
        if (!g.in && this.suck > 0) { const d = Math.hypot(dx, dy) || 1; g.vx = dx / d * 620; g.vy = dy / d * 620; }
        if (!g.in && Math.abs(dx) < h - 6 && Math.abs(dy) < h - 6) { g.in = true; g.heat = 0; }
        if (g.in) { this.bounceCage(g, dt); continue; }
      }
      if (g.x < g.r) { g.x = g.r; g.vx = Math.abs(g.vx) * 0.8; }
      if (g.x > W - g.r) { g.x = W - g.r; g.vx = -Math.abs(g.vx) * 0.8; }
      if (g.y < this.top - 40) { g.y = this.top - 40; g.vy = Math.abs(g.vy) * 0.3; }

      for (const m of this.freeMush) if (this.touch(g, m)) break;
      if (g.vy > 0) {
        if (br && g.x > br.x0 && g.x < br.x1 && py + g.r <= br.y + 5 && g.y + g.r >= br.y) {
          g.y = br.y - g.r; g.vy = -300; g.vx += 40 + Math.random() * 60; g.sq = 0.25; g.air = 0;
        }
      }
      const gy = this.ground(g.x);
      if (g.y + g.r > gy) this.land(g, gy);
    }
    this.collide();
    if (this.held) {
      const a = this.held;
      const m = this.gs.find(g => g !== a && g.t === a.t && Math.hypot(g.x - a.x, g.y - a.y) < a.r + g.r + 7);
      if (m && !this.isFusing(m) && !(this.shake > 0.25 && this.cg && m.in)) { // en pleine secousse, on ne fusionne pas par accident
        if (this.pay(this.costFuse())) { this.s.fused++; this.merge(a, m); }
        else if (this.t - (this.poorT || -9) > 1.5) { this.poorT = this.t; this.events.push({ k: 'poor', x: a.x, y: a.y, v: this.costFuse() }); }
      }
    }
  }
  // Un champignon ne renvoie que d'un côté : on le traverse par derrière, ce qui permet de piéger une bestiole.
  touch(g, m) {
    const a = m.a || 0, nx = a === 90 ? 1 : a === 270 ? -1 : 0, ny = a === 0 ? -1 : a === 180 ? 1 : 0;
    const vn = g.vx * nx + g.vy * ny; if (vn >= 0) return false;
    const dx = g.x - m.x, dy = g.y - this.mushY(m), side = dx * -ny + dy * nx, u = side / MUSH_HALF;
    if (Math.abs(side) > MUSH_HALF + g.r * 0.35) return false;
    const gap = dx * nx + dy * ny + u * u * 13 - g.r;
    if (gap > 0 || gap < -11) return false;
    g.x -= nx * gap; g.y -= ny * gap;
    const quick = this.t - (g.lastHit || -9) < 0.45; g.heat = quick ? Math.min(1, (g.heat || 0) + 0.12) : 0;
    const base = a === 0 ? POWER * (this.b.g < 700 ? 0.86 : 1) : a === 180 ? 380 : 480;
    const p = base * (0.96 + Math.random() * 0.08) + 260 * g.heat + 300 * this.shake;
    if (a === 0) { g.vy = -p; g.vx = g.vx * 0.55 + u * 95 + (Math.random() - 0.5) * 36; }
    else if (a === 180) { g.vy = p; g.vx = g.vx * 0.8 + (Math.random() - 0.5) * 60; }
    else { g.vx = nx * p; g.vy = g.vy * 0.7 - 110; }
    m.hit = this.t; this.hit(g, g.x - nx * g.r, g.y - ny * g.r, false);
    return true;
  }
  // Toute touche de champignon paie, quel que soit le côté.
  hit(g, x, y, cage) {
    g.sq = cage ? 0.25 : 0.42; g.air = 0;
    if (this.t - (g.lastHit || -9) < HIT_GAP) return;
    g.lastHit = this.t; g.combo = Math.min(g.combo + 1, (this.comboMax - 1) * 4);
    const mult = 1 + g.combo / 4, crit = Math.random() < this.root('crit') * 0.03;
    const v = this.value(g.t) * mult * (crit ? 8 : 1);
    this.earn(v * this.shakeMult, v / (this.boost > 0 ? 3 : 1)); this.s.bounces++;
    this.events.push({ k: 'boing', x, y, v: v * this.shakeMult, t: g.t, crit, mult, cage });
  }
  // Bestiole tenue au doigt : la frotter contre les champignons paie aussi, et elle bouscule les autres.
  stepHeld(dt) {
    const g = this.held, px = g.px ?? g.x, py = g.py ?? g.y, mx = g.x - px, my = g.y - py;
    g.px = g.x; g.py = g.y;
    const f = Math.min(1, dt * 30); g.hx = (g.hx || 0) + (mx / dt - (g.hx || 0)) * f; g.hy = (g.hy || 0) + (my / dt - (g.hy || 0)) * f;
    const v = Math.hypot(g.hx, g.hy); if (v > 350) this.addShake(Math.min(v, 2500) / 1500 * dt);
    if (!mx && !my) return;
    const cross = (nx, ny, cx, cy, half) => { // franchit la surface pendant ce pas ?
      const a = (px - cx) * nx + (py - cy) * ny - g.r, b = (g.x - cx) * nx + (g.y - cy) * ny - g.r;
      if (a < 0 || b >= 0) return false; const k = a / (a - b);
      return Math.abs((px + mx * k - cx) * -ny + (py + my * k - cy) * nx) < half + g.r * 0.4;
    };
    for (const m of this.freeMush) { const a = (m.a || 0) * Math.PI / 180, nx = Math.round(Math.sin(a)), ny = -Math.round(Math.cos(a)); if (cross(nx, ny, m.x, this.mushY(m), MUSH_HALF)) { m.hit = this.t; this.hit(g, g.x, g.y, false); } }
    const c = this.cg;
    if (c) [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([nx, ny], i) => { if (cross(nx, ny, c.x - nx * c.side / 2, c.y - ny * c.side / 2, c.side / 2)) { c.hit[i] = this.t; this.hit(g, g.x, g.y, true); } });
  }
  // Au sol, la série retombe à zéro et la bestiole saute toute seule vers le champi le plus proche.
  land(g, gy) {
    g.y = gy - g.r; g.combo = 0;
    const geyser = this.b.geyser && GEYSERS.find(x => Math.abs(x - g.x) < 24);
    if (geyser) {
      g.vy = -860; g.vx += (Math.random() - 0.5) * 120; g.sq = 0.5; g.air = 0;
      this.events.push({ k: 'geyser', x: geyser, y: gy }); return;
    }
    const sl = this.slope(g.x);
    if (this.b.slip) g.vx += sl * 60 + Math.sign(g.vx || 1) * 14;
    let near = this.cg ? { x: this.cg.x, h: this.groundY - this.cg.y } : null, bd = near ? 60 : 1e9;
    for (const m of this.freeMush) { if (m.a) continue; const d = Math.abs(m.x - g.x) + m.h * 0.3; if (d < bd) { bd = d; near = m; } }
    if (!near) near = { x: g.x, h: 60 };
    const hop = Math.min(this.cg ? 760 : 560, Math.max(250, Math.sqrt(2 * this.b.g * Math.max(40, (near.h || 60) + 34))));
    const time = 2 * hop / this.b.g;
    const want = Math.max(-190, Math.min(190, (near.x - g.x) / time));
    g.vx = g.vx * (this.b.slip ? 0.75 : 0.35) + want * (this.b.slip ? 0.35 : 0.65) + (Math.random() - 0.5) * 30;
    g.vy = -hop * (0.9 + Math.random() * 0.2); g.sq = 0.28; g.air = 0;
    this.events.push({ k: 'thud', x: g.x, y: gy, t: g.t });
  }
  isFusing(g) { return this.fusing && (g === this.fusing.a || g === this.fusing.b); }
  collide() {
    const a = this.gs;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      let p = a[i], q = a[j]; if (this.isFusing(p) || this.isFusing(q)) continue;
      if (q === this.held) [p, q] = [q, p];
      const dx = q.x - p.x, dy = q.y - p.y, R = p.r + q.r, d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 < 0.01) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (R - d) * 0.25;
      if (p === this.held) { // le doigt pousse sans être poussé
        q.x += nx * (R - d) * 0.6; q.y += ny * (R - d) * 0.6;
        const k = (q.vx - (p.hx || 0)) * nx + (q.vy - (p.hy || 0)) * ny; if (k < 0) { q.vx -= nx * k * 1.3; q.vy -= ny * k * 1.3; } continue;
      }
      p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o;
      const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (rv < 0) { const im = rv * 0.45; p.vx += im * nx; p.vy += im * ny; q.vx -= im * nx; q.vy -= im * ny; }
    }
  }

  // --- toucher ---
  pick(x, y) {
    if (this.fly && Math.hypot(this.fly.x - x, this.fly.y - y) < 40) return { k: 'fly' };
    const c = this.cg;
    if (c) { const d = Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) - c.side / 2; if (d > -8 && d < 34) return { k: 'cage', dx: c.x - x, dy: c.y - y }; }
    let best = null, bd = 1e9;
    for (const g of this.gs) { if (this.isFusing(g)) continue; const d = Math.hypot(g.x - x, g.y - y) - g.r; if (d < 16 && d < bd) { bd = d; best = g; } }
    if (best) return { k: 'gloup', g: best };
    if (c && Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) < c.side / 2) return { k: 'cage', dx: c.x - x, dy: c.y - y };
    for (const m of this.freeMush) {
      const my = this.mushY(m);
      if (m.a) { if (Math.abs(x - m.x) < (m.a === 180 ? MUSH_HALF : 34) && Math.abs(y - my) < (m.a === 180 ? 34 : MUSH_HALF)) return { k: 'mush', m, dx: m.x - x, dy: my - y }; continue; }
      if (Math.abs(x - m.x) < MUSH_HALF && y > my - 16 && y < my + 34) return { k: 'mush', m, dx: m.x - x, dy: my - y };
      if (Math.abs(x - m.x) < 20 && y > my && y < this.ground(m.x) + 14) return { k: 'mush', m, dx: m.x - x, dy: my - y };
    }
    return null;
  }
  moveMush(m, x, y) {
    const wall = m.a === 90 || m.a === 270, e = wall ? 12 : 40;
    m.x = Math.max(e, Math.min(W - e, x));
    m.h = Math.max(wall ? 50 : 38, Math.min(this.ground(m.x) - this.top - (m.a ? 8 : 95), this.ground(m.x) - y));
  }
  hold(g) { this.held = g; g.in = false; g.px = g.x; g.py = g.y; g.hx = g.hy = 0; g.combo = 0; g.vx = g.vy = 0; }
  drag(x, y) {
    if (!this.held) return;
    this.held.x = Math.max(this.held.r, Math.min(W - this.held.r, x));
    this.held.y = Math.max(this.top, Math.min(this.ground(x) - this.held.r, y));
  }
  release(vx, vy) {
    this.fingers = false;
    if (this.held) { this.held.vx = Math.max(-600, Math.min(600, vx)); this.held.vy = Math.max(-700, Math.min(500, vy)); }
    this.held = null;
  }

  // --- sauvegarde ---
  offline(now = Date.now()) {
    const sec = Math.min(8 * 3600, (now - this.s.last) / 1000);
    this.s.last = now;
    if (sec < 90 || !this.s.rate) return 0;
    const v = this.s.rate * sec * (0.3 + 0.1 * this.root('sleep'));
    this.s.spores += v; this.s.earned += v; this.s.total += v;
    return v;
  }
  serialize() {
    const s = this.s; s.last = Date.now(); s.gloups = this.gs.map(g => g.t);
    return JSON.stringify({ ...s, mush: s.mush.map(m => ({ x: Math.round(m.x), h: Math.round(m.h), a: m.a || 0 })) });
  }
}
