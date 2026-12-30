// One Pitts, one closed routine, up and down the middle of the riverbed: slow roll, half Cuban, inverted pass, hammerhead,
// loop, half Cuban, knife edge, hammerhead. Speed is traded for height, and smoke trails behind.
import * as THREE from 'three';

const R = 50, BASE = 16, FAST = 68, PI = Math.PI;
const ALONG = Math.atan(.113), MIDDLE = 175; // the way the riverbed runs, a little off the runway, and how far south the line is at midfield
const line = len => ({ len }), roll = (a, len) => ({ len, roll: a }), pull = a => ({ len: Math.abs(a) * R, pitch: a }), pivot = { time: 1.9, yaw: PI };
const cuban = [pull(1.25 * PI), line(30), roll(PI, 40), line(30), pull(PI / 4)]; // finishes 2.83 R further back, so the outbound passes are longer
const ROUTINE = [
  line(170), roll(2 * PI, 180), line(171.4), ...cuban,
  roll(PI, 40), line(340), pull(-PI / 2), line(30), roll(PI, 40), line(50), pivot, line(120), pull(PI / 2),
  line(260), pull(2 * PI), line(261.4), ...cuban,
  line(60), roll(PI / 2, 30), line(200), roll(-PI / 2, 30), line(60), pull(PI / 2), line(120), pivot, line(120), pull(PI / 2),
];

/** The whole routine as samples: { t, p, q, v, aileron }. Starts and ends in the same place. */
export function fly() {
  const p = new THREE.Vector3(260, BASE, MIDDLE + 260 * Math.tan(ALONG)), f = new THREE.Vector3(-Math.cos(ALONG), 0, -Math.sin(ALONG)), u = new THREE.Vector3(0, 1, 0), r = new THREE.Vector3(), m = new THREE.Matrix4(), out = []; let t = 0;
  const speed = () => Math.sqrt(Math.max(81, FAST * FAST - 28 * (p.y - BASE)));
  const save = a => { r.crossVectors(f, u); m.makeBasis(r, u, f.clone().negate()); out.push({ t, p: p.clone(), q: new THREE.Quaternion().setFromRotationMatrix(m), v: speed(), aileron: a }); };
  const turn = (axis, a) => { f.applyAxisAngle(axis, a); u.applyAxisAngle(axis, a); f.normalize(); u.addScaledVector(f, -u.dot(f)).normalize(); };
  save(0);
  for (const s of ROUTINE) {
    const n = s.time ? 40 : Math.max(1, Math.ceil(s.len)), d = s.time ? 0 : s.len / n;
    const step = k => { if (s.pitch) turn(r.crossVectors(f, u).clone(), s.pitch / n * k); if (s.roll) turn(f.clone(), s.roll / n * k); if (s.yaw) turn(u.clone(), s.yaw / n * k); };
    for (let i = 0; i < n; i++) { step(.5); const v = speed(); p.addScaledVector(f, d); step(.5); t += s.time ? s.time / n : d / v; save(s.roll ? Math.sign(s.roll) : 0); }
  }
  const gap = p.clone().sub(out[0].p); out.gap = gap.length(); for (const s of out) s.p.addScaledVector(gap, -s.t / t); // rounding only
  return out;
}

