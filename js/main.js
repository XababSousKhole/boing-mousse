import { W, GLOUPS, ROOTS, biome, fmt, radius, shapeOf, lapOf, gloupName, gloupColors } from './data.js';
import { Game } from './game.js';
import { drawGloup, drawMush, drawCage, drawFlower, drawFly, paintScene } from './art.js';
import * as snd from './audio.js';

const $ = s => document.querySelector(s);
const KEY = 'boing-mousse';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let wiped = false;
const save = () => { if (wiped) return; try { localStorage.setItem(KEY, game.serialize()); } catch { /* stockage plein ou bloqué */ } };

const game = new Game(load());
// Anciens réglages oui/non : convertis en volumes.
for (const [k, v] of [['sound', .8], ['music', .6]]) if (typeof game.s.opts[k] !== 'number') game.s.opts[k] = game.s.opts[k] === false ? 0 : v;
snd.setOpts(game.s.opts); snd.track(game.s.biome);
navigator.storage?.persist?.().catch(() => {});

// ---------- écran ----------
const app = $('#app'), scene = $('#scene'), play = $('#play'), sc = scene.getContext('2d'), c = play.getContext('2d');
let S = 1, D = 1, H = 800, sprites = {};
function resize() {
  const w = app.clientWidth, h = app.clientHeight; if (!w || !h) return;
  S = w / W; D = Math.min(3, window.devicePixelRatio || 1); H = h / S;
  for (const cv of [scene, play]) { cv.width = Math.round(w * D); cv.height = Math.round(h * D); }
  const gy = H - $('#panel').offsetHeight / S - 12, top = $('#goal').getBoundingClientRect().bottom / S - app.getBoundingClientRect().top / S + 52; // le chapeau de la fleur
  game.setBounds(gy, top); sprites = {}; repaint();
}
function repaint() { sc.setTransform(S * D, 0, 0, S * D, 0, 0); paintScene(sc, H, game.b, game, game.s.biome); }
function sprite(t, st) {
  const k = t + st; if (sprites[k]) return sprites[k];
  const r = radius(t), m = r * 2.05, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(m * 2 * S * D);
  const x = cv.getContext('2d'); x.scale(S * D, S * D); x.translate(m, m); drawGloup(x, t, r, st === 'b', st === 'o');
  return sprites[k] = { cv, m };
}

// ---------- effets ----------
let parts = [], texts = [], flower = 0, shake = 0, jar = 0, jarT = 0;
const puff = (x, y, n, col, sp = 90, up = 40) => { for (let i = 0; i < n && parts.length < 160; i++) { const a = Math.random() * 6.28, v = sp * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, l: .5 + Math.random() * .4, a: 0, r: 1.5 + Math.random() * 2.6, col }); } };
const say = (x, y, s, col = '#fff', size = 15, life = .85) => { if (texts.length > 26) texts.shift(); texts.push({ x: Math.max(34, Math.min(W - 34, x)), y, s, col, size, a: 0, l: life }); };

