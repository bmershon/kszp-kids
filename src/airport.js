// Everything standing up around the field: mountains, trees, hangars, the cafe and the string lights.
// Footprints are from the map; heights, doors and which ones are open are made up. Materials are drawn here, not scanned.
import * as THREE from 'three';
import { canGeometry } from './cans.js';
import { APRONS, BUILDINGS, CORE, GRASS, HANGARS as FOOTPRINTS, ROADS, ROOFS as REAL } from './map.js';
import { LITE } from './quality.js';
import { bush, edge } from './river.js';

let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, pick = a => a[Math.floor(rnd() * a.length)];
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, ss = THREE.MathUtils.smoothstep;
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), k = t => t * t * (3 - 2 * t), a = k(x - i), b = k(y - j); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const draw = (w, h, f, color = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = LITE ? 4 : 16; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const tiled = (t, u, v) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / u, 1 / v); return t; };

const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const field = (w, zoom, sx, sy, oy = 0, ox = 0) => { // noise over a whole square picture, with each corner of the lattice worked out only once
  const f = new Float32Array(w * w), k = t => t * t * (3 - 2 * t), n = Math.ceil(w * zoom / sx) + 2, X = Math.floor(ox); let j0 = null, p, q;
  for (let y = 0, i = 0; y < w; y++) { const v = y * zoom / sy + oy, j = Math.floor(v), b = k(v - j); if (j !== j0) { j0 = j; p = Array.from({ length: n }, (_, a) => h2(X + a, j)); q = Array.from({ length: n }, (_, a) => h2(X + a, j + 1)); }
    for (let x = 0; x < w; x++, i++) { const u = x * zoom / sx, c = Math.floor(u), a = k(u - c); f[i] = (p[c] * (1 - a) + p[c + 1] * a) * (1 - b) + (q[c] * (1 - a) + q[c + 1] * a) * b; } }
  return f;
};
const boxed = p => ({ p, x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) }), PAVING = [CORE, ...APRONS].map(boxed);
/** How far Pete has got with the long grass: where it starts, how wide a stripe is, which stripe he is on, and how far along it. */
export const MOWN = { value: new THREE.Vector4(0, 1, -1, 0) };
const lawn = (x, z) => GRASS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
export const paved = (x, z) => Math.abs(z) < 9 && Math.abs(x) < 413 || !lawn(x, z) && PAVING.some(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inside(b.p, x, z));
export const CAFE = { x: 131, z: -118, a: -.21 }; // a guess at which building

// Frames: a place with its own x (right) and z (out of the front door). a is rotation.y.
const frame = (x, z, a) => ({ x, z, c: Math.cos(a), s: Math.sin(a), a }), out = (f, x, z) => [f.x + x * f.c + z * f.s, f.z - x * f.s + z * f.c];
export const SOLID = []; const grid = new Map(); // walls you cannot ride through, by 20 m square, since every can asks
const solid = (f, x0, x1, z0, z1) => { const [x, z] = out(f, (x0 + x1) / 2, (z0 + z1) / 2), s = { x, z, c: f.c, s: f.s, w: Math.abs(x1 - x0) / 2, d: Math.abs(z1 - z0) / 2 }, r = Math.hypot(s.w, s.d) + 1;
  SOLID.push(s); for (let i = Math.floor((x - r) / 20); i <= Math.floor((x + r) / 20); i++) for (let j = Math.floor((z - r) / 20); j <= Math.floor((z + r) / 20); j++) { const k = i * 1000 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } };
/** Something solid put there later: a place, a turn, and its corners in its own space. Returns how to take it away again. */
export const block = (x, z, a, x0, x1, z0, z1) => { const had = SOLID.length; solid(frame(x, z, a), x0, x1, z0, z1); const s = SOLID[had]; return () => { SOLID.splice(SOLID.indexOf(s), 1); for (const list of grid.values()) { const i = list.indexOf(s); if (i >= 0) list.splice(i, 1); } }; };
export const blocked = (x, z, r = 0) => z > edge(x) + 2.5 - r || (grid.get(Math.floor(x / 20) * 1000 + Math.floor(z / 20)) ?? []).some(s => { const a = x - s.x, b = z - s.z; return Math.abs(a * s.c - b * s.s) < s.w + r && Math.abs(a * s.s + b * s.c) < s.d + r; });
const WALLS = FOOTPRINTS.concat(BUILDINGS).map(b => ({ b, x: b[0], z: b[1], c: Math.cos(b[2]), s: Math.sin(b[2]), w: b[3] / 2, d: b[4] / 2 }));
const within = (x, z, r = 0, skip) => WALLS.some(k => { const a = x - k.x, e = z - k.z; return Math.abs(a * k.c + e * k.s) < k.w + r && Math.abs(-a * k.s + e * k.c) < k.d + r && k.b !== skip; });

