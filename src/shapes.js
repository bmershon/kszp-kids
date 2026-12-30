// Shapes worth more than a ball: bodies lofted through ovals, wings, a chest, and a head with a face on it.
import * as THREE from 'three';
import { LITE } from './quality.js';

/** Both halves of a wing. { half, chord, tip (chord out there), le, y, rise, thick, from, to }: from and to pick a slice of the span, for painting tips. */
export function airfoil({ half, chord, tip = chord, le, y, rise = 0, thick = .13, from = 0, to = 1, sweep = 0 }) {
  const P = [], I = [], N = 12, U = []; for (let k = 0; k <= N; k++) U.push((1 - Math.cos(Math.PI * k / N)) / 2); const t = u => 5 * thick * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4);
  const loop = [...U.map(u => [u, 1]).reverse(), ...U.slice(1).map(u => [u, -.55])], M = 14, n = loop.length;
  for (const s of [-1, 1]) { const base = P.length / 3; for (let i = 0; i <= M; i++) { const f = from + (to - from) * i / M, round = Math.sqrt(Math.max(.0004, 1 - Math.max(0, (f - .93) / .07) ** 2)), c = (chord + (tip - chord) * f) * (.55 + .45 * round), z0 = le + sweep * f + (chord - c) * .4;
    for (const [u, k] of loop) P.push(s * f * half, y + rise * f + k * t(u) * c * round + .02 * Math.sin(Math.PI * u) * c, z0 + u * c); }
    for (let i = 0; i < M; i++) for (let j = 0; j < n - 1; j++) { const a = base + i * n + j, b = a + 1, c = a + n, d = c + 1; I.push(...(s > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g.toNonIndexed();
}
// --- airplane skins: smooth, with everything painted on them cut out along clean lines ---
/** Ovals in between the ovals, no more than step apart, without bulging past them. */
function finer(rings, step) {
  const n = rings.length, get = (i, f) => rings[i][f] ?? 1, out = [], tan = [1, 2, 3, 4].map(f => { const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((get(i + 1, f) - get(i, f)) / (rings[i + 1][0] - rings[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); return m; });
  for (let i = 0; i < n - 1; i++) { const z = rings[i][0], l = rings[i + 1][0] - z, k = Math.max(1, Math.ceil(l / step)); for (let q = 0; q < k; q++) { const t = q / k, a = t * t * t, b = t * t; out.push([z + l * t, ...[1, 2, 3, 4].map((f, j) => (2 * a - 3 * b + 1) * get(i, f) + (a - 2 * b + t) * l * tan[j][i] + (3 * b - 2 * a) * get(i + 1, f) + (a - b) * l * tan[j][i + 1])]); } }
  const e = rings[n - 1]; out.push([e[0], e[1], e[2], e[3], e[4] ?? 1]); return out;
}
/** Half as wide as the body is, that far along and that high up. */
export function breadth(rings, z, y) { const R = finer(rings, .06); let r = R[0]; for (const q of R) if (Math.abs(q[0] - z) < Math.abs(r[0] - z)) r = q; return r[1] * Math.max(0, 1 - Math.min(1, Math.abs((y - r[3]) / r[2])) ** (2 / r[4])) ** (r[4] / 2); }
// A corner is [x, y, z, and its normal]. A region is a list of functions, all of them under zero inside it.
function split(tris, f) {
  const inside = [], outside = []; for (const t of tris) { const d = t.map(v => f(v[0], v[1], v[2])); if (d[0] < 0 && d[1] < 0 && d[2] < 0) { inside.push(t); continue; } if (d[0] >= 0 && d[1] >= 0 && d[2] >= 0) { outside.push(t); continue; }
    const A = [], B = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; (d[i] < 0 ? A : B).push(t[i]); if (d[i] < 0 !== d[j] < 0) { const k = d[i] / (d[i] - d[j]), m = t[i].map((v, q) => v + (t[j][q] - v) * k); A.push(m); B.push(m); } }
    for (const [P, to] of [[A, inside], [B, outside]]) for (let i = 1; i < P.length - 1; i++) to.push([P[0], P[i], P[i + 1]]); }
  return [inside, outside];
}
/** layers: [name, region], the first one that claims a spot gets it. null leaves a hole; 'same' lets the layers after it paint inside, so a gap can be drawn round it. rest is what everything else is called. */
export function painted(tris, layers, rest = 'color') {
  const sets = {}, go = (left, from) => { for (let n = from; n < layers.length; n++) { const [name, region] = layers[n]; let inside = left; const out = [];
    if (region.box) { const [a, b, c, d] = region.box, near = []; for (const t of inside) (Math.max(t[0][2], t[1][2], t[2][2]) < a || Math.min(t[0][2], t[1][2], t[2][2]) > b || Math.max(t[0][1], t[1][1], t[2][1]) < c || Math.min(t[0][1], t[1][1], t[2][1]) > d ? out : near).push(t); inside = near; }
    for (const f of region) { const [a, b] = split(inside, f); inside = a; for (const t of b) out.push(t); } left = out; if (name === 'same') go(inside, n + 2); else if (name) for (const t of inside) (sets[name] ??= []).push(t); } for (const t of left) (sets[rest] ??= []).push(t); }; go(tris, 0);
  return Object.fromEntries(Object.entries(sets).map(([k, t]) => { const p = new Float32Array(t.length * 9), n = new Float32Array(t.length * 9); let i = 0; for (const c of t) for (const v of c) { p[i] = v[0]; n[i++] = v[3]; p[i] = v[1]; n[i++] = v[4]; p[i] = v[2]; n[i++] = v[5]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return [k, g]; }));
}
/** Any shape, as corners to cut. */
export function corners(geometry) { const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position.array, n = g.attributes.normal.array, out = []; for (let i = 0; i < p.length; i += 9) out.push([0, 3, 6].map(k => [p[i + k], p[i + k + 1], p[i + k + 2], n[i + k], n[i + k + 1], n[i + k + 2]])); return out; }
/** A smooth body through these ovals. */
export function skin(rings, step = LITE ? .2 : .1, around = LITE ? 26 : 44) {
  const R = finer(rings, step), P = R.map(([z, rx, ry, y, k]) => Array.from({ length: around }, (_, j) => { const a = (j + .5) / around * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [rx * Math.sign(c) * Math.abs(c) ** k, y + ry * Math.sign(s) * Math.abs(s) ** k, z]; })), at = (i, j) => P[i][(j + around) % around], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  for (let i = 0; i < R.length; i++) for (let j = 0; j < around; j++) { const u = sub(at(i, j + 1), at(i, j - 1)), v = sub(at(Math.min(R.length - 1, i + 1), j), at(Math.max(0, i - 1), j)), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; P[i][j].push(n[0] / l, n[1] / l, n[2] / l); }
  const out = []; for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < around; j++) out.push([at(i, j), at(i, j + 1), at(i + 1, j + 1)], [at(i, j), at(i + 1, j + 1), at(i + 1, j)]); return out;
}
/** A window or a door, drawn from the side: [z, y] corners, rounded this much, made bigger by grow. */
export function pane(points, r = .06, grow = 0) {
  const n = points.length, P = []; points.forEach((p, i) => { const a = points[(i + n - 1) % n], b = points[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ka = Math.min(r, la * .45) / la, kb = Math.min(r, lb * .45) / lb, A = [p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka], B = [p[0] + (b[0] - p[0]) * kb, p[1] + (b[1] - p[1]) * kb]; for (let k = 0; k <= 3; k++) { const t = k / 3, u = 1 - t; P.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); } });
  const c = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length], out = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-5) return; let a = (q[1] - p[1]) / l, b = -(q[0] - p[0]) / l; if (a * (c[0] - p[0]) + b * (c[1] - p[1]) > 0) { a = -a; b = -b; } out.push((x, y, z) => a * (z - p[0]) + b * (y - p[1]) - grow); });
  const Z = P.map(p => p[0]), Y = P.map(p => p[1]); out.box = [Math.min(...Z) - grow, Math.max(...Z) + grow, Math.min(...Y) - grow, Math.max(...Y) + grow]; return out;
}
/** A window with its rubber seal, or a door with its gap. only: another function, to keep it to the sides. */
export const framed = (points, r, only, seal = .016) => { const g = pane(points, r), f = pane(points, r, seal); if (only) { g.push(only); f.push(only); } return [['glass', g], ['seal', f]]; };
export const gap = (points, r, only) => { const a = pane(points, r), b = pane(points, r, .008); if (only) { a.push(only); b.push(only); } return [['same', a], ['line', b]]; };
/** Everything within w of where f is zero. */
export const band = (f, w, ...more) => [(x, y, z) => f(x, y, z) - w, (x, y, z) => -f(x, y, z) - w, ...more];

