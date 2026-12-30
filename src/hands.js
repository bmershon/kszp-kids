// Hands. Each one is a skeleton in some pose (round a can, round a wheel, under a tin, pinching, making a point) with one skin grown over it: tapered
// bones melted together where a palm is one piece and creased where fingers touch, pressed flat against whatever they hold. Written for a left
// hand; mirror it for a right. Metres. Worked out once, as the page loads.
import * as THREE from 'three';
import { LITE } from './quality.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const SIZE = [1, 1.05, .98, .84], LONG = [.95, 1.05, .98, .78], BONES = [.042, .0255, .0185], THICK = [.0104, .0097, .0091, .0082];

/** Fingers wrapped round a cylinder standing up through the middle, this thick: the palm on +z, fingers round by -x, the thumb by +x. */
function wrapped(R, { from, rows, thumb, wrist }) {
  const fingers = rows.map((y, i) => {
    const r = THICK[1] * SIZE[i], L = BONES.map(b => b * LONG[i]), out = L.map(l => Math.hypot(R + r + .0006, l / 2)), radii = [out[0], out[0], out[1], R + r + .0002]; let a = from + [0, .02, .05, .1][i]; const pts = [V(radii[0] * Math.cos(a), y, radii[0] * Math.sin(a))];
    for (let k = 0; k < 3; k++) { const [p, q] = [radii[k], radii[k + 1]]; a += Math.acos(clamp((p * p + q * q - L[k] * L[k]) / (2 * p * q), -1, 1)); pts.push(V(q * Math.cos(a), y - .0016 * (k + 1) * (i - .5), q * Math.sin(a))); } return pts;
  });
  return { fingers, thumb: thumb.map(p => p.length === 4 ? V((R + p[1]) * Math.cos(p[0]), p[2], (R + p[1]) * Math.sin(p[0])) : V(p[0], p[1], R + p[2])), wrist: wrist.map(p => V(p[0], p[1], R + p[2])), hold: R };
}
const set = (fingers, thumb, wrist, back) => ({ fingers: fingers.map(f => f.map(p => V(...p))), thumb: thumb.map(p => V(...p)), wrist: wrist.map(p => V(...p)), back: V(...back) });
const rim = (a, r, y) => [r * Math.cos(a), y, r * Math.sin(a)];
export const POSES = {
  can: () => wrapped(.0332, { from: 2.55, rows: [.031, .0105, -.0095, -.028], thumb: [[.017, -.022, .027], [.66, .0165, .0, 0], [.02, .0135, .02, 0], [-.52, .0098, .031, 0]], wrist: [[-.003, -.018, .036], [-.005, -.034, .068]] }),
  wheel: () => wrapped(.0142, { from: 1.95, rows: [.03, .0098, -.0102, -.0285], thumb: [[.012, -.010, .034], [.78, .0165, .014, 0], [.02, .0128, .031, 0], [-.95, .0102, .037, 0]], wrist: [[-.002, -.014, .044], [-.003, -.036, .072]] }),
  tin: () => set([[[-.030, .003, .040], [-.034, .006, .002], rim(3.95, .034, .0125), rim(3.95, .0425, .027)], [[-.010, .001, .043], [-.0115, .005, .001], rim(4.5, .035, .0125), rim(4.5, .0428, .028)], [[.010, .001, .041], [.0105, .005, .002], rim(4.97, .035, .0125), rim(4.97, .0425, .027)], [[.029, .003, .035], [.031, .006, .004], rim(5.5, .034, .0125), rim(5.5, .0418, .024)]],
    [[-.024, .003, .076], [-.047, .012, .046], [-.0525, .027, .021], [-.0435, .0345, .002]], [[0, .001, .088], [0, -.006, .12]], [0, -1, 0]),
  pinch: () => set([[[.020, .046, .056], [.016, .043, .013], [.007, .022, -.003], [.002, .0078, .001]], [[0, .049, .056], [-.005, .047, .009], [-.008, .025, -.007], [-.0095, .009, -.001]], [[-.020, .045, .054], [-.025, .037, .014], [-.025, .013, .013], [-.022, .009, .031]], [[-.038, .036, .054], [-.043, .025, .024], [-.041, .006, .027], [-.036, .006, .043]]],
    [[.018, .03, .088], [.036, .017, .055], [.024, -.004, .026], [.004, -.0085, .004]], [[-.004, .045, .1], [-.006, .052, .135]], [0, 1, 0]),
  point: () => set([[[-.030, .040, 0], [-.031, .055, .037], [-.030, .030, .044], [-.029, .022, .026]], [[-.0095, .045, -.001], [-.010, .091, -.003], [-.0105, .119, -.002], [-.011, .141, .001]], [[.012, .041, 0], [.012, .055, .038], [.012, .029, .044], [.012, .021, .025]], [[.031, .032, .001], [.032, .043, .033], [.031, .021, .038], [.030, .015, .022]]],
    [[-.026, -.032, .009], [-.046, -.006, .024], [-.032, .014, .05], [-.004, .02, .056]], [[0, -.045, .001], [0, -.082, .002]], [0, 0, -1]),
};
/** One hand, as a geometry with colors. skin: its color. */
export function handGeometry(pose, skin = '#c98d6c') {
  const { fingers, thumb, wrist, hold = 0, back } = POSES[pose](), palm = [], digits = [];
  // Bones: [a, b, ra, rb]. The palm is everything that moves as one lump.
  const bone = (list, a, b, ra, rb) => { const d = b.clone().sub(a); list.push([a.x, a.y, a.z, d.x, d.y, d.z, d.lengthSq(), ra, rb]); }, mid = fingers.reduce((s, f) => s.add(f[0]), V(0, 0, 0)).divideScalar(4), across = fingers[3][0].clone().sub(fingers[0][0]).normalize();
  // A finger is one smooth taper, bent through its joints: no lumps where the bones meet.
  const finger = (joints, thick) => { const list = [], n = joints.length - 1, c = new THREE.CatmullRomCurve3(joints, false, 'centripetal'), m = 4 * n, at = k => c.getPoint(k / m).lerp(joints[Math.min(n - 1, Math.floor(k / 4))].clone().lerp(joints[Math.min(n, Math.floor(k / 4) + 1)], k === m ? 1 : k % 4 / 4), .25), fat = k => { const u = k / 4, i = Math.min(n - 1, Math.floor(u)); return thick[i] + (thick[i + 1] - thick[i]) * (u - i); }; for (let k = 0; k < m; k++) bone(list, at(k), at(k + 1), fat(k), fat(k + 1)); return list; };
  fingers.forEach((f, i) => {
    const s = SIZE[i], root = wrist[0].clone().addScaledVector(across, (i - 1.5) * .0105); bone(palm, root, f[0], .0135, .0115 * s); bone(palm, f[0], f[0].clone().lerp(f[1], .4), .0108 * s, .0097 * s);
    digits.push(finger(f, THICK.map(r => r * s)));
  });
  const lower = wrist[0].clone().addScaledVector(across, .017); bone(palm, lower, fingers[3][0].clone().lerp(lower, .3), .0135, .0125); // the heel of it
  bone(palm, thumb[0], thumb[1].clone().lerp(thumb[0], .15), .0165, .0135); bone(palm, wrist[0].clone().lerp(mid, .25), mid.clone().lerp(wrist[0], .25), .0145, .0135);
  for (const k of [-1, 0, 1]) bone(palm, wrist[0].clone().addScaledVector(across, k * .0085), wrist[1].clone().addScaledVector(across, k * .0095), .0175, .0185);
  digits.push(finger(thumb.slice(1), [.0122, .0112, .0098])); bone(palm, thumb[1], thumb[1].clone().lerp(thumb[2], .35), .0126, .0118);
  const to = (b, x, y, z) => { const X = x - b[0], Y = y - b[1], Z = z - b[2], t = b[6] ? clamp((X * b[3] + Y * b[4] + Z * b[5]) / b[6], 0, 1) : 0; return Math.hypot(X - t * b[3], Y - t * b[4], Z - t * b[5]) - b[7] - (b[8] - b[7]) * t; };
  for (const d of digits) { const c = V(0, 0, 0); for (const b of d) c.add(V(b[0], b[1], b[2])); c.divideScalar(d.length); d.ball = [c.x, c.y, c.z, Math.max(...d.map(b => Math.max(c.distanceTo(V(b[0], b[1], b[2])), c.distanceTo(V(b[0] + b[3], b[1] + b[4], b[2] + b[5]))) + b[7]))]; }
  const far = (x, y, z) => { let p = 1; for (const b of palm) p = melt(p, to(b, x, y, z), .014); for (const d of digits) { const [cx, cy, cz, cr] = d.ball; if (Math.hypot(x - cx, y - cy, z - cz) - cr > p + .003) continue; /* nowhere near */ let f = 1; for (const b of d) f = Math.min(f, to(b, x, y, z)); p = melt(p, f, .0028); } return hold ? Math.max(p, hold - Math.hypot(x, z)) : p; };

  // A grid of distances, only where the skin might be, then one point in every cell it passes through.
  const S = LITE ? .0042 : .003, B = 4, box = new THREE.Box3().setFromPoints([...fingers.flat(), ...thumb, ...wrist]).expandByScalar(.024), n = ['x', 'y', 'z'].map(k => Math.ceil((box.max[k] - box.min[k]) / S / B) * B + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), { x: ox, y: oy, z: oz } = box.min;
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) { const c = far(ox + (i + B / 2) * S, oy + (j + B / 2) * S, oz + (k + B / 2) * S); if (Math.abs(c) > S * B * .9 + .002) { if (c < 0) for (let c2 = 0; c2 <= B; c2++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const q = at(i + a, j + b, k + c2); if (D[q] === 1) D[q] = -1; } continue; } for (let c2 = 0; c2 <= B; c2++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const q = at(i + a, j + b, k + c2); if (Math.abs(D[q]) === 1) D[q] = far(ox + (i + a) * S, oy + (j + b) * S, oz + (k + c2) * S); } }
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], index = [], corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const d = corner.map(([a, b, c]) => D[at(i + a, j + b, k + c)]), low = d.filter(v => v < 0).length; if (!low || low === 8) continue; let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of edges) if (d[a] < 0 !== d[b] < 0) { const t = d[a] / (d[a] - d[b]), p = corner[a], q = corner[b]; x += p[0] + (q[0] - p[0]) * t; y += p[1] + (q[1] - p[1]) * t; z += p[2] + (q[2] - p[2]) * t; m++; } cell[at(i, j, k)] = pos.length / 3; pos.push(ox + (i + x / m) * S, oy + (j + y / m) * S, oz + (k + z / m) * S); }
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const d = D[at(i, j, k)] < 0; if (d !== D[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !d); if (d !== D[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !d); if (d !== D[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !d); }
  // Settle every point on the skin, then color it: pinker at the knuckles and tips, darker down in the creases.
  const norm = [], col = [], base = new THREE.Color(skin), pink = new THREE.Color(skin).lerp(new THREE.Color('#d0705a'), .22), pale = new THREE.Color(skin).lerp(new THREE.Color('#ffe2c8'), .1), c = new THREE.Color(), e = .0007, joints = [...fingers.flatMap(f => [[f[0], .011], [f[1], .0085], [f[2], .007], [f[3], .0085]]), [thumb[2], .009], [thumb[3], .009]], N = V(0, 0, 0);
  for (let i = 0; i < pos.length; i += 3) {
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]; for (let k = 0; k < 2; k++) { const d = far(x, y, z); N.set(far(x + e, y, z) - far(x - e, y, z), far(x, y + e, z) - far(x, y - e, z), far(x, y, z + e) - far(x, y, z - e)).normalize(); if (!k) { x -= N.x * d; y -= N.y * d; z -= N.z * d; } }
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; norm.push(N.x, N.y, N.z); let red = 0; for (const [p, r] of joints) red = Math.max(red, 1 - Math.hypot(p.x - x, p.y - y, p.z - z) / (r * 1.75)); const open = clamp(far(x + N.x * .007, y + N.y * .007, z + N.z * .007) / .007, 0, 1), blotch = .5 + .5 * Math.sin(x * 310 + 2 * Math.sin(y * 260)) * Math.sin(z * 290 + y * 170);
    c.copy(base).lerp(pale, .5 * blotch).lerp(pink, clamp(red, 0, .6)).multiplyScalar(.74 + .26 * open); col.push(c.r, c.g, c.b);
  }
  // Nails, on the back of every fingertip.
  for (const [f, w] of [...fingers.map((f, i) => [f, .0052 * SIZE[i]]), [thumb, .0062]]) {
    const along = f[3].clone().sub(f[2]).normalize(), before = f[2].clone().sub(f[1]).normalize(), out = before.clone().sub(along); if (out.length() < .12) out.copy(back ?? V(0, 0, 1)); out.addScaledVector(along, -out.dot(along)).normalize(); const wide = V(0, 0, 0).crossVectors(along, out), g = new THREE.SphereGeometry(1, 14, 10), P = g.attributes.position, Q = g.attributes.normal, r = (f === thumb ? .0096 : w / .0052 * .0082), o = f[3].clone().addScaledVector(along, -.0002).addScaledVector(out, r - .0006), start = pos.length / 3, tint = new THREE.Color(skin).lerp(new THREE.Color('#f3c9b4'), .22);
    for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), h = P.getZ(i), q = o.clone().addScaledVector(wide, a * w).addScaledVector(along, b * w * 1.02).addScaledVector(out, h * .0014 - .0019 * a * a - (b > 0 ? .0016 * b * b : 0)); pos.push(q.x, q.y, q.z); N.set(0, 0, 0).addScaledVector(wide, Q.getX(i) * .7).addScaledVector(along, Q.getY(i) * .4).addScaledVector(out, Q.getZ(i) + .4).normalize(); norm.push(N.x, N.y, N.z); col.push(tint.r, tint.g, tint.b); } for (const i of g.index.array) index.push(start + i);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(index); return g;
}
/** The other hand. */
export function mirror(g) { const m = g.clone(); for (const k of ['position', 'normal']) { const a = m.attributes[k].array; for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; } const x = m.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i + 1]; x[i + 1] = x[i + 2]; x[i + 2] = t; } return m; }