// Cut each footprint into bays under their own gables, with the doors on the side that has room to taxi.
const HANGARS = [];
for (const b of FOOTPRINTS) {
  const [x, z, a, L, W] = b, u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], square = L < 22;
  const real = REAL[FOOTPRINTS.indexOf(b)], shade = t => real[Math.max(0, Math.min(real.length - 1, Math.floor((t / L + .5) * real.length)))];
  if (L > 38 && x < -300 || Math.abs(x - 453) < 2 || Math.abs(x - 322) < 1) { // the long white ones: one ridge end to end, big doors at the south end
    const s = u[1] > 0 ? 1 : -1, d = [u[0] * s, u[1] * s]; HANGARS.push({ f: frame(x + d[0] * L / 2, z + d[1] * L / 2, Math.atan2(...d)), w: W / 2, deep: L, long: true, roof: shade(0), n: HANGARS.length + 1, open: false, eave: 4.3 }); continue;
  }
  const room = ([dx, dz], half) => { let d = 0; for (; d < 28; d += 2) { const px = x + dx * (half + 1.5 + d), pz = z + dz * (half + 1.5 + d); if (within(px, pz, 0, b)) break; } return d + (paved(x + dx * (half + 5), z + dz * (half + 5)) ? 25 : 0) + 4 * dz; };
  const sides = [[v, W / 2, u, L], [[-v[0], -v[1]], W / 2, u, L], ...(square ? [[u, L / 2, v, W], [[-u[0], -u[1]], L / 2, v, W]] : [])].map(s => [room(s[0], s[1]), ...s]).sort((p, q) => q[0] - p[0]);
  const both = !square && W > 20, n = square ? 1 : Math.max(1, Math.round(sides[0][4] / 14)); // the deep ones are two rows back to back
  for (const [, [fx, fz], half, along, wide] of sides.slice(0, both ? 2 : 1)) for (let i = 0; i < n; i++) {
    const t = (i + .5) / n * wide - wide / 2, f = frame(x + along[0] * t + fx * half, z + along[1] * t + fz * half, Math.atan2(fx, fz));
    HANGARS.push({ f, roof: along === u ? shade(t) : shade(0), w: wide / n / 2 - .04, deep: both ? half : 2 * half, n: HANGARS.length + 1, open: h2(HANGARS.length, 3) < .22, eave: 4 + .5 * h2(HANGARS.length ? Math.floor(x) : 0, 1) });
  }
}
for (const h of HANGARS) {
  const { f, w, deep, open } = h; h.door = w - .75; h.peak = h.eave + Math.min(3.4, w * .4);
  if (!open) solid(f, -w, w, -deep, 0);
  else { for (const s of [-1, 1]) { solid(f, s * w - .12, s * w + .12, -deep, 0); solid(f, s * h.door, s * w, -.4, 0); } solid(f, -w, w, -deep, -deep + 1.6); }
}
for (const [x, z, a, l, w] of BUILDINGS) if (Math.hypot(x - CAFE.x, z - CAFE.z) > 24) solid(frame(x, z, -a), -l / 2, l / 2, -w / 2, w / 2);
const cafe = frame(CAFE.x, CAFE.z, CAFE.a); solid(cafe, -8, 8, -10, 0); solid(cafe, -9, 9, 8.9, 9.1);
/** How high the hangar roof is here, or 0 where there is none. */
export function roof(x, z) {
  for (const { f, w, deep, peak, eave } of HANGARS) { const a = x - f.x, b = z - f.z; if (Math.abs(a) + Math.abs(b) > 1.5 * (w + deep)) continue; const u = Math.abs(a * f.c - b * f.s), v = a * f.s + b * f.c; if (u <= w + .2 && v <= .3 && v >= -deep - .3) return peak - (peak - eave) * Math.min(1, u / w); }
  return 0;
}
/** Off the edge of a roof at x, y, z, going vx, vz: how to come down on the next one, or null if that is too far for the speed.
 *  Everybody gets a bit more hop than a golf cart has. */
export function leap(x, y, z, vx, vz) {
  const v = Math.hypot(vx, vz); if (v < 1.5) return null;
  for (let d = .3; d < 1.4 * v + .5; d += .25) if (roof(x + vx / v * d, z + vz / v * d)) { const far = d + .9, to = roof(x + vx / v * far, z + vz / v * far) || roof(x + vx / v * d, z + vz / v * d), T = far / v, up = (to - y) / T + 4.9 * T; return up < Math.min(6.8, 1.2 + .6 * v) ? { T, up, to, y, vx, vz, t: 0, gap: d } : null; }
  return null;
}
/** Just inside the door of each open hangar: [x, z, the way out]. */
export const doorways = () => HANGARS.filter(h => h.open && h.deep > 5).map(h => [...out(h.f, (h.n % 2 ? 1 : -1) * Math.max(0, h.door - 1.9), -1.75), h.f.a + Math.PI]); // to one side: there is an airplane in the middle
/** Open hangars, for parking in. The wide ones last. */
export const bays = () => HANGARS.filter(h => h.open && h.deep > 7).map(h => ({ x: h.f.x, z: h.f.z, a: h.f.a + Math.PI, w: h.w, deep: h.deep, n: h.n })).sort((a, b) => a.w - b.w);
/** On the ridge of a hangar, looking along it. */
export function randomRoof(last) {
  const far = HANGARS.filter(h => !h.long && h.w > 4 && h.f.z > -170 && h.f.z < -40 && Math.abs(h.f.x) < 330 && Math.hypot(h.f.x - 242, h.f.z + 100) > 14 && /* nowhere to jump to from there */ Math.hypot(h.f.x - last[0], h.f.z - last[1]) > 60), { f, deep } = far[Math.floor(Math.random() * far.length)], [x, z] = out(f, 0, -deep / 2); return { x, z, heading: f.a + Math.PI };
}
/** Cans per square metre. Mostly swept up against the hangars, a stray one here and there on the taxiways and the grass, and none on the
 *  runway, where it is only just above nothing: nothing at all means a wall, and kicked cans bounce off those. */
export function density(x, z) {
  if (Math.abs(z) > 230 || Math.abs(x) > 560 || blocked(x, z, .05)) return 0;
  if (Math.abs(z) < 13 && Math.abs(x) < 430) return 1e-9;
  const patch = ss(noise(x / 9 + 50, z / 9 + 50), .3, .85), by = Math.abs(z) > 24 && z < edge(x) - 7 ? blocked(x, z, 1.3) ? 1 : blocked(x, z, 3.2) ? .3 : 0 : 0;
  return CANS * (by * (.25 + 1.6 * patch) + (paved(x, z) ? .007 : .003));
}
const CANS = .5;

/** Somewhere to start: usually outside a random hangar, sometimes out on the ramp or runway, facing open pavement.
 *  Keeps clear of the [x, z] places in avoid, and well away from last, where you started before. */
export function randomStart(avoid, last) {
  const clear = (x, z, r) => paved(x, z) && !blocked(x, z, r);
  for (let i = 0; i < 2000; i++) {
    const h = HANGARS[Math.floor(Math.random() * HANGARS.length)], [x, z] = Math.random() < .75 ? out(h.f, 0, 5 + 5 * Math.random()) : [-480 + 960 * Math.random(), -170 + 260 * Math.random()];
    if (!clear(x, z, 2) || avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < 8) || last && Math.hypot(last[0] - x, last[1] - z) < 150) continue;
    const ways = Array.from({ length: 24 }, (_, k) => { const heading = k / 24 * 2 * Math.PI; let d = 0; while (d < 60 && clear(x - Math.sin(heading) * d, z - Math.cos(heading) * d, 1.2)) d += 2; return { heading, d }; }).filter(w => w.d >= 40);
    if (ways.length) return { x, z, heading: ways[Math.floor(Math.random() * ways.length)].heading };
  }
  return { x: 30, z: -82.5, heading: Math.PI / 2 - .2 };
}