/** over(x, z): how high the ground or a roof is there. */
export function makePitts(scene, { group, ailerons }, over) {
  const path = fly(), total = path.at(-1).t, N = 460, EVERY = .022; scene.add(group);
  const find = t => { t = (t % total + total) % total; let a = 0, b = path.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (path[c].t <= t) a = c; else b = c; } return [path[a], path[b], (t - path[a].t) / (path[b].t - path[a].t || 1)]; };
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), age = new Float32Array(N); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const uniforms = { color: { value: new THREE.Color() }, px: { value: 500 } };
  const smoke = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: 'attribute float age; varying float a; uniform float px; void main() { a = age; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = min(300., px * projectionMatrix[1][1] * (1.1 + 5.5 * sqrt(age)) / -v.z); }',
    fragmentShader: 'varying float a; uniform vec3 color; void main() { float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .1, d) * .42 * (1. - a) * (1. - a) * smoothstep(0., .015, a); gl_FragColor = vec4(color * (1.08 - .3 * gl_PointCoord.y), k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  smoke.frustumCulled = false; scene.add(smoke); const q = new THREE.Vector3(); let deflect = 0;
  // Breaking off to come and see you: one curve to a spot just over your head, another back to wherever the routine has got to.
  let b = null; const log = [], v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), p1 = new THREE.Vector3(), was = new THREE.Vector3(), way = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), pull = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  const curve = (o, a, va, c, vc, s, T) => { const s2 = s * s, s3 = s2 * s; return o.copy(a).multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(va, (s3 - 2 * s2 + s) * T).addScaledVector(c, 3 * s2 - 2 * s3).addScaledVector(vc, (s3 - s2) * T); };
  const routine = (t, p, v) => { const [a, c, k] = find(t); p.lerpVectors(a.p, c.p, k); return v.set(0, 0, -1).applyQuaternion(a.q).multiplyScalar(a.v); };
  const where = (born, o) => { if (log.length && born >= log[0][0] && born <= log.at(-1)[0]) { let i = 0, j = log.length - 1; while (j - i > 1) { const c = (i + j) >> 1; if (log[c][0] <= born) i = c; else j = c; } const [s, p] = log[i], [e, r] = log[j]; return o.lerpVectors(p, r, (born - s) / (e - s || 1)); } const [c, d, h] = find(born); return o.lerpVectors(c.p, d.p, h); };
  // The way in (or out) and the time to take that keep it flying at something like its own speed.
  const steady = (a, va, c, vc, T) => { let bad = 0; curve(up, a, va, c, vc, 0, T); for (let i = 1; i <= 24; i++) { curve(right, a, va, c, vc, i / 24, T); const v = right.distanceTo(up) * 24 / T; bad = Math.max(bad, v > 66 ? (v - 66) * 1.6 : 66 - v); if (right.y < 3) bad += 3; up.copy(right); } return bad; };
  /** Comes over you. you: { x, z, y }, read as it goes. Returns seconds until it gets there, or 0 if it is already on its way. */
  function buzz(t, you) {
    if (b) return 0; const p0 = new THREE.Vector3(), v = new THREE.Vector3(); routine(t, p0, v); let T = 6, back = 7, best = 1e9, dir = new THREE.Vector3(1, 0, 0); p1.set(you.x, you.y + 5, you.z);
    for (let a = 0; a < 16; a++) { const D = new THREE.Vector3(Math.cos(a * Math.PI / 8), 0, Math.sin(a * Math.PI / 8)); v1.copy(D).multiplyScalar(68); for (let s = 4; s <= 15; s += .5) { const k = steady(p0, v, p1, v1, s) + 1.5 * s; if (k < best) { best = k; T = s; dir = D; } } }
    v1.copy(dir).multiplyScalar(68); best = 1e9; const end = new THREE.Vector3(), ve = new THREE.Vector3(), over0 = p1.clone(); for (let s = 5; s <= 22; s += .5) { routine(t + T + s, end, ve); const k = steady(over0, v1, end, ve, s) + .5 * s; if (k < best) { best = k; back = s; } }
    b = { t0: t, T, back, p0, v, you, lift: 0, passed: false, dir }; was.copy(p0); way.copy(v).normalize(); log.length = 0; return T;
  }
  function chase(t, dt) {
    const s = t - b.t0, { you, T, dir } = b, p = group.position;
    if (s < T) { v1.copy(dir).multiplyScalar(68); p1.set(you.x, you.y + 5, you.z); curve(p, b.p0, b.v, p1, v1, s / T, T); }
    else { if (!b.passed) { b.passed = true; b.from = p1.clone(); } v1.copy(dir).multiplyScalar(68); routine(b.t0 + T + b.back, p1, v0); curve(p, b.from, v1, p1, v0, Math.min(1, (s - T) / b.back), b.back); }
    let need = 4.6; for (const k of [0, 14, 28, 42]) need = Math.max(need, over(p.x + way.x * k, p.z + way.z * k) + 3.6);
    b.lift += (Math.max(0, need - p.y) - b.lift) * Math.min(1, 5 * dt); p.y += b.lift; p.y = Math.max(p.y, over(p.x, p.z) + 2.6);
    if (dt > 0) { v0.copy(p).sub(was).divideScalar(dt); was.copy(p); const f = pull.copy(v0).normalize().sub(way).multiplyScalar(v0.length() / dt); up.set(0, 9.8, 0).add(f.clampLength(0, 60)); way.copy(v0).normalize(); }
    right.crossVectors(way, up).normalize(); up.crossVectors(right, way); M.makeBasis(right, up, v0.copy(way).negate()); Q.setFromRotationMatrix(M); group.quaternion.slerp(Q, Math.min(1, 5 * dt));
    const left = T + b.back - s; if (left < 1) { const [a, c, k] = find(t); group.quaternion.slerp(Q.slerpQuaternions(a.q, c.q, k), 1 - Math.max(0, left)); }
    log.push([t, p.clone()]); if (left <= 0) b = null;
  }
  return { group, total, smoke: uniforms, buzz, get busy() { return !!b; }, update(t, dt) {
    const [a, c, k] = find(t); if (b) chase(t, dt); else { group.position.lerpVectors(a.p, c.p, k); group.quaternion.slerpQuaternions(a.q, c.q, k); if (log.length && t - log.at(-1)[0] > N * EVERY) log.length = 0; }
    deflect += (a.aileron * .35 - deflect) * Math.min(1, 9 * dt); for (const w of ailerons) w.hinge.quaternion.setFromAxisAngle(w.axis, deflect);
    const first = Math.floor(t / EVERY);
    for (let i = 0; i < N; i++) { // each puff stays where it was let go, then drifts and spreads
      const n = first - i, born = n * EVERY, old = t - born; where(born, q); const w = Math.sin(n * 12.9898) * 43758.5, s = (w - Math.floor(w) - .5) * old * .35;
      pos[3 * i] = q.x + s + .9 * old; pos[3 * i + 1] = q.y + s * .6; pos[3 * i + 2] = q.z - s; age[i] = old / (N * EVERY);
    }
    g.attributes.position.needsUpdate = g.attributes.age.needsUpdate = true; return a.v;
  } };
}