/** The top of an open can, and the cold on the outside of it. y: how high its rim is. */
export function canTop(y) {
  const parts = [], put = (g, color, x = 0, h = 0, z = 0) => { const n = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color); n.translate(x, h, z); const a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } parts.push([n.attributes.position.array, n.attributes.normal.array, a]); }, flat = (g, d = .0006) => new THREE.ExtrudeGeometry(g, { depth: d, bevelSize: .0003, bevelThickness: .0003, bevelSegments: 2, curveSegments: 16 }).rotateX(-Math.PI / 2);
  put(new THREE.TorusGeometry(.0262, .0011, 8, 44).rotateX(Math.PI / 2), '#e4e8ea', 0, y); put(new THREE.CircleGeometry(.0256, 40).rotateX(-Math.PI / 2), '#aeb5ba', 0, y - .0026); put(new THREE.TorusGeometry(.0222, .0008, 6, 40).rotateX(Math.PI / 2), '#838a90', 0, y - .0026);
  const mouth = new THREE.Shape(); mouth.absellipse(0, 0, .0088, .0066, 0, Math.PI * 2); put(flat(mouth, .0002), '#120d08', 0, y - .0024, .0125); put(new THREE.TorusGeometry(1, .09, 6, 32).rotateX(Math.PI / 2).scale(.009, .006, .0069), '#d9dee1', 0, y - .0022, .0125); // open, toward you
  const tab = new THREE.Shape(); tab.absellipse(0, 0, .0068, .0118, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absellipse(0, .0048, .0037, .0036, 0, Math.PI * 2); tab.holes.push(hole); put(flat(tab, .0007), '#eef1f2', 0, y - .0012, -.0055); put(new THREE.CylinderGeometry(.0024, .0028, .0014, 14), '#c5cbd0', 0, y - .0002, 0);
  const n = parts.reduce((s, p) => s + p[0].length, 0), g = new THREE.BufferGeometry(); ['position', 'normal', 'color'].forEach((k, j) => { const a = new Float32Array(n); let o = 0; for (const p of parts) { a.set(p[j], o); o += p[j].length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); }); return g;
}
export function drops(r, low, high, count) {
  const one = new THREE.SphereGeometry(1, 6, 4).toNonIndexed(), P = one.attributes.position, pos = []; let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) { const a = rnd() * 6.283, y = low + (high - low) * rnd(), w = .0005 + .0011 * rnd() ** 3, c = Math.cos(a), d = Math.sin(a), long = rnd() < .15 ? 2.6 : 1.15; for (let k = 0; k < P.count; k++) { const u = P.getX(k) * w, v = P.getY(k) * w * long, h = P.getZ(k) * w * .55; pos.push((r + h) * c - u * d, y + v, (r + h) * d + u * c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/** A pouch: a little pillow, crimped at both ends. */
export function pillow(long = .024, wide = .0125, tall = .0052) {
  const g = new THREE.SphereGeometry(1, 20, 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), sq = v => Math.sign(v) * Math.abs(v) ** .45, u = sq(x), w = sq(z), end = 1 - Math.max(0, (Math.abs(u) - .8) / .2) * .8; P.setXYZ(i, u * long / 2, y * tall / 2 * end * (1 + .1 * Math.sin(u * 9 + w * 4)), w * wide / 2 * (.94 + .06 * Math.abs(u))); } g.computeVertexNormals(); return g;
}
