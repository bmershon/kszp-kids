// One Pitts, one closed routine, south of the runway: slow roll, half Cuban, inverted pass, hammerhead,
// loop, half Cuban, knife edge, hammerhead. Speed is traded for height, and smoke trails behind.
import * as THREE from 'three';

const R = 50, BASE = 16, Z = 70, FAST = 68, PI = Math.PI;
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
  const p = new THREE.Vector3(260, BASE, Z), f = new THREE.Vector3(-1, 0, 0), u = new THREE.Vector3(0, 1, 0), r = new THREE.Vector3(), m = new THREE.Matrix4(), out = []; let t = 0;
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

export function makePitts(scene, { group, ailerons }) {
  const path = fly(), total = path.at(-1).t, N = 460, EVERY = .022; scene.add(group);
  const find = t => { t = (t % total + total) % total; let a = 0, b = path.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (path[c].t <= t) a = c; else b = c; } return [path[a], path[b], (t - path[a].t) / (path[b].t - path[a].t || 1)]; };
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), age = new Float32Array(N); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const uniforms = { color: { value: new THREE.Color() }, px: { value: 500 } };
  const smoke = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: 'attribute float age; varying float a; uniform float px; void main() { a = age; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = min(300., px * projectionMatrix[1][1] * (1.1 + 5.5 * sqrt(age)) / -v.z); }',
    fragmentShader: 'varying float a; uniform vec3 color; void main() { float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .1, d) * .42 * (1. - a) * (1. - a) * smoothstep(0., .015, a); gl_FragColor = vec4(color * (1.08 - .3 * gl_PointCoord.y), k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  smoke.frustumCulled = false; scene.add(smoke); const q = new THREE.Vector3(); let deflect = 0;
  return { group, total, smoke: uniforms, update(t, dt) {
    const [a, b, k] = find(t); group.position.lerpVectors(a.p, b.p, k); group.quaternion.slerpQuaternions(a.q, b.q, k);
    deflect += (a.aileron * .35 - deflect) * Math.min(1, 9 * dt); for (const w of ailerons) w.hinge.quaternion.setFromAxisAngle(w.axis, deflect);
    const first = Math.floor(t / EVERY);
    for (let i = 0; i < N; i++) { // each puff stays where it was let go, then drifts and spreads
      const n = first - i, born = n * EVERY, old = t - born, [c, d, h] = find(born); q.lerpVectors(c.p, d.p, h); const w = Math.sin(n * 12.9898) * 43758.5, s = (w - Math.floor(w) - .5) * old * .35;
      pos[3 * i] = q.x + s + .9 * old; pos[3 * i + 1] = q.y + s * .6; pos[3 * i + 2] = q.z - s; age[i] = old / (N * EVERY);
    }
    g.attributes.position.needsUpdate = g.attributes.age.needsUpdate = true; return a.v;
  } };
}