function drain() {
  for (const e of game.events) {
    if (e.k === 'boing') { snd.play(e.crit ? 'crit' : 'boing', e.t, e.mult, e.x); puff(e.x, e.y, e.crit ? 14 : e.cage ? 2 : 4, '#ffe08a', e.crit ? 170 : 80); if (e.cage) jar += e.v; else say(e.x, e.y - 22, '+' + fmt(e.v), e.crit ? '#ffe56b' : '#fff', e.crit ? 24 : 13 + Math.min(5, e.mult)); }
    else if (e.k === 'turn') { snd.play('tap', 0, 1, e.x); puff(e.x, e.y, 6, '#fff3dc', 70); }
    else if (e.k === 'cage') snd.play(e.on ? 'merge' : 'grab');
    else if (e.k === 'thud') { snd.play('thud', 0, 1, e.x); puff(e.x, e.y, 2, game.b.moss, 40, 20); }
    else if (e.k === 'geyser') { snd.play('geyser', 0, 1, e.x); puff(e.x, e.y - 8, 14, '#ffd0a0', 110, 190); }
    else if (e.k === 'sneeze') { flower = 1; snd.play('sneeze'); puff(W / 2, game.top + 8, 9, '#ffe9b0', 100, -60); }
    else if (e.k === 'merge') { snd.play('merge', e.t, 1, e.x); puff(e.x, e.y, 22, gloupColors(e.t).c, 190); shake = Math.min(7, 2 + e.t * .5); say(e.x, e.y - 34, gloupName(e.t), '#fff', 19, 1.2); }
    else if (e.k === 'new' && e.t > 1) { news = true; tip(`Nouvelle bestiole : ${gloupName(e.t)} ! +1 perle`, 3.2); }
    else if (e.k === 'mush') { puff(e.x, game.groundY - 90, 14, '#ffb7a0', 120); }
    else if (e.k === 'manure') puff(W / 2, game.groundY - 10, 26, '#8ccf5a', 230, 120);
    else if (e.k === 'fly') { snd.play('fly', 0, 1, e.x); puff(e.x, e.y, 26, '#ffe56b', 210); say(e.x, e.y - 26, 'Frénésie ×3 !', '#ffe56b', 22, 1.6); }
    else if (e.k === 'poor') { snd.play('no'); say(e.x, e.y - 34, `Fusion : ${fmt(e.v)}`, '#ffb3a8', 17, 1.3); }
    else if (e.k === 'travel') snd.track(game.s.biome);
  }
  game.events.length = 0;
  // Les gains de la mini-case sont regroupés, sinon l'écran se remplit de chiffres.
  if (jar && game.cg && game.t - jarT > .28) { jarT = game.t; const q = game.cg; say(q.x + (Math.random() - .5) * q.side, q.y - q.side / 2 - 30, '+' + fmt(jar), game.shake > .4 ? '#ffe56b' : '#fff', 17 + game.shake * 13, .95); jar = 0; }
}

function draw(dt) {
  const t = game.t; flower *= Math.exp(-5 * dt); shake *= Math.exp(-9 * dt);
  const ox = (Math.random() - .5) * shake, oy = (Math.random() - .5) * shake;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, play.width, play.height);
  c.setTransform(S * D, 0, 0, S * D, ox * S * D, oy * S * D);

  if (game.b.wind) { const w = Math.sin(t * .45); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = ((i * 97 + t * 130 * w) % 470 + 470) % 470 - 40, y = game.top + 50 + i * 47; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 22 * w, y - 7, x + 46 * w, y); c.stroke(); } }
  const free = game.freeMush, i0 = game.s.mush.length - free.length;
  free.forEach((m, i) => {
    const y = game.mushY(m), hit = m.hit ? Math.max(0, 1 - (t - m.hit) * 5) : 0, a = m.a || 0;
    let v = angles.get(m) ?? a; v += (((a - v) % 360 + 540) % 360 - 180) * Math.min(1, dt * 16); angles.set(m, v);
    c.save(); c.translate(m.x, y); c.rotate(v * Math.PI / 180); drawMush(c, i + i0, Math.max(14, game.stem(m, y)), hit, dragM && dragM.m === m); c.restore();
  });
  if (game.cg) { const q = game.cg; c.save(); c.translate(q.x, q.y); drawCage(c, q.side, q.hit.map(h => Math.max(0, 1 - (t - h) * 6) * .6), game.shake, dragM && dragM.k === 'cage'); c.restore(); }
  c.save(); c.translate(W / 2, game.top); drawFlower(c, flower, t); c.restore();

  const held = game.held;
  for (const g of game.gs) {
    const twin = held && held !== g && held.t === g.t;
    if (twin) { c.beginPath(); c.arc(g.x, g.y, g.r + 6 + Math.sin(t * 12) * 2, 0, 6.29); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    if (g.combo >= 8) { c.beginPath(); c.moveTo(g.x - g.r * .5, g.y); c.lineTo(g.x - g.vx * .07, g.y - g.vy * .07); c.lineTo(g.x + g.r * .5, g.y); c.fillStyle = 'rgba(255,240,170,.4)'; c.fill(); }
    const blink = (t + g.blink) % 3.7 < .13, sp = sprite(g.t, g === held || g.vy < -380 ? 'o' : blink ? 'b' : 'n');
    const st = g === held ? 0 : Math.min(.16, Math.abs(g.vy) / 4200), k = g.sq, age = Math.min(1, (t - g.born) * 5 + .3), z = age * (g === held ? 1.18 : 1);
    c.save(); c.translate(g.x, g.y + k * g.r * .4); c.rotate(g.rot + (g === held ? Math.sin(t * 16) * .1 : 0)); c.scale((1 + k * .5 - st) * z, (1 - k * .5 + st) * z);
    c.drawImage(sp.cv, -sp.m, -sp.m, sp.m * 2, sp.m * 2); c.restore();
  }
  if (game.fly) { c.save(); c.translate(game.fly.x, game.fly.y); drawFly(c, t); c.restore(); }

  parts = parts.filter(p => (p.a += dt) < p.l);
  for (const p of parts) { p.vy += 330 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = 1 - p.a / p.l; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.29); c.fill(); }
  texts = texts.filter(p => (p.a += dt) < p.l); c.textAlign = 'center'; c.lineJoin = 'round';
  for (const p of texts) { const k = p.a / p.l; c.globalAlpha = k > .6 ? (1 - k) / .4 : 1; c.font = `900 ${p.size}px ui-rounded,"SF Pro Rounded",system-ui,sans-serif`; const y = p.y - 34 * (1 - (1 - k) ** 2); c.lineWidth = 4; c.strokeStyle = 'rgba(53,33,63,.8)'; c.strokeText(p.s, p.x, y); c.fillStyle = p.col; c.fillText(p.s, p.x, y); }
  c.globalAlpha = 1;
}

