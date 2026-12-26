// The only sound is beer cans being crunched. Synthesized.
let ctx, out;
export function start() { if (ctx) return; ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination); }
export function crunch() {
  if (!ctx) return; const long = .22, b = ctx.createBuffer(1, ctx.sampleRate * long, ctx.sampleRate), d = b.getChannelData(0);
  let pop = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < .006) pop = 1; pop *= .985; d[i] = (Math.random() * 2 - 1) * pop * (1 - i / d.length); }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 2200 + 2600 * Math.random(); f.Q.value = .8; g.gain.value = .9; s.connect(f).connect(g).connect(out); s.start();
}
