// The only sound is beer cans being crunched. Synthesized.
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