/** How high the mountains are, anywhere outside the field. */
export function mountain(X, Z) {
  const r = Math.hypot(X, Z) || 1, x = X / r, z = Z / r; if (r < 620) return -7; const north = ss(-z, -.1, .75), south = ss(z, .05, .7), east = ss(x, .3, 1); let n = 0, amp = 1, f = 1 / 1150; for (let o = 0; o < 6; o++) { n += amp * (1 - Math.abs(2 * noise(X * f + 31 * o, Z * f + 17 * o) - 1)); amp *= .4; f *= 2.05; } n /= 1.66;
  const up = north * 480 * ss(r, 900, 3800) + south * 700 * ss(r, 1000, 3000) + east * 330 * ss(r, 1300, 4200) + 60 * ss(r, 2600, 5500); return up * (.3 + .75 * n ** 1.5) - 6 * (1 - ss(r, 750, 1100)) - 1;
}
class Build { // quads and triangles with uv in metres and a color, merged into one mesh
  pos = []; uv = []; col = []; c = new THREE.Color(); static at = frame(0, 0, 0); // where the next pieces go
  poly(points, color, uvs) {
    const p = points.map(([x, y, z]) => { const [X, Z] = out(Build.at, x, z); return new THREE.Vector3(X, y, Z); }), e = p[1].clone().sub(p[0]).normalize(), n = e.clone().cross(p[2].clone().sub(p[0])).normalize(), f = n.cross(e); this.c.set(color);
    const uv = uvs ?? p.map(q => { const d = q.clone().sub(p[0]); return [d.dot(e), d.dot(f)]; });
    for (let i = 2; i < p.length; i++) for (const k of [0, i - 1, i]) { this.pos.push(...p[k]); this.uv.push(...uv[k]); this.col.push(this.c.r, this.c.g, this.c.b); }
  }
  box(x0, x1, y0, y1, z0, z1, color) {
    this.poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], color); this.poly([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], color);
    this.poly([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], color); this.poly([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], color);
    this.poly([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], color); this.poly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], color);
  }
  mesh(scene, material) {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.pos, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = !material.transparent; scene.add(m); return m;
  }
}

