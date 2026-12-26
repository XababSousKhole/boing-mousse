// Joue tout seul pour vérifier l'équilibrage : node tools/sim.mjs
import { Game, freshSave } from '../js/game.js';
import { ROOTS, fmt } from '../js/data.js';
const g = new Game(freshSave()); g.setBounds(640, 130);
const SHAKE = +(process.argv[2] ?? 0.3); let shakeT = 0; // part du temps passée à secouer la mini-case
let t = 0, start = 0, act = 0;
while (t < 12 * 3600 && g.s.biome < 7) {
  if (g.cg) { if (shakeT > 0) { shakeT -= 1 / 120; g.moveCage(195 + 90 * Math.sin(t * 28), 380); } }
  g.step(1 / 120); t += 1 / 120; act += 1 / 120; g.events.length = 0;
  for (const q of g.gs) if (!isFinite(q.x + q.y) || q.x < 0 || q.x > 390 || q.y > 660) throw new Error('position folle ' + JSON.stringify(q));
  if (act > 1.5) { // un joueur moyen : une action toutes les 1,5 s
    act = 0;
    if (g.canTravel()) {
      console.log(`${g.b.name.padEnd(20)} ${((t - start) / 60).toFixed(1).padStart(6)} min | tiers max ${Math.max(...g.gs.map(q => q.t))} | champis ${g.s.mush.length} | engrais ${g.s.manure} | achetés ${g.s.bought} | perles ${g.s.pearls} | ${fmt(g.s.rate)}/s`);
      g.travel(); start = t; continue;
    }
    if (g.s.mush.length >= 4 && !g.cg) g.toggleCage();
    if (g.cg && Math.random() < SHAKE) shakeT = 1.5;
    if (g.fly && Math.random() < 0.3) g.catchFly();
    const r = ROOTS.filter(r => g.root(r.id) < r.max).sort((a, b) => a.cost(g.root(a.id)) - b.cost(g.root(b.id)))[0];
    if (r) g.buyRoot(r.id);
    if (g.s.spores >= g.costFuse() && g.hasPair() && (g.gs.length > 5 || Math.random() < 0.5)) g.buyFuse();
    else if (g.costMush() < g.costManure() * 2.5 && g.s.spores >= g.costMush()) g.buyMush();
    else if (g.s.spores >= g.costManure() && g.costManure() < g.costGloup() * 8) g.buyManure();
    else if (g.s.spores >= g.costGloup()) g.buyGloup();
  }
}
console.log('total', (t / 60).toFixed(0), 'min, biome', g.s.biome, fmt(g.s.earned), '/', fmt(g.b.goal), 'rebonds', g.s.bounces);
