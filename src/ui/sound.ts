/** Small chip-style sounds, made as they play. Everything is scheduled from the tap, which is when iPhones allow sound. */
const KEY = 'ironhold.sound';
let ctx: AudioContext | null = null, out: GainNode;
let on = true;
try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* storage blocked: stay on for this visit */ }

export const soundOn = () => on;
export function setSound(next: boolean) {
  on = next;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not remembered */ }
  if (!on) void ctx?.suspend();
}
function start(): AudioContext | null {
  if (!on || typeof AudioContext === 'undefined') return null;
  if (!ctx) {
    // Plays over your music instead of stopping it, and stays quiet when the phone is on silent.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .16; out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') void ctx.resume();
  return ctx;
}
function tone(at: number, from: number, to: number, length: number, type: OscillatorType = 'square', loud = 1) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + at + .01;
  o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.001, t + length);
  o.connect(g).connect(out); o.start(t); o.stop(t + length);
}
let hiss: AudioBuffer | undefined;
function noise(at: number, length: number, pitch: number, loud = 1) {
  if (!hiss) { hiss = ctx!.createBuffer(1, ctx!.sampleRate, ctx!.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(), t = ctx!.currentTime + at + .01;
  n.buffer = hiss; f.type = 'lowpass'; f.frequency.value = pitch;
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.001, t + length);
  n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + length);
}
const tune = (at: number, notes: number[], gap: number, length = .16, type: OscillatorType = 'square', loud = .6) =>
  notes.forEach((n, i) => tone(at + i * gap, n, n, i === notes.length - 1 ? length * 2.5 : length, type, loud));

const SOUNDS = {
  tick: () => tone(0, 520, 700, .05, 'square', .35),
  grow: () => { for (let i = 0; i < 5; i++) { tone(.28 * (i + 1), 170 + i * 50, 300 + i * 80, .13, 'square', .55); noise(.28 * (i + 1), .06, 900, .3); } },
  target: () => tune(1.65, [523, 659, 784, 1047], .1),
  hit: () => { noise(.3, .22, 1500, .3); noise(.55, .3, 700, 1.5); tone(.55, 190, 45, .32, 'triangle', 2.2); },
  fall: () => { tone(1, 150, 35, .7, 'sawtooth', .8); noise(1.55, .5, 400, 1.8); tune(2.1, [392, 523, 659, 784, 1047], .11, .18); },
  collect: () => tune(0, [988, 1319], .07, .1, 'square', .45),
  build: () => { for (const t of [0, .16, .32]) { noise(t, .07, 2200, .8); tone(t, 300, 150, .08, 'triangle', 1.4); } tune(.5, [523, 784], .09, .12); },
  buy: () => tune(0, [659, 880, 1319], .07, .1),
  wear: () => { noise(0, .1, 1800, .4); tone(.04, 330, 440, .09, 'triangle', 1); },
  undo: () => tone(0, 440, 220, .16, 'triangle', 1),
};
export function play(name: keyof typeof SOUNDS) { if (start()) SOUNDS[name](); }
/** A rattle, a creak, then more notes the rarer the relic. */
export function playChest(rarity: number) {
  if (!start()) return;
  for (let i = 0; i < 5; i++) noise(i * .11, .05, 1200, .5);
  tone(.6, 140, 260, .24, 'sawtooth', .35);
  tune(.95, [523, 659, 784, 1047, 1319, 1568].slice(0, 3 + rarity), .085, .14);
}