// ---------- interface ----------
const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
let news = false, tipT = 0;
function tip(s, sec = 4) { const e = $('#tip'); e.hidden = true; e.textContent = s; void e.offsetWidth; e.hidden = false; tipT = sec; }
const btn = { gloup: $('#bGloup'), mush: $('#bMush'), manure: $('#bManure'), fuse: $('#bFuse') };
const cheapRoot = () => ROOTS.some(r => game.root(r.id) < r.max && game.s.pearls >= r.cost(game.root(r.id)));
function hud() {
  const s = game.s, b = game.b;
  set($('#spores'), fmt(s.spores)); set($('#rate'), fmt(game.live) + ' / s'); set($('#pearls'), fmt(s.pearls));
  const p = Math.min(1, s.earned / b.goal), ready = p >= 1;
  $('#goalFill').style.width = p * 100 + '%'; set($('#goalName'), `Niveau ${s.biome + 1}`); set($('#goalNum'), ready ? 'Terminé !' : `${fmt(s.earned)} / ${fmt(b.goal)}`);
  $('#goal').classList.toggle('ready', ready);
  $('#boost').hidden = !(game.boost > 0); set($('#boost'), `Frénésie ×3 : ${Math.ceil(game.boost)} s`);
  const sm = game.shakeMult, on = !!game.cg, nm = s.mush.length;
  $('#shake').hidden = sm < 1.15; set($('#shake b'), 'Secousse ×' + sm.toFixed(1).replace('.', ',')); $('#shake i').style.width = game.shake * 100 + '%';
  set($('#bCage span'), nm < 4 ? `Case ${nm}/4` : on ? 'Ouvrir' : 'Mini-case'); $('#bCage').classList.toggle('on', on); $('#bCage').classList.toggle('off', nm < 4);
  const full = game.full(), cg = game.costGloup(), cm = game.costMush(), ce = game.costManure(), cf = game.costFuse(), pair = game.hasPair();
  set(btn.fuse.children[2], pair ? fmt(cf) : '0 paire'); btn.fuse.classList.toggle('off', !pair || s.spores < cf);
  set(btn.gloup.children[2], full ? 'Plein' : fmt(cg)); btn.gloup.classList.toggle('off', full || s.spores < cg);
  set(btn.mush.children[2], cm === Infinity ? 'Complet' : fmt(cm)); btn.mush.classList.toggle('off', s.spores < cm);
  set(btn.manure.children[2], fmt(ce)); btn.manure.classList.toggle('off', s.spores < ce);
  const dots = document.querySelectorAll('.dot'); dots[0].hidden = !cheapRoot(); dots[1].hidden = !news; dots[2].hidden = true;
}
const nTips = n => game.s.tips >= 3 && game.s.mush.length >= n;
function coach(dt) {
  if (tipT > 0) { if ((tipT -= dt) <= 0) $('#tip').hidden = true; return; }
  const s = game.s; if (sheetOpen) return;
  if (s.tips === 0 && s.spores >= game.costGloup()) { tip('Achète une bestiole : chaque rebond sur un champi rapporte', 5); if (s.bought) s.tips = 1; }
  if (s.tips === 0 && s.bought) s.tips = 1;
  if (s.tips === 1) { if (s.merges) s.tips = 2; else if (game.hasPair() && s.spores >= game.costFuse()) tip('Fusionne deux bestioles identiques en une plus rentable', 5); }
  else if (s.tips === 2) { tip('Fais glisser un champignon pour le changer de place', 6); s.tips = 3; }
  else if (nTips(2) && !s.tTurn) { tip('Touche un champignon pour le tourner : mur, plafond, sol', 6); s.tTurn = 1; }
  else if (nTips(4) && !s.tCage) { tip('Tu as 4 champis : essaie la Mini-case, en haut à droite !', 7); s.tCage = 1; }
  else if (game.cg && !s.tShake) { tip('Attrape le bord de la case et secoue dans tous les sens !', 7); s.tShake = 1; }
  else if (s.tips === 3 && s.bounces > 120) { tip('Sans toucher le sol, chaque rebond rapporte plus', 6); s.tips = 4; }
}
const buy = (el, ok) => { snd.wake(); snd.play(ok ? 'buy' : 'no'); if (!ok) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); } hud(); };
btn.gloup.onclick = () => buy(btn.gloup, game.buyGloup());
btn.fuse.onclick = () => buy(btn.fuse, game.buyFuse());
$('#bCage').onclick = () => {
  snd.wake(); if (game.toggleCage()) { tipT = 0; $('#tip').hidden = true; if (dragM) dragM = null; hud(); save(); }
  else { snd.play('no'); tip('Il faut 4 champignons pour fabriquer la mini-case', 3); }
};
btn.mush.onclick = () => { const ok = game.buyMush(); buy(btn.mush, ok); if (ok) tip('Fais-le glisser où tu veux', 3); };
btn.manure.onclick = () => { const ok = game.buyManure(); buy(btn.manure, ok); if (ok) say(W / 2, game.groundY - 120, 'Tout rapporte +30 %', '#d8ff9a', 20, 1.3); };

