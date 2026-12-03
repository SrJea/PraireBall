// Sonidos procedurales con WebAudio.
let ctx = null;
let master = null;
let noiseBuf = null;
export const audioState = { enabled: true };

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function ready() { return ctx && audioState.enabled && ctx.state === 'running'; }

function noise(dur, type, freq, q, gain, when = 0) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  const t = ctx.currentTime + when;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random() * 0.2, dur + 0.02);
}
function tone(freq, dur, gain, type = 'sine', when = 0, endFreq = null) {
  const o = ctx.createOscillator();
  o.type = type;
  const t = ctx.currentTime + when;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

export function soundBall(speed) {
  if (!ready()) return;
  const v = Math.min(1, speed / 3.5);
  const g = 0.08 + 0.55 * v;
  tone(2200 + Math.random() * 500, 0.05, g * 0.5, 'sine');
  tone(1250, 0.08, g * 0.4, 'triangle');
  noise(0.04, 'bandpass', 3200, 1.2, g * 0.8);
}
export function soundCushion(speed) {
  if (!ready()) return;
  const v = Math.min(1, speed / 3);
  const g = 0.05 + 0.5 * v;
  tone(140, 0.12, g, 'sine', 0, 70);
  noise(0.09, 'lowpass', 700, 0.7, g * 0.7);
}
export function soundPocket() {
  if (!ready()) return;
  noise(0.28, 'lowpass', 500, 0.8, 0.4);
  tone(180, 0.22, 0.35, 'sine', 0.02, 60);
  tone(95, 0.3, 0.3, 'sine', 0.12, 55);
}
export function soundCue(power) {
  if (!ready()) return;
  const g = 0.15 + 0.55 * power;
  noise(0.025, 'bandpass', 4200, 1.5, g);
  tone(260, 0.08, g * 0.6, 'sine', 0, 140);
}

/** Tic del reloj de tiro (más agudo en el último segundo). */
export function soundTick(last = false) {
  if (!ready()) return;
  tone(last ? 1320 : 990, 0.07, 0.18, 'square');
}
/** Bocina de tiempo agotado. */
export function soundBuzzer() {
  if (!ready()) return;
  tone(220, 0.5, 0.22, 'sawtooth', 0, 180);
  tone(233, 0.5, 0.18, 'sawtooth', 0, 190);
}
/** Aplausos del público: ráfagas de palmadas con ruido filtrado. intensity 0..1 */
export function soundApplause(intensity = 0.6) {
  if (!ready()) return;
  const dur = 1.2 + 2.2 * intensity;
  const claps = Math.round(40 + 160 * intensity);
  for (let i = 0; i < claps; i++) {
    const when = Math.random() * dur * Math.random() ** 0.3;
    const fade = 1 - when / (dur + 0.4);
    noise(0.03 + Math.random() * 0.03, 'bandpass', 1200 + Math.random() * 1800, 0.9, (0.05 + 0.1 * Math.random()) * fade * (0.5 + intensity), when);
  }
}
/** "Ooh" del público tras un fallo por poco. */
export function soundOoh() {
  if (!ready()) return;
  for (let k = 0; k < 6; k++) tone(170 + k * 23 + Math.random() * 10, 0.9, 0.035, 'triangle', Math.random() * 0.08, 120 + k * 15);
}
/** Campanilla suave al meter una bola (acompaña al golpe de tronera). */
export function soundChime(step = 0) {
  if (!ready()) return;
  const f = 660 * Math.pow(2, Math.min(step, 12) / 12);
  tone(f, 0.25, 0.06, 'sine', 0.05);
  tone(f * 1.5, 0.2, 0.03, 'sine', 0.07);
}
/** Muchos choques a la vez (saque): un único chasquido denso en lugar de uno por choque. */
export function soundCluster(speed, count) {
  if (!ready()) return;
  const v = Math.min(1, speed / 3.5);
  const g = (0.1 + 0.4 * v) * Math.min(1.6, 0.6 + count * 0.12);
  noise(0.09, 'bandpass', 2800, 0.8, g);
  tone(1900, 0.06, g * 0.3, 'triangle', 0.01);
}
