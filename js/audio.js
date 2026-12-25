// Sons et musique entièrement synthétisés : aucun fichier audio.
let ac, master, musicBus, fxBus, opts = { sound: true, music: true }, timer = null, next = 0, beat = 0, last = 0;
const SCALE = [0, 3, 5, 7, 10];
const hz = n => 220 * Math.pow(2, n / 12);
const deg = i => SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);

export function setOpts(o) { opts = o; if (ac) { fxBus.gain.value = o.sound ? 1 : 0; musicBus.gain.setTargetAtTime(o.music ? .5 : 0, ac.currentTime, .1); } }
export function wake() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    fxBus = ac.createGain(); musicBus = ac.createGain(); musicBus.gain.value = 0; fxBus.connect(master); musicBus.connect(master);
    setOpts(opts); next = ac.currentTime + .3; timer = setInterval(schedule, 200);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function sleep() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); }

function tone(bus, f, at, dur, vol, type = 'sine', to = f) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + dur * .6);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0008, at + dur);
  o.connect(g); g.connect(bus); o.start(at); o.stop(at + dur + .02);
}
function noise(at, dur, vol, f) {
  const n = ac.sampleRate * dur | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; s.connect(q); q.connect(g); g.connect(fxBus); s.start(at);
}
export function play(k, a = 0, b = 1) {
  if (!ac || ac.state !== 'running' || !opts.sound) return;
  const t = ac.currentTime;
  if (k === 'boing') { if (t - last < .035) return; last = t; const f = hz(deg(9 - (a >> 1) + Math.round((b - 1) * 2))); tone(fxBus, f * .72, t, .26, .11, 'triangle', f); tone(fxBus, f * 2, t, .1, .025); }
  else if (k === 'crit') { [0, 2, 4, 7].forEach((n, i) => tone(fxBus, hz(deg(5 + n)), t + i * .04, .3, .1, 'triangle')); }
  else if (k === 'merge') { tone(fxBus, 190, t, .22, .2, 'sine', 620); [0, 2, 4].forEach((n, i) => tone(fxBus, hz(deg(4 + n + (a >> 1))), t + .07 + i * .06, .5, .1, 'triangle')); }
  else if (k === 'sneeze') { noise(t, .2, .5, 1500); tone(fxBus, 520, t, .16, .07, 'triangle', 240); }
  else if (k === 'geyser') noise(t, .3, .25, 600);
  else if (k === 'buy') { tone(fxBus, hz(deg(6)), t, .16, .1, 'triangle'); tone(fxBus, hz(deg(8)), t + .07, .25, .1, 'triangle'); }
  else if (k === 'no') tone(fxBus, 150, t, .16, .12, 'triangle', 105);
  else if (k === 'fly') [0, 1, 2, 3, 4, 5].forEach(i => tone(fxBus, hz(deg(8 + i)), t + i * .045, .3, .07));
  else if (k === 'travel') [0, 2, 4, 5, 7, 9].forEach((n, i) => tone(fxBus, hz(deg(n)), t + i * .11, .9, .11, 'triangle'));
  else if (k === 'tap') tone(fxBus, 480, t, .06, .05);
}
const CH = [[-12, 3, 7, 10], [-16, 0, 3, 8], [-14, -2, 5, 10], [-17, 0, 3, 7]];
let mel = 7;
function schedule() {
  if (ac.state !== 'running') return;
  if (next < ac.currentTime) next = ac.currentTime + .1;
  while (next < ac.currentTime + .7) {
    if (opts.music) {
      const ch = CH[(beat >> 4) % 4], st = beat % 16;
      if (st === 0) ch.forEach((n, i) => tone(musicBus, hz(n), next, 5.2, i ? .035 : .1, i ? 'triangle' : 'sine'));
      if (st === 6 || st === 11) tone(musicBus, hz(ch[0]), next, .5, .09);
      if ((st % 4 === 0 && Math.random() < .75) || Math.random() < .2) { mel = Math.max(4, Math.min(13, mel + Math.round((Math.random() - .5) * 5))); tone(musicBus, hz(deg(mel)), next, .8, .06); tone(musicBus, hz(deg(mel)) * 3, next, .1, .012); }
    }
    beat++; next += .3;
  }
}
