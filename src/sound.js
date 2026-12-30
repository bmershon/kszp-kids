// The sounds are beer cans being crunched, and the burner on the balloon. Synthesized.
let ctx, out, all, quiet = false; try { quiet = localStorage.getItem('quiet') === '1'; } catch { /* storage can be off */ }
export function start() { // phones may need more than one touch before they allow it
  if (!ctx) { ctx = new AudioContext(); all = ctx.createGain(); all.gain.value = quiet ? 0 : 1; all.connect(ctx.destination); out = ctx.createGain(); out.gain.value = .5; out.connect(all); document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume()); }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
}
/** All sound on or off, remembered for next time. */
export function mute() { quiet = !quiet; all?.gain.setTargetAtTime(quiet ? 0 : 1, ctx.currentTime, .03); try { localStorage.setItem('quiet', quiet ? '1' : '0'); } catch { /* fine */ } }
export const muted = () => quiet;
export function crunch() {
  if (!ctx) return; const long = .22, b = ctx.createBuffer(1, ctx.sampleRate * long, ctx.sampleRate), d = b.getChannelData(0);
  let pop = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < .006) pop = 1; pop *= .985; d[i] = (Math.random() * 2 - 1) * pop * (1 - i / d.length); }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 2200 + 2600 * Math.random(); f.Q.value = .8; g.gain.value = .9; s.connect(f).connect(g).connect(out); s.start();
}
/** The balloon's burner, 0 to 1. It is loud. */
let roar = null, lit = 0; export function burner(on) {
  if (!ctx || on < .02 && !roar) return;
  if (!roar) { // a hiss, a roar and a rumble, all from the same two seconds of noise
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let low = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; low += (w - low) * .045; d[i] = w * .4 + low * 3; } for (let i = 0; i < 2000; i++) d[i] = d[i] * i / 2000 + d[n - 2000 + i] * (1 - i / 2000);
    const s = ctx.createBufferSource(), g = ctx.createGain(), press = ctx.createDynamicsCompressor(), end = ctx.createGain(); s.buffer = b; s.loop = true; s.loopEnd = 2 - 2000 / ctx.sampleRate; g.gain.value = 0; press.threshold.value = -16; press.ratio.value = 8; press.attack.value = .004; end.gain.value = 1.15; const tone = (type, f, q, v) => { const t = ctx.createBiquadFilter(), k = ctx.createGain(); t.type = type; t.frequency.value = f; t.Q.value = q; k.gain.value = v; s.connect(t).connect(k).connect(g); return t; };
    tone('lowpass', 170, .8, 2.2); const mid = tone('bandpass', 620, .6, 1.9); tone('highpass', 2600, .5, .32); g.connect(press).connect(end).connect(all); s.start(); roar = { g, mid };
  }
  if (Math.abs(on - lit) < .01) return; lit = on; roar.g.gain.setTargetAtTime(on < .02 ? 0 : 1.5 * on, ctx.currentTime, on < .5 ? .07 : .02); roar.mid.frequency.setTargetAtTime(380 + 420 * on, ctx.currentTime, .12);
}
