// Golf carts coming apart, for real: a cart is eight heavy corners held by stiff rods, and a person is thirteen joints held by loose ones.
// Everything falls, slides, hits walls and settles by itself (Verlet steps, 120 a second). Hit one hard enough and it burns.
import * as THREE from 'three';
import { blocked, roof } from './airport.js';
import { ball, COAT, limb, Merge, SKIN, soft } from './carts.js';
import { LITE, physical } from './quality.js';
import { chest, head as face } from './shapes.js';

const PUFFS = { 3: [.5, .38, .24, .34], 4: [.62, .6, .58, .3], 5: [6, 3, .7, 1], 6: [.85, .09, .12, .75], 7: [.62, .82, .95, .7] }; // dust, tire smoke, sparks, retardant, water: color and how thick
const H = 1 / 120, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), rand = (a, b) => a + Math.random() * (b - a);
export const HARD = 9.5; // metres per second between you: enough for a fire

/** points: { p, q (where it was a step ago), r (radius), w (1 / weight) }. rods: [a, b, length, kind]: 0 exact, 1 no shorter than. high: they started on a roof, so roofs count as ground. */
export function simulate(points, rods, rounds, slide, high = false) {
  for (const o of points) {
    const { p, q } = o, vx = (p.x - q.x) * .9995, vy = (p.y - q.y) * .9995 - 9.8 * H * H, vz = (p.z - q.z) * .9995; q.copy(p); p.x += vx; p.y += vy; p.z += vz;
    let wall = blocked(p.x, p.z, o.r); if (high) { const h = wall ? roof(p.x, p.z) : 0; o.floor = h && q.y > h - .6 ? h : 0; wall &&= !o.floor && q.y < 3.6; }
    if (wall) { p.x = q.x; p.z = q.z; q.x += .3 * vx; q.z += .3 * vz; } // off the wall
  }
  for (let n = 0; n < rounds; n++) {
    for (const [a, b, l, least] of rods) { const A = points[a], B = points[b], x = B.p.x - A.p.x, y = B.p.y - A.p.y, z = B.p.z - A.p.z, d = Math.hypot(x, y, z) || 1e-6; if (least && d >= l) continue; const k = (d - l) / d / (A.w + B.w); A.p.x += x * k * A.w; A.p.y += y * k * A.w; A.p.z += z * k * A.w; B.p.x -= x * k * B.w; B.p.y -= y * k * B.w; B.p.z -= z * k * B.w; }
    for (const o of points) { const y = o.r + (o.floor || 0); if (o.p.y < y) { o.p.y = y; o.low = true; } }
  }
  if (high) for (const { p, q } of points) q.y = Math.max(q.y, p.y - 4.2 * H); // being lifted onto a roof must not throw them
  for (const o of points) if (o.low) { o.low = false; const { p, q } = o, vy = p.y - q.y; if (vy < 0) q.y = p.y + (vy < -.012 ? .28 * vy : 0); q.x += (p.x - q.x) * slide; q.z += (p.z - q.z) * slide; } // a bounce, and scraping to a stop
}

