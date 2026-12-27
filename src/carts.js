// Golf carts racing around the ramp and lanes, driven by Santas and pilots who have also had a few.
import * as THREE from 'three';
import { blocked, paved } from './airport.js';
import { canGeometry } from './cans.js';
import { LITE, physical } from './quality.js';
import { HARD, makeWrecks } from './wreck.js';

const TOP = 11, S = 4, X0 = -500, Z0 = -190, W = 265, H = 76; // metres per second; and the 4 m grid they plan on
const at = i => [X0 + (i % W) * S, Z0 + Math.floor(i / W) * S];

export function makeRoutes(avoid) {
  const known = new Uint8Array((W * S + 1) * (H * S + 1)); // asked often, so remembered by the metre
  const clear = (x, z) => { x = Math.round(x); z = Math.round(z); const i = (z - Z0) * (W * S + 1) + x - X0; if (!known[i]) known[i] = paved(x, z) && !blocked(x, z, 2.3) && !avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < 3.3) ? 2 : 1; return known[i] === 2; };
  const open = Array.from({ length: W * H }, (_, i) => clear(...at(i))), area = new Int32Array(W * H); let best = 0, size = 0;
  const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const next = (i, f) => { const x = i % W, z = Math.floor(i / W); for (const [a, b] of around) { const c = x + a, d = z + b, j = d * W + c; if (c < 0 || d < 0 || c >= W || d >= H || !open[j] || (a && b && (!open[z * W + c] || !open[d * W + x]))) continue; f(j, a && b ? 1.414 : 1); } };
  for (let i = 0, id = 0; i < open.length; i++) if (open[i] && !area[i]) { const todo = [i]; area[i] = ++id; let n = 0; while (todo.length) { n++; next(todo.pop(), j => { if (!area[j]) { area[j] = id; todo.push(j); } }); } if (n > size) { size = n; best = id; } }
  const nodes = []; area.forEach((a, i) => { if (a === best) nodes.push(i); }); // the part of the field that joins up
  const nearest = (x, z) => { let b = nodes[0], d = 1e9; for (const i of nodes) { const [a, c] = at(i), e = (a - x) ** 2 + (c - z) ** 2; if (e < d) { d = e; b = i; } } return b; };
  const sees = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l); for (let k = 0; k <= n; k++) if (!clear(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) return false; return true; };
  /** Shortest way there, pulled straight and rounded, a point about every metre. */
  function route(from, to) {
    const start = nearest(...from), goal = nearest(...to), [gx, gz] = at(goal), cost = new Float64Array(W * H).fill(1e9), done = new Uint8Array(W * H), back = new Int32Array(W * H).fill(-1), heap = [[0, start]]; cost[start] = 0;
    const push = e => { let i = heap.push(e) - 1; while (i && heap[(i - 1) >> 1][0] > e[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = e; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
    while (heap.length) { const [, i] = pop(); if (i === goal) break; if (done[i]) continue; done[i] = 1; next(i, (j, d) => { const c = cost[i] + d; if (c < cost[j]) { cost[j] = c; back[j] = i; const [x, z] = at(j); push([c + Math.hypot(x - gx, z - gz) / S, j]); } }); }
    const grid = []; for (let i = goal; i >= 0; i = back[i]) grid.unshift(at(i));
    const tight = [grid[0]]; for (let i = 0; i < grid.length - 1;) { let j = Math.min(grid.length - 1, i + 40); while (j > i + 1 && !sees(grid[i], grid[j])) j--; tight.push(grid[j]); i = j; }
    const cut = (p, d) => { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.round(l / d)); for (let k = 1; k <= n; k++) o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / n]); } return o; };
    const round = p => { for (let k = 0; k < 3; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1]; o.push([a * .75 + c * .25, b * .75 + d * .25], [a * .25 + c * .75, b * .25 + d * .75]); } o.push(p.at(-1)); p = o; } return p; };
    for (const p of [round(cut(tight, 9)), round(cut(tight, 5)), round(grid)]) if (p.every(q => !blocked(...q, 1.9)) || p.length < 3) return cut(p, 1);
    return cut(grid, 1);
  }
  return { route, nodes, at };
}

