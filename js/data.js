// Toutes les données du jeu : bestioles, biomes, améliorations.

export const W = 390; // largeur du monde, en unités de jeu

export const GLOUPS = [
  { name: 'Ploc',          c: '#ff8f6b', d: '#d9573f', bio: "Né d'un éternuement. N'en parle jamais." },
  { name: 'Boudinou',      c: '#ffc24b', d: '#d98a1f', bio: 'Persuadé d’être une pomme de terre. Personne n’ose.' },
  { name: 'Cornichou',     c: '#9ccf5a', d: '#5d9436', bio: 'A trempé trop longtemps. Sent le vinaigre et la fierté.' },
  { name: 'Zigouille',     c: '#4fc7b0', d: '#25877d', bio: 'Un seul œil, mais il voit très bien que tu triches.' },
  { name: 'Patapouf',      c: '#f59ac0', d: '#c75a8c', bio: 'Tombe avec élégance. Se relève sans.' },
  { name: 'Croquembulle',  c: '#8fb8ff', d: '#4c74cf', bio: 'Trois dents. Aucune ne sert.' },
  { name: 'Grumeau',       c: '#c9a27e', d: '#8a6244', bio: 'Le fond de la casserole a pris vie et réclame un loyer.' },
  { name: 'Zbeulor',       c: '#b98cf0', d: '#7546b8', bio: 'Fout le zbeul depuis l’an 312.' },
  { name: 'Oncle Bacchus', c: '#e8655f', d: '#a5323a', bio: 'Sa moustache a son propre numéro de téléphone.' },
  { name: 'Baron Flaque',  c: '#5a86a8', d: '#2f506e', bio: 'Noble. Humide. Surtout humide.' },
  { name: 'Lunambule',     c: '#f4ecc8', d: '#c2ac6c', bio: 'Dort en rebondissant. Ne surtout pas réveiller.' },
  { name: 'Roi Mousse',    c: '#3fae6a', d: '#1f6b46', bio: 'Règne sur tout ce qui est mou.' },
];
export const tierValue = t => Math.pow(2.6, t - 1);
export const radius = t => 14 + Math.min(t, 12) * 1.55 + Math.min(4, Math.max(0, t - 12) * 0.15);

