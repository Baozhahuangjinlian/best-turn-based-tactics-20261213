// Synthesized WebAudio blips — no assets, no network. M toggles mute.
let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch { /* audio is decoration */ }
}
export const sfx = {
  select: () => tone(660, 0.07, 'sine', 0.05),
  move: () => tone(300, 0.12, 'sine', 0.04, 420),
  hit: () => tone(180, 0.16, 'square', 0.07, 70),
  crit: () => { tone(900, 0.2, 'square', 0.08, 240); },
  miss: () => tone(500, 0.18, 'sine', 0.05, 220),
  heal: () => { tone(520, 0.15, 'sine', 0.06); setTimeout(() => tone(780, 0.2, 'sine', 0.06), 90); },
  special: () => tone(240, 0.3, 'triangle', 0.09, 880),
  death: () => tone(320, 0.45, 'sawtooth', 0.07, 50),
  turn: () => tone(440, 0.09, 'triangle', 0.05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.08), i * 130)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 170)),
};