// --- the model, facing -z, merged into one mesh with vertex colors ---
export class Merge {
  pos = []; nor = []; col = []; c = new THREE.Color(); o = new THREE.Object3D();
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); g = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(o.matrix); this.c.set(color);
    const P = g.attributes.position.array, N = g.attributes.normal.array; for (let i = 0; i < P.length; i++) { this.pos.push(P[i]); this.nor.push(N[i]); } for (let i = 0; i < P.length / 3; i++) this.col.push(this.c.r, this.c.g, this.c.b); return this;
  }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.pos], ['normal', this.nor], ['color', this.col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; }
}
export const soft = (w, h, d, r = .04) => { const a = w / 2 - r, b = h / 2 - r, s = new THREE.Shape(); s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); return new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 3 }).translate(0, 0, -d / 2 + r); };
export const ball = new THREE.SphereGeometry(1, 18, 12), tube = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 12);
export function limb(m, a, b, r, color) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CapsuleGeometry(r, A.distanceTo(B), 4, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); m.add(g, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
export const COAT = santa => santa ? '#b3161a' : '#5a3a22', SKIN = '#c98d6c';
/** l and r: what to add the left and right arms to, so they can be swapped for a ruder one. */
function person(m, x, santa, driving, l = m, r = m) {
  const coat = COAT(santa), skin = SKIN, y = .78, z = .22, fat = santa ? 1.25 : 1;
  m.add(ball, coat, x, y + .3, z, .1, 0, 0, .2 * fat, .33, .17 * fat); if (santa) m.add(new THREE.TorusGeometry(.235, .028, 8, 24), '#17120f', x, y + .17, z, Math.PI / 2, 0, 0, 1, .9, 1).add(soft(.08, .07, .03, .008), '#d9b440', x, y + .17, z - .23);
  else m.add(new THREE.TorusGeometry(.1, .045, 8, 18), '#d8c9a8', x, y + .56, z, Math.PI / 2);
  for (const s of [-1, 1]) { limb(m, [x + s * .1, y + .08, z - .05], [x + s * .12, y + .1, z - .42], .075, santa ? '#a31418' : '#3a4a66'); limb(m, [x + s * .12, y + .08, z - .44], [x + s * .12, y - .28, z - .5], .06, santa ? '#a31418' : '#3a4a66'); m.add(soft(.11, .1, .26, .03), '#1a1512', x + s * .12, y - .36, z - .56); }
  m.add(ball, skin, x, y + .74, z - .02, 0, 0, 0, .1, .125, .112).add(ball, skin, x, y + .73, z - .135, 0, 0, 0, .02);
  if (santa) m.add(ball, '#eeeae0', x, y + .65, z - .07, .3, 0, 0, .1, .13, .085); else m.add(soft(.19, .045, .03, .01), '#0c0c0e', x, y + .765, z - .115);
  m.add(new THREE.TorusGeometry(.1, .032, 8, 20), '#f0ece4', x, y + .82, z, Math.PI / 2 + .1).add(new THREE.ConeGeometry(.105, .28, 16), '#c0181c', x + .02, y + .94, z + .04, .5, 0, -.25).add(ball, '#f6f2ea', x + .09, y + 1.04, z + .13, 0, 0, 0, .042);
  const arm = (m, s, hand) => { const e = [x + s * .27 * fat, y + .3, z - .12]; limb(m, [x + s * .19 * fat, y + .5, z], e, .058, coat); limb(m, e, hand, .05, coat); m.add(ball, skin, ...hand, 0, 0, 0, .048); };
  arm(r, 1, driving ? [x + .12, y + .28, z - .47] : [x + .3, y + .95, z - .1]);
  arm(l, -1, [x - .3, y + .62, z - .3]); l.add(canGeometry(0, false), '#c3cad2', x - .3, y + .67, z - .33, .2, 0, .2).add(tube(.0335, .05), '#17479a', x - .3, y + .67, z - .33, .2, 0, .2);
  if (!driving) r.add(canGeometry(0, false), '#c3cad2', x + .3, y + 1.02, z - .12);
}
/** An arm held out toward -z from the shoulder, with one finger up. */
export function rudeArm(coat, skin = SKIN) {
  const m = new Merge(); limb(m, [0, 0, 0], [.03, -.1, -.23], .058, coat); limb(m, [.03, -.1, -.23], [0, .13, -.38], .05, coat);
  m.add(soft(.095, .09, .06, .022), skin, 0, .215, -.395); for (const x of [-.034, .012, .035]) limb(m, [x, .25, -.41], [x, .225, -.43], .014, skin); // the ones that stay down
  limb(m, [-.05, .2, -.385], [-.02, .225, -.43], .014, skin); limb(m, [-.011, .25, -.395], [-.011, .375, -.39], .0155, skin); return m.done();
}
/** Theirs comes in pieces: arms gets { left, right }, each { calm, rude, at (the shoulder) }, and seats gets { people (their shape), list: who sits where }. */
function cartGeometry(i, color, yours = false, arms = null, seats = null) {
  const m = new Merge(), santa = i % 3 !== 1;
  m.add(soft(1.12, .12, 2.2), '#22242a', 0, .34, .02).add(soft(1.16, .42, .5, .09), color, 0, .56, -.92, -.18).add(soft(1.16, .4, .85, .07), color, 0, .55, .66).add(soft(1.1, .07, .22), '#17181b', 0, .34, -1.17).add(soft(1.1, .07, .16), '#17181b', 0, .36, 1.13);
  m.add(soft(1.08, .12, .5, .04), '#d8ccb0', 0, .76, .32).add(soft(1.08, .44, .1, .04), '#d8ccb0', 0, 1.04, .6, .16).add(soft(1.02, .3, .06, .02), '#2a2c31', 0, .82, -.62, -.4);
  for (const s of [-1, 1]) { limb(m, [s * .53, .72, -.74], [s * .5, 1.86, -.52], .016, '#d5d8da'); limb(m, [s * .53, .74, .72], [s * .5, 1.86, .66], .016, '#d5d8da'); }
  m.add(soft(1.24, .06, 1.62, .025), i % 2 ? '#e9e5da' : color, 0, 1.9, .06); if (!yours) m.add(new THREE.TorusGeometry(.17, .014, 8, 24), '#141416', -.27, 1.08, -.3, -.9); limb(m, [-.27, 1.06, -.32], [-.27, .8, -.6], .016, '#222');
  if (!yours) { const l = new Merge(), r = new Merge(), two = i % 2 === 0, last = two ? !santa : santa; const crew = new Merge(); person(crew, -.27, santa, true, l, two ? crew : r); if (two) person(crew, .28, !santa, false, crew, r); seats.people = crew.done(); seats.list = [{ x: -.27, santa }, ...two ? [{ x: .28, santa: !santa }] : []];
    for (const [name, a, s, x, suit] of [['left', l, -1, -.27, santa], ['right', r, 1, two ? .28 : -.27, last]]) arms[name] = { calm: a.done(), rude: rudeArm(COAT(suit)), at: [x + s * .19 * (suit ? 1.25 : 1), 1.28, .22] }; }
  if (i % 3 === 0) for (const s of [-1, 1]) { limb(m, [s * .3, 1.92, -.5], [s * .42, 2.3, -.45], .02, '#6b4526'); limb(m, [s * .36, 2.1, -.48], [s * .54, 2.2, -.5], .016, '#6b4526'); limb(m, [s * .42, 2.28, -.45], [s * .34, 2.44, -.5], .015, '#6b4526'); } // antlers
  if (i % 3 === 0) m.add(ball, '#e01818', 0, .62, -1.2, 0, 0, 0, .085);
  for (let k = 0; k < 7; k++) m.add(canGeometry(k % 3, false), '#bfc7cf', -.4 + .13 * k, .79 + .03 * (k % 2), .92, Math.PI / 2, 0, k); // empties in the back
  return m.done();
}

const CUP = [.09, .9, -.5]; // right of the wheel, bottom of the cup
/** The one you drive. The steering wheel is separate, so it turns. */
export function ownCart(envMap, canMaterial) {
  const group = new THREE.Group(), m = new THREE.Mesh(cartGeometry(3, '#1f7a45', true), physical({ envMap, envMapIntensity: .8, vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .25 })); m.castShadow = m.receiveShadow = true; group.add(m);
  const dark = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: .6 }), column = new THREE.Group(), wheel = new THREE.Group(); column.position.set(-.27, 1.08, -.3); column.rotation.x = -.9; group.add(column); column.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.17, .014, 10, 36), dark), new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .02, 18).rotateX(Math.PI / 2), dark)); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.165, .022, .008), dark), a = i * 2.094 + .52; s.position.set(.083 * Math.cos(a), .083 * Math.sin(a), 0); s.rotation.z = a; wheel.add(s); }
  const tire = new THREE.CylinderGeometry(.22, .22, .17, 24).rotateZ(Math.PI / 2), wheels = [[-.5, -.8], [.5, -.8], [-.5, .74], [.5, .74]].map(([a, b]) => { const w = new THREE.Mesh(tire, dark); w.position.set(a, .22, b); w.rotation.order = 'YXZ'; w.castShadow = true; group.add(w); return w; });
  // The cup holder: a deep plastic cup on a bracket off the dash, a chrome lip, and the beer that lives in it.
  const holder = new THREE.Group(), chrome = new THREE.MeshStandardMaterial({ color: '#d5d8da', metalness: 1, roughness: .25, envMap }), part = (g, mat, x, y, z) => { const p = new THREE.Mesh(g, mat); p.position.set(x, y, z); p.castShadow = p.receiveShadow = true; holder.add(p); return p; };
  holder.position.set(...CUP); group.add(holder);
  part(new THREE.LatheGeometry([[0, 0], [.036, 0], [.0385, .004], [.041, .058], [.0375, .058], [.035, .006], [0, .006]].map(p => new THREE.Vector2(...p)), 40), dark, 0, 0, 0);
  part(new THREE.TorusGeometry(.0395, .003, 8, 40).rotateX(Math.PI / 2), chrome, 0, .058, 0); part(new THREE.BoxGeometry(.036, .03, .12), dark, 0, .03, -.095);
  const beer = part(canGeometry(0), canMaterial, 0, .0672, 0); beer.rotation.y = -.35;
  return { group, wheel, wheels, holder, beer, paint(color) { m.geometry.dispose(); m.geometry = cartGeometry(3, color, true); } };
}
/** Somebody else's: their color, and them in it. */
export function playerCart(envMap, color) {
  const arms = {}, seats = {}, group = new THREE.Group(), body = new THREE.Group(), paint = physical({ envMap, envMapIntensity: .8, vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .25 }), dark = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: .6 }), tire = new THREE.CylinderGeometry(.22, .22, .17, 20).rotateZ(Math.PI / 2), shapes = [cartGeometry(1, color, false, arms, seats), seats.people, tire];
  const mesh = g => { const m = new THREE.Mesh(g, paint); m.castShadow = m.receiveShadow = true; body.add(m); return m; }; mesh(shapes[0]); mesh(shapes[1]); group.add(body);
  const hands = [arms.left, arms.right].map(({ calm, rude, at }) => { const c = mesh(calm), r = mesh(rude); r.position.set(...at); r.rotation.order = 'YXZ'; r.visible = false; shapes.push(calm, rude); return { calm: c, rude: r }; });
  const wheels = [[-.5, -.8], [.5, -.8], [-.5, .74], [.5, .74]].map(([x, z]) => { const w = new THREE.Mesh(tire, dark); w.position.set(x, .22, z); w.rotation.order = 'YXZ'; w.castShadow = true; group.add(w); return w; });
  return { group, dispose() { for (const g of shapes) g.dispose(); paint.dispose(); dark.dispose(); },
    /** bird: their finger is up, and toward is the way to you from where they sit, 0 ahead, positive to the left. */
    pose(speed, turn, bird, toward, dt) { wheels.forEach((w, i) => { w.rotation.x -= speed / .22 * dt; if (i < 2) w.rotation.y += (Math.max(-.5, Math.min(.5, 6 * turn)) - w.rotation.y) * Math.min(1, 8 * dt); }); hands.forEach(({ calm, rude }, i) => { const on = bird && i === (toward > 0 ? 0 : 1); rude.visible = on; calm.visible = !on; rude.rotation.y = toward; }); } };
}

