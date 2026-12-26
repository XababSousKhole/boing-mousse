// Tous les dessins, en vectoriel sur canvas : bestioles, champignons, fleur, décor.
import { W, GEYSERS, shapeOf, lapOf, gloupColors } from './data.js';

const TAU = Math.PI * 2;
const INK = '#2b1b33';
const el = (c, x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); };
const fill = (c, s) => { c.fillStyle = s; c.fill(); };

// Silhouettes : goutte, patate, poire, cube mou… chaque rang a la sienne.
function body(c, t, r) {
  c.beginPath();
  const P = {
    1: [1, 1.12, .94, 0], 2: [1.14, .86, .9, .06], 3: [.78, 1.16, .84, .04], 4: [1, 1, 1, 0],
    5: [1.12, .92, 1.1, 0], 6: [1, .98, 1, 0], 7: [1.05, .95, 1.02, .1], 8: [1, 1.05, .9, 0],
    9: [1.06, 1, 1.1, 0], 10: [1.16, .84, 1.16, 0], 11: [1, 1, 1, 0], 12: [1.08, 1, 1.14, 0],
  }[t];
  const [w, h, base, wob] = P, n = 40;
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, s = Math.sin(a), k = s > 0 ? 1 + (base - 1) * s : 1;
    const lump = 1 + wob * Math.sin(a * (t === 7 ? 5 : 3) + 1);
    const top = t === 1 && s < 0 ? 1 - .28 * Math.pow(-s, 3) * Math.abs(Math.cos(a)) : 1;
    const x = Math.cos(a) * r * w * k * lump * top, y = s * r * h * lump;
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.closePath();
}
function eye(c, x, y, r, blink, look = 0) {
  if (blink) { c.beginPath(); c.arc(x, y - r * .2, r * .8, .15 * Math.PI, .85 * Math.PI); c.lineWidth = r * .45; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); return; }
  el(c, x, y, r, r * 1.12); fill(c, '#fffaf0');
  el(c, x + look * r * .35, y + r * .12, r * .56, r * .64); fill(c, INK);
  el(c, x + look * r * .35 + r * .2, y - r * .14, r * .2, r * .2); fill(c, '#fff');
}
function mouth(c, x, y, w, open) {
  c.beginPath();
  if (open) { c.ellipse(x, y, w * .55, w * .6, 0, 0, TAU); fill(c, '#5b1f36'); el(c, x, y + w * .3, w * .32, w * .22); fill(c, '#ff8fa0'); }
  else { c.arc(x, y - w * .4, w * .7, .2 * Math.PI, .8 * Math.PI); c.lineWidth = Math.max(1.4, w * .22); c.lineCap = 'round'; c.strokeStyle = INK; c.stroke(); }
}