// Rangs infinis : après le 12e, les silhouettes reviennent avec une nouvelle couleur et un nouveau titre.
const TITLES = ['', 'de luxe', 'atomique', 'cosmique', 'interdit', 'mythique', 'du futur', 'suprême'];
export const shapeOf = t => (t - 1) % 12 + 1;
export const lapOf = t => Math.floor((t - 1) / 12);
export function gloupName(t) {
  const l = lapOf(t), n = GLOUPS[shapeOf(t) - 1].name;
  return l < TITLES.length ? (l ? n + ' ' + TITLES[l] : n) : `${n} ${TITLES[7]} ${l - 5}`;
}
function turn(hex, deg) {
  let [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0; const s = Math.max(.45, d ? d / (1 - Math.abs(2 * l - 1)) : 0);
  if (d) h = 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
  h = (h + deg) % 360; const a = Math.min(1, s) * Math.min(l, 1 - l);
  return '#' + [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
}
export function gloupColors(t) {
  const G = GLOUPS[shapeOf(t) - 1], l = lapOf(t);
  return l ? { c: turn(G.c, l * 137), d: turn(G.d, l * 137) } : G;
}

// Chaque biome : un relief, une ambiance, une règle qui change la façon de placer ses champis.
export const BIOMES = [
  { name: 'La Mare Tiède', rule: 'Un coin tranquille pour apprendre à rebondir.',
    sky: ['#ffd9a8', '#f7a08a', '#8c5a86'], far: '#a5607f', mid: '#6d4470', near: '#3f2d56', moss: '#7fb069', water: '#e98d86', sun: '#fff0c9',
    g: 900, wind: 0, geyser: 0, slip: 0, goal: 30000, mult: 1,
    ground: x => 14 + 16 * Math.cos(x / 62) },
  { name: 'Tourbière Menthe', rule: 'Le vent souffle dans un sens, puis dans l’autre.',
    sky: ['#e9f7dd', '#a9dcc3', '#4c9a93'], far: '#6fb3a2', mid: '#3d8580', near: '#1f5358', moss: '#d3e36f', water: '#8fd3bd', sun: '#ffffff',
    g: 900, wind: 130, geyser: 0, slip: 0, goal: 1.2e7, mult: 4,
    ground: x => 10 + x * 0.09 + 9 * Math.sin(x / 34) },
  { name: 'Grotte Sirop', rule: 'Gravité molle : ça monte haut et ça redescend quand ça veut.',
    sky: ['#4a2350', '#8a3560', '#e07a4f'], far: '#5e2a55', mid: '#431d45', near: '#2a1233', moss: '#ffb14a', water: '#f0934f', sun: '#ffcf7a',
    g: 560, wind: 0, geyser: 0, slip: 0, goal: 1e9, mult: 15,
    ground: x => 8 + 34 * Math.pow(Math.abs(x - 195) / 195, 2) },
  { name: 'Canopée Moite', rule: 'Une grosse branche coupe la forêt en deux.',
    sky: ['#fdf3b0', '#b9d868', '#3f8f5b'], far: '#7dba5b', mid: '#3d8a4f', near: '#1c4f39', moss: '#f2d84e', water: '#9ccc62', sun: '#fffbe0',
    g: 980, wind: 0, geyser: 0, slip: 0, branch: true, goal: 4e10, mult: 55,
    ground: x => 26 - 20 * Math.sin(x / 390 * Math.PI) },
  { name: 'Banquise Soda', rule: 'Le sol glisse : les bestioles ne s’arrêtent plus.',
    sky: ['#f6f4ff', '#c4dcf7', '#7f9fdc'], far: '#a9c2ec', mid: '#7596d2', near: '#41599a', moss: '#ffffff', water: '#d5ecff', sun: '#ffffff',
    g: 900, wind: 0, geyser: 0, slip: 1, goal: 1e12, mult: 200,
    ground: x => 14 + 12 * Math.sin(x / 50 + 1) },
  { name: 'Volcan Guimauve', rule: 'Trois geysers renvoient tout le monde en l’air.',
    sky: ['#2b1838', '#8d2a55', '#ff7f7a'], far: '#6b2350', mid: '#4a173f', near: '#2a0d2a', moss: '#ff9fc0', water: '#ff6f6f', sun: '#ffd0a0',
    g: 1000, wind: 0, geyser: 1, slip: 0, goal: 2e13, mult: 750,
    ground: x => 12 + 12 * Math.abs(Math.sin(x / 390 * Math.PI * 3)) },
];
export const GEYSERS = [65, 195, 325];

// Après le dernier biome on refait un tour, plus cher et plus rentable.
export function biome(i) {
  const b = BIOMES[i % BIOMES.length], lap = Math.floor(i / BIOMES.length);
  if (!lap) return b;
  return { ...b, name: b.name + ' ' + 'I'.repeat(Math.min(3, lap + 1)) + (lap > 2 ? '+' : ''),
    goal: b.goal * Math.pow(2e10, lap), mult: b.mult * Math.pow(2700, lap) };
}

// Améliorations permanentes, payées en perles.
export const ROOTS = [
  { id: 'spore',  name: 'Spores dodues',    max: 20, cost: l => 2 + l * 2,  fx: l => `+${l * 30} % de spores` },
  { id: 'cap',    name: 'Marais élargi',    max: 8,  cost: l => 3 + l * 3,  fx: l => `${14 + l} bestioles à la fois` },
  { id: 'stash',  name: 'Petit pactole',    max: 8,  cost: l => 3 + l * 2,  fx: l => l ? `commence avec de quoi acheter ${l * 2} bestioles` : 'commence sans rien' },
  { id: 'combo',  name: 'Pied marin',       max: 6,  cost: l => 4 + l * 3,  fx: l => `série jusqu’à ×${3 + l}` },
  { id: 'magnet', name: 'Affinités',        max: 5,  cost: l => 3 + l * 2,  fx: l => `les jumeaux s’attirent à ${70 + l * 35} px` },
  { id: 'crit',   name: 'Gros boing',       max: 8,  cost: l => 4 + l * 3,  fx: l => `${l * 3} % de chance de ×8` },
  { id: 'seed',   name: 'Bonne famille',    max: 5,  cost: l => 10 + l * 12, fx: l => `les bestioles achetées sont des ${GLOUPS[l].name}` },
  { id: 'glue',   name: 'Colle bon marché', max: 6,  cost: l => 4 + l * 3,  fx: l => l ? `fusions à -${l * 10} %` : 'fusions au prix fort' },
  { id: 'sleep',  name: 'Sieste rentable',  max: 6,  cost: l => 4 + l * 3,  fx: l => `${30 + l * 10} % des gains hors ligne` },
];

const UNITS = ['', 'K', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y', 'R', 'Q'];
export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 10 && n % 1 > 0.05) return n.toFixed(1).replace('.', ',');
  if (n < 1000) return String(Math.floor(n));
  if (n >= 1e33) { const e = Math.floor(Math.log10(n)); return (n / Math.pow(10, e)).toFixed(2).replace('.', ',') + 'e' + e; }
  let u = 0;
  while (n >= 999.5 && u < UNITS.length - 1) { n /= 1000; u++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0)).replace('.', ',') + ' ' + UNITS[u];
}