// Garder le doigt appuyé : achète en continu tant qu'il y a de quoi payer.
for (const [el, go] of [[btn.gloup, () => game.buyGloup()], [btn.fuse, () => game.buyFuse()], [btn.manure, () => game.buyManure()]]) {
  let wait = 0, loop = 0, held = false;
  const stop = () => { clearTimeout(wait); clearInterval(loop); };
  el.addEventListener('pointerdown', () => { stop(); held = false; wait = setTimeout(() => { held = true; loop = setInterval(() => { if (go()) { snd.play('buy'); hud(); } }, 110); }, 350); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, stop);
  document.addEventListener('visibilitychange', stop);
  el.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); } }, true);
}

function icons() {
  let x = btn.mush.children[0].getContext('2d'); x.setTransform(1.45, 0, 0, 1.45, 75, 26); drawMush(x, 0, 46);
  icons2();
  x = btn.fuse.children[0].getContext('2d'); for (const [px, t, r] of [[48, 1, 26], [172, 1, 26], [110, 2, 40]]) { x.setTransform(1, 0, 0, 1, px, t === 1 ? 98 : 76); drawGloup(x, t, r, false, t === 2); }
  x = btn.manure.children[0].getContext('2d'); x.translate(75, 60);
  x.fillStyle = '#8a5a3c'; x.beginPath(); x.moveTo(-44, 36); x.bezierCurveTo(-50, 14, -28, 12, -26, 6); x.bezierCurveTo(-26, -12, -6, -8, 0, -20); x.bezierCurveTo(8, -6, 26, -10, 26, 6); x.bezierCurveTo(30, 12, 50, 14, 44, 36); x.fill();
  x.fillStyle = '#a9744f'; x.beginPath(); x.ellipse(-10, 8, 13, 5, -.2, 0, 7); x.fill();
  x.strokeStyle = '#5d9436'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(2, -16); x.quadraticCurveTo(0, -30, 6, -40); x.stroke();
  x.fillStyle = '#8ccf5a'; for (const [a, b, r] of [[20, -40, -.4], [-9, -42, .5]]) { x.beginPath(); x.ellipse(a, b, 15, 8, r, 0, 7); x.fill(); }
}