export function drawGloup(c, rank, r, blink = false, open = false) {
  const G = gloupColors(rank), t = shapeOf(rank), lap = lapOf(rank);
  c.save();
  if (lap) { // halo et étoiles des rangs supérieurs
    const h = c.createRadialGradient(0, 0, r * .8, 0, 0, r * 1.6); h.addColorStop(0, G.c + 'cc'); h.addColorStop(1, G.c + '00'); el(c, 0, 0, r * 1.6, r * 1.6); fill(c, h);
    for (let i = 0, n = Math.min(8, lap); i < n; i++) { const a = Math.PI * (.5 + (i - (n - 1) / 2) * .17), x = Math.cos(a) * r * 1.42, y = Math.sin(a) * r * 1.42; c.beginPath(); for (let j = 0; j < 10; j++) { const q = j * Math.PI / 5 - Math.PI / 2, z = r * (j % 2 ? .08 : .18); c.lineTo(x + Math.cos(q) * z, y + Math.sin(q) * z); } c.closePath(); fill(c, '#ffe56b'); }
  }
  // accessoires derrière
  if (t === 8) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .35, -r * .7); c.quadraticCurveTo(s * r * .95, -r * 1.05, s * r * .8, -r * 1.55); c.quadraticCurveTo(s * r * 1.25, -r * .95, s * r * .8, -r * .4); fill(c, '#fbe6b8'); }
  if (t === 5) for (const s of [-1, 1]) { el(c, s * r * .62, -r * .78, r * .3, r * .34); fill(c, G.d); }
  if (t === 11) { el(c, 0, 0, r * 1.32, r * 1.32); fill(c, 'rgba(255,246,205,.28)'); }
  if (t === 12) for (let i = 0; i < 7; i++) { const a = Math.PI * (1.05 + i * .15); el(c, Math.cos(a) * r * .95, Math.sin(a) * r * .85, r * .3, r * .3); fill(c, G.d); }

  body(c, t, r);
  const g = c.createRadialGradient(-r * .35, -r * .45, r * .1, 0, 0, r * 1.35);
  g.addColorStop(0, mix(G.c, '#ffffff', .38)); g.addColorStop(.45, G.c); g.addColorStop(1, G.d);
  fill(c, g);
  c.save(); body(c, t, r); c.clip();
  el(c, 0, r * 1.02, r * .95, r * .42); fill(c, 'rgba(255,255,255,.16)');
  if (t === 3) for (let i = 0; i < 6; i++) { el(c, (i % 2 ? .45 : -.42) * r, (-.75 + i * .32) * r, r * .09, r * .12); fill(c, G.d); }
  if (t === 7) for (const [x, y, s] of [[-.6, .35, .2], [.55, -.45, .16], [.62, .42, .13], [-.3, -.75, .12]]) { el(c, x * r, y * r, s * r, s * r * .8); fill(c, G.d + '88'); }
  if (t === 10) { c.beginPath(); c.moveTo(-r * 1.3, r * .5); for (let i = 0; i <= 8; i++) c.quadraticCurveTo((-1.2 + i * .3) * r, (i % 2 ? .3 : .62) * r, (-1.05 + i * .3) * r, r * .46); c.lineTo(r * 1.3, r * 1.2); c.lineTo(-r * 1.3, r * 1.2); fill(c, 'rgba(190,225,240,.4)'); }
  if (t === 11) for (const [x, y, s] of [[-.5, .5, .2], [.6, .3, .14], [.1, -.7, .16]]) { el(c, x * r, y * r, s * r, s * r); fill(c, 'rgba(170,145,80,.35)'); }
  c.restore();
  el(c, -r * .42, -r * .52, r * .2, r * .12, -.6); fill(c, 'rgba(255,255,255,.75)');

  // visage
  const e = r * .21;
  if (t === 4) { eye(c, 0, -r * .15, r * .4, blink); mouth(c, 0, r * .5, r * .3, open); }
  else if (t === 11) { eye(c, -r * .33, -r * .02, e, true); eye(c, r * .33, -r * .02, e, true); mouth(c, 0, r * .42, r * .2, true); }
  else {
    const gap = t === 3 ? .27 : t === 2 ? .46 : .36, y = t === 10 ? -.18 : -.1;
    eye(c, -r * gap, r * y, e * (t === 7 ? 1.3 : 1), blink); eye(c, r * gap, r * y, e, blink);
    if (t !== 9) mouth(c, 0, r * .36, r * (t === 6 ? .52 : .28), open || t === 6);
    if (t !== 10 && t !== 8) for (const s of [-1, 1]) { el(c, s * r * (gap + .22), r * .22, r * .13, r * .08); fill(c, 'rgba(255,90,110,.35)'); }
  }
  // accessoires devant
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (t === 1) { c.beginPath(); c.moveTo(0, -r * .82); c.quadraticCurveTo(r * .05, -r * 1.15, r * .02, -r * 1.25); c.lineWidth = r * .1; c.strokeStyle = '#5d9436'; c.stroke(); el(c, r * .24, -r * 1.28, r * .24, r * .12, -.35); fill(c, '#8ccf5a'); }
  if (t === 2) for (const a of [-.35, 0, .35]) { c.beginPath(); c.moveTo(a * r * .6, -r * .82); c.lineTo(a * r * 1.1, -r * 1.14); c.lineWidth = r * .08; c.strokeStyle = G.d; c.stroke(); }
  if (t === 6) { c.fillStyle = '#fffaf0'; for (const x of [-.2, 0, .2]) c.fillRect(x * r - r * .07, r * .08, r * .14, r * .17); }
  if (t === 8) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .15, -r * .3); c.lineTo(s * r * .6, -r * .48); c.lineWidth = r * .12; c.strokeStyle = INK; c.stroke(); }
  if (t === 9) { c.beginPath(); c.moveTo(0, r * .2); for (const s of [1, -1]) { c.moveTo(0, r * .2); c.bezierCurveTo(s * r * .35, r * .08, s * r * .6, r * .5, s * r * .98, r * .1); c.bezierCurveTo(s * r * .8, r * .72, s * r * .25, r * .62, 0, r * .36); } fill(c, INK); }
  if (t === 10) { c.beginPath(); c.arc(r * .36, -r * .18, r * .3, 0, TAU); c.lineWidth = r * .07; c.strokeStyle = '#ffd36b'; c.stroke(); c.beginPath(); c.moveTo(r * .6, 0); c.quadraticCurveTo(r * .8, r * .3, r * .68, r * .6); c.lineWidth = r * .04; c.stroke();
    c.fillStyle = INK; c.fillRect(-r * .36, -r * 1.42, r * .72, r * .62); c.fillRect(-r * .6, -r * .86, r * 1.2, r * .12); c.fillStyle = '#d9573f'; c.fillRect(-r * .36, -r * 1, r * .72, r * .13); }
  if (t === 11) { c.beginPath(); c.moveTo(-r * .7, -r * .72); c.quadraticCurveTo(0, -r * 1.9, r * 1.05, -r * 1.02); c.quadraticCurveTo(r * .5, -r * 1.1, r * .7, -r * .7); c.quadraticCurveTo(0, -r * 1.02, -r * .7, -r * .72); fill(c, '#7a6bd0'); el(c, r * 1.05, -r * .98, r * .16, r * .16); fill(c, '#fff'); }
  if (t === 12) { c.beginPath(); c.moveTo(-r * .55, -r * .78); c.lineTo(-r * .68, -r * 1.42); c.lineTo(-r * .28, -r * 1.1); c.lineTo(0, -r * 1.6); c.lineTo(r * .28, -r * 1.1); c.lineTo(r * .68, -r * 1.42); c.lineTo(r * .55, -r * .78); c.quadraticCurveTo(0, -r * .98, -r * .55, -r * .78); fill(c, '#ffd04a'); for (const x of [-.32, 0, .32]) { el(c, x * r, -r * 1, r * .08, r * .1); fill(c, '#e8655f'); } }
  c.restore();
}