const BOX = []; for (const y of [0, 1.92]) for (const z of [-1.15, 1.1]) for (const x of [-.58, .58]) BOX.push([x, y, z]);
const CART_RODS = []; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) CART_RODS.push([a, b, Math.hypot(...BOX[a].map((v, i) => v - BOX[b][i])), 0]);
// The joints, sitting in the cart: x is out from the middle of the seat.
const HEAD = 0, SL = 1, SR = 2, HL = 3, HR = 4, EL = 5, ER = 6, WL = 7, WR = 8, KL = 9, KR = 10, FL = 11, FR = 12;
const SEAT = [[0, .74, 0], [-.21, .5, 0], [.21, .5, 0], [-.1, .08, 0], [.1, .08, 0], [-.29, .3, -.12], [.29, .3, -.12], [-.28, .5, -.32], [.16, .32, -.4], [-.12, .1, -.42], [.12, .1, -.42], [-.12, -.3, -.5], [.12, -.3, -.5]];
/** And standing up, feet on the ground, facing -z. */
export const FEET = [[0, 1.68, 0], [-.21, 1.43, 0], [.21, 1.43, 0], [-.1, .93, 0], [.1, .93, 0], [-.27, 1.18, .02], [.27, 1.18, .02], [-.25, .94, -.09], [.25, .94, -.09], [-.12, .51, -.03], [.12, .51, -.03], [-.13, .12, .02], [.13, .12, .02]];
const between = (a, b, at) => Math.hypot(...at[a].map((v, i) => v - at[b][i]));
const bones = at => [[HEAD, SL], [HEAD, SR], [HEAD, HL], [HEAD, HR], [SL, SR], [HL, HR], [SL, HL], [SR, HR], [SL, HR], [SR, HL], [SL, EL], [SR, ER], [EL, WL], [ER, WR], [HL, KL], [HR, KR], [KL, FL], [KR, FR]].map(([a, b]) => [a, b, between(a, b, at), 0])
  .concat([[HEAD, WL, .2], [HEAD, WR, .2], [SL, WL, .24], [SR, WR, .24], [HL, FL, .3], [HR, FR, .3], [KL, KR, .17], [FL, FR, .17], [SL, KL, .3], [SR, KR, .3], [HEAD, KL, .4], [HEAD, KR, .4], [EL, HR, .24], [ER, HL, .24]].map(e => [...e, 1])); // joints only fold so far
const LIMBS = [[SL, EL, .058, 0], [SR, ER, .058, 0], [EL, WL, .05, 1], [ER, WR, .05, 1], [HL, KL, .078, 2], [HR, KR, .078, 2], [KL, FL, .062, 3], [KR, FR, .062, 3]]; // from, to, thickness, and what is on the end

const shapes = new Map();
function parts({ big = false, coat = COAT(big), legs = big ? '#8a7a5c' : '#3a4a66', skin = SKIN }, at) {
  const key = [big, coat, legs, skin, at === SEAT].join(); if (shapes.has(key)) return shapes.get(key); const fat = big ? 1.25 : 1, t = new Merge(), h = new Merge();
  t.add(chest, coat, 0, -.2, 0, 0, 0, 0, .2 * fat, .34, .165 * fat).add(ball, legs, 0, -.42, 0, 0, 0, 0, .17, .11, .14); if (big) t.add(new THREE.TorusGeometry(.235, .028, 8, 24), '#17120f', 0, -.33, 0, Math.PI / 2, 0, 0, 1, .85, 1).add(soft(.08, .07, .03, .008), '#d9b440', 0, -.33, -.21); else t.add(new THREE.TorusGeometry(.1, .045, 8, 18), '#d8c9a8', 0, .06, 0, Math.PI / 2);
  face(h, { skin, big, coat }, 0, 0, -.02);
  const out = { torso: t.done(), head: h.done(), limbs: LIMBS.map(([a, b, r, end]) => { const m = new Merge(), l = between(a, b, at); limb(m, [0, 0, 0], [0, -l, 0], r, end < 2 ? coat : legs); if (end === 1) m.add(ball, skin, 0, -l - .03, 0, 0, 0, 0, .048); if (end === 3) m.add(soft(.11, .1, .26, .03), '#1a1512', 0, -l - .06, -.06); return m.done(); }) };
  shapes.set(key, out); return out;
}