export function makeAirport(scene, envMap, sun) {
  const standard = o => new THREE.MeshStandardMaterial({ envMap, envMapIntensity: .55, vertexColors: true, side: THREE.DoubleSide, ...o });
  // Corrugated sheet: ridges as bumps, and grime running down it. 4 m of wall to a tile.
  const ridges = tiled(draw(1024, 8, (g, w) => { for (let x = 0; x < w; x++) { const t = -.5 * Math.cos(x / w * 2 * Math.PI * 32), l = Math.hypot(t, 1); g.fillStyle = `rgb(${127.5 * (1 + t / l)},128,${127.5 * (1 + 1 / l)})`; g.fillRect(x, 0, 1, 8); } }, false), 4, 4);
  const dirt = (rust, along) => tiled(draw(LITE ? 512 : 1024, LITE ? 512 : 1024, (g, w) => {
    const im = g.createImageData(w, w), D = im.data, z = 1024 / w, runs = field(w, z, 9, 170), spots = field(w, z, 45, 240, 0, 9), broad = field(w, z, 25, 300, 4);
    const ribs = Array.from({ length: w }, (_, x) => .94 + .06 * Math.sin(x / w * 2 * Math.PI * 32)), sheets = Array.from({ length: 32 }, (_, i) => .93 + .07 * h2(i % 8, i >> 3));
    for (let y = 0, n = 0, i = 0; y < w; y++) { const Y = y * z, row = Math.floor(Y / 341) * 8, seam = Y % 341 < 3 ? .6 : 1; for (let x = 0; x < w; x++, n++, i += 4) {
      const r = ss(runs[n] * .75 + spots[n] * .45, .66 - rust * .42, .98 - rust * .4), v = 255 * ribs[x] * sheets[row + (x * z >> 7)] * (.93 + .14 * Math.random()) * seam * (.82 + .18 * broad[n]);
      D[i] = v * (1 - .28 * r); D[i + 1] = v * (1 - .52 * r); D[i + 2] = v * (1 - .68 * r); D[i + 3] = 255;
    } }
    g.putImageData(im, 0, 0);
  }), along, along);
  const wallM = standard({ map: dirt(.02, 4), normalMap: ridges, roughness: .55, metalness: .35 }), roofM = standard({ map: dirt(.55, 4), normalMap: ridges, roughness: .68, metalness: .3 });
  const plainM = standard({ roughness: .8 }), glassM = standard({ roughness: .12, metalness: .6, envMapIntensity: 1.6 }), inM = standard({ map: wallM.map, normalMap: ridges, roughness: .8, emissive: '#ff9a48', emissiveIntensity: .05 });
  const wall = new Build(), roof = new Build(), plain = new Build(), glass = new Build(), interior = new Build(), wash = new Build(), spill = new Build(), bulbs = [], signs = [];
  const COLORS = ['#b9b49c', '#a9a68f', '#aaa9a0', '#b5a884', '#c9c3ae'], ROOFS = ['#b8643f', '#a8543a', '#c0a894', '#a65238', '#b8b0a4'], LIGHTS = ['#ffc070', '#ffb860', '#ffca84', '#ffbc68', '#ffc47a'];
  const world = ([x, y, z]) => { const [X, Z] = out(Build.at, x, z); return [X, y, Z]; };
  const string = (a, b, sag = .12, gap = .42) => { a = world(a); b = world(b); const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / gap)); for (let i = 0; i <= n; i++) { const f = i / n; bulbs.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * Math.abs(Math.sin(f * Math.PI * Math.round(n / 7))), a[2] + (b[2] - a[2]) * f]); } };

  const TEXT = ['HANGOVER HANGAR', 'LAST CALL 4-22', 'TAILWHEEL & ALE', 'AFTER HOURS AERO', 'NO WAKE ZONE', 'DUCT TAPE & ANNUALS'];
  const metal = '#8b8d8c', tube = (b, r0, r1, y0, y1, x, z, color, n = 10) => { for (let i = 0; i < n; i++) { const p = i / n * 6.2832, q = (i + 1) / n * 6.2832; b.poly([[x + r0 * Math.cos(q), y0, z + r0 * Math.sin(q)], [x + r0 * Math.cos(p), y0, z + r0 * Math.sin(p)], [x + r1 * Math.cos(p), y1, z + r1 * Math.sin(p)], [x + r1 * Math.cos(q), y1, z + r1 * Math.sin(q)]], color); } };
  for (const h of HANGARS) {
    const { f, open, w, deep, eave: E, peak: K, door: D } = h, T = E - .45, c = pick(COLORS), rc = new THREE.Color(h.roof).offsetHSL(0, .16, .04), jolly = rnd() < .45; Build.at = f;
    if (h.long) for (const s of [-1, 1]) for (let z = -6; z > -deep + 6; z -= 12) { plain.box(s * w - .03, s * w + .03, .05, 3.7, z - .06, z + .06, '#77736a'); plain.box(s * w - .05, s * w + .05, 3.7, 3.85, z - 12 + .06, z + .06, '#8d8a80'); }
    const Q = (b, x0, x1, y0, y1, z, color, uv) => b.poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], color, uv);
    for (const s of [-1, 1]) {
      wall.poly([[s * w, 0, 0], [s * w, 0, -deep], [s * w, E, -deep], [s * w, E, 0]], c);
      const e = w + .03, y = E - .03 * (K - E) / w, lip = 1.1; // ribs run down the slope; the roof hangs out over the doors
      const slope = Math.hypot(e, K - y), uv = [[0, 0], [deep + lip, 0], [deep + lip, slope], [0, slope]].map(([p, q]) => [p + h.n * 1.7, q + h.n * .9]);
      roof.poly([[s * e, y + .05, lip], [s * e, y + .05, -deep - .3], [0, K + .05, -deep - .3], [0, K + .05, lip]], rc, uv);
      plain.poly([[s * e, y - .03, lip], [s * e, y - .03, 0], [0, K - .03, 0], [0, K - .03, lip]], '#4a2c1e'); plain.poly([[s * e, y - .2, lip], [0, K - .2, lip], [0, K + .06, lip], [s * e, y + .06, lip]], '#7a4228');
      Q(wall, s * D, s * w, 0, E, 0, c); if (jolly) string([s * e, y - .22, lip + .04], [0, K - .22, lip + .04]);
    }
    wall.poly([[-w, 0, -deep], [w, 0, -deep], [w, E, -deep], [0, K, -deep], [-w, E, -deep]], c);
    wall.poly([[-w, E, 0], [w, E, 0], [0, K, 0]], pick([c, c, '#d8c8b0'])); Q(wall, -D, D, T, E, 0, c); plain.box(-w, w, T, T + .14, .02, .34, metal);
    const vz = -deep * (.3 + .4 * rnd()); tube(plain, .16, .16, K - .1, K + .35, 0, vz, metal); tube(plain, .19, .33, K + .33, K + .5, 0, vz, '#6d6a62', 12); tube(plain, .33, .3, K + .5, K + .62, 0, vz, '#807c72', 12); tube(plain, .3, 0, K + .62, K + .74, 0, vz, '#8d897e', 12); // turbine vent
    const door = pick(['#b7b19a', '#aaa58c', '#a7a8a2', '#c0b48e']), windows = rnd() < .45;
    for (let i = 0; i < 4; i++) {
      const a = open ? (i < 2 ? -w + .1 : w - D / 2 - .1) + (i % 2) * .12 : -D + i * D / 2, b = a + D / 2, z = .1 + (i % 2) * .09;
      Q(wall, a, b, .06, T, z, door); for (const e of [a, b]) plain.box(e - .03, e + .03, .06, T, z - .03, z + .03, '#5f5b50'); Q(plain, a, b, 0, .16, z + .02, '#5b564c');
      if (windows) for (let k = 0; k < 4; k++) { const p = a + .3 + k * (D / 2 - .6) / 4, q = p + (D / 2 - .6) / 4 - .08; Q(plain, p - .05, q + .05, 2.35, 3.2, z + .015, '#9a5a30'); Q(glass, p, q, 2.4, 3.15, z + .03, pick(['#4a5864', '#3a4650', '#7c7458'])); }
    }
    if (open) {
      const i = .06, B = -deep + i; Q(interior, -w + i, w - i, 0, E, B, '#c9bda2'); for (const s of [-1, 1]) { interior.poly([[s * (w - i), 0, -.05], [s * (w - i), 0, B], [s * (w - i), E, B], [s * (w - i), E, -.05]], '#c2b496'); interior.poly([[s * w, E - .1, -.05], [s * w, E - .1, B], [0, K - .15, B], [0, K - .15, -.05]], '#8f8470'); }
      for (let k = 3; k < deep; k += 3) Q(plain, -w, w, E - .3, E - .12, -k, '#5a4a3a');
      Q(glass, -.7, .7, E - .35, E - .25, -deep / 2, '#ffffff'); string([-w + .3, E - .6, B + .2], [w - .3, E - .6, B + .2], .25);
      spill.poly([[-D - 2, .012, 8], [D + 2, .012, 8], [D / 2, .012, -.2], [-D / 2, .012, -.2]], '#ff9d4a', [[0, 0], [1, 0], [1, 1], [0, 1]]);
      const u = (x0, x1, y0, y1, z0, z1, k) => plain.box(x0, x1, y0, y1, B + z0, B + z1, k), k = pick(['#6b3a2a', '#3d5548', '#6a5a3c']), l = -w + .4;
      u(l + .2, l + 2.2, 0, .45, .3, 1.2, k); u(l + .2, l + 2.2, .45, .95, .1, .5, k); for (const e of [l, l + 2.2]) u(e, e + .2, 0, .65, .3, 1.2, k); // couch
      u(w - 3.4, w - .4, .85, .95, .1, 1, '#8a6a42'); for (const e of [w - 3.3, w - .7]) u(e, e + .15, 0, .85, .2, .9, '#4a3a28'); u(l + 2.7, l + 3.5, 0, 1.75, .1, .9, '#dcdcd4'); // bench, beer fridge
    }
    if (rnd() < .5) { wash.poly([[-w * .9, .3, .32], [w * .9, .3, .32], [w * .9, E + 1.4, .32], [-w * .9, E + 1.4, .32]], open ? '#241a08' : '#8f9048', [[0, 0], [1, 0], [1, 1], [0, 1]]); plain.box(-.12, .12, E + .1, E + .28, 0, .35, '#fffbe0'); }
    const what = rnd(), py = E + (K - E) * .42; signs.push([String(h.n), ...world([-w * .55, E + .28, .06]), f.a, .34]);
    if (what < .16) { const t = .25 + rnd() * .5, X = Math.cos(t), Y = Math.sin(t); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * 1.05, b = (i + 1) / 6 * 1.05, g = q => .05 + .1 * Math.sin(Math.min(1, q / 1.1) * 2.7), p = (q, o) => [s * (q * X) - o * Y * s, py + s * q * Y + o * X * s, .14]; plain.poly([p(a, -g(a)), p(b, -g(b)), p(b, g(b)), p(a, g(a))], '#7a2f1c'); } tube(plain, .1, .1, py - .05, py + .05, 0, .14, '#444'); } // an old wooden propeller
    else if (what < .42) signs.push([TEXT[h.n % TEXT.length], ...world([0, py, .08]), f.a, 3.4]);
  }

  // The town's other buildings: plain houses with low roofs.
  for (const [x, z, a, l, w] of BUILDINGS) { if (Math.hypot(x - CAFE.x, z - CAFE.z) < 24) continue; Build.at = frame(x, z, -a); const X = l / 2, Z = w / 2, e = 3.1, k = e + Math.min(2.4, Z * .4), c = pick(['#c9b79c', '#d6cdb8', '#b59f86', '#a9a596', '#c4a48a']), r = pick(['#6b4a3c', '#5b5550', '#8a5a44']);
    for (const s of [-1, 1]) { plain.poly([[-X, 0, s * Z], [X, 0, s * Z], [X, e, s * Z], [-X, e, s * Z]], c); plain.poly([[s * X, 0, -Z], [s * X, 0, Z], [s * X, e, Z], [s * X, k, 0], [s * X, e, -Z]], c); plain.poly([[-X - .4, e - .1, s * (Z + .4)], [X + .4, e - .1, s * (Z + .4)], [X + .4, k, 0], [-X - .4, k, 0]], r); for (let q = -X + 1.4; q < X - 1.6; q += 3.1) glass.poly([[q, 1, s * (Z + .03)], [q + 1.1, 1, s * (Z + .03)], [q + 1.1, 2.1, s * (Z + .03)], [q, 2.1, s * (Z + .03)]], pick(['#3a4650', '#d8a860'])); } }

  // Poles and sagging wires across the lanes.
  Build.at = frame(0, 0, 0); { const wire = new THREE.LineBasicMaterial({ color: '#15120f' }), runs = [[[-160, -119], [-110, -104], [-60, -93.5], [-10, -83], [44, -72], [100, -95], [160, -104], [215, -90], [270, -80]], [[-258, -115], [-216, -124], [-170, -120], [-150, -165]], [[-430, -165], [-380, -178], [-330, -176], [-262, -183], [-160, -184]]];
    for (const line of runs) { const p = line.map(([x, z]) => { let r = 0; while (!within(x, z, 1.5) && r++ < 40) z -= .4; while (within(x, z, .5) && r++ < 90) z += .4; return [x, z]; }); p.forEach(([x, z]) => { tube(plain, .15, .1, 0, 9.5, x, z, '#5a4636', 8); plain.box(x - 1.1, x + 1.1, 8.7, 8.85, z - .06, z + .06, '#5a4636'); tube(plain, .22, .22, 6.9, 7.8, x + .3, z, '#8b8f90', 10); solid(frame(x, z, 0), -.15, .15, -.15, .15); });
      for (let i = 1; i < p.length; i++) for (const o of [-1, 0, 1]) { const g = []; for (let k = 0; k <= 16; k++) { const t = k / 16; g.push(new THREE.Vector3(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t + o, 8.95 - 1.3 * 4 * t * (1 - t), p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t)); } scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(g), wire)); } } }

  // The cafe: siding, porch railing, tables and a big umbrella.
  Build.at = cafe; { const x = 0, z = 0, W = 8, d = 10, y = 3.1, top = 4.9;
    for (let i = 0; i < 16; i++) { const a = i * y / 16, b = a + y / 16; for (const s of [-1, 1]) { plain.poly([[x + s * (W + .03), a, z], [x + s * (W + .03), a, z - d], [x + s * W, b, z - d], [x + s * W, b, z]], '#c3a99a'); } plain.poly([[x - W, a, z + .03], [x + W, a, z + .03], [x + W, b, z], [x - W, b, z]], '#c3a99a'); }
    plain.poly([[x - W, y, z], [x + W, y, z], [x, top, z]], '#b39888'); plain.poly([[x - W, 0, z - d], [x + W, 0, z - d], [x + W, y, z - d], [x, top, z - d], [x - W, y, z - d]], '#b39888');
    for (const s of [-1, 1]) { roof.poly([[x + s * 8.6, y - .14, z + .7], [x + s * 8.6, y - .14, z - d - .5], [x, top + .03, z - d - .5], [x, top + .03, z + .7]], '#6d6660'); string([x + s * 8.6, y - .2, z + .74], [x, top - .04, z + .74]); }
    for (const a of [-5.6, -2.4, 2.9]) { plain.box(x + a - .1, x + a + 2.1, .95, 2.4, z + .02, z + .07, '#efe9dc'); glass.poly([[x + a, 1.05, z + .09], [x + a + 2, 1.05, z + .09], [x + a + 2, 2.3, z + .09], [x + a, 2.3, z + .09]], '#ffe0a0'); }
    plain.box(x + .6, x + 1.7, 0, 2.2, z, z + .07, '#5a2a20'); signs.push(['CAFE', ...world([x, 3.85, .06]), cafe.a, 2.4]);
    const F = z + 9; for (let a = -9; a <= 9; a += .14) plain.box(x + a - .009, x + a + .009, .08, 1, F - .009, F + .009, '#141416'); for (const h of [.08, 1]) plain.box(x - 9, x + 9, h, h + .04, F - .025, F + .025, '#141416');
    for (const a of [-9, -4.5, 0, 4.5, 9]) plain.box(x + a - .04, x + a + .04, 0, 1.1, F - .04, F + .04, '#141416'); string([x - 9, 1.15, F], [x + 9, 1.15, F], .1);
    const patio = new THREE.Object3D(), piece = new THREE.Object3D(), sets = new Map(); patio.position.set(cafe.x, 0, cafe.z); patio.rotation.y = cafe.a; patio.add(piece);
    const steel = standard({ vertexColors: false, color: '#c4c6c8', metalness: 1, roughness: .3, envMapIntensity: 1 }), shade = standard({ vertexColors: false, color: '#3b302c', roughness: 1 }), wood = standard({ vertexColors: false, color: '#9a6a3c' });
    const put = (g, m, a, b, c, turn = 0, tall = 1) => { piece.position.set(a, b, c); piece.rotation.y = turn; piece.scale.y = tall; patio.updateMatrixWorld(); g = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(piece.matrixWorld); if (!sets.has(m)) sets.set(m, [[], []]); const [p, n] = sets.get(m); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); }, leg = new THREE.CylinderGeometry(.014, .014, .45, 6), cans = canGeometry(0, false), canM = standard({ vertexColors: false, color: '#c9d2dc', metalness: .8, roughness: .3, envMapIntensity: 1.4 });
    for (const tx of [-5.5, 0, 5.5]) { const cx = x + tx, cz = z + 5;
      put(new THREE.CylinderGeometry(.55, .55, .03, 32), steel, cx, .74, cz); put(new THREE.CylinderGeometry(.03, .03, 2.7, 10), wood, cx, 1.35, cz); put(new THREE.ConeGeometry(1.75, .55, 8, 1, true), shade, cx, 2.6, cz);
      for (let i = 0; i < 9; i++) { const a = rnd() * 7, r = .15 + .35 * rnd(); put(cans, canM, cx + r * Math.cos(a), .816, cz + r * Math.sin(a)); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5, qx = cx + .95 * Math.cos(a), qz = cz + .95 * Math.sin(a); put(new THREE.CylinderGeometry(.21, .21, .025, 20), steel, qx, .45, qz);
        for (let l = 0; l < 4; l++) put(leg, steel, qx + .16 * Math.cos(l * 1.571 + .78), .225, qz + .16 * Math.sin(l * 1.571 + .78));
        put(new THREE.TorusGeometry(.21, .014, 6, 20, Math.PI), steel, qx + .06 * Math.cos(a), .62, qz + .06 * Math.sin(a), Math.PI / 2 - a, 1.2); } }
    for (const [m, [p, n]] of sets) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; scene.add(o); } }

  // Signs painted on boards, all on one sheet: long ones first, then the hangar numbers.
  { const long = [...new Set(signs.map(s => s[0]).filter(s => s.length > 3 ))], short = [...new Set(signs.map(s => s[0]).filter(s => s.length <= 3))], S = 2048, spot = new Map(), board = new Build();
    const t = draw(S, S, g => {
      const one = (text, x, y, W, big, k) => { spot.set(text, [x / S, 1 - (y + 200 * k) / S, (x + W * k) / S, 1 - y / S]); g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = big ? '#d9cfb0' : '#ece6d2'; g.fillRect(0, 0, W, 200); g.strokeStyle = '#4a2a20'; g.lineWidth = 8; g.strokeRect(8, 8, W - 16, 184); g.fillStyle = big ? '#7d2018' : '#22201e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 128px Rockwell, Georgia, serif'; g.fillText(text, W / 2, 106, W * .86); g.globalAlpha = .13; g.fillStyle = '#6b4a30'; for (let i = 0; i < (big ? 900 : 90); i++) g.fillRect(rnd() * (W - 4), rnd() * 171, 1 + 2 * rnd(), 3 + 26 * rnd()); g.restore(); };
      long.forEach((s, i) => one(s, i % 2 * 1024, 200 * (i >> 1), s.length > 4 ? 1024 : 256, s.length > 4, 1)); const top = 200 * Math.ceil(long.length / 2); short.forEach((s, i) => one(s, i % 16 * 128, top + 100 * (i >> 4), 256, false, .5));
    });
    for (const [text, x, y, z, turn, w] of signs) { const h = (text.length > 4 ? w * .2 : w * .78) / 2, [u0, v0, u1, v1] = spot.get(text); Build.at = frame(x, z, turn); board.poly([[-w / 2, y - h, 0], [w / 2, y - h, 0], [w / 2, y + h, 0], [-w / 2, y + h, 0]], '#ffffff', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
    board.mesh(scene, standard({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .22, roughness: .8 })).castShadow = false; }
  wall.mesh(scene, wallM); roof.mesh(scene, roofM); plain.mesh(scene, plainM); glass.mesh(scene, glassM); interior.mesh(scene, inM);
  const glow = draw(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, 40, 4, w / 2, 40, 210); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const spread = draw(256, 256, (g, w) => { const im = g.createImageData(w, w); for (let y = 0, i = 0; y < w; y++) for (let x = 0; x < w; x++, i += 4) { const v = 150 * (1 - y / w) ** 1.6 * ss(Math.min(x, w - x) / w, 0, .22); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const add = map => new THREE.MeshBasicMaterial({ map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const night = [add(glow), add(spread)]; night[0].color.setScalar(.12); night[1].color.setScalar(.08); /* lamps barely show in the sun */ wash.mesh(scene, night[0]); spill.mesh(scene, night[1]).renderOrder = -2;

  Build.at = frame(0, 0, 0);
  // Somebody stacked them. Three pyramids of cans, out on the ramp.
  const PILES = [[-20, -43], [150, -93], [-300, -44]], pyramid = (x, z, rows) => { const list = []; for (let r = 0; r < rows; r++) { const n = 2 * (rows - r) - 1; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) list.push([x + (i - (n - 1) / 2) * .069, .061 + r * .122, z + (j - (n - 1) / 2) * .069, i * 2.4 + j * 1.7 + r]); } return list; };
  const stack = PILES.flatMap(([x, z]) => pyramid(x, z, 10));

  // Small lights: a bulb each, and a soft halo that also carries them at a distance.
  const pts = bulbs.map((b, i) => ({ p: b, c: new THREE.Color(b[4] ?? LIGHTS[i % 5]) }));
  const bulb = new THREE.InstancedMesh(LITE ? new THREE.OctahedronGeometry(.024) : new THREE.IcosahedronGeometry(.023), new THREE.MeshBasicMaterial({ toneMapped: false }), pts.length), M = new THREE.Matrix4(); pts.forEach(({ p, c }, i) => { M.makeScale(1, 1.5, 1).setPosition(p[0], p[1], p[2]); bulb.setMatrixAt(i, M); bulb.setColorAt(i, c); }); scene.add(bulb);
  const dot = draw(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.15, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const points = (list, size, attenuate) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(l => l.p.slice(0, 3)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(l => [...l.c]), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size, sizeAttenuation: attenuate, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.frustumCulled = false; scene.add(m); };
  points(pts, .3, true);
  const town = []; for (let i = 0; i < 420; i++) town.push({ p: [-1500 + 2600 * rnd(), 3 + 9 * rnd(), -330 - 700 * rnd()], c: new THREE.Color(pick(['#ffb055', '#ffd9a0', '#ff9a40', '#dfe8ff'])).multiplyScalar(.3 + .7 * rnd()) }); points(town, 5, true);

  // Mountains: a ring of ridges, high to the south and north, open to the west where the sun goes down.
  { const A = LITE ? 240 : 400, B = LITE ? 48 : 70, pos = [], col = [], index = [], c = new THREE.Color(), brush = new THREE.Color('#3e3a26'), bare = new THREE.Color('#a07a50'), dry = new THREE.Color('#6e5a36');
    for (let i = 0; i <= A; i++) { const a = i / A * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a);
      for (let j = 0; j <= B; j++) { const r = 620 * (13 ** (j / B)), X = r * x, Z = r * z, y = mountain(X, Z);
        pos.push(X, y, Z); const t = noise(X / 60, Z / 60) * .5 + noise(X / 19, Z / 19) * .3 + noise(X / 230, Z / 230) * .4; c.copy(brush).lerp(dry, ss(t, .45, .75)).lerp(bare, .8 * ss(t, .72, .9)); col.push(c.r, c.g, c.b);
        if (i && j) { const k = i * (B + 1) + j, q = B + 1; index.push(k, k - 1, k - q - 1, k, k - q - 1, k - q); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); // the flat field is drawn separately, so nothing below it may show
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float up;').replace('#include <begin_vertex>', '#include <begin_vertex>\nup = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float up;').replace('void main() {', 'void main() { if (up < 0.) discard;'); };
    scene.add(new THREE.Mesh(g, m)); }

  // Groves and river scrub.
  { const pos = [], nor = [], col = [], core = new THREE.IcosahedronGeometry(.72, LITE ? 0 : 1).attributes.position, v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); // a dark middle inside a shell of leafy sprays
    for (let i = 0; i < core.count; i++) { v.fromBufferAttribute(core, i); pos.push(v.x, v.y, v.z); v.normalize(); nor.push(v.x, v.y, v.z); col.push(.5, .5, .5); }
    for (let i = 0; i < (LITE ? 48 : 95); i++) { const y = 1 - 1.75 * rnd(), t = 6.283 * rnd(), q = Math.sqrt(Math.max(0, 1 - y * y)), r = .7 + .38 * rnd(); v.set(q * Math.cos(t), y, q * Math.sin(t)); a.set(rnd() - .5, rnd() - .5, rnd() - .5).cross(v).normalize().multiplyScalar((.13 + .1 * rnd()) * (LITE ? 1.4 : 1)); b.crossVectors(v, a).normalize().multiplyScalar(.2 + .16 * rnd()).addScaledVector(v, .13); const s = .75 + .6 * rnd();
      const p = [[-1, -1], [1, -1], [0, 1]].map(([m, n]) => [v.x * r + a.x * m + b.x * n, v.y * r + a.y * m + b.y * n, v.z * r + a.z * m + b.z * n]); for (const o of [p, [p[1], p[0], p[2]]]) for (const w of o) { pos.push(...w); nor.push(v.x, v.y, v.z); col.push(s, s, s); } }
    const g = new THREE.BufferGeometry(); for (const [k, w] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(w, 3));
    const n = LITE ? 1800 : 3200, groves = new Map(), leaves = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }), o = new THREE.Object3D(), c = new THREE.Color(); // a mesh for each stretch of them, so the ones behind you cost nothing
    for (let i = 0; i < n; i++) { const river = i < n * .75, spot = river && bush(rnd), x = river ? spot[0] : -1100 + 2200 * rnd(), z = river ? spot[2] : -150 - 480 * rnd(), s = river ? spot[3] : 2.5 + 3.5 * rnd(); if (!river && (paved(x, z) || within(x, z, s * 1.6) || ROADS.some(([w, p]) => p.some(([a, b], k) => { if (!k) return false; const [c, d] = p[k - 1], l = (a - c) ** 2 + (b - d) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - c) * (a - c) + (z - d) * (b - d)) / l)); return Math.hypot(x - c - t * (a - c), z - d - t * (b - d)) < w / 2 + s; })))) continue;
      o.position.set(x, (river ? spot[1] : 0) + s * .6, z); o.scale.set(s * (1 + .4 * rnd()), s * (.8 + .5 * rnd()), s * (1 + .4 * rnd())); o.rotation.y = 7 * rnd(); o.updateMatrix(); const key = Math.floor(x / 200) + (river ? 'r' : 'g'); if (!groves.has(key)) groves.set(key, []); groves.get(key).push([o.matrix.clone(), c.set(pick(river ? ['#5f6034', '#46502a', '#74693f', '#3b4a24'] : ['#2f3a20', '#3a4426', '#27301c'])).clone()]); }
    for (const list of groves.values()) { const m = new THREE.InstancedMesh(g, leaves, list.length); list.forEach(([w, k], i) => { m.setMatrixAt(i, w); m.setColorAt(i, k); }); scene.add(m); }
    // Tall dark conifers, layered.
    const pine = new Build(); for (const [x, z, H] of [[-262, -140, 21], [22, -137, 17], [-40, -146, 14], [150, -165, 18], [-345, -196, 19], [70, -190, 16]]) { Build.at = frame(x, z, 0); for (let k = 0; k < 40; k++) { const f = k / 40, y = 2 + (H - 2) * f, r = (1 - f) * H * .2 + .25; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + k * 2.4 + rnd(), R = r * (.55 + .7 * rnd()), t = .3 + .03 * H * (1 - f); pine.poly([[0, y + .5, 0], [R * Math.cos(a - t), y - .25 * R, R * Math.sin(a - t)], [R * 1.15 * Math.cos(a), y - .12 * R - .2, R * 1.15 * Math.sin(a)], [R * Math.cos(a + t), y - .25 * R, R * Math.sin(a + t)]], pick(['#1d2a18', '#26351d', '#2e3d22'])); } } tube(pine, .35, .1, 0, H * .8, 0, 0, '#3a2a1e', 8); } Build.at = frame(0, 0, 0); pine.mesh(scene, standard({ roughness: 1, envMapIntensity: .3 })); }

  // Grass on the islands beside the runway, as real blades, in 30 m squares that only show when you are near.
  const lawns = [], SEE = LITE ? 38 : 110;
  { const V = [], k = 4; for (let b = 0; b < k; b++) { const a = b / k * 6.283 + .4, r = .05, x = Math.cos(a) * r, z = Math.sin(a) * r, w = .011; V.push(x - w * Math.sin(a), 0, z + w * Math.cos(a), x + w * Math.sin(a), 0, z - w * Math.cos(a), x * 2.4, 1, z * 2.4); const n = V.length; V.push(...V.slice(n - 6, n - 3), ...V.slice(n - 9, n - 6), ...V.slice(n - 3)); } // both sides, each lit from above
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(V.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const spots = []; for (const [a, b, c, d] of GRASS) for (let i = (c - a) * (d - b) * (LITE ? 2 : 3.2); i > 0; i--) { const x = a + (c - a) * rnd(), z = b + (d - b) * rnd(), r = Math.min(9, (d - b) / 2), p = Math.max(0, a + r - x, x - c + r), q = Math.max(0, b + r - z, z - d + r); if (Math.hypot(p, q) < r - .1) spots.push([x, z]); }
    const blades = new THREE.MeshStandardMaterial({ roughness: 1 }); blades.onBeforeCompile = s => { s.uniforms.mown = MOWN; s.vertexShader = 'uniform vec4 mown;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 at = vec2(instanceMatrix[3].x, instanceMatrix[3].z); if (at.x < -40. && at.y > 9.) { float lane = floor((at.y - mown.x) / mown.y), way = mod(lane, 2.) < .5 ? 1. : -1.; bool cut = lane >= 0. && at.x > -472. && at.x < -47. && (lane < mown.z || (lane == mown.z && (mown.w - at.x) * way > 0.)) && lane < 14.;
        transformed.y *= cut ? .32 : 1.55; if (cut) vColor.rgb *= way > 0. ? 1.45 : .95; } }`); }; const squares = new Map(), o = new THREE.Object3D(), c = new THREE.Color(), dry = new THREE.Color('#a89a58'), greens = ['#5c7a30', '#6d8a3a', '#4c6a28'].map(k => new THREE.Color(k));
    for (const p of spots) { const k = Math.floor(p[0] / 30) + ',' + Math.floor(p[1] / 30); if (!squares.has(k)) squares.set(k, []); squares.get(k).push(p); }
    for (const [k, list] of squares) { const m = new THREE.InstancedMesh(g, blades, list.length), [x, z] = k.split(',').map(q => q * 30 + 15);
      list.forEach(([x, z], i) => { const t = noise(x / 9, z / 5); o.position.set(x, 0, z); o.rotation.y = 7 * rnd(); o.scale.set(1.3, .07 + .1 * rnd() + .07 * t, 1.3); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.copy(pick(greens)).lerp(dry, .55 * ss(t, .5, .9))); });
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 0, z), 22); m.receiveShadow = true; m.visible = false; scene.add(m); lawns.push({ x, z, m }); } }

  // Windsock with lights wound up the pole. The wind is the real one.
  let sock;
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 6, 10), plainM.clone()); m.material.vertexColors = false; m.position.set(300, 3, 30); sock = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(.18, .42, 3, 14, 4, true).translate(0, 1.5, 0), new THREE.MeshStandardMaterial({ color: '#f0641a', side: THREE.DoubleSide, roughness: .8 })); s.name = 'sock'; sock.add(s); sock.position.set(300, 5.8, 30); scene.add(m, sock); }

  const open = HANGARS.filter(h => h.open);

  const lamps = Array.from({ length: LITE ? 1 : 3 }, () => { const l = new THREE.PointLight('#ffb066', 30, 30, 1.7); scene.add(l); return l; }), mid = open.map(h => out(h.f, 0, -4));
  return { stack, props: PILES, blow(wind, t) { const v = wind.length(); sock.rotation.y = Math.atan2(-wind.z, wind.x) + .06 * Math.sin(t * 1.7); sock.children[0].rotation.z = -Math.PI / 2 - (1 - Math.min(1, v / 8)) * 1.35 - .05 * Math.sin(t * 5) * Math.min(1, v / 3); }, update(x, z) { // the real lights go to the nearest open hangars
    for (const l of lawns) l.m.visible = Math.hypot(l.x - x, l.z - z) < SEE;
    const best = [...mid].sort((a, b) => (a[0] - x) ** 2 + (a[1] - z) ** 2 - (b[0] - x) ** 2 - (b[1] - z) ** 2); lamps.forEach((l, i) => l.position.set(best[i][0], 3.4, best[i][1])); } };
}
