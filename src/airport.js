// Everything standing up around the field: mountains, trees, hangars, the cafe and the Christmas lights.
// Footprints are from the map; heights, doors and which ones are open are made up. Materials are drawn here, not scanned.
import * as THREE from 'three';
import { canGeometry } from './cans.js';
import { APRONS, BUILDINGS, CORE, GRASS, HANGARS as FOOTPRINTS, ROADS, ROOFS as REAL } from './map.js';
import { bush, edge } from './river.js';

let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, pick = a => a[Math.floor(rnd() * a.length)];
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, ss = THREE.MathUtils.smoothstep;
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), k = t => t * t * (3 - 2 * t), a = k(x - i), b = k(y - j); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const draw = (w, h, f, color = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const tiled = (t, u, v) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / u, 1 / v); return t; };

const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const lawn = (x, z) => GRASS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
export const paved = (x, z) => Math.abs(z) < 9 && Math.abs(x) < 413 || !lawn(x, z) && (inside(CORE, x, z) || APRONS.some(p => inside(p, x, z)));
export const CAFE = { x: 131, z: -118, a: -.21 }; // a guess at which building

// Frames: a place with its own x (right) and z (out of the front door). a is rotation.y.
const frame = (x, z, a) => ({ x, z, c: Math.cos(a), s: Math.sin(a), a }), out = (f, x, z) => [f.x + x * f.c + z * f.s, f.z - x * f.s + z * f.c];
export const SOLID = []; const grid = new Map(); // walls you cannot ride through, by 20 m square, since every can asks
const solid = (f, x0, x1, z0, z1) => { const [x, z] = out(f, (x0 + x1) / 2, (z0 + z1) / 2), s = { x, z, c: f.c, s: f.s, w: Math.abs(x1 - x0) / 2, d: Math.abs(z1 - z0) / 2 }, r = Math.hypot(s.w, s.d) + 1;
  SOLID.push(s); for (let i = Math.floor((x - r) / 20); i <= Math.floor((x + r) / 20); i++) for (let j = Math.floor((z - r) / 20); j <= Math.floor((z + r) / 20); j++) { const k = i * 1000 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } };
export const blocked = (x, z, r = 0) => z > edge(x) + 2.5 - r || (grid.get(Math.floor(x / 20) * 1000 + Math.floor(z / 20)) ?? []).some(s => { const a = x - s.x, b = z - s.z; return Math.abs(a * s.c - b * s.s) < s.w + r && Math.abs(a * s.s + b * s.c) < s.d + r; });
const within = (x, z, r = 0, skip) => FOOTPRINTS.concat(BUILDINGS).some(b => { if (b === skip) return false; const a = x - b[0], e = z - b[1], c = Math.cos(b[2]), s = Math.sin(b[2]); return Math.abs(a * c + e * s) < b[3] / 2 + r && Math.abs(-a * s + e * c) < b[4] / 2 + r; });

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
/** Cans per square metre. */
export function density(x, z) {
  if (Math.abs(z) > 230 || Math.abs(x) > 560 || blocked(x, z, .05)) return 0;
  const patch = ss(noise(x / 9 + 50, z / 9 + 50), .3, .85), wall = Math.abs(z) > 40 && blocked(x, z, 1.4) ? 1.6 * patch : 0;
  return .5 * ((Math.abs(z) < 9 ? .2 : paved(x, z) ? 1.1 : Math.abs(z) < 150 ? .25 : .05) * (.35 + 2.1 * patch) + wall);
}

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
  const dirt = (rust, along) => tiled(draw(1024, 1024, (g, w) => {
    const im = g.createImageData(w, w);
    for (let y = 0, i = 0; y < w; y++) for (let x = 0; x < w; x++, i += 4) {
      const rib = .94 + .06 * Math.sin(x / w * 2 * Math.PI * 32), sheet = .93 + .07 * h2(Math.floor(x / 128), Math.floor(y / 341)), run = noise(x / 9, y / 170), spot = noise(x / 45 + 9, y / 240), fine = .93 + .14 * Math.random();
      const r = ss(run * .75 + spot * .45, .66 - rust * .42, .98 - rust * .4), v = 255 * rib * sheet * fine * (y % 341 < 3 ? .6 : 1) * (.82 + .18 * noise(x / 25, y / 300 + 4));
      im.data[i] = v * (1 - .28 * r); im.data[i + 1] = v * (1 - .52 * r); im.data[i + 2] = v * (1 - .68 * r); im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }), along, along);
  const wallM = standard({ map: dirt(.02, 4), normalMap: ridges, roughness: .55, metalness: .35 }), roofM = standard({ map: dirt(.55, 4), normalMap: ridges, roughness: .68, metalness: .3 });
  const plainM = standard({ roughness: .8 }), glassM = standard({ roughness: .12, metalness: .6, envMapIntensity: 1.6 }), inM = standard({ map: dirt(.05, 4), normalMap: ridges, roughness: .8, emissive: '#ff9a48', emissiveIntensity: .05 });
  const wall = new Build(), roof = new Build(), plain = new Build(), glass = new Build(), interior = new Build(), wash = new Build(), spill = new Build(), bulbs = [], signs = [];
  const COLORS = ['#b9b49c', '#a9a68f', '#aaa9a0', '#b5a884', '#c9c3ae'], ROOFS = ['#b8643f', '#a8543a', '#c0a894', '#a65238', '#b8b0a4'], LIGHTS = ['#ff2a18', '#22ff48', '#2a62ff', '#ffae20', '#ff36c0'];
  const world = ([x, y, z]) => { const [X, Z] = out(Build.at, x, z); return [X, y, Z]; };
  const string = (a, b, sag = .12, gap = .42) => { a = world(a); b = world(b); const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / gap)); for (let i = 0; i <= n; i++) { const f = i / n; bulbs.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * Math.abs(Math.sin(f * Math.PI * Math.round(n / 7))), a[2] + (b[2] - a[2]) * f]); } };

  const TEXT = ['HO HO HANGAR', 'LAST CALL 4-22', 'TAILWHEEL & ALE', 'AFTER HOURS AERO', 'NO WAKE ZONE', 'SLEIGH MX & ANNUALS'];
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
    const patio = new THREE.Group(); patio.position.set(cafe.x, 0, cafe.z); patio.rotation.y = cafe.a; scene.add(patio);
    const steel = standard({ vertexColors: false, color: '#c4c6c8', metalness: 1, roughness: .3, envMapIntensity: 1 }), shade = standard({ vertexColors: false, color: '#3b302c', roughness: 1 }), wood = standard({ vertexColors: false, color: '#9a6a3c' });
    const put = (g, m, a, b, c) => { const o = new THREE.Mesh(g, m); o.position.set(a, b, c); o.castShadow = o.receiveShadow = true; patio.add(o); return o; }, leg = new THREE.CylinderGeometry(.014, .014, .45, 6), cans = canGeometry(0), canM = standard({ vertexColors: false, color: '#c9d2dc', metalness: .8, roughness: .3, envMapIntensity: 1.4 });
    for (const tx of [-5.5, 0, 5.5]) { const cx = x + tx, cz = z + 5;
      put(new THREE.CylinderGeometry(.55, .55, .03, 32), steel, cx, .74, cz); put(new THREE.CylinderGeometry(.03, .03, 2.7, 10), wood, cx, 1.35, cz); put(new THREE.ConeGeometry(1.75, .55, 8, 1, true), shade, cx, 2.6, cz);
      for (let i = 0; i < 9; i++) { const a = rnd() * 7, r = .15 + .35 * rnd(); put(cans, canM, cx + r * Math.cos(a), .816, cz + r * Math.sin(a)); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5, qx = cx + .95 * Math.cos(a), qz = cz + .95 * Math.sin(a); put(new THREE.CylinderGeometry(.21, .21, .025, 20), steel, qx, .45, qz);
        for (let l = 0; l < 4; l++) put(leg, steel, qx + .16 * Math.cos(l * 1.571 + .78), .225, qz + .16 * Math.sin(l * 1.571 + .78));
        const back = put(new THREE.TorusGeometry(.21, .014, 6, 20, Math.PI), steel, qx + .06 * Math.cos(a), .62, qz + .06 * Math.sin(a)); back.rotation.y = Math.PI / 2 - a; back.scale.y = 1.2; } } }

  // Signs painted on boards.
  for (const [text, x, y, z, turn, w] of signs) {
    const long = text.length > 4;
    const t = draw(long ? 1024 : 256, 200, (g, W, H) => { g.fillStyle = long ? '#d9cfb0' : '#ece6d2'; g.fillRect(0, 0, W, H); g.strokeStyle = '#4a2a20'; g.lineWidth = 8; g.strokeRect(8, 8, W - 16, H - 16); g.fillStyle = long ? '#7d2018' : '#22201e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 128px Rockwell, Georgia, serif'; g.fillText(text, W / 2, H / 2 + 6, W * .86); g.globalAlpha = .13; for (let i = 0; i < 900; i++) { g.fillStyle = '#6b4a30'; g.fillRect(rnd() * W, rnd() * H, 1 + 2 * rnd(), 3 + 26 * rnd()); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, long ? w * .2 : w * .78), standard({ vertexColors: false, map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .22, roughness: .8 })); m.position.set(x, y, z); m.rotation.y = turn; scene.add(m);
  }
  wall.mesh(scene, wallM); roof.mesh(scene, roofM); plain.mesh(scene, plainM); glass.mesh(scene, glassM); interior.mesh(scene, inM);
  const glow = draw(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, 40, 4, w / 2, 40, 210); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const spread = draw(256, 256, (g, w) => { const im = g.createImageData(w, w); for (let y = 0, i = 0; y < w; y++) for (let x = 0; x < w; x++, i += 4) { const v = 150 * (1 - y / w) ** 1.6 * ss(Math.min(x, w - x) / w, 0, .22); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const add = map => new THREE.MeshBasicMaterial({ map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const night = [add(glow), add(spread)]; night[0].color.setScalar(.12); night[1].color.setScalar(.08); // lamps barely show in the sun wash.mesh(scene, night[0]); spill.mesh(scene, night[1]).renderOrder = -2;

  Build.at = frame(0, 0, 0);
  // A Christmas tree of cans, three of them out on the ramp.
  const TREES = [[-20, -43], [150, -93], [-300, -44]], canTree = (x, z, rows) => { const list = []; for (let r = 0; r < rows; r++) { const R = .036 * (rows - r) * .95, n = Math.max(1, Math.floor(2 * Math.PI * R / .068)); for (let i = 0; i < n; i++) { const a = (i + r / 2) / n * 2 * Math.PI; list.push([x + R * Math.cos(a), .061 + r * .122, z + R * Math.sin(a), a]); } for (let i = 0; i < n; i += 3) bulbs.push([x + (R + .04) * Math.cos(i / n * 6.283 + r), .1 + r * .122, z + (R + .04) * Math.sin(i / n * 6.283 + r), .5]); } return list; };
  const stack = [...TREES.flatMap(([x, z]) => canTree(x, z, 24))]; for (const [x, z] of TREES) bulbs.push([x, 3.02, z, 3, '#ffd040']);

  // Small lights: a bulb each, and a soft halo that also carries them at a distance.
  const pts = bulbs.map((b, i) => ({ p: b, c: new THREE.Color(b[4] ?? LIGHTS[i % 5]) }));
  const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(.022, 6, 5), new THREE.MeshBasicMaterial({ toneMapped: false }), pts.length), M = new THREE.Matrix4(); pts.forEach(({ p, c }, i) => { M.makeScale(1, 1.5, 1).setPosition(p[0], p[1], p[2]); bulb.setMatrixAt(i, M); bulb.setColorAt(i, c); }); scene.add(bulb);
  const dot = draw(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.15, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const points = (list, size, attenuate) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(l => l.p.slice(0, 3)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(l => [...l.c]), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size, sizeAttenuation: attenuate, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.frustumCulled = false; scene.add(m); };
  points(pts, .3, true);
  const town = []; for (let i = 0; i < 420; i++) town.push({ p: [-1500 + 2600 * rnd(), 3 + 9 * rnd(), -330 - 700 * rnd()], c: new THREE.Color(pick(['#ffb055', '#ffd9a0', '#ff9a40', '#dfe8ff'])).multiplyScalar(.3 + .7 * rnd()) }); points(town, 5, true);

  // Mountains: a ring of ridges, high to the south and north, open to the west where the sun goes down.
  { const A = 400, B = 70, pos = [], col = [], index = [], c = new THREE.Color(), brush = new THREE.Color('#3e3a26'), bare = new THREE.Color('#a07a50'), dry = new THREE.Color('#6e5a36');
    for (let i = 0; i <= A; i++) { const a = i / A * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a), north = ss(-z, -.1, .75), south = ss(z, .05, .7), east = ss(x, .3, 1);
      for (let j = 0; j <= B; j++) { const r = 620 * (13 ** (j / B)), X = r * x, Z = r * z; let n = 0, amp = 1, f = 1 / 1150; for (let o = 0; o < 6; o++) { n += amp * (1 - Math.abs(2 * noise(X * f + 31 * o, Z * f + 17 * o) - 1)); amp *= .4; f *= 2.05; } n /= 1.66;
        const up = north * 480 * ss(r, 900, 3800) + south * 700 * ss(r, 1000, 3000) + east * 330 * ss(r, 1300, 4200) + 60 * ss(r, 2600, 5500), y = up * (.3 + .75 * n ** 1.5) - 6 * (1 - ss(r, 750, 1100)) - 1;
        pos.push(X, y, Z); const t = noise(X / 60, Z / 60) * .5 + noise(X / 19, Z / 19) * .3 + noise(X / 230, Z / 230) * .4; c.copy(brush).lerp(dry, ss(t, .45, .75)).lerp(bare, .8 * ss(t, .72, .9)); col.push(c.r, c.g, c.b);
        if (i && j) { const k = i * (B + 1) + j, q = B + 1; index.push(k, k - 1, k - q - 1, k, k - q - 1, k - q); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); // the flat field is drawn separately, so nothing below it may show
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float up;').replace('#include <begin_vertex>', '#include <begin_vertex>\nup = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float up;').replace('void main() {', 'void main() { if (up < 0.) discard;'); };
    scene.add(new THREE.Mesh(g, m)); }

  // Groves and river scrub.
  { const pos = [], nor = [], col = [], core = new THREE.IcosahedronGeometry(.72, 1).attributes.position, v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); // a dark middle inside a shell of leafy sprays
    for (let i = 0; i < core.count; i++) { v.fromBufferAttribute(core, i); pos.push(v.x, v.y, v.z); v.normalize(); nor.push(v.x, v.y, v.z); col.push(.5, .5, .5); }
    for (let i = 0; i < 95; i++) { const y = 1 - 1.75 * rnd(), t = 6.283 * rnd(), q = Math.sqrt(Math.max(0, 1 - y * y)), r = .7 + .38 * rnd(); v.set(q * Math.cos(t), y, q * Math.sin(t)); a.set(rnd() - .5, rnd() - .5, rnd() - .5).cross(v).normalize().multiplyScalar(.13 + .1 * rnd()); b.crossVectors(v, a).normalize().multiplyScalar(.2 + .16 * rnd()).addScaledVector(v, .13); const s = .75 + .6 * rnd();
      const p = [[-1, -1], [1, -1], [0, 1]].map(([m, n]) => [v.x * r + a.x * m + b.x * n, v.y * r + a.y * m + b.y * n, v.z * r + a.z * m + b.z * n]); for (const o of [p, [p[1], p[0], p[2]]]) for (const w of o) { pos.push(...w); nor.push(v.x, v.y, v.z); col.push(s, s, s); } }
    const g = new THREE.BufferGeometry(); for (const [k, w] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(w, 3));
    const n = 3200, m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }), n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const river = i < 2400, spot = river && bush(rnd), x = river ? spot[0] : -1100 + 2200 * rnd(), z = river ? spot[2] : -150 - 480 * rnd(), s = river ? spot[3] : 2.5 + 3.5 * rnd(); if (!river && (paved(x, z) || within(x, z, s * 1.6) || ROADS.some(([w, p]) => p.some(([a, b], k) => { if (!k) return false; const [c, d] = p[k - 1], l = (a - c) ** 2 + (b - d) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - c) * (a - c) + (z - d) * (b - d)) / l)); return Math.hypot(x - c - t * (a - c), z - d - t * (b - d)) < w / 2 + s; })))) { m.setMatrixAt(i, o.matrix.makeScale(0, 0, 0)); continue; }
      o.position.set(x, (river ? spot[1] : 0) + s * .6, z); o.scale.set(s * (1 + .4 * rnd()), s * (.8 + .5 * rnd()), s * (1 + .4 * rnd())); o.rotation.y = 7 * rnd(); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(pick(river ? ['#5f6034', '#46502a', '#74693f', '#3b4a24'] : ['#2f3a20', '#3a4426', '#27301c']))); } scene.add(m);
    // Tall dark conifers, layered.
    const pine = new Build(); for (const [x, z, H] of [[-262, -140, 21], [22, -137, 17], [-40, -146, 14], [150, -165, 18], [-345, -196, 19], [70, -190, 16]]) { Build.at = frame(x, z, 0); for (let k = 0; k < 40; k++) { const f = k / 40, y = 2 + (H - 2) * f, r = (1 - f) * H * .2 + .25; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + k * 2.4 + rnd(), R = r * (.55 + .7 * rnd()), t = .3 + .03 * H * (1 - f); pine.poly([[0, y + .5, 0], [R * Math.cos(a - t), y - .25 * R, R * Math.sin(a - t)], [R * 1.15 * Math.cos(a), y - .12 * R - .2, R * 1.15 * Math.sin(a)], [R * Math.cos(a + t), y - .25 * R, R * Math.sin(a + t)]], pick(['#1d2a18', '#26351d', '#2e3d22'])); } } tube(pine, .35, .1, 0, H * .8, 0, 0, '#3a2a1e', 8); } Build.at = frame(0, 0, 0); pine.mesh(scene, standard({ roughness: 1, envMapIntensity: .3 })); }

  // Grass on the islands beside the runway, as real blades.
  { const V = [], k = 4; for (let b = 0; b < k; b++) { const a = b / k * 6.283 + .4, r = .05, x = Math.cos(a) * r, z = Math.sin(a) * r, w = .011; V.push(x - w * Math.sin(a), 0, z + w * Math.cos(a), x + w * Math.sin(a), 0, z - w * Math.cos(a), x * 2.4, 1, z * 2.4); const n = V.length; V.push(...V.slice(n - 6, n - 3), ...V.slice(n - 9, n - 6), ...V.slice(n - 3)); } // both sides, each lit from above
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(V.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const spots = []; for (const [a, b, c, d] of GRASS) for (let i = (c - a) * (d - b) * 3.2; i > 0; i--) { const x = a + (c - a) * rnd(), z = b + (d - b) * rnd(), r = Math.min(9, (d - b) / 2), p = Math.max(0, a + r - x, x - c + r), q = Math.max(0, b + r - z, z - d + r); if (Math.hypot(p, q) < r - .1) spots.push([x, z]); }
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 1 }), spots.length), o = new THREE.Object3D(), c = new THREE.Color(); spots.forEach(([x, z], i) => { const t = noise(x / 9, z / 5); o.position.set(x, 0, z); o.rotation.y = 7 * rnd(); o.scale.set(1.3, .07 + .1 * rnd() + .07 * t, 1.3); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(pick(['#5c7a30', '#6d8a3a', '#4c6a28'])).lerp(new THREE.Color('#a89a58'), .55 * ss(t, .5, .9))); }); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

  // Windsock with lights wound up the pole.
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 6, 10), plainM.clone()); m.material.vertexColors = false; m.position.set(300, 3, 30); const s = new THREE.Mesh(new THREE.CylinderGeometry(.18, .42, 3, 14, 4, true), new THREE.MeshStandardMaterial({ color: '#f0641a', side: THREE.DoubleSide, roughness: .8 })); s.rotation.z = Math.PI / 2 + .35; s.position.set(298.5, 5.4, 30); scene.add(m, s); }

  const open = HANGARS.filter(h => h.open);

  const lamps = Array.from({ length: 3 }, () => { const l = new THREE.PointLight('#ffb066', 30, 30, 1.7); scene.add(l); return l; }), mid = open.map(h => out(h.f, 0, -4));
  return { stack, props: TREES, update(x, z) { // the real lights go to the nearest open hangars
    const best = [...mid].sort((a, b) => (a[0] - x) ** 2 + (a[1] - z) ** 2 - (b[0] - x) ** 2 - (b[1] - z) ** 2); lamps.forEach((l, i) => l.position.set(best[i][0], 3.4, best[i][1])); } };
}