const X = V(), Y = V(), Z = V(), a = V(), b = V(), right = V(), up = V(), mid = V(), dir = V(), basis = new THREE.Matrix4();
const pose = (m, at, x, y) => { Z.crossVectors(x, y).normalize(); X.crossVectors(y, Z).normalize(); m.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y.copy(y).normalize(), Z)); m.position.copy(at); };
/** A loose person. look: { big, coat, legs, skin }; at: where the joints start, SEAT or FEET. */
export function makeDoll(scene, material, look, at) {
  const shape = parts(look, at), rods = bones(at), group = new THREE.Group(), mesh = g => { const m = new THREE.Mesh(g, material); m.castShadow = true; m.frustumCulled = false; group.add(m); return m; }; group.visible = false; scene.add(group);
  const torso = mesh(shape.torso), head = mesh(shape.head), limbs = shape.limbs.map(mesh), points = at.map((_, i) => ({ p: V(), q: V(), r: i === HEAD ? .12 : i < 5 ? .13 : .06, w: i === HEAD ? .8 : i < 5 ? .5 : 1.4 })), P = points.map(o => o.p);
  return { group, points, head, torso,
    draw() { right.copy(P[SR]).sub(P[SL]).add(P[HR]).sub(P[HL]); mid.copy(P[SL]).add(P[SR]).multiplyScalar(.5); up.copy(P[HL]).add(P[HR]).multiplyScalar(-.5).add(mid); pose(torso, mid, right, up); a.copy(P[HEAD]).sub(mid); pose(head, P[HEAD], right, a); LIMBS.forEach(([i, j], n) => { dir.copy(P[i]).sub(P[j]); pose(limbs[n], P[i], right, dir); }); },
    /** Let go of at this speed, spinning about the hips. put(x, y, z, out): from their own space to the world. */
    launch(put, vx, vy, vz, spin) { at.forEach(([x, y, z], i) => { const o = points[i]; put(x, y, z, o.p); o.p.y = Math.max(o.r, o.p.y); a.set(x, y - at[HL][1] - .2, z); b.set(...spin).cross(a); o.q.set(o.p.x - (vx + b.x) * H, o.p.y - (vy + b.y) * H, o.p.z - (vz + b.z) * H); }); group.visible = true; },
    step(high) { simulate(points, rods, 7, .05, high); },
    get fast() { let v = 0; for (const o of points) v = Math.max(v, o.p.distanceTo(o.q) / H); return v; },
    /** Back up: where every joint should end, then how far along, 0 to 1. */
    aim(put) { this.home = at.map(([x, y, z]) => { const o = V(); put(x, y, z, o); return o; }); for (const o of points) o.q.copy(o.p); },
    rise(s, hop) { const e = s * s * (3 - 2 * s); points.forEach((o, i) => { o.p.lerpVectors(o.q, this.home[i], e); o.p.y += hop * Math.sin(Math.PI * s); }); this.draw(); } };
}

/** Puts a cart where its corners say it is. */
function fit(group, points) {
  a.set(0, 0, 0); X.set(0, 0, 0); up.set(0, 0, 0); points.forEach(({ p }, i) => { X.addScaledVector(p, BOX[i][0] > 0 ? 1 : -1); up.addScaledVector(p, BOX[i][1] ? 1 : -1); a.addScaledVector(p, .125); }); right.copy(X); pose(group, a, right, up);
  group.position.addScaledVector(Y.set(0, 1, 0).applyQuaternion(group.quaternion), -.96).addScaledVector(Z.set(0, 0, 1).applyQuaternion(group.quaternion), .025);
}