// ---------- panneaux ----------
let sheetOpen = null;
const pearl = '<svg><use href="#i-pearl"/></svg>';
function openSheet(k) { snd.play('tap'); sheetOpen = k; SHEETS[k](); $('#veil').hidden = false; $('#sheet').classList.add('on'); $('#sheetBody').scrollTop = 0; }
function closeSheet() { sheetOpen = null; $('#sheet').classList.remove('on'); $('#veil').hidden = true; }
function page(title, html) { $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; return $('#sheetBody'); }
const SHEETS = {
  roots() {
    const b = page('Racines', `<p>Des bonus définitifs, gardés à chaque niveau. Tu as <b>${fmt(game.s.pearls)}</b> perle${game.s.pearls > 1 ? 's' : ''}.</p>` + ROOTS.map(r => {
      const l = game.root(r.id), max = l >= r.max, cost = r.cost(l);
      return `<button class="up" data-id="${r.id}"><div><b>${r.name}</b><small>${r.fx(l)}${max ? '' : ` <u>→ ${r.fx(l + 1)}</u>`}</small></div><span class="price ${max || game.s.pearls < cost ? 'off' : ''}">${max ? 'Max' : pearl + cost}</span></button>`;
    }).join(''));
    b.querySelectorAll('.up').forEach(e => e.onclick = () => { const ok = game.buyRoot(e.dataset.id), y = b.scrollTop; snd.play(ok ? 'buy' : 'no'); if (ok) { save(); icons2(); SHEETS.roots(); b.scrollTop = y; hud(); } });
  },
  book(sel = Math.max(...game.s.seen)) {
    news = false; const seen = t => game.s.seen.includes(t), top = Math.max(...game.s.seen), first = Math.max(1, top - 47), list = Array.from({ length: Math.max(12, top + 3) - first + 1 }, (_, i) => first + i);
    const b = page('Bestiaire', `<div class="bio">${seen(sel) ? `<b>${gloupName(sel)}</b> · rang ${sel}<br>${lapOf(sel) ? 'Le même, en pire. ' : ''}${GLOUPS[shapeOf(sel) - 1].bio}` : 'Pas encore rencontré. Continue à fusionner.'}</div><div class="book">` + list.map(t => `<button class="${t === sel ? 'sel' : ''}"><canvas width="234" height="234"></canvas>${seen(t) ? gloupName(t) : '…'}</button>`).join('') + '</div>');
    b.querySelectorAll('.book button').forEach((e, i) => {
      const t = list[i];
      const x = e.firstChild.getContext('2d'); x.translate(117, 134); drawGloup(x, t, 58);
      if (!seen(t)) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#e6cdb2'; x.fillRect(0, 0, 234, 234); }
      e.onclick = () => { const y = b.scrollTop; snd.play('tap'); SHEETS.book(t); b.scrollTop = y; };
    });
  },
  trip() {
    const n = biome(game.s.biome + 1), g = game.b, p = Math.min(100, game.s.earned / g.goal * 100);
    page('Niveau ' + (game.s.biome + 1), `<p><b>${g.name}</b>. ${g.rule}</p><p>Tu as gagné <b>${fmt(game.s.earned)}</b> sur <b>${fmt(g.goal)}</b> depuis le début du niveau (${p.toFixed(0)} %). Dépenser ne fait pas baisser ce total.</p>
      <div class="next" style="background:linear-gradient(${n.sky.join(',')})"><b>Niveau ${game.s.biome + 2} : ${n.name}</b>Objectif : ${fmt(n.goal)}. ${n.rule}</div>
      <p>À l’objectif, la partie recommence toute seule au niveau suivant : une bestiole, un champi et ${game.travelReward()} perles en plus. Chaque rebond y vaudra ×${fmt(n.mult / g.mult)}. Tu gardes tes perles et tes racines.</p>`);
  },
  opts() {
    const o = game.s.opts, pct = v => v ? Math.round(v * 100) + ' %' : 'Coupé', sw = (k, n) => `<label class="vol"><span>${n}</span><input type="range" min="0" max="100" step="5" value="${Math.round(o[k] * 100)}" data-k="${k}"><b>${pct(o[k])}</b></label>`;
    const b = page('Réglages', sw('sound', 'Bruitages') + sw('music', 'Musique') + `<button class="big alt" data-m>${o.motion ? 'Secouer le téléphone : activé' : 'Activer « secouer le téléphone »'}</button><p class="fine">Pas de son sur iPhone ? Désactive le mode silencieux. C’est encore mieux avec des écouteurs.</p>${standalone ? '' : '<button class="big alt" data-a="install">Installer sur l’écran d’accueil</button>'}
      <button class="big alt" data-a="save">Sauvegarder ou transférer ma partie</button><button class="big alt" data-a="reset">Tout recommencer</button>
      <p class="fine">Bestioles fusionnées : ${game.s.merges}. Rebonds : ${fmt(game.s.bounces)}. Pas de pub, pas d’achats, et tout reste sur ton téléphone.</p>`);
    b.querySelectorAll('.vol input').forEach(e => { e.oninput = () => { o[e.dataset.k] = e.value / 100; e.nextElementSibling.textContent = pct(o[e.dataset.k]); snd.setOpts(o); }; e.onchange = () => { if (e.dataset.k === 'sound') snd.play('merge', 1); save(); }; });
    b.querySelector('[data-m]').onclick = async e => { if (o.motion) { o.motion = false; motion(false); } else { o.motion = await motion(true); if (!o.motion) { e.target.textContent = 'Refusé ou indisponible sur cet appareil'; return; } } save(); SHEETS.opts(); };
    b.querySelectorAll('[data-a]').forEach(e => e.onclick = () => openSheet(e.dataset.a));
  },
  save() {
    const code = btoa(unescape(encodeURIComponent(game.serialize())));
    const b = page('Ma partie', `<p>Copie ce code et garde-le dans tes notes. Pour restaurer une partie, colle son code à la place puis appuie sur Restaurer.</p><textarea spellcheck="false" autocapitalize="off" aria-label="Code de sauvegarde"></textarea><button class="big" data-a="c">Copier le code</button><button class="big alt" data-a="r">Restaurer</button><p class="fine" id="msg"></p>`);
    const ta = b.querySelector('textarea'); ta.value = code;
    b.querySelector('[data-a=c]').onclick = async () => { try { await navigator.clipboard.writeText(code); $('#msg').textContent = 'Copié !'; } catch { ta.focus(); ta.select(); $('#msg').textContent = 'Appuie longuement sur le texte pour le copier.'; } };
    b.querySelector('[data-a=r]').onclick = () => {
      try { const s = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim())))); if (s.v !== 1 || !Array.isArray(s.gloups) || !Array.isArray(s.mush) || !s.gloups.every(t => Number.isInteger(t) && t >= 1 && t < 700)) throw 0; localStorage.setItem(KEY, JSON.stringify(s)); wiped = true; location.reload(); }
      catch { $('#msg').textContent = 'Ce code n’est pas valide.'; }
    };
  },
  reset() {
    const b = page('Tout recommencer ?', '<p>Tes bestioles, tes perles et tes racines seront effacées pour de bon.</p><button class="big" data-a="y">Oui, tout effacer</button><button class="big alt" data-a="n">Non, je garde</button>');
    b.querySelector('[data-a=y]').onclick = () => { wiped = true; localStorage.removeItem(KEY); location.reload(); };
    b.querySelector('[data-a=n]').onclick = closeSheet;
  },
  install() {
    const b = page('Installer le jeu', (prompt ? '<button class="big" data-a="i">Installer maintenant</button>' : ios
      ? '<ol><li>Ouvre cette page dans <b>Safari</b>.</li><li>Appuie sur <b>Partager</b> (le carré avec une flèche). S’il n’est pas visible, il est dans le menu <b>•••</b>.</li><li>Choisis <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.</li></ol>'
      : '<ol><li>Ouvre le menu de ton navigateur.</li><li>Choisis <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.</li></ol>')
      + '<p>L’appli s’ouvre en plein écran et marche sans réseau. Installe-la avant de jouer : elle a sa propre sauvegarde, séparée de celle du navigateur.</p><button class="big alt" data-a="n">Jouer ici quand même</button>');
    b.querySelector('[data-a=n]').onclick = closeSheet;
    const i = b.querySelector('[data-a=i]'); if (i) i.onclick = async () => { prompt.prompt(); prompt = null; closeSheet(); };
  },
  back() {},
};
const icons2 = () => { const x = btn.gloup.children[0].getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 220, 140); x.translate(110, 84); drawGloup(x, game.seedTier, 42, false, true); };
document.querySelectorAll('[data-sheet]').forEach(e => e.onclick = () => { snd.wake(); openSheet(e.dataset.sheet); });
$('#goal').onclick = () => openSheet('trip'); $('#pearlBtn').onclick = () => openSheet('roots'); $('#gearBtn').onclick = () => openSheet('opts');
$('#veil').onclick = closeSheet;
{ let y0 = null; const sh = $('#sheet'); sh.addEventListener('pointerdown', e => { y0 = e.target.closest('#sheetBody') ? null : e.clientY; }); sh.addEventListener('pointerup', e => { if (y0 !== null && e.clientY - y0 > 40) closeSheet(); y0 = null; }); }
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

