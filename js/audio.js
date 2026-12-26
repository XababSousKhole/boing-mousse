// Audio entièrement synthétisé : bruitages doux façon ASMR et musique lo-fi originale.
// La musique est calculée une fois en arrière-plan puis jouée en boucle, pour ménager la batterie.
let ac, master, musicBus, fxBus, wet, noiseBuf;
let vol = { sound: .8, music: .6 }, wanted = 0, song = null, busy = false, density = 0, lastT = 0, lastBoing = 0;

const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------- Morceaux ----------
// Accords : [basse, notes de l'accord]. Forme A A B A, 8 mesures par partie.
export const TRACKS = [
  { bpm: 74, seed: 4211, penta: [72, 74, 76, 79, 81, 84],
    A: [[41, [57, 60, 64, 67]], [40, [55, 59, 62, 66]], [38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]]],
    B: [[45, [55, 60, 64, 71]], [38, [54, 57, 60, 64]], [41, [57, 60, 64, 67]], [43, [53, 57, 60, 64]]] },
  { bpm: 70, seed: 9173, penta: [71, 74, 76, 79, 81, 83],
    A: [[45, [55, 59, 60, 64]], [38, [54, 59, 60, 64]], [43, [54, 57, 59, 62]], [36, [52, 55, 59, 62]]],
    B: [[36, [52, 55, 59, 64]], [47, [54, 57, 62, 66]], [40, [54, 55, 59, 62]], [38, [54, 57, 60, 64]]] },
  { bpm: 78, seed: 6607, penta: [70, 72, 74, 77, 79, 82],
    A: [[39, [55, 58, 62, 65]], [38, [53, 57, 60, 65]], [43, [53, 58, 62, 69]], [36, [51, 55, 58, 62]]],
    B: [[36, [51, 55, 58, 62]], [41, [51, 55, 57, 62]], [46, [53, 57, 60, 62]], [43, [53, 58, 62, 65]]] },
];

function makeNoise(ctx, sec, seed = 99) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec | 0, ctx.sampleRate), d = b.getChannelData(0), R = rng(seed);
  for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
  return b;
}
function makeRoom(ctx, sec, dark) {
  const n = ctx.sampleRate * sec | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), R = rng(31 + ch * 77); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((R() * 2 - 1) - lp) * (dark * (1 - k) + .03); d[i] = lp * Math.pow(1 - k, 2.6); } }
  return b;
}

// Calcul par tranches de 4 mesures : bien plus rapide que d'un seul bloc.
// La résonance de chaque tranche déborde sur la suivante, et la dernière sur le début : la boucle ne s'entend pas.
export async function renderTrack(idx) {
  const T = TRACKS[idx], R = rng(T.seed), STEP = 4, BARS = 32, len = BARS * 240 / T.bpm;
  const phrase = () => { let i = 1 + (R() * 4 | 0); return [0, 1.5, 2, 3.5, 4.5, 6].filter(() => R() < .72).map(b => { i = Math.max(0, Math.min(5, i + (R() * 5 | 0) - 2)); return [b, i]; }); };
  const mel = [phrase(), phrase()];
  let full = null, n = 0;
  for (let b0 = 0; b0 < BARS; b0 += STEP) {
    const p = await renderPart(T, R, mel, b0, STEP), sr = p.sampleRate;
    if (!full) { n = Math.round(len * sr); full = ac ? ac.createBuffer(2, n, sr) : new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }); }
    const from = Math.round(b0 * 240 / T.bpm * sr);
    for (let c = 0; c < 2; c++) { const d = full.getChannelData(c), s = p.getChannelData(c); for (let i = 0; i < s.length; i++) d[(from + i) % n] += s[i]; }
  }
  return { buffer: full, length: n / full.sampleRate };
}