/** An open hand, fingers spread along +y. side: -1 left, 1 right. */
function openHand(material, side) {
  const g = new THREE.Group(), bone = (x, y, z, r, l, turn, bend = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10).translate(0, l / 2, 0), material); m.position.set(x, y, z); m.rotation.set(bend, 0, turn); m.castShadow = true; g.add(m); return m; };
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), material); palm.scale.set(.046, .056, .02); palm.position.y = .05; g.add(palm); bone(0, -.03, 0, .027, .05, 0);
  [[-.031, .05, .26], [-.011, .058, .08], [.011, .056, -.08], [.031, .044, -.27]].forEach(([x, l, turn]) => { const f = bone(-side * x, .088, 0, .0105, l * .62, side * -turn, -.12), tip = new THREE.Mesh(new THREE.CapsuleGeometry(.0095, l * .5, 4, 10).translate(0, l * .25, 0), material); tip.position.y = l * .62; tip.rotation.x = -.35; f.add(tip); });
  bone(-side * .036, .03, -.004, .013, .05, side * .85, -.25); return g;
}
/** You, going off a roof: your cart on its own, and you on your own, with the camera in your head. */
export function makeFall(scene, material) {
  const points = BOX.map(([, y]) => ({ p: V(), q: V(), r: .03, w: y ? 1.5 : .55 })); let doll = null, left = 0, still = null, hands = null;
  const reach = (t, k) => [[EL, WL, -1], [ER, WR, 1]].forEach(([e, w, side]) => { // grabbing at the air, where you can see it
    for (const [i, x, y, z] of [[w, .2 + .1 * Math.sin(t * 13 + side), -.13 + .13 * Math.sin(t * 17 + 2 * side), -.44], [e, .3, -.3, -.22]]) { const o = doll.points[i]; a.set(side * x, y, z).applyQuaternion(doll.head.quaternion).add(doll.points[HEAD].p).sub(o.p).multiplyScalar(k); o.p.add(a); o.q.add(a); } });
  return { on: false, t: 0, hit: 0, seen: false, get hips() { return doll.points[HL].p; }, // seen: from outside, so you have a head
    /** group: your cart. Going this fast, over the nose. */
    begin(group, heading, speed) {
      doll ??= makeDoll(scene, material, { coat: '#8f1d20', legs: '#2d57a4' }, SEAT); hands ??= [-1, 1].map(side => { const h = openHand(new THREE.MeshStandardMaterial({ color: '#c98d6c', roughness: .6 }), side); doll.group.add(h); return h; }); doll.head.visible = doll.torso.visible = !!this.seen; Object.assign(this, { on: true, t: 0, hit: 0 }); left = 0; group.updateMatrixWorld(true);
      const fx = -Math.sin(heading), fz = -Math.cos(heading), v = Math.max(3.5, speed), side = rand(-.7, .7); still = group.quaternion.clone();
      BOX.forEach(([x, y, z], i) => { const o = points[i]; o.p.set(x, y, z).applyMatrix4(group.matrixWorld); o.floor = 0; a.copy(o.p).sub(group.position); a.y -= .8; b.set(fz * 1.9 + fx * side, side * .5, -fx * 1.9 + fz * side).cross(a); o.q.set(o.p.x - (fx * v + b.x) * H, o.p.y - (.4 + b.y) * H, o.p.z - (fz * v + b.z) * H); });
      doll.launch((x, y, z, out) => out.set(x - .27, .78 + y, .22 + z).applyMatrix4(group.matrixWorld), fx * (v + 2.4), 2, fz * (v + 2.4), [fz * 2.3, side, -fx * 2.3]); doll.draw();
    },
    /** Moves it on. True the moment your face meets the ground. */
    step(group, dt) {
      this.t += dt; left = Math.min(.1, left + dt); while (left >= H) { left -= H; simulate(points, CART_RODS, 8, .09, true); reach(this.t, this.hit ? .03 : .16); doll.step(true); } fit(group, points); doll.draw(); hands.forEach((h, i) => { const w = doll.points[i ? WR : WL].p; dir.copy(w).sub(doll.points[i ? ER : EL].p); pose(h, w, right, dir); });
      if (this.hit) { this.hit += dt; return false; } const { p } = doll.points[HEAD], top = this.t > 1.2 ? roof(p.x, p.z) : 0; if (p.y < .45 || (top && p.y > top - .3 && p.y < top + .45) /* somebody else's roof */ || this.t > 5) { this.hit = 1e-6; return true; } return false;
    },
    eye(camera, gentle) { // gentle: no tumbling, for people who asked for less motion
      const k = this.hit ? Math.exp(-7 * this.hit) * Math.sin(48 * this.hit) : 0; camera.quaternion.copy(gentle ? still : doll.head.quaternion); if (!gentle) camera.rotateZ(.3 * k).rotateX(.22 * k);
      camera.position.set(0, .03, -.09).applyQuaternion(camera.quaternion).add(doll.points[HEAD].p); camera.position.y = Math.max(.1, camera.position.y + .1 * k);
    },
    end() { this.on = false; if (doll) doll.group.visible = false; } };
}