// ---------- toucher ----------
const angles = new WeakMap();
let dragM = null, downAt = null, pid = null, trail = [];
const pos = e => { const r = play.getBoundingClientRect(); return [(e.clientX - r.left) / S, (e.clientY - r.top) / S]; };
play.addEventListener('pointerdown', e => {
  snd.wake(); if (pid !== null) return; const [x, y] = pos(e), p = game.pick(x, y); if (!p) return;
  if (p.k === 'fly') { game.catchFly(); return; }
  pid = e.pointerId; try { play.setPointerCapture(pid); } catch { /* pointeur déjà relâché */ }
  downAt = [x, y, performance.now()];
  if (p.k === 'gloup') { game.hold(p.g); game.fingers = true; snd.play('grab', 0, 1, x); trail = [[x, y, performance.now()]]; } else dragM = p;
});
play.addEventListener('pointermove', e => {
  if (e.pointerId !== pid) return; const [x, y] = pos(e);
  if (downAt && Math.hypot(x - downAt[0], y - downAt[1]) > 7) downAt = null;
  if (dragM && dragM.k === 'cage') { if (game.cg) game.moveCage(x + dragM.dx, y + dragM.dy); }
  else if (dragM) { if (!downAt) game.moveMush(dragM.m, x + dragM.dx, y + dragM.dy); } else { game.drag(x, y); trail.push([x, y, performance.now()]); if (trail.length > 6) trail.shift(); }
});
const up = e => {
  if (e.pointerId !== pid) return; pid = null;
  // Appui bref sans bouger : le champignon pivote d'un quart de tour.
  if (e.type === 'pointerup' && dragM && dragM.k === 'mush' && downAt && performance.now() - downAt[2] < 350) game.turn(dragM.m);
  dragM = null; game.fingers = false;
  if (game.held) { const a = trail[0], b = trail[trail.length - 1], d = Math.max(16, performance.now() - a[2]) / 1000; game.release((b[0] - a[0]) / d, (b[1] - a[1]) / d); }
};
play.addEventListener('pointerup', up); play.addEventListener('pointercancel', up);
for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => { if (!e.target.closest?.('textarea')) e.preventDefault(); });
document.addEventListener('pointerup', snd.wake);