export function mix(a, b, k) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

const CAPS = [['#f0584f', '#a92f45'], ['#ff9d3c', '#c55a24'], ['#e86aa6', '#9c3576'], ['#7d6be0', '#47379c'], ['#2fb5a5', '#146d70'], ['#f2c230', '#b57a14']];
// Chapeau centré en (0,0) ; le pied descend jusqu'à `foot`.
export function drawMush(c, i, foot, squash = 0, lift = false) {
  const [a, b] = CAPS[i % 6];
  const g = c.createLinearGradient(-9, 0, 11, 0); g.addColorStop(0, '#fff3dc'); g.addColorStop(1, '#d9b99a');
  const sw = Math.sin(i * 2.4) * 9;
  c.beginPath(); c.moveTo(-7, 6); c.quadraticCurveTo(-6 + sw, foot * .5, -11, foot + 5); c.lineTo(12, foot + 5); c.quadraticCurveTo(7 + sw, foot * .5, 8, 6); c.closePath(); fill(c, g);
  c.save(); c.translate(0, squash * 7); c.scale(1 + squash * .1, 1 - squash * .4);
  c.beginPath(); c.moveTo(-46, 14); c.quadraticCurveTo(0, 26, 46, 14); c.quadraticCurveTo(30, 8, 0, 8); c.quadraticCurveTo(-30, 8, -46, 14); fill(c, '#f6d9bd');
  c.beginPath(); c.moveTo(-49, 13); c.bezierCurveTo(-44, -5, -20, -1, 0, -1); c.bezierCurveTo(20, -1, 44, -5, 49, 13); c.quadraticCurveTo(48, 19, 40, 17); c.quadraticCurveTo(0, 9, -40, 17); c.quadraticCurveTo(-48, 19, -49, 13);
  const h = c.createLinearGradient(0, -2, 0, 18); h.addColorStop(0, mix(a, '#ffffff', .18)); h.addColorStop(.5, a); h.addColorStop(1, b); fill(c, h);
  for (const [x, y, r] of [[-28, 7, 4.5], [-9, 5, 3.4], [12, 6, 5], [31, 8, 3.6]]) { el(c, x, y, r, r * .6); fill(c, 'rgba(255,248,232,.9)'); }
  c.restore();
  if (lift) { c.beginPath(); c.ellipse(0, 8, 60, 24, 0, 0, TAU); c.setLineDash([5, 6]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke(); c.setLineDash([]); }
}

// Mini-case : quatre champignons tournés vers l'intérieur, tenus par une liane. (0,0) = centre.
export function drawCage(c, side, hits, shake, grabbed) {
  const h = side / 2, k = side / 100;
  c.beginPath(); c.roundRect(-h, -h, side, side, 16); fill(c, `rgba(255,246,230,${.2 + shake * .3})`);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.roundRect(-h - 17, -h - 17, side + 34, side + 34, 30); c.lineWidth = 8; c.strokeStyle = '#3f7a45'; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#7dba5b'; c.stroke();
  for (const [x, y, r] of [[-1, -1, .8], [1, -1, -.8], [1, 1, .8], [-1, 1, -.8]]) { el(c, x * (h + 14), y * (h + 14), 13, 6, r); fill(c, '#8ccf5a'); }
  for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.translate(0, h); c.scale(k, 1); drawMush(c, i, 12, hits[i]); c.restore(); }
  if (grabbed) { c.beginPath(); c.roundRect(-h - 28, -h - 28, side + 56, side + 56, 38); c.setLineDash([6, 7]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.setLineDash([]); }
}

// La fleur enrhumée qui éternue les bestioles. (0,0) = narine, tête en bas.
export function drawFlower(c, s, t) {
  c.save(); c.rotate(Math.sin(t * 1.1) * .05);
  c.beginPath(); c.moveTo(-6, -120); c.quadraticCurveTo(24, -70, 0, -34); c.lineWidth = 9; c.strokeStyle = '#4f8a4a'; c.lineCap = 'round'; c.stroke();
  el(c, 24, -84, 20, 7, .5); fill(c, '#6fae55');
  c.translate(0, -22); c.scale(1 + s * .28, 1 - s * .2);
  for (let i = 0; i < 7; i++) { c.save(); c.rotate((i - 3) * .52); el(c, 0, 17, 10, 21); fill(c, i % 2 ? '#ffd7e2' : '#ffb7cb'); c.restore(); }
  el(c, 0, 0, 23, 20); fill(c, '#ffcf57');
  eye(c, -9, -3, 5, s > .15 || Math.sin(t * .9) > .985); eye(c, 9, -3, 5, s > .15 || Math.sin(t * .9) > .985);
  el(c, 0, 7, 6 + s * 6, 5 + s * 7); fill(c, '#d9573f'); el(c, 0, 8, 3 + s * 5, 2.4 + s * 5); fill(c, '#7a2438');
  c.restore();
}

export function drawFly(c, t) {
  const p = .75 + .25 * Math.sin(t * 7), g = c.createRadialGradient(0, 0, 2, 0, 0, 34);
  g.addColorStop(0, `rgba(255,240,150,${.95 * p})`); g.addColorStop(1, 'rgba(255,220,90,0)');
  el(c, 0, 0, 34, 34); fill(c, g);
  const f = Math.sin(t * 40) * .4;
  el(c, -9, -8, 11, 5, .6 + f); fill(c, 'rgba(255,255,255,.75)'); el(c, 9, -8, 11, 5, -.6 - f); fill(c, 'rgba(255,255,255,.75)');
  el(c, 0, 3, 8, 10); fill(c, '#ffe56b'); el(c, 0, -5, 7, 6); fill(c, '#4b3350');
  eye(c, -3, -5, 2.4, false); eye(c, 3, -5, 2.4, false);
}

const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// Décor fixe, peint une seule fois par biome.
export function paintScene(c, H, b, game, idx) {
  const R = rnd(77 + idx * 131), G = game.groundY;
  let g = c.createLinearGradient(0, 0, 0, G); b.sky.forEach((s, i) => g.addColorStop(i / 2, s));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const sx = 80 + (idx * 97) % 230, sy = G * .36;
  g = c.createRadialGradient(sx, sy, 8, sx, sy, 210); g.addColorStop(0, b.sun + 'ee'); g.addColorStop(.17, b.sun + '99'); g.addColorStop(1, b.sun + '00');
  c.fillStyle = g; c.fillRect(0, 0, W, G); el(c, sx, sy, 34, 34); fill(c, b.sun);

  const hills = (base, amp, col, f, ph) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 6) c.lineTo(x, base - amp * (Math.sin(x / f + ph) + .5 * Math.sin(x / f * 2.3 + ph * 2))); c.lineTo(W, H); fill(c, col); };
  c.globalAlpha = .6; hills(G - 150, 30, b.far, 70, idx); c.globalAlpha = 1;
  // silhouettes propres à chaque biome
  c.globalAlpha = .75;
  for (let i = 0; i < 9; i++) {
    const x = R() * W, h = 90 + R() * 190, k = idx % 6; c.fillStyle = b.far; c.strokeStyle = b.far; c.lineCap = 'round';
    if (k === 0 || k === 1) { c.lineWidth = 3; c.beginPath(); c.moveTo(x, G); c.quadraticCurveTo(x + 8, G - h * .5, x + (R() - .5) * 40, G - h); c.stroke(); const ex = x + (R() - .5) * 8; if (k === 0) { el(c, ex, G - h * .86, 6, 22); c.fill(); } else { for (let j = 0; j < 4; j++) { el(c, x + (j % 2 ? 14 : -10), G - h * (.4 + j * .15), 16, 5, j % 2 ? -.5 : .5); c.fill(); } } }
    else if (k === 2) { const y = 0, w = 12 + R() * 18; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - 3, h * .6, x, h * 1.1); c.quadraticCurveTo(x + 3, h * .6, x + w, y); c.fill(); }
    else if (k === 3) { c.lineWidth = 10 + R() * 14; c.beginPath(); c.moveTo(x, G); c.quadraticCurveTo(x + 14, G * .5, x - 6, 0); c.stroke(); for (let j = 0; j < 5; j++) { el(c, x + (R() - .5) * 90, R() * G * .4, 34, 20); c.fill(); } }
    else if (k === 4) { const w = 24 + R() * 30; c.beginPath(); c.moveTo(x - w, G); c.lineTo(x - w * .3, G - h); c.lineTo(x + w * .25, G - h * .8); c.lineTo(x + w, G); c.fill(); }
    else { const w = 40 + R() * 40; c.beginPath(); c.moveTo(x - w, G); c.quadraticCurveTo(x - w * .2, G - h * .4, x - 12, G - h); c.lineTo(x + 12, G - h); c.quadraticCurveTo(x + w * .2, G - h * .4, x + w, G); c.fill(); }
  }
  c.globalAlpha = 1;
  hills(G - 62, 16, b.mid, 46, idx * 2 + 1);
  if (b.stars !== false && idx % 6 === 5) for (let i = 0; i < 40; i++) { el(c, R() * W, R() * G * .4, R() * 1.3 + .3, R() * 1.3 + .3); fill(c, 'rgba(255,230,210,.8)'); }

  // eau et sol
  g = c.createLinearGradient(0, G - 30, 0, G + 40); g.addColorStop(0, b.water); g.addColorStop(1, b.near);
  c.fillStyle = g; c.fillRect(0, G - 16, W, H);
  const line = o => { c.beginPath(); c.moveTo(-5, H + 5); for (let x = -5; x <= W + 5; x += 5) c.lineTo(x, game.ground(x) + o); c.lineTo(W + 5, H + 5); c.closePath(); };
  line(0); fill(c, b.moss);
  line(8); fill(c, mix(b.moss, b.near, .55));
  line(20); fill(c, b.near);
  c.strokeStyle = b.moss; c.lineCap = 'round'; c.lineWidth = 2.4;
  for (let i = 0; i < 46; i++) { const x = R() * W, y = game.ground(x) + 2, h = 4 + R() * 8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - h * .6, x + (R() - .5) * 8, y - h); c.stroke(); }
  for (let i = 0; i < 12; i++) { const x = R() * W; el(c, x, game.ground(x) + 34 + R() * 30, 5 + R() * 9, 3 + R() * 5); fill(c, mix(b.near, '#ffffff', .1)); }
  if (b.geyser) for (const x of GEYSERS) { const y = game.ground(x); c.beginPath(); c.moveTo(x - 26, y + 9); c.quadraticCurveTo(x - 17, y - 9, x - 13, y - 9); c.lineTo(x + 13, y - 9); c.quadraticCurveTo(x + 17, y - 9, x + 26, y + 9); fill(c, b.mid); el(c, x, y - 9, 13, 4); fill(c, '#ffb36b'); }
  const br = game.branch();
  if (br) { c.beginPath(); c.moveTo(-5, br.y); c.lineTo(br.x1 - 10, br.y); c.quadraticCurveTo(br.x1 + 6, br.y + 4, br.x1 - 8, br.y + 11); c.quadraticCurveTo(60, br.y + 16, -5, br.y + 34); fill(c, '#6b4428'); c.beginPath(); c.moveTo(-5, br.y); c.lineTo(br.x1 - 10, br.y); c.quadraticCurveTo(70, br.y + 9, -5, br.y + 9); fill(c, b.moss); }
}