/** You, coming off whatever you were on, any way up. The same body as the one that falls off roofs. */
export function makeSpill(scene, material, colors = { coat: '#8f1d20', legs: '#2d57a4' }) {
  let doll = null, left = 0; const S = { on: false, t: 0, seen: true, still: 0, get hips() { return doll.points[HL].p; },
    /** From x, y, z facing heading, at this speed. sitting: out of a cart. */
    begin(x, y, z, heading, vx, vy, vz, sitting) {
      doll ??= makeDoll(scene, material, colors, FEET); const c = Math.cos(heading), s = Math.sin(heading); Object.assign(S, { on: true, t: 0, still: 0 }); left = 0; doll.head.visible = doll.torso.visible = S.seen;
      doll.launch((a, b, d, out) => out.set(x + a * c + d * s, y + b + (sitting ? .1 : .15), z - a * s + d * c), vx, vy, vz, [vz * .55 + rand(-1, 1), rand(-2, 2), -vx * .55 + rand(-1, 1)]); doll.draw();
    },
    step(dt) { S.t += dt; left = Math.min(.1, left + dt); while (left >= H) { left -= H; doll.step(); } doll.head.visible = doll.torso.visible = S.seen; doll.draw(); S.still = doll.fast < .7 ? S.still + dt : 0; },
    eye(camera) { camera.quaternion.copy(doll.head.quaternion); camera.position.set(0, .03, -.09).applyQuaternion(camera.quaternion).add(doll.points[HEAD].p); camera.position.y = Math.max(.12, camera.position.y); },
    end() { S.on = false; if (doll) doll.group.visible = false; } };
  return S;
}