// ---------- secouer le téléphone ----------
const grav = [0, 0, 0];
function onMotion(e) {
  const a = e.acceleration, g = e.accelerationIncludingGravity; let x, y;
  if (a && a.x !== null) { x = a.x; y = a.y; }
  else if (g && g.x !== null) { grav[0] += (g.x - grav[0]) * .1; grav[1] += (g.y - grav[1]) * .1; x = g.x - grav[0]; y = g.y - grav[1]; }
  else return;
  game.jolt(x, y);
}
// iOS demande une autorisation, et seulement après un appui.
async function motion(on) {
  removeEventListener('devicemotion', onMotion); if (!on) return false;
  const D = window.DeviceMotionEvent; if (!D) return false;
  try { if (D.requestPermission && await D.requestPermission() !== 'granted') return false; } catch { return false; }
  addEventListener('devicemotion', onMotion); return true;
}
if (game.s.opts.motion) document.addEventListener('click', () => motion(true), { once: true });

// ---------- vie de l'appli ----------
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let prompt = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
function welcome() {
  const v = game.offline(); if (!v) return;
  const b = page('Pendant ta sieste…', `<p>Les bestioles ont continué sans toi et ont ramassé <b>${fmt(v)}</b> spores.</p><button class="big">Merci les gluants</button>`);
  b.querySelector('.big').onclick = closeSheet; sheetOpen = 'back'; $('#veil').hidden = false; $('#sheet').classList.add('on');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); snd.sleep(); } else { last = 0; welcome(); snd.wake(); } });
