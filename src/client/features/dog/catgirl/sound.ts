import type { AudioCore } from '../../../sound/core';
import { biquad, rand } from '../../../sound/dsp';

// ---- The cat girl -----------------------------------------------------------------------------

/** A few bright "nya!"s from where she is. */
export function nya(a: AudioCore, x: number, z: number, times: number) {
  const ctx = a.ctx;
  if (!ctx) return;
  a.count('nya');
  const out = a.panner({ x, y: 0.7, z }, 2, 1);
  out.connect(a.ambience);
  let t = ctx.currentTime + 0.03;
  const pitch = rand(0.96, 1.05);
  for (let i = 0; i < times; i++) {
    // The last one's drawn out.
    const len = i === times - 1 ? 0.42 : 0.27;
    meow(ctx, out, t, 640 * pitch * rand(0.97, 1.04), len, 0.32);
    t += len + rand(0.12, 0.18);
  }
}

/** One of them: a hum through the nose for the "n", then the mouth glides open from "ee" to "ah" as the pitch hops up and falls. */
function meow(ctx: AudioContext, out: AudioNode, t: number, f: number, len: number, gain: number) {
  const voice = ctx.createOscillator();
  voice.type = 'triangle';
  const reed = ctx.createOscillator();
  reed.type = 'sawtooth';
  for (const o of [voice, reed]) {
    o.frequency.setValueAtTime(f * 0.82, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.28, t + len * 0.4);
    o.frequency.exponentialRampToValueAtTime(f * 0.88, t + len);
  }
  // The two resonances that make a vowel: "ee" is low and high apart, "ah" has them close together.
  const low = biquad(ctx, 'bandpass', 380, 2.5);
  low.frequency.setValueAtTime(380, t);
  low.frequency.linearRampToValueAtTime(980, t + len * 0.45);
  const high = biquad(ctx, 'bandpass', 2700, 4);
  high.frequency.setValueAtTime(2700, t);
  high.frequency.linearRampToValueAtTime(1500, t + len * 0.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain * 0.3, t + 0.03);
  g.gain.exponentialRampToValueAtTime(gain, t + len * 0.3);
  g.gain.setValueAtTime(gain, t + len * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  const buzz = ctx.createGain();
  buzz.gain.value = 0.5;
  voice.connect(g);
  reed.connect(buzz);
  buzz.connect(low).connect(g);
  buzz.connect(high).connect(g);
  g.connect(out);
  for (const o of [voice, reed]) {
    o.start(t);
    o.stop(t + len + 0.02);
  }
}

/** Someone petted her: a rolled "mrrp!" going up, and a soft purr after it. */
export function purr(a: AudioCore, x: number, z: number) {
  const ctx = a.ctx;
  if (!ctx) return;
  a.count('purr');
  const out = a.panner({ x, y: 0.6, z }, 1.5, 1);
  out.connect(a.ambience);
  const t = ctx.currentTime + 0.02;
  flutter(ctx, out, t, 0.26, (g) => {
    const chirp = ctx.createOscillator();
    chirp.type = 'triangle';
    chirp.frequency.setValueAtTime(430, t);
    chirp.frequency.exponentialRampToValueAtTime(860, t + 0.26);
    chirp.connect(g);
    return chirp;
  }, 34, 0.3);
  flutter(ctx, out, t + 0.3, 1.5, (g) => {
    const rumble = a.noise(a.buf.white, true);
    rumble.connect(biquad(ctx, 'lowpass', 240, 0.9)).connect(g);
    return rumble;
  }, rand(23, 27), 0.6);
}

/** Plays `source` for `len` seconds, its level fluttering `rate` times a second and swelling in and out. */
function flutter(ctx: AudioContext, out: AudioNode, t: number, len: number, source: (into: GainNode) => AudioScheduledSourceNode, rate: number, gain: number) {
  const beat = ctx.createGain();
  beat.gain.value = 0.55;
  const pulse = ctx.createOscillator();
  pulse.frequency.value = rate;
  const depth = ctx.createGain();
  depth.gain.value = 0.45;
  pulse.connect(depth).connect(beat.gain);
  const swell = ctx.createGain();
  swell.gain.setValueAtTime(0.0001, t);
  swell.gain.exponentialRampToValueAtTime(gain, t + len * 0.3);
  swell.gain.setValueAtTime(gain, t + len * 0.6);
  swell.gain.exponentialRampToValueAtTime(0.0001, t + len);
  beat.connect(swell).connect(out);
  const src = source(beat);
  for (const s of [src, pulse]) {
    s.start(t);
    s.stop(t + len + 0.02);
  }
}
