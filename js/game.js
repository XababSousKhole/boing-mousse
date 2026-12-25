// Moteur : physique, économie, sauvegarde. Aucun accès au DOM, donc testable avec Node.
import { W, tierValue, radius, biome, GEYSERS, ROOTS } from './data.js';

export const MUSH_HALF = 46;
export const MAX_MUSH = 10;
// Où apparaît chaque nouveau champignon (ensuite on le fait glisser).
const SPOTS = [[195, 95], [75, 125], [315, 125], [195, 215], [80, 245], [310, 245], [135, 60], [255, 60], [135, 170], [255, 170]];
const POWER = 640;
const BRANCH = { x0: 0, x1: 150, y: 235 };

export function freshSave() {
  return { v: 1, spores: 0, earned: 0, total: 0, pearls: 0, biome: 0, best: 0,
    bought: 0, fused: 0, manure: 0, gloups: [1], mush: [{ x: 195, h: 95 }],
    roots: {}, seen: [1], merges: 0, bounces: 0, rate: 0, last: Date.now(), tips: 0,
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
    this.gs = [];
    this.loadGloups();
  }
  root(id) { return this.s.roots[id] || 0; }
  get b() { return biome(this.s.biome); }
  setBounds(groundY, top) {
    const dy = groundY - this.groundY;
    this.groundY = groundY; this.top = top;
    for (const g of this.gs) g.y += dy;
  }
  ground(x) { return this.groundY - this.b.ground(Math.max(0, Math.min(W, x))); }
  slope(x) { return (this.ground(x + 3) - this.ground(x - 3)) / 6; }
  mushY(m) { return Math.max(this.top + 30, this.ground(m.x) - m.h); }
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
    this.s.mush.push({ x, h: Math.min(h, this.ground(x) - this.top - 95) });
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
  earn(v, g) {
    this.s.spores += v; this.s.earned += v; this.s.total += v; this.earnWin += v;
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
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, t = a.t;
    this.gs = this.gs.filter(g => g !== a && g !== b);
    if (this.held === a || this.held === b) this.held = null;
    this.s.merges++;
    const n = this.add(t + 1, x, y, 0, -320);
    n.sq = 0.5;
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
      const r = this.earnWin / this.winT / (this.boost > 0 ? 3 : 1);
      s.rate = s.rate ? s.rate * 0.7 + r * 0.3 : r; this.winT = this.earnWin = 0;
    }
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
      if (g.x < g.r) { g.x = g.r; g.vx = Math.abs(g.vx) * 0.8; }
      if (g.x > W - g.r) { g.x = W - g.r; g.vx = -Math.abs(g.vx) * 0.8; }
      if (g.y < this.top - 40) { g.y = this.top - 40; g.vy = Math.abs(g.vy) * 0.3; }

      if (g.vy > 0) {
        for (const m of s.mush) {
          const dx = g.x - m.x; if (Math.abs(dx) > MUSH_HALF + g.r * 0.35) continue;
          const u = dx / MUSH_HALF, cy = this.mushY(m) + u * u * 13;
          if (py + g.r <= cy + 5 && g.y + g.r >= cy) { this.boing(g, m, u, cy); break; }
        }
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
      if (m && !this.isFusing(m)) {
        if (this.pay(this.costFuse())) { this.s.fused++; this.merge(a, m); }
        else if (this.t - (this.poorT || -9) > 1.5) { this.poorT = this.t; this.events.push({ k: 'poor', x: a.x, y: a.y, v: this.costFuse() }); }
      }
    }
  }
  boing(g, m, u, cy) {
    g.y = cy - g.r;
    const p = POWER * (this.b.g < 700 ? 0.86 : 1);
    g.vy = -p * (0.96 + Math.random() * 0.08);
    g.vx = g.vx * 0.55 + u * 95 + (Math.random() - 0.5) * 36;
    g.sq = 0.42; g.air = 0; m.hit = this.t;
    g.combo = Math.min(g.combo + 1, (this.comboMax - 1) * 4);
    const mult = 1 + g.combo / 4;
    const crit = Math.random() < this.root('crit') * 0.03;
    const v = this.value(g.t) * mult * (crit ? 8 : 1);
    this.earn(v); this.s.bounces++;
    this.events.push({ k: 'boing', x: g.x, y: cy, v, t: g.t, crit, mult });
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
    let near = null, bd = 1e9;
    for (const m of this.s.mush) { const d = Math.abs(m.x - g.x) + m.h * 0.3; if (d < bd) { bd = d; near = m; } }
    const hop = Math.min(560, Math.max(250, Math.sqrt(2 * this.b.g * Math.max(40, (near.h || 60) + 34))));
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
      const p = a[i], q = a[j]; if (p === this.held || q === this.held || this.isFusing(p) || this.isFusing(q)) continue;
      const dx = q.x - p.x, dy = q.y - p.y, R = p.r + q.r, d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 < 0.01) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (R - d) * 0.25;
      p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o;
      const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (rv < 0) { const im = rv * 0.45; p.vx += im * nx; p.vy += im * ny; q.vx -= im * nx; q.vy -= im * ny; }
    }
  }

  // --- toucher ---
  pick(x, y) {
    if (this.fly && Math.hypot(this.fly.x - x, this.fly.y - y) < 40) return { k: 'fly' };
    let best = null, bd = 1e9;
    for (const g of this.gs) { if (this.isFusing(g)) continue; const d = Math.hypot(g.x - x, g.y - y) - g.r; if (d < 16 && d < bd) { bd = d; best = g; } }
    if (best) return { k: 'gloup', g: best };
    for (const m of this.s.mush) {
      const my = this.mushY(m);
      if (Math.abs(x - m.x) < MUSH_HALF && y > my - 16 && y < my + 34) return { k: 'mush', m, dx: m.x - x, dy: my - y };
      if (Math.abs(x - m.x) < 20 && y > my && y < this.ground(m.x) + 14) return { k: 'mush', m, dx: m.x - x, dy: my - y };
    }
    return null;
  }
  moveMush(m, x, y) {
    m.x = Math.max(40, Math.min(W - 40, x));
    m.h = Math.max(38, Math.min(this.ground(m.x) - this.top - 95, this.ground(m.x) - y));
  }
  hold(g) { this.held = g; g.combo = 0; g.vx = g.vy = 0; }
  drag(x, y) {
    if (!this.held) return;
    this.held.x = Math.max(this.held.r, Math.min(W - this.held.r, x));
    this.held.y = Math.max(this.top, Math.min(this.ground(x) - this.held.r, y));
  }
  release(vx, vy) {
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
    return JSON.stringify({ ...s, mush: s.mush.map(m => ({ x: Math.round(m.x), h: Math.round(m.h) })) });
  }
}