async function renderPart(T, R, mel, b0, bars) {
  const beat = 60 / T.bpm, L = bars * 4 * beat, TAIL = 4;
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let o; try { o = new OC(2, Math.ceil((L + TAIL) * 32000), 32000); } catch { o = new OC(2, Math.ceil((L + TAIL) * 44100), 44100); }
  const gain = (v, to) => { const g = o.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filt = (type, f, to, q = .5) => { const b = o.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };

  // Bande magnétique : saturation légère, aigus rabotés, petite ondulation de hauteur.
  const out = gain(.9, o.destination), top = filt('lowpass', 5200, out), low = filt('highpass', 34, top);
  const sat = o.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 1.5) / Math.tanh(1.5); } sat.curve = cv; sat.connect(low);
  const wow = o.createDelay(.1); wow.delayTime.value = .014; wow.connect(sat);
  for (const [cycles, depth] of [[Math.round(L * .55), .0009], [Math.round(L * 4.3), .00009]]) { const l = o.createOscillator(); l.frequency.value = cycles / L; l.connect(gain(depth, wow.delayTime)); l.start(); }
  const room = o.createConvolver(); room.buffer = makeRoom(o, 2.2, .3); room.connect(gain(.55, wow));
  const keys = gain(1, wow); keys.connect(gain(.35, room));
  const lead = gain(1, wow); lead.connect(gain(.6, room));
  const drums = gain(1, sat); drums.connect(gain(.06, room));
  const noise = makeNoise(o, 2);
  // Filtres et panoramiques partagés : beaucoup moins de calcul que d'en créer un par note.
  const F = { hat: filt('highpass', 6200, drums, .4), snr: filt('bandpass', 1500, drums, .6), snap: filt('bandpass', 3200, drums, .7) };
  const pans = new Map(), pan = (bus, n) => { const k = Math.max(-2, Math.min(3, Math.round((n - 64) / 7))); if (!pans.has(bus)) pans.set(bus, {}); const m = pans.get(bus); if (!m[k]) { m[k] = o.createStereoPanner ? o.createStereoPanner() : o.createGain(); if (m[k].pan) m[k].pan.value = k * .2; m[k].connect(bus); } return m[k]; };

  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(v * .001, t + a + d); };
  // Piano électrique : deux opérateurs FM, attaque feutrée.
  const ep = (n, t, d, v, bus, bright = 1) => {
    const f = midi(n), c = o.createOscillator(), m = o.createOscillator(), mg = o.createGain(), g = o.createGain();
    c.frequency.value = f; m.frequency.value = f; m.connect(mg); mg.connect(c.frequency);
    mg.gain.setValueAtTime(f * 1.1 * bright * (v * 5 + .35), t); mg.gain.exponentialRampToValueAtTime(f * .08, t + .7);
    env(g, t, .012, v, d); c.connect(g); g.connect(pan(bus, n));
    c.start(t); m.start(t); c.stop(t + d + .05); m.stop(t + d + .05);
  };
  const bass = (n, t, d, v) => { const a = o.createOscillator(), b = o.createOscillator(), g = o.createGain(); b.type = 'triangle'; a.frequency.value = b.frequency.value = midi(n); const h = gain(.6, g); a.connect(g); b.connect(h); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .018); g.gain.setTargetAtTime(v * .55, t + .03, .25); g.gain.setTargetAtTime(0, t + d, .05); g.connect(sat); for (const x of [a, b]) { x.start(t); x.stop(t + d + .4); } };
  const kick = (t, v) => { const a = o.createOscillator(), g = o.createGain(); a.frequency.setValueAtTime(118, t); a.frequency.exponentialRampToValueAtTime(47, t + .09); env(g, t, .004, v, .3); a.connect(g); g.connect(drums); a.start(t); a.stop(t + .36); keys.gain.setTargetAtTime(.72, t, .012); keys.gain.setTargetAtTime(1, t + .07, .11); };
  const hiss = (t, d, v, to) => { const s = o.createBufferSource(), g = o.createGain(); s.buffer = noise; env(g, t, .003, v, d); s.connect(g); g.connect(F[to]); s.start(t, R() * 1.5); s.stop(t + d + .03); };
  const snare = (t, v) => { hiss(t, .17, v, 'snr'); hiss(t, .05, v * .5, 'snap'); const a = o.createOscillator(), g = o.createGain(); a.frequency.setValueAtTime(205, t); a.frequency.exponentialRampToValueAtTime(160, t + .08); env(g, t, .003, v * .45, .1); a.connect(g); g.connect(drums); a.start(t); a.stop(t + .15); };

  // Les deux phrases de mélodie (mel) sont répétées et variées : c'est ce qui les rend familières.
  const at = (bar, b) => { const e = Math.floor(b * 2), swung = e % 2 ? .085 * beat : 0; return Math.max(0, ((bar - b0) * 4 + b) * beat + swung + (R() - .5) * .014); };

  for (let bar = b0; bar < b0 + bars; bar++) {
    const part = bar >> 3, [root, ch] = (part === 2 ? T.B : T.A)[bar % 4], calm = bar < 4 || (bar >= 16 && bar < 18), fill = bar % 8 === 7;
    ch.forEach((n, i) => ep(n, at(bar, 0) + i * .017, 3.4, .15 - i * .006, keys));
    if (R() < .75) ch.slice(1).forEach((n, i) => ep(n, at(bar, 2.5) + i * .012, 1.5, .085, keys, .7));
    bass(root, at(bar, 0), beat * 1.35, .1); if (!calm) { bass(root, at(bar, 2.5), beat * .7, .075); if (R() < .5) bass(root + 7, at(bar, 3.5), beat * .4, .055); }
    if (!calm) {
      kick(at(bar, 0), .2); kick(at(bar, 2.5), .16); if (R() < .3) kick(at(bar, 1.5), .08);
      snare(at(bar, 1) + .012, .2); snare(at(bar, 3) + .012, .22); if (fill) snare(at(bar, 3.5), .09);
      for (let e = 0; e < 8; e++) if (R() < .93) hiss(at(bar, e / 2), e % 2 ? .035 : .055, (e % 2 ? .028 : .045) * (.75 + R() * .5), 'hat');
    } else for (let q = 1; q < 4; q += 2) hiss(at(bar, q), .06, .035, 'hat');
    if (bar % 2 === 0 && bar >= 4 && !(part === 2 && bar < 18)) for (const [b, i] of mel[(bar >> 1) % 2]) if (R() < .88) ep(T.penta[i] , at(bar, b), 1.7, .085 + R() * .025, lead, .6);
  }
  // Pluie lointaine et craquements de vinyle.
  const rain = o.createBufferSource(); rain.buffer = makeNoise(o, L, 5 + b0); rain.connect(filt('lowpass', 2300, filt('highpass', 420, gain(.011, top)))); rain.start();
  const cr = o.createBuffer(1, Math.ceil(L * o.sampleRate), o.sampleRate), cd = cr.getChannelData(0);
  for (let k = 0; k < L * 7; k++) { const p = R() * (cd.length - 60) | 0, a = (.12 + R() * R() * .6) * (R() < .5 ? 1 : -1); for (let j = 0; j < 40; j++) cd[p + j] += a * Math.exp(-j / 5); }
  const cs = o.createBufferSource(); cs.buffer = cr; cs.connect(gain(.05, top)); cs.start();

  return new Promise((ok, no) => { o.oncomplete = e => ok(e.renderedBuffer); const p = o.startRendering(); p?.then?.(ok, no); });
}