const shaped = (g, f) => { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }, ss = THREE.MathUtils.smoothstep, bump = (x, w) => Math.exp(-((x / w) ** 2));
/** A chest, the same size as a ball of radius 1: shoulders on top, waist in the middle. */
export const chest = shaped(new THREE.SphereGeometry(1, LITE ? 18 : 28, LITE ? 14 : 22), v => {
  const r = Math.hypot(v.x, v.z) || 1, y = v.y, w = THREE.MathUtils.lerp(.8, 1.06, ss(y, -.5, .6)) * (1 - ss(y, .76, 1) * .78) * (1 - ss(-y, .82, 1) * .35), fold = 1 + .018 * Math.sin(y * 17 + v.x * 5) * ss(-y, -.3, .5); // cloth bunches at the waist
  v.x = v.x / r * w * fold; v.z = v.z / r * w * fold * (.94 + .08 * Math.max(0, -v.z) * bump(y - .3, .4));
});
const FACE = LITE ? [22, 16] : [36, 28];
const skull = shaped(new THREE.SphereGeometry(1, ...FACE), v => { // facing -z
  const { x, y, z } = v, f = Math.max(0, -z), jaw = ss(-y, .05, .95); let Z = z * .102, X = x * .084 * (1 - .24 * jaw), Y = y * .124; if (z > 0) Z *= 1 - .25 * ss(-y, .2, .9);
  Z -= f * (.027 * bump(x, .17) * bump(y + .16, .15) + .012 * bump(x, .13) * bump(y - .02, .2) + .007 * bump(y - .3, .1) * bump(x, .6) + .008 * bump(x, .3) * bump(y + .82, .14) + .006 * bump(x, .28) * bump(y + .47, .06));
  Z += f * (.012 * (bump(x - .34, .17) + bump(x + .34, .17)) * bump(y - .1, .13) + .005 * bump(x, .34) * bump(y + .54, .03)); X *= 1 + .06 * bump(y + .1, .2) * f; v.set(X, Y, Z);
});
const locks = shaped(new THREE.SphereGeometry(1, ...FACE), v => { const { x, y, z } = v, front = -z > .35 && y < .52 ? 1 : 0, out = 1 + .05 * Math.sin(9 * Math.atan2(x, z)) * (y > -.3 ? .5 : 1); v.set(x * .093 * out, Math.max(-.72, y) * .133 + .004, z * .112 * out); if (front || y < -.72) v.multiplyScalar(.72); });
const beard = shaped(new THREE.SphereGeometry(1, ...FACE), v => { const { x, y, z } = v; if (y > -.08 || z > .35) { v.multiplyScalar(.055); return; } const k = 1 + .09 * Math.sin(x * 21) * Math.sin(y * 13); v.set(x * .092 * k, y * .17 * k, z * .118 * k - .006); });
const cap = shaped(new THREE.SphereGeometry(1, 28, 12, 0, 6.2832, 0, Math.PI / 2), v => { v.x *= .098; v.z *= .116; v.y *= .098; });
const lens = shaped(new THREE.SphereGeometry(1, 14, 10), v => { const d = v.y < 0 ? .8 + .2 * Math.abs(v.x) : 1; v.set(v.x * .031 * d, v.y * .024, v.z * .007); });
/** Adds a head to a Merge, its middle at x, y, z, facing -z. */
const LIDS = ['#20304c', '#7d2a22', '#d8d2c2', '#35502f', '#c07a1c'];
export function head(m, { skin = '#c98d6c', big = false, hat = 'cap', hair = '#4a3020', shades = true, coat = '#b3161a' }, x = 0, y = 0, z = 0) {
  const lid = LIDS[[...coat].reduce((n, c) => n + c.charCodeAt(0), 0) % 5]; m.add(skull, skin, x, y, z).add(new THREE.CylinderGeometry(.054, .078, .15, 16), skin, x, y - .15, z + .025); for (const s of [-1, 1]) m.add(new THREE.SphereGeometry(1, 10, 8), skin, x + s * .086, y - .004, z + .012, 0, s * .4, 0, .012, .03, .019);
  if (hat !== 'none') m.add(locks, big ? '#8f8981' : hair, x, y + .008, z + .008);
  if (big) { m.add(beard, '#968f86', x, y + .004, z); for (const s of [-1, 1]) m.add(new THREE.SphereGeometry(1, 10, 8), '#a09a91', x + s * .026, y - .047, z - .112, 0, 0, s * -.35, .032, .012, .014); }
  if (shades) { for (const s of [-1, 1]) m.add(lens, '#08090c', x + s * .034, y + .012, z - .101, .08, s * -.2).add(new THREE.BoxGeometry(.004, .005, .1), '#b9975a', x + s * .079, y + .024, z - .05, 0, s * .1); m.add(new THREE.BoxGeometry(.058, .004, .004), '#b9975a', x, y + .031, z - .105); }
  else for (const s of [-1, 1]) m.add(new THREE.SphereGeometry(.0115, 10, 8), '#f4f0ea', x + s * .031, y + .013, z - .083).add(new THREE.SphereGeometry(.006, 8, 6), '#2a1c12', x + s * .031, y + .013, z - .092);
  if (hat === 'cap') m.add(cap, lid, x, y + .045, z + .008).add(shaped(new THREE.CylinderGeometry(.085, .085, .008, 22, 1, false, 0, Math.PI), v => { v.z = -Math.abs(v.x) * .0 + v.z; }).rotateY(Math.PI / 2), lid, x, y + .052, z + .085, .16);
  return m;
}