export function makeCarts(scene, envMap, avoid, x, z) {
  const COLORS = ['#f2f1ec', '#ecebe6', '#f6f5f1', '#e9e9e6', '#f0eee8', '#f4f4f2', '#e6e6e2', '#efefec'].slice(0, LITE ? 5 : 8) /* white is nobody; a color is a person */, LIGHTS = ['#ff2a18', '#22ff48', '#2a62ff', '#ffae20', '#ff36c0'];
  const { route, nodes, at: place } = makeRoutes(avoid), pick = a => a[Math.floor(Math.random() * a.length)];
  const paint = physical({ envMap, envMapIntensity: .8, vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .25 }), rubber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
  const wheel = new Merge().add(new THREE.CylinderGeometry(.22, .22, .17, 20), '#1a1918', 0, 0, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(.12, .12, .18, 6), '#c8cbcd', 0, 0, 0, 0, 0, Math.PI / 2).done();
  const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = c.getContext('2d'), im = g2.createImageData(128, 128); for (let y = 0, i = 0; y < 128; y++) for (let q = 0; q < 128; q++, i += 4) { const d = 1 - y / 127, w = Math.abs(q - 63.5) / 64 / (.25 + .75 * d), v = 255 * Math.max(0, 1 - w * w) * Math.min(1, d * 6) * (1 - d) ** 1.3; im.data[i] = v; im.data[i + 1] = v * .9; im.data[i + 2] = v * .7; im.data[i + 3] = 255; } g2.putImageData(im, 0, 0);
  const beam = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, color: '#5a5a5a' }), lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.2) }), tailM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .1, .05) });
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const d = dot.getContext('2d'), r = d.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#fff8'); r.addColorStop(1, '#fff0'); d.fillStyle = r; d.fillRect(0, 0, 32, 32); }
  const glow = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: .16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const bulbs = new THREE.BufferGeometry(); { const p = [], k = [], C = new THREE.Color(); for (let i = 0; i < 44; i++) { const f = i / 44 * 4, s = Math.floor(f), t = f - s, [a, b] = [[-1 + 2 * t, -1], [1, -1 + 2 * t], [1 - 2 * t, 1], [-1, 1 - 2 * t]][s]; p.push(a * .63, 1.85 - .03 * (i % 2), .06 + b * .82); k.push(...C.set(LIGHTS[i % 5])); } bulbs.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bulbs.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); }
  const lampG = new THREE.CircleGeometry(.075, 16).rotateY(Math.PI), tailG = new THREE.PlaneGeometry(.14, .06), poolG = new THREE.PlaneGeometry(6, 11).rotateX(-Math.PI / 2).translate(0, 0, -6.6);
  const starts = [...nodes].map(i => place(i)).filter(p => Math.hypot(p[0] - x, p[1] - z) > 25);

  const list = COLORS.map((color, i) => {
    const group = new THREE.Group(), body = new THREE.Group(), shapes = {}, seats = {}, m = new THREE.Mesh(cartGeometry(i, color, false, shapes, seats), paint), people = new THREE.Mesh(seats.people, paint); people.castShadow = people.receiveShadow = true; body.add(people); m.castShadow = m.receiveShadow = true; body.add(m, new THREE.Points(bulbs, glow)); group.add(body); group.rotation.order = 'YXZ';
    for (const s of [-1, 1]) { const l = new THREE.Mesh(lampG, lampM), r = new THREE.Mesh(tailG, tailM); l.position.set(s * .4, .62, -1.19); r.position.set(s * .44, .6, 1.095); body.add(l, r); }
    const arms = Object.values(shapes).map(({ calm, rude, at }) => { const a = new THREE.Mesh(calm, paint), b = new THREE.Mesh(rude, paint); a.castShadow = b.castShadow = true; b.position.set(...at); b.rotation.order = 'YXZ'; b.visible = false; body.add(a, b); return { calm: a, rude: b }; });
    const pool = new THREE.Mesh(poolG, beam); pool.position.y = .016; group.add(pool);
    const wheels = [[-.5, -.8], [.5, -.8], [-.5, .74], [.5, .74]].map(([a, b]) => { const w = new THREE.Mesh(wheel, rubber); w.position.set(a, .22, b); w.rotation.order = 'YXZ'; w.castShadow = true; group.add(w); return w; });
    scene.add(group); const close = starts.filter(p => Math.hypot(p[0] - x, p[1] - z) < 110), p = pick(i < 4 && close.length ? close : starts);
    return { group, body, wheels, x: p[0], z: p[1], end: p, path: null, s: 0, speed: 5, heading: Math.random() * 6.28, side: 0, lean: 0, seed: i * 2.1, top: TOP * (.8 + .3 * Math.random()), near: 9, passed: false, arms, people, pool, seats: seats.list, sheet: [m], crash: null, dazed: 0, sooty: 0, rude: 0, told: false, hand: 0 };
  });
  const wrecks = makeWrecks(scene, envMap, paint);
  function plan(k, x, z) { // half the time, somewhere near you; whichever way needs the least turning round
    let best; for (let n = 0; n < 2; n++) {
      const near = nodes.map(place).filter(p => Math.hypot(p[0] - x, p[1] - z) < 60), p = pick(Math.random() < .55 && near.length ? near : starts); if (Math.hypot(p[0] - k.end[0], p[1] - k.end[1]) < 30) continue;
      const r = route(k.end, p); if (r.length < 12) continue; const h = Math.atan2(r[0][0] - r[6][0], r[0][1] - r[6][1]), off = Math.abs(Math.atan2(Math.sin(h - k.heading), Math.cos(h - k.heading))); if (!best || off < best.off) best = { r, off, h };
    }
    if (!best) return; const r = best.r; k.path = r; k.end = r.at(-1); k.s = 0; if (!k.going) { k.heading = best.h; k.going = k.fresh = true; }
    k.limit = r.map((_, i) => { const a = r[Math.max(0, i - 3)], b = r[i], c = r[Math.min(r.length - 1, i + 3)], t = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]), bend = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / 3; return i < 3 || i > r.length - 4 ? 6 : Math.min(k.top, Math.sqrt(7 / Math.max(.01, bend))); });
    for (let i = r.length - 2; i >= 0; i--) k.limit[i] = Math.min(k.limit[i], Math.sqrt(k.limit[i + 1] ** 2 + 2 * 6)); // brake in time
  }
  /** you: { x, z, vx, vz, speed, cart, solid (things bounce off you), safe, aboard (the cart you are sitting on the back of) }.
   *  Returns { hit: cart or null, force (how fast you met), wreck, fire, drag (you are pushing a wreck), dodged, rude (somebody just flipped you off) }. */
  function update(you, t, dt, plow) {
    const news = { hit: null, force: 0, wreck: false, fire: false, drag: false, dodged: 0, rude: false }; let planned = false;
    wrecks.update(list, dt);
    for (const k of list) {
      if (k.off) continue;
      if (k.crash) { const { over, drag } = wrecks.step(k, dt, you); news.drag ||= drag; if (over) { k.path = null; k.end = [k.x, k.z]; k.speed = 0; k.side = 0; k.dazed = 3; k.passed = true; } continue; }
      k.dazed -= dt; let turn = 0, step = 0; if (puppets && !k.at) continue;
      if (!puppets && (!k.path || k.s >= k.path.length - 1.01)) { if (planned) continue; planned = true; plan(k, you.x, you.z); if (!k.path || k.s) continue; }
      const fx = -Math.sin(k.heading), fz = -Math.cos(k.heading);
      const a = you.x - k.x, b = you.z - k.z, d = Math.hypot(a, b), ahead = a * fx + b * fz, right = a * -fz + b * fx;
      const mine = k === you.aboard;
      if (puppets) { // the host is driving; this one follows where it was last heard of
        const p = k.at; p.age += dt; const go = p.speed * Math.min(.35, p.age), near = Math.min(1, (k.dazed > 0 ? 2 : 10) * dt), to = Math.atan2(Math.sin(p.heading - k.heading), Math.cos(p.heading - k.heading)); k.x += (p.x - Math.sin(p.heading) * go - k.x) * near; k.z += (p.z - Math.cos(p.heading) * go - k.z) * near; k.heading += step = to * near; turn = 4 * to; k.speed = p.speed; k.path ??= [];
      } else {
      let want = k.limit[Math.floor(k.s)];
      for (const o of list) if (o !== k && !o.off) { const a = o.x - k.x, b = o.z - k.z, d = Math.hypot(a, b); if (o.crash) { if (d < 7.5 && (a * fx + b * fz) / d > .5) want = 0; } else if (d < 5 && (a * fx + b * fz) / d > .6) { if (-Math.sin(o.heading) * fx - Math.cos(o.heading) * fz > .3) want = Math.min(want, Math.max(2, o.speed - 1)); else if (o.seed < k.seed) want = Math.min(want, 3); } }
      if (you.safe && !mine && ahead > 0 && ahead < 9 && Math.abs(right) < 2) want = Math.min(want, 4);
      let past = 0; if (you.truck) { const a = you.truck.x - k.x, b = you.truck.z - k.z, on = a * fx + b * fz, off = a * -fz + b * fx; if (on > -4 && on < 16 && Math.abs(off) < 3.6) { past = off > 0 ? -2.6 : 2.6; want = Math.min(want, on < 0 ? 9 : 3.6); } } // squeeze by the pickup
      k.speed += Math.max(-9 * dt, Math.min(4 * dt, want - k.speed)); k.s = Math.min(k.path.length - 1, k.s + k.speed * dt);
      const i = Math.min(k.path.length - 2, Math.floor(k.s)), f = k.s - i, p = k.path[i], q = k.path[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l;
      let side = .55 + .4 * Math.sin(t * .9 + k.seed); if (you.safe && !mine && ahead > -1 && ahead < 11 && Math.abs(right) < 2.4) side += right > 0 ? -2.1 : 2.1; side += past; // keep right, more or less
      const cx = p[0] + (q[0] - p[0]) * f, cz = p[1] + (q[1] - p[1]) * f; k.side += (side - k.side) * Math.min(1, 2.5 * dt); while (Math.abs(k.side) > .1 && blocked(cx + nx * k.side, cz + nz * k.side, .85)) k.side *= .8;
      const ex = cx + nx * k.side - k.x, ez = cz + nz * k.side - k.z, near = k.fresh ? 1 : Math.min(1, (k.dazed > 0 ? 1.5 : 9) * dt); k.x += ex * near; k.z += ez * near; k.fresh = false; // eased, so changing routes never jumps
      const e = k.path[Math.min(k.path.length - 1, i + 4)], to = Math.atan2(k.x - e[0] - nx * k.side, k.z - e[1] - nz * k.side); turn = Math.atan2(Math.sin(to - k.heading), Math.cos(to - k.heading)); step = turn * Math.min(1, 5 * dt); k.heading += step;
      }
      k.lean += (Math.max(-.13, Math.min(.13, -step / dt * k.speed * .014)) - k.lean) * Math.min(1, 6 * dt);
      k.group.position.set(k.x, you.trip ? you.trip * (1.2 + Math.sin(t * 1.1 + k.seed)) : 0, k.z); k.group.rotation.y = k.heading; k.body.rotation.z = k.lean + .008 * Math.sin(t * 23 + k.seed) + .3 * (you.trip || 0) * Math.sin(t * .9 + k.seed); k.body.position.y = .008 * Math.sin(t * 31 + k.seed);
      k.wheels.forEach((w, n) => { w.rotation.x -= k.speed / .22 * dt; if (n < 2) w.rotation.y = Math.max(-.5, Math.min(.5, turn)); });
      if (d > 8) k.told = false; else if (d < 3.4 && !k.told && !mine && !you.safe && Math.abs(you.speed) > 1) { k.told = news.rude = true; k.rude = 2.8; k.hand = right > 0 ? 1 : 0; } // too close: once each time you pass
      k.rude -= dt; k.arms.forEach(({ calm, rude }, n) => {
        const up = n === k.hand && k.rude > 0; rude.visible = up; calm.visible = !up && d < 80; if (!up) return;
        rude.rotation.set(-1.3 * (1 - THREE.MathUtils.smoothstep(2.8 - k.rude, 0, .25) * THREE.MathUtils.smoothstep(k.rude, 0, .25)) + .06 * Math.sin(t * 14), Math.atan2(-right, ahead), 0); // it follows you as you go
      });
      if (d < 26) plow(k.x, k.z, fx, fz, k.speed, d);
      const push = !mine && Math.abs(ahead) < (you.cart ? 1.9 : 1.35) && Math.abs(right) < (you.cart ? 1.05 : .85);
      if (push && !you.safe) { news.hit = k; k.passed = true; const vx = fx * k.speed, vz = fz * k.speed, px = you.vx - vx, pz = you.vz - vz; news.force = Math.hypot(px, pz);
        if (you.cart && news.force > 3.5 && k.dazed <= 0) { news.wreck = true; news.fire = news.force > HARD; wrecks.begin(k, [px, pz], news.force, [vx, vz]); api.tell?.({ k: 'crash', i: list.indexOf(k), push: [px, pz], force: news.force, from: [vx, vz], at: [k.x, k.z, k.heading] }); continue; } k.speed *= .5; }
      if (d < k.near) k.near = d; else if (d > 5) { if (k.near < 2.6 && !k.passed && !you.safe) news.dodged++; k.near = 9; k.passed = false; }
    }
    return news;
  }
  let puppets = false; const ok = v => Number.isFinite(v) && Math.abs(v) < 2000;
  const api = { list, update, splash: wrecks.splash, routes: { route, nodes, at: place }, tell: null, // tell: hears about every crash, so other people can have it too
    /** Something bigger than a cart hit it. */
    shove(k, push, force, from) { wrecks.begin(k, push, force, from); api.tell?.({ k: 'crash', i: list.indexOf(k), push, force, from, at: [k.x, k.z, k.heading] }); },
    /** Everybody has the same number of carts. */
    trim(n) { list.forEach((k, i) => { k.off = i >= n; k.group.visible = !k.off; }); },
    states: () => list.filter(k => !k.off).map(k => [Math.round(k.x * 100) / 100, Math.round(k.z * 100) / 100, Math.round(k.heading * 100) / 100, Math.round(k.speed * 10) / 10, k.crash ? 1 : 0]),
    /** Go where the host says, or with null, drive yourselves again. */
    follow(all) {
      puppets = !!all; if (!all) { for (const k of list) { k.off = false; k.group.visible = true; k.at = null; k.path = null; k.end = [k.x, k.z]; } return; }
      all.slice(0, list.length).forEach((s, i) => { const k = list[i]; if (!Array.isArray(s) || !s.slice(0, 4).every(ok)) return; if (s[4] && !k.crash) return; const first = !k.at; k.at = { x: s[0], z: s[1], heading: s[2], speed: s[3], age: 0 }; if (!k.crash && (first || Math.hypot(k.x - s[0], k.z - s[1]) > 25)) { k.x = s[0]; k.z = s[1]; k.heading = s[2]; } });
    },
    /** Somebody else hit one. */
    play(e) { const k = list[e.i], two = v => Array.isArray(v) && v.slice(0, 2).every(ok); if (!k || k.off || k.crash || !two(e.push) || !two(e.from) || !two(e.at) || !ok(e.at[2]) || !ok(e.force)) return; [k.x, k.z, k.heading] = e.at; k.group.position.set(k.x, 0, k.z); k.group.rotation.set(0, k.heading, 0); wrecks.begin(k, e.push, Math.min(40, Math.abs(e.force)), e.from); } };
  return api;
}