async function startSong() {
  if (!ac || busy || !vol.music || (song && song.idx === wanted)) return;
  busy = true; const idx = wanted;
  try {
    if (song) { const s = song; song = null; s.g.gain.setTargetAtTime(0, ac.currentTime, .5); s.src.stop(ac.currentTime + 2.5); }
    const r = await renderTrack(idx), src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = r.buffer; src.loop = true; src.loopStart = 0; src.loopEnd = r.length; src.connect(g); g.connect(musicBus);
    g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(1, ac.currentTime + 2.5); src.start();
    song = { idx, src, g };
  } catch { song = { idx, src: { stop() {} }, g: { gain: { setTargetAtTime() {} } } }; } // pas de musique plutôt qu'un plantage
  busy = false; if (song.idx !== wanted) startSong();
}
export function track(level) { wanted = level % TRACKS.length; startSong(); }

// ---------- Bruitages ----------
export function setOpts(o) {
  vol = { sound: +o.sound, music: +o.music }; if (!ac) return;
  fxBus.gain.setTargetAtTime(vol.sound * 1.1, ac.currentTime, .03); musicBus.gain.setTargetAtTime(vol.music, ac.currentTime, .08); startSong();
}
export function wake() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* non géré */ }
    ac = new C(); master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 4; master.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    fxBus = ac.createGain(); const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5600; soft.Q.value = .3; fxBus.connect(soft); soft.connect(master);
    const room = ac.createConvolver(); room.buffer = makeRoom(ac, 1.1, .35); wet = ac.createGain(); wet.gain.value = .4; wet.connect(room); room.connect(fxBus);
    noiseBuf = makeNoise(ac, 2); setOpts(vol);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function sleep() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); }