addEventListener('pagehide', save); setInterval(save, 5000);
addEventListener('resize', resize); new ResizeObserver(resize).observe($('#panel'));

let last = 0, hudT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
  if (dt) { game.update(dt); drain(); checkGoal(dt); coach(dt); }
  draw(dt); if ((hudT -= dt) <= 0) { hudT = .1; hud(); }
}
icons(); resize(); hud(); welcome();
let endT = 0;
// Objectif atteint : on fête ça, puis le niveau suivant démarre tout seul.
function checkGoal(dt) {
  if (!game.canTravel() || sheetOpen === 'back') return;
  if (!endT) { endT = 2.2; snd.play('travel'); tip(`Niveau ${game.s.biome + 1} terminé ! +${game.travelReward()} perles`, 2.2); for (let i = 0; i < 6; i++) puff(40 + i * 62, game.top + 90 + (i % 2) * 70, 22, ['#ffe56b', '#ff8f6b', '#8ccf5a', '#b98cf0'][i % 4], 230); }
  if ((endT -= dt) > 0) return;
  endT = 0; closeSheet(); dragM = null; pid = null; game.travel(); parts = []; texts = []; repaint(); icons2(); hud(); save();
  tip(`Niveau ${game.s.biome + 1}, ${game.b.name} : ${game.b.rule} Objectif : ${fmt(game.b.goal)}`, 6);
}
if (!standalone && (ios || /Android/.test(navigator.userAgent)) && !game.s.bounces && !sheetOpen) openSheet('install');
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const had = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; save(); location.reload(); } }); // nouvelle version prête
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (location.hostname === 'localhost') { window.__game = game; window.__snd = snd; navigator.serviceWorker?.register('sw.js'); }