/** paint: what carts and people are made of. */
export function makeWrecks(scene, envMap, paint) {
  const sooty = paint.clone(); sooty.color.set('#40372f'); sooty.roughness = .95; sooty.clearcoat = 0;
  // Beer on the ground, going flat.
  const c = document.createElement('canvas'); c.width = c.height = 256; { const g = c.getContext('2d'), blob = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); for (let k = 0; k <= 40; k++) { const t = k / 40 * 6.2832, q = r * (1 + .16 * Math.sin(3 * t + x) + .1 * Math.sin(5 * t + y)); g.lineTo(x + q * Math.cos(t), y + q * Math.sin(t)); } g.fill(); };
    const spots = [[122, 130, 74], [186, 96, 32], [66, 74, 25], [178, 186, 28], [58, 178, 20], [222, 146, 11], [108, 30, 12], [118, 230, 13]]; for (const [x, y, r] of spots) blob(x, y, r + 5, 'rgba(240,214,150,.4)'); for (const [x, y, r] of spots) blob(x, y, r, 'rgba(120,58,2,.72)');
    for (let i = 0; i < 90; i++) { const [x, y, r] = spots[i % 5], t = Math.random() * 6.283, q = r * Math.random() ** .4; g.fillStyle = `rgba(255,250,232,${rand(.25, .7)})`; g.beginPath(); g.arc(x + q * Math.cos(t), y + q * Math.sin(t), rand(.7, 3.2), 0, 7); g.fill(); } }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const puddles = Array.from({ length: LITE ? 6 : 12 }, (_, i) => { const m = new THREE.Mesh(plane, physical({ map, envMap, transparent: true, depthWrite: false, roughness: .08, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.y = .018 + .001 * i; m.receiveShadow = true; m.visible = false; scene.add(m); return { m, age: 99, size: 1 }; }); let nextPuddle = 0;
  function spill(x, z, size) { const s = puddles[nextPuddle++ % puddles.length]; s.age = 0; s.size = size; s.m.position.x = x; s.m.position.z = z; s.m.rotation.y = Math.random() * 6.283; s.m.visible = true; }

  // Flames, smoke and flying beer: one cloud of dots. Flames add light, smoke covers, beer does a bit of both.
  const N = LITE ? 320 : 1100, at = new Float32Array(3 * N), color = new Float32Array(4 * N), size = new Float32Array(N), bits = Array.from({ length: N }, () => ({ life: 0 })), geometry = new THREE.BufferGeometry(); let nextBit = 0, burning = 0;
  for (const [k, v, n] of [['position', at, 3], ['tint', color, 4], ['size', size, 1]]) geometry.setAttribute(k, new THREE.BufferAttribute(v, n).setUsage(THREE.DynamicDrawUsage));
  const cloud = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms: { tall: { value: 700 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 tint; attribute float size; uniform float tall; varying vec4 c; void main() { c = tint; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = size * projectionMatrix[1][1] * tall * .5 / max(.3, -v.z); }',
    fragmentShader: 'varying vec4 c; void main() { float d = 1. - 2. * length(gl_PointCoord - .5); if (d <= 0.) discard; gl_FragColor = c * d * d * (3. - 2. * d); }' }));
  cloud.frustumCulled = false; cloud.renderOrder = 5; cloud.visible = false; scene.add(cloud); cloud.onBeforeRender = r => { cloud.material.uniforms.tall.value = r.getRenderTarget()?.height ?? r.domElement.height; };
  const glow = LITE ? null : new THREE.PointLight('#ff7a22', 0, 16, 1.6); if (glow) scene.add(glow);
  function puff(kind, x, y, z, vx, vy, vz, life, s) { const o = bits[nextBit++ % N]; Object.assign(o, { kind, x, y, z, vx, vy, vz, life, all: life, s }); }

  /** k: the cart. push: how fast you hit it, as [x, z] and as one number. from: how fast it was going, [x, z]. */
  function begin(k, push, force, from) {
    const w = k.wreck ??= { points: BOX.map(([, y]) => ({ p: V(), q: V(), r: .03, w: y ? 1.5 : .55 })), dolls: k.seats.map(s => ({ x: s.x, doll: makeDoll(scene, paint, s, SEAT) })) };
    Object.assign(w, { t: 0, still: 0, rise: -1, force, out: false, fire: force > HARD, poured: 0 }); k.crash = w; k.group.updateMatrixWorld(true);
    const l = Math.hypot(...push) || 1, nx = push[0] / l, nz = push[1] / l, kick = .55 * force; w.nx = nx; w.nz = nz;
    // Shoved along the way you were going, lifted, and set rolling the same way.
    const vx = from[0] + nx * kick, vz = from[1] + nz * kick, vy = Math.min(5.2, .34 * force), roll = Math.min(5.5, .42 * force), spin = rand(-1, 1) * .16 * force;
    BOX.forEach(([x, y, z], i) => { const o = w.points[i]; o.p.set(x, y, z).applyMatrix4(k.group.matrixWorld); o.p.y = Math.max(.03, o.p.y); a.set(o.p.x - k.x, o.p.y - .7, o.p.z - k.z); b.set(nz, 0, -nx).multiplyScalar(roll); b.y = spin; b.cross(a); o.q.copy(o.p); o.q.x -= (vx + b.x) * H; o.q.y -= (vy + b.y) * H; o.q.z -= (vz + b.z) * H; });
    k.body.rotation.z = k.body.position.y = 0; k.pool.visible = false; if (force > 5.5) eject(k, w); splash(k.x, k.z, force);
    if (w.fire) for (const m of k.sheet) m.material = sooty;
  }
  function splash(x, z, force) {
    const n = Math.round((LITE ? 3 : 6) * force); for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, v = rand(.5, 4.5); puff(2, x + .5 * Math.cos(t), rand(.6, 1.4), z + .5 * Math.sin(t), v * Math.cos(t), rand(1.5, 5), v * Math.sin(t), 1.4, rand(.05, .14)); }
    for (let i = 0; i < (force > 5.5 ? 3 : 1); i++) spill(x + rand(-1.3, 1.3), z + rand(-1.3, 1.3), rand(1.3, 2.1));
  }
  /** Everybody out. */
  function eject(k, w) {
    if (w.out) return; w.out = true; k.people.visible = false; for (const { calm, rude } of k.arms) calm.visible = rude.visible = false; k.rude = 0; k.group.updateMatrixWorld(true);
    const v = V(); for (const o of w.points) v.add(o.p).sub(o.q); v.divideScalar(8 * H);
    for (const d of w.dolls) {
      const go = Math.min(4, .3 * w.force), s = d.x < 0 ? -1 : 1, ex = Math.cos(k.heading) * s * 1.2 + w.nx * go, ez = -Math.sin(k.heading) * s * 1.2 + w.nz * go, ey = 1.6 + Math.min(3.2, .24 * w.force), t = [rand(-3, 3), rand(-2, 2), rand(-3, 3)];
      d.doll.launch((x, y, z, out) => out.set(d.x + x, .78 + y, .22 + z).applyMatrix4(k.group.matrixWorld), v.x + ex, Math.max(0, v.y) + ey, v.z + ez, t);
    }
  }
  function shoved(o, you) { // your own cart is in the way
    if (!you.solid || o.p.y > 1.9) return false; const x = o.p.x - you.x, z = o.p.z - you.z, d = Math.hypot(x, z), r = 1 + o.r; if (d >= r) return false; const s = (r - d) / (d || 1) * .5; o.p.x += x * s; o.p.z += z * s; return true;
  }
  const stand = (k, w) => { fit(k.group, w.points); k.x = k.group.position.x; k.z = k.group.position.z; };
  /** Moves one on. Returns { over: it is back on its wheels, drag: you are pushing it }. */
  function step(k, dt, you) {
    const w = k.crash, news = { over: false, drag: false }; w.t += dt;
    if (w.rise < 0) {
      w.left = Math.min(.1, (w.left ?? 0) + dt); let fast = 0;
      while (w.left >= H) { w.left -= H; simulate(w.points, CART_RODS, 8, .09); for (const o of w.points) if (shoved(o, you)) news.drag = true; if (w.out) for (const d of w.dolls) { d.doll.step(); for (const o of d.doll.points) shoved(o, you); } }
      for (const o of w.points) fast = Math.max(fast, o.p.distanceTo(o.q) / H); stand(k, w); for (const wheel of k.wheels) wheel.rotation.x -= k.speed / .22 * dt; k.speed *= Math.exp(-.7 * dt);
      if (!w.out && Y.set(0, 1, 0).applyQuaternion(k.group.quaternion).y < .72) eject(k, w); if (w.out) for (const d of w.dolls) d.doll.draw();
      if (w.out && w.poured < 2 && w.t > .7 + .8 * w.poured) { w.poured++; const d = w.dolls[w.poured % w.dolls.length].doll.points[WL].p; spill(d.x, d.z, rand(1, 1.8)); spill(k.x + rand(-1, 1), k.z + rand(-1, 1), rand(1.4, 2.2)); } // it keeps coming
      w.still = fast < .5 ? w.still + dt : 0; if (w.t > 12 || w.still > (w.fire ? 4.5 : w.out ? 2.4 : .3)) begin2(k, w);
    } else { // up they get, back in, and on their way
      w.rise += dt / 1.1; const s = Math.min(1, w.rise), e = s * s * (3 - 2 * s); k.group.position.lerpVectors(w.p0, w.p1, e); k.group.position.y += .5 * Math.sin(Math.PI * s); k.group.quaternion.slerpQuaternions(w.r0, w.r1, e);
      if (w.out) for (const d of w.dolls) d.doll.rise(s, .7);
      if (s >= 1) { for (const d of w.dolls) d.doll.group.visible = false; k.people.visible = k.pool.visible = true; k.group.rotation.set(0, k.heading, 0); k.x = w.p1.x; k.z = w.p1.z; k.group.position.set(k.x, 0, k.z); k.crash = null; k.sooty = w.fire ? 25 : 0; w.left = 0; news.over = true; }
    }
    if (w.fire && w.rise < .3) burn(k, w, dt); return news;
  }
  function begin2(k, w) {
    w.rise = 0; Z.set(0, 0, -1).applyQuaternion(k.group.quaternion); if (Math.hypot(Z.x, Z.z) > .3) k.heading = Math.atan2(-Z.x, -Z.z);
    let x = k.x, z = k.z; for (let i = 0; i < 300 && blocked(x, z, 1.3); i++) { const t = i * 2.4, r = .03 * i; x = k.x + r * Math.cos(t); z = k.z + r * Math.sin(t); }
    w.p0 = k.group.position.clone(); w.r0 = k.group.quaternion.clone(); w.p1 = V(x, 0, z); w.r1 = new THREE.Quaternion().setFromAxisAngle(UP, k.heading);
    for (const d of w.dolls) d.doll.aim((sx, sy, sz, out) => out.set(d.x + sx, .78 + sy, .22 + sz).applyQuaternion(w.r1).add(w.p1));
  }
  function burn(k, w, dt) {
    burning = 1; w.due = Math.min(6, (w.due ?? 0) + dt * (LITE ? 45 : 95)); a.set(0, .8, 0).applyQuaternion(k.group.quaternion).add(k.group.position); if (glow) glow.position.set(a.x, a.y + 1, a.z);
    while (w.due > 1) { w.due--; b.set(rand(-.5, .5), rand(.2, 1.3), rand(-.9, .9)).applyQuaternion(k.group.quaternion).add(k.group.position); puff(0, b.x, Math.max(.1, b.y), b.z, rand(-.3, .3), rand(1.2, 2.9), rand(-.3, .3), rand(.45, 1), rand(.5, 1.05)); if (Math.random() < .2) puff(1, b.x, b.y + 1, b.z, rand(-.3, .5), rand(1.2, 2), rand(-.3, .3), rand(1.8, 3.2), rand(.7, 1.2)); }
  }
  /** Once a frame: the fire, the beer, and the soot wearing off. */
  function update(list, dt) {
    let any = false; bits.forEach((o, i) => {
      if (o.life <= 0) { size[i] = 0; return; } o.life -= dt; const f = Math.max(0, o.life / o.all), j = 4 * i; any = true; if (o.kind === 2) { o.vy -= 9.8 * dt; if (o.y < .03) { o.life = 0; } } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; at[3 * i] = o.x; at[3 * i + 1] = o.y; at[3 * i + 2] = o.z;
      if (o.kind === 0) { size[i] = o.s * (.35 + .65 * f); color[j] = 1.5 * f; color[j + 1] = .62 * f * f; color[j + 2] = .1 * f ** 4; color[j + 3] = .25 * f; }
      else if (o.kind === 1) { const q = .5 * f * Math.min(1, 5 * (1 - f)); size[i] = o.s * (2.2 - 1.4 * f); color[j] = color[j + 1] = color[j + 2] = .035 * q; color[j + 3] = q; }
      else if (o.kind >= 3) { const c = PUFFS[o.kind], q = c[3] * f * Math.min(1, 6 * (1 - f)); if (o.kind === 7) o.vy -= 9.8 * dt; else if (o.kind === 6) { o.vy -= 9.8 * dt; if (o.y < .04 && o.vy < 0) o.life = 0; } else if (o.kind === 5) { o.vy -= 7 * dt; if (o.y < .02) o.vy *= -.4; } else { o.vx *= Math.exp(-1.6 * dt); o.vz *= Math.exp(-1.6 * dt); } size[i] = o.kind === 5 ? o.s : o.s * (2.4 - 1.5 * f); color[j] = c[0] * q; color[j + 1] = c[1] * q; color[j + 2] = c[2] * q; color[j + 3] = o.kind === 5 ? 0 : q; }
      else { size[i] = o.s; color[j] = .95; color[j + 1] = .72; color[j + 2] = .3; color[j + 3] = .85; }
    }); cloud.visible = any; if (any) for (const k of ['position', 'tint', 'size']) geometry.attributes[k].needsUpdate = true;
    if (glow) glow.intensity += ((burning ? 26 + 14 * Math.random() : 0) - glow.intensity) * Math.min(1, 10 * dt); burning = 0;
    for (const s of puddles) if (s.m.visible) { s.age += dt; const g = s.size * (1 - .75 * Math.exp(-3 * s.age)); s.m.scale.set(g, 1, g); s.m.material.opacity = Math.min(1, Math.max(0, (40 - s.age) / 12)); if (s.age > 40) s.m.visible = false; }
    for (const k of list) if (k.sooty > 0 && (k.sooty -= dt) <= 0 && !k.crash?.fire) for (const m of k.sheet) m.material = paint;
  }
  return { begin, step, update, splash, puff, /** Put one out. */ douse(k) { const w = k.crash; if (!w?.fire) return false; w.fire = false; return true; } };
}