function place(x) { const g = ac.createGain(); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.75, Math.min(.75, (x - 195) / 230)); g.connect(p); p.connect(fxBus); p.connect(wet); } else { g.connect(fxBus); g.connect(wet); } return g; }
function shape(g, t, a, v, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(v * .001, t + a + d); }
// Bulle : une sinusoïde dont la hauteur monte pendant qu'elle s'éteint.
function bubble(to, t, f, v, d = .11, rise = 1.75) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rise, t + d * .8); shape(g, t, .006, v, d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .03); }
// Souffle, brosse, feutre : du bruit filtré plus ou moins long.
function brush(to, t, d, v, f, f2 = f, a = .004, q = .7, type = 'bandpass') { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + a + d); shape(g, t, a, v, d); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * 1.2); s.stop(t + a + d + .03); }
// Lame de kalimba très douce, accordée sur le morceau en cours.
function tine(to, t, n, v, d = .9) { for (const [k, w, l] of [[1, 1, d], [2.99, .13, d * .25]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = midi(n) * k; shape(g, t, .005, v * w, l); o.connect(g); g.connect(to); o.start(t); o.stop(t + l + .03); } }
const note = i => { const p = TRACKS[wanted].penta; return p[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5); };

export function play(k, a = 0, b = 1, x = 195) {
  if (!ac || ac.state !== 'running' || !vol.sound) return;
  const t = ac.currentTime + .003, r = .94 + Math.random() * .12;
  density *= Math.exp(-(t - lastT) * 3); lastT = t;
  if (k === 'boing') {
    if (t - lastBoing < .045) return; lastBoing = t; density++;
    const v = 1 / (1 + density * .16), o = place(x), f = 470 * Math.pow(.93, Math.min(a, 14)) * (1 + (b - 1) * .07) * r;
    bubble(o, t, f, .17 * v, .1 + Math.min(a, 12) * .006); brush(o, t, .03, .1 * v, 700, 380, .002, .5, 'lowpass');
    if (Math.random() < .3) bubble(o, t + .05 + Math.random() * .04, f * 1.9, .035 * v, .05);
  } else if (k === 'thud') { if (density > 7) return; density += .4; brush(place(x), t, .07, .06, 420, 240, .008, .4, 'lowpass'); }
  else if (k === 'crit') { const o = place(x); bubble(o, t, 170 * r, .26, .2, 2.1); [0, 2, 4].forEach((n, i) => tine(o, t + .05 + i * .07, note(n), .06, 1.1)); }
  else if (k === 'merge') { const o = place(x); brush(o, t, .2, .2, 320, 1300, .05, 1.6); bubble(o, t + .04, 210 * r, .2, .16, 1.9); bubble(o, t + .13, 330 * r, .12, .11); bubble(o, t + .2, 520 * r, .06, .07); [0, 2].forEach((n, i) => tine(o, t + .2 + i * .11, note(n + a % 5) - 12, .1, 1.3)); }
  else if (k === 'sneeze') { const o = place(x); brush(o, t, .16, .11, 1500, 2600, .06, .6); bubble(o, t + .12, 300 * r, .15, .12); }
  else if (k === 'geyser') brush(place(x), t, .4, .09, 500, 1700, .09, .5);
  else if (k === 'buy') { const o = place(x); brush(o, t, .02, .16, 1100, 600, .002, .8); tine(o, t, note(0) - 12, .1, .5); tine(o, t + .085, note(2) - 12, .085, .7); }
  else if (k === 'no') { const o = place(x); for (const d of [0, .11]) { brush(o, t + d, .05, .2, 300, 170, .003, .5, 'lowpass'); bubble(o, t + d, 125, .1, .07, .8); } }
  else if (k === 'grab') { const o = place(x); bubble(o, t, 380 * r, .13, .07, 2.2); brush(o, t, .05, .05, 1900, 900, .01, .7); }
  else if (k === 'tap') { const o = place(x); brush(o, t, .014, .2, 1900 * r, 1200, .001, 1.1); bubble(o, t, 190, .07, .04, .9); }
  else if (k === 'fly') { const o = place(x); [0, 1, 2, 4, 5, 7].forEach((n, i) => tine(o, t + i * .075, note(n), .045, 1.2)); }
  else if (k === 'travel') { const o = place(195); brush(o, t, 1.3, .1, 380, 1500, .7, .5); [-5, -3, -1, 0, 2, 4].forEach((n, i) => tine(o, t + .1 + i * .16, note(n), .1, 2.2)); }
}
