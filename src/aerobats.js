// The aerobatic airplanes from the roll simulator, the very same models (model.js, monoplanes.js, decathlon.js, wolf.js and pitts.js are
// copied from there unchanged). Here each one is merged down to a few meshes, stood on its wheels, and given an elevator and a rudder that move.
import * as THREE from 'three';
import { buildModel } from './model.js';
import { LITE } from './quality.js';

const SIZE = 8, p = new THREE.Vector3(), n = new THREE.Vector3(), N = new THREE.Matrix3(), box = new THREE.Box3(), M = new THREE.Matrix4();
/** One side of a cut straight across at z = at. Corners are [x, y, z, nx, ny, nz, u, v]. */
function side(tris, at, back) {
  const out = [], s = back ? 1 : -1;
  for (const t of tris) { const poly = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], da = (a[2] - at) * s, db = (b[2] - at) * s; if (da >= 0) poly.push(a); if (da * db < 0) { const k = da / (da - db); poly.push(a.map((v, j) => v + (b[j] - v) * k)); } } for (let i = 2; i < poly.length; i++) out.push([poly[0], poly[i - 1], poly[i]]); }
  return out;
}
/** rig: makes a material whose tagged corners turn with the controls. Returns the group, and in userData how it sits: { spec, stick, ailerons, blades, disc }. */
export function aerobat(kind, rig, blades, paint) {
  const { group, ailerons } = buildModel(kind), root = new THREE.Group(), out = new THREE.Group(), stick = rig.stick(), all = []; group.updateMatrixWorld(true);
  let disc = null; group.traverse(o => { if (!o.isMesh) return; if (o.geometry.type === 'CircleGeometry' && o.material.transparent) { box.setFromObject(o); disc = { y: (box.min.y + box.max.y) / 2, z: box.min.z, r: (box.max.y - box.min.y) / 2 }; return; }
    let hinge = -1; for (let a = o.parent; a; a = a.parent) { const i = ailerons.findIndex(w => w.hinge === a); if (i >= 0) hinge = i; } box.setFromObject(o); all.push({ o, hinge, size: box.getSize(new THREE.Vector3()), box: box.clone() }); });
  const long = Math.max(...all.map(a => a.box.max.z)), solid = a => !/Cylinder|Sphere/.test(a.o.geometry.type), far = a => a.hinge < 0 && solid(a) && a.box.min.z > .3 * long;
  const flat = all.filter(a => far(a) && a.size.y < .2 && a.size.x > .2), up = all.filter(a => far(a) && a.size.x < .09 && a.size.y > .1), hinged = list => { const lo = Math.min(...list.map(a => a.box.min.z)), hi = Math.max(...list.map(a => a.box.max.z)); return lo + .6 * (hi - lo); }, he = hinged(flat), hr = hinged(up), hy = (flat[0].box.min.y + flat[0].box.max.y) / 2;
  const homes = ailerons.map(w => { const h = new THREE.Group(); w.hinge.matrixWorld.decompose(h.position, h.quaternion, h.scale); h.userData.back = w.hinge.matrixWorld.clone().invert(); return h; }), piles = new Map(); let low = [0, 9, 0], half = 0;
  for (const a of all) {
    if (!a.o.geometry.attributes.normal) a.o.geometry.computeVertexNormals();
    const { o, hinge } = a, g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv, m = o.material; M.copy(o.matrixWorld); if (hinge >= 0) M.premultiply(homes[hinge].userData.back); N.getNormalMatrix(M); let tris = [];
    for (let i = 0; i < P.count; i += 3) tris.push([0, 1, 2].map(k => { p.fromBufferAttribute(P, i + k).applyMatrix4(M); n.fromBufferAttribute(Q, i + k).applyMatrix3(N).normalize(); if (hinge < 0 && p.y < low[1]) low = [p.x, p.y, p.z]; half = Math.max(half, hinge < 0 ? p.x : 0); return [p.x, p.y, p.z, n.x, n.y, n.z, U ? U.getX(i + k) : 0, U ? U.getY(i + k) : 0]; }));
    const type = flat.includes(a) ? 2 : up.includes(a) ? 3 : 0, at = type === 2 ? he : hr, parts = type ? [[0, side(tris, at, false)], [type, side(tris, at, true)]] : [[0, tris]], key = m.map ? m.uuid + hinge : [hinge, m.side, m.transparent, (m.shininess ?? 0) > 60].join(); if (!piles.has(key)) piles.set(key, { m, hinge, v: [], c: [], f: [] }); const pile = piles.get(key);
    for (const [f, list] of parts) for (const t of list) for (const c of t) { pile.v.push(...c); pile.c.push(m.color.r, m.color.g, m.color.b); pile.f.push(f, f === 3 ? 0 : hy, f === 3 ? hr : he); }
  }
  for (const { m, hinge, v, c, f } of piles.values()) {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(new Float32Array(v), SIZE); for (const [name, size, at] of [['position', 3, 0], ['normal', 3, 3], ['uv', 2, 6]]) g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, size, at)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('flap', new THREE.Float32BufferAttribute(f, 3));
    if (m.map) { if (LITE) shrink(m.map); } else { m.vertexColors = true; m.color.set('#ffffff'); } rig.on(m, stick); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = !m.transparent; (hinge < 0 ? root : homes[hinge]).add(o);
  }
  root.add(...homes); const shift = -.45 - low[2], sharp = all.find(a => a.o.material.shininess >= 80 && a.o.geometry.type === 'SphereGeometry' && a.box.min.z > disc.z + .6), glass = sharp ? sharp.box : { min: { y: .2, z: -.4 }, max: { y: .95, z: 1 } }; root.position.set(0, -low[1], shift); out.add(root);
  const spin = new THREE.Mesh(blades, paint), blur = new THREE.Mesh(new THREE.CircleGeometry(disc.r, 40), new THREE.MeshBasicMaterial({ color: '#20262a', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); spin.scale.set(disc.r / .93, disc.r / .93, 1); for (const o of [spin, blur]) { o.position.set(0, disc.y, disc.z); root.add(o); } spin.castShadow = true; blur.visible = false;
  for (const m of homes) m.updateMatrix(); const deep = glass.max.z - glass.min.z, tall = glass.max.y - glass.min.y;
  Object.assign(out.userData, { stick, ailerons: ailerons.map((w, i) => ({ ...w, hinge: homes[i] })), spin, disc: blur, spec: { half, cg: -low[1], n: disc.z + shift, tz: long + shift, eye: sharp ? [0, glass.max.y - .05 * tall - low[1], glass.min.z + .55 * deep + shift] : [0, .7 - low[1], -1.86 + shift] /* its windshield is only paint: sit just ahead of it */, prop: disc.r, deck: glass.min.y + .55 * tall - low[1] } }); return out;
}
/** Half the size, for phones. */
function shrink(map) { const a = map.image, b = document.createElement('canvas'); b.width = a.width / 2; b.height = a.height / 2; b.getContext('2d').drawImage(a, 0, 0, b.width, b.height); map.dispose(); map.image = b; map.needsUpdate = true; }
