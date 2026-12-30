// The hot air balloon by the riverbed: what it looks like, and how it flies, which is up, down, and wherever the wind is going.
// The burner heats it and the vent at the top lets the heat out. Both take a moment to be felt, and it is always cooling a little.
import * as THREE from 'three';
import { limb, Merge, soft, tube } from './carts.js';
import { LITE } from './quality.js';
import { head } from './shapes.js';

const GORES = 24, MOUTH = 4.3, TOP = 22.6, WIDE = 8.6, HOLE = 1.7, WICKER = '#a8743a', DARK = '#5e3a1c', STEEL = '#b9bdc2', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** How wide it is at k, 0 at the mouth to 1 at the crown. */
const girth = k => { const a = clamp((k - .58) / .42, 0, 1), b = clamp((.58 - k) / .58, 0, 1); return k > .58 ? HOLE + (WIDE - HOLE) * Math.sqrt(1 - a ** 2.15) : 1.25 + (WIDE - 1.25) * Math.cos(b ** 1.25 * Math.PI / 2) ** .92; };
const PAINT = { gold: '#f2ab1d', red: '#c8321f', cream: '#f6ead0', blue: '#1d4c86' };

function envelope() {
  const up = LITE ? 26 : 44, around = GORES * (LITE ? 2 : 4), pos = [], col = [], c = new THREE.Color(), at = (i, j) => { const k = i / up, a = j / around * Math.PI * 2, u = j / around * GORES % 1, r = girth(k) * (1 + .035 * Math.sin(u * Math.PI) * Math.sin(Math.min(1, k * 1.15) * Math.PI)); return [r * Math.sin(a), MOUTH + (TOP - MOUTH) * k, r * Math.cos(a)]; };
  // A sunburst from the crown, a blue belt with a gold zigzag, and red and cream below: the same poster as everything else.
  const color = (k, g, u) => { const zig = .06 * Math.abs(u * 2 - 1); if (k > .7 + zig) return g % 2 ? PAINT.gold : PAINT.red; if (k > .64 + zig) return PAINT.cream; if (k > .5 - zig) return PAINT.blue; if (k > .44 - zig) return PAINT.gold; return k < .07 ? PAINT.blue : g % 2 ? PAINT.cream : PAINT.red; };
  for (let i = 0; i < up; i++) for (let j = 0; j < around; j++) { const p = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; c.set(color((i + .5) / up, Math.floor(j / around * GORES), ((j + .5) / around * GORES) % 1)); for (const q of [0, 1, 2, 0, 2, 3]) { pos.push(...p[q]); col.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/** userData.set(burn, vent, t, aboard) moves the flame, the glow and the vent. */
export function balloon(paint) {
  const out = new THREE.Group(), add = (g, m, parent = out) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide, emissive: '#ffa050', emissiveIntensity: .05 }); cloth.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; /* lit from inside, through its own colors */ const bag = new THREE.Group(); out.add(bag); add(envelope(), cloth, bag);
  const lid = add(new THREE.CircleGeometry(HOLE + .35, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: PAINT.red, roughness: .8, side: THREE.DoubleSide, emissive: '#ff8a2a', emissiveIntensity: .1 }), bag); lid.position.y = TOP - .05;
  const m = new Merge(), X = .68, Z = .85;
  for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) { const shade = k % 2 ? WICKER : '#94632f'; m.add(soft(.07, .125, 2 * Z, .025), shade, s * X, .16 + k * .115, 0).add(soft(2 * X, .125, .07, .025), shade, 0, .16 + k * .115, s * Z); } m.add(soft(.12, .1, 2 * Z + .12, .04), DARK, s * X, 1.2, 0).add(soft(2 * X + .12, .1, .12, .04), DARK, 0, 1.2, s * Z).add(soft(.09, .14, 2 * Z + .04, .03), DARK, s * X, .08, 0); }
  m.add(soft(2 * X, .07, 2 * Z, .02), DARK, 0, .06, 0); for (const x of [-.42, .42]) m.add(tube(.15, .78), STEEL, x, .5, .62).add(new THREE.SphereGeometry(.15, 14, 8), STEEL, x, .89, .62).add(tube(.05, .14), '#c2311c', x, 1.05, .62);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { limb(m, [a * X, 1.2, b * Z], [a * .42, 2.42, b * .42], .028, '#c9b48c'); limb(m, [a * .42, 2.42, b * .42], [a * .95, MOUTH + .1, b * .95], .012, '#3a3a3c'); }
  for (const s of [-1, 1]) { limb(m, [s * .42, 2.42, -.42], [s * .42, 2.42, .42], .03, STEEL); limb(m, [-.42, 2.42, s * .42], [.42, 2.42, s * .42], .03, STEEL); m.add(tube(.11, .3), '#55585b', s * .17, 2.5, 0).add(new THREE.TorusGeometry(.13, .022, 8, 20).rotateX(Math.PI / 2), STEEL, s * .17, 2.66, 0); limb(m, [s * .17, 2.42, 0], [s * .42, 2.42, 0], .02, STEEL); }
  add(m.done(), paint);
  // Whoever is flying it, one hand up on the burner.
  const p = new Merge(), shirt = '#1d4c86'; head(p, { coat: shirt }, -.05, 1.79, -.1); p.add(soft(.44, .62, .26, .1), shirt, -.05, 1.3, -.08).add(soft(.36, .7, .24, .08), '#3a4152', -.05, .68, -.08); limb(p, [.17, 1.5, -.08], [.33, 1.82, -.06], .058, shirt); limb(p, [.33, 1.82, -.06], [.24, 2.32, -.02], .042, '#c98d6c'); limb(p, [-.27, 1.5, -.08], [-.38, 1.28, -.2], .058, shirt); limb(p, [-.38, 1.28, -.2], [-.44, 1.27, -.55], .042, '#c98d6c');
  const pilot = add(p.done(), paint); pilot.visible = false;
  const fire = (r, l, color, a) => new THREE.Mesh(new THREE.ConeGeometry(r, l, 14, 1, true).translate(0, l / 2, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })), flame = new THREE.Group(); for (const s of [-1, 1]) for (const [r, l, c, a] of [[.24, 2.5, new THREE.Color(2.2, .75, .12), .55], [.14, 1.7, new THREE.Color(3, 1.8, .5), .7], [.1, .55, new THREE.Color(.3, .8, 3), .8]]) { const f = fire(r, l, c, a); f.position.x = s * .17; flame.add(f); } flame.position.y = 2.66; out.add(flame);
  let glow = 0; out.userData = { balloon: true, bag, pilot, set(burn, vent, t, aboard) {
    glow += (burn - glow) * .25; flame.visible = glow > .03; flame.scale.set(.8 + .3 * glow, glow * (.92 + .16 * Math.sin(t * 43) * Math.sin(t * 29)), .8 + .3 * glow); cloth.emissiveIntensity = .05 + glow * (1.1 + .12 * Math.sin(t * 31)); lid.material.emissiveIntensity = .1 + glow * .4; lid.position.y += (TOP - .05 - 1.3 * vent - lid.position.y) * .12; pilot.visible = !!aboard;
  } }; out.userData.set(0, 0, 0, false); return out;
}
/** Which way the air goes at this height: low down it is the wind on the ground, and it comes round as you climb, so you can steer by picking a height. */
export function aloft(wind, y, into) {
  const v = Math.max(2, Math.hypot(wind.x, wind.z)), a = Math.atan2(wind.z, wind.x) + 2.6 * THREE.MathUtils.smoothstep(y, 40, 300), k = v * (.55 + Math.min(1.4, y / 130)); return into.set(Math.cos(a) * k, 0, Math.sin(a) * k);
}
