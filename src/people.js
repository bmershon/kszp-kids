// People standing around outside the hangars. Get close and one of them lobs you a beer: catch it, or wear it.
import * as THREE from 'three';
import { blocked, paved } from './airport.js';
import { canGeometry } from './cans.js';
import { ball, limb, Merge, soft, tube } from './carts.js';
import { LITE, physical } from './quality.js';

const SHOULDER = [.21, 1.43, 0];
/** Someone on foot, facing -z, feet at 0. The right arm is separate, so it can throw or wave. */
export function figure({ coat, legs = '#3a4a66', santa = false, vest = false, hat = 'santa', hair = '#4a3020', skin = '#c98d6c', beer = true }) {
  const m = new Merge(), fat = santa ? 1.25 : 1;
  for (const s of [-1, 1]) { limb(m, [s * .1, .93, 0], [s * .12, .5, -.03], .082, legs); limb(m, [s * .12, .5, -.03], [s * .13, .1, .02], .062, legs); m.add(soft(.11, .1, .27, .03), '#1a1512', s * .13, .052, -.05); }
  m.add(ball, coat, 0, 1.22, 0, 0, 0, 0, .2 * fat, .34, .155 * fat).add(ball, legs, 0, .95, 0, 0, 0, 0, .17, .12, .14);
  if (santa) m.add(new THREE.TorusGeometry(.235, .028, 8, 24), '#17120f', 0, 1.06, 0, Math.PI / 2, 0, 0, 1, .82, 1).add(soft(.08, .07, .03, .008), '#d9b440', 0, 1.06, -.2);
  if (vest) { m.add(ball, '#c8f000', 0, 1.24, 0, 0, 0, 0, .212, .3, .167); for (const y of [1.12, 1.27]) m.add(new THREE.TorusGeometry(.2, .016, 6, 24), '#e9eef0', 0, y, 0, Math.PI / 2, 0, 0, 1, .8, 1); }
  m.add(tube(.045, .1), skin, 0, 1.55, 0).add(ball, skin, 0, 1.68, -.02, 0, 0, 0, .1, .125, .112).add(ball, skin, 0, 1.67, -.135, 0, 0, 0, .02);
  m.add(soft(.19, .045, .03, .01), '#0c0c0e', 0, 1.705, -.115); if (santa) m.add(ball, '#eeeae0', 0, 1.59, -.07, .3, 0, 0, .1, .13, .085);
  if (hat === 'santa') m.add(new THREE.TorusGeometry(.1, .032, 8, 20), '#f0ece4', 0, 1.76, 0, Math.PI / 2 + .1).add(new THREE.ConeGeometry(.105, .28, 16), '#c0181c', .02, 1.88, .04, .5, 0, -.25).add(ball, '#f6f2ea', .09, 1.98, .13, 0, 0, 0, .042);
  else m.add(ball, hair, 0, 1.73, .03, 0, 0, 0, .118, .11, .12).add(ball, hair, -.08, 1.64, .03, 0, 0, 0, .05, .13, .09).add(ball, hair, .08, 1.64, .03, 0, 0, 0, .05, .13, .09); // that haircut
  limb(m, [-.2 * fat, 1.43, 0], [-.29 * fat, 1.18, -.06], .056, coat); limb(m, [-.29 * fat, 1.18, -.06], [-.2, 1.2, -.3], .048, coat); m.add(ball, skin, -.2, 1.21, -.33, 0, 0, 0, .046);
  if (beer) m.add(canGeometry(0, false), '#c3cad2', -.2, 1.25, -.35, .1);
  else m.add(soft(.24, .33, .015, .004), '#7a5230', -.12, 1.28, -.38, -.5).add(soft(.21, .28, .006, .002), '#f7f5ee', -.12, 1.285, -.391, -.5).add(soft(.08, .03, .02, .005), '#c9ced2', -.12, 1.42, -.33, -.5);
  const a = new Merge(); limb(a, [0, 0, 0], [.05, -.27, 0], .056, coat); limb(a, [.05, -.27, 0], [.03, -.52, -.05], .048, coat); a.add(ball, skin, .03, -.57, -.06, 0, 0, 0, .047);
  return { body: m.done(), arm: a.done() };
}
export function stand(material, kind) {
  const { body, arm } = figure(kind), group = new THREE.Group(), b = new THREE.Mesh(body, material), a = new THREE.Mesh(arm, material); a.position.set(...SHOULDER); b.castShadow = a.castShadow = b.receiveShadow = a.receiveShadow = true; group.add(b, a); return { group, arm: a };
}

const FLIES = LITE ? 4 : 6;
export function makePeople(scene, envMap, canMaterial, homes, avoid) {
  const cloth = physical({ envMap, envMapIntensity: .6, vertexColors: true, roughness: .8 }), list = [], pick = a => a[Math.floor(Math.random() * a.length)];
  const KINDS = [{ coat: '#b3161a', legs: '#a31418', santa: true }, { coat: '#5a3a22' }, { coat: '#1f5a38', legs: '#2c2f36' }, { coat: '#24478f', legs: '#6b5a40', skin: '#8a5a3c' }];
  for (let tries = 0; list.length < (LITE ? 9 : 18) && tries < 600; tries++) { // twos and threes, just outside the doors
    const [x, z] = pick(homes); if (!paved(x, z) || blocked(x, z, 1.6) || avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < 5) || list.some(p => Math.hypot(p.x - x, p.z - z) < 38)) continue;
    const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(), px = x + .85 * Math.cos(a), pz = z + .85 * Math.sin(a), it = stand(cloth, KINDS[list.length % 4]); scene.add(it.group); list.push({ ...it, x: px, z: pz, turn: Math.atan2(px - x, pz - z), face: 0, wait: 0, wind: -1, leap: -1, ux: 0, uz: 0, seed: list.length * 1.7 }); }
  }
  const cans = Array.from({ length: FLIES }, () => { const m = new THREE.Mesh(canGeometry(0), canMaterial); m.castShadow = true; m.visible = false; m.frustumCulled = false; scene.add(m); return { m, on: false, v: new THREE.Vector3(), eta: 0 }; }), to = new THREE.Vector3(), from = new THREE.Vector3();
  const axis = new THREE.Vector3(), lying = new THREE.Quaternion(); let quiet = 3, incoming = null, close = false, eager = 0;
  const LEAP = .5, UP = 1.5, DONE = 2.1; // in the air, starting to get up, standing again
  /** you: { x, z, vx, vz, eye, ready }. Returns { bonk } when a beer gets you, { caught } when you get it, { leapt } when somebody had to jump. */
  function update(you, t, dt) {
    const news = { bonk: false, caught: false, thrown: false, leapt: false }, fast = Math.hypot(you.vx, you.vz), hx = you.vx / (fast || 1), hz = you.vz / (fast || 1); quiet -= dt; eager -= dt; incoming = null; close = false;
    for (const p of list) {
      const dx = you.x - p.x, dz = you.z - p.z, d = Math.hypot(dx, dz); p.group.visible = d < 170; if (d > 60) { if (!p.set) { p.group.position.set(p.x, 0, p.z); p.group.rotation.y = p.turn; p.set = true; } continue; }
      if (p.leap < 0 && you.ready && fast > 2.5) { // you are driving right at them
        const ahead = -dx * hx - dz * hz, off = dx * hz - dz * hx; // off: how far they are to one side of your line
        if (ahead > 0 && ahead < 2 + .8 * fast && Math.abs(off) < 1.5) {
          const s = off < 0 ? -1 : 1, side = [s, -s].find(k => [1, 2.2, 3.4].every(r => !blocked(p.x - hz * k * r, p.z + hx * k * r, .35)));
          if (side) { p.leap = 0; p.ux = -hz * side; p.uz = hx * side; p.far = Math.max(1.6, 2.1 - side * off); p.wind = -1; news.leapt = true; }
        }
      }
      if (p.leap >= 0) { // a dive, a lie down, and back up
        const was = Math.min(1, p.leap / LEAP); p.leap += dt; const k = Math.min(1, p.leap / LEAP), a = 1.4 * THREE.MathUtils.smoothstep(k, 0, 1) * (1 - THREE.MathUtils.smoothstep(p.leap, UP, DONE));
        p.x += p.ux * p.far * (k - was); p.z += p.uz * p.far * (k - was); p.group.position.set(p.x, 2.4 * k * (1 - k) + .16 * Math.sin(a), p.z);
        p.group.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.face || p.turn).premultiply(lying.setFromAxisAngle(axis.set(p.uz, 0, -p.ux), a)); p.arm.rotation.x = 2.9 * Math.min(1, a); p.set = false; if (p.leap > DONE) p.leap = -1; continue;
      }
      if (d < 1.7 && you.ready) { const k = Math.min(1.7 - d, 6 * dt), x = p.x - dx / (d || 1) * k, z = p.z - dz / (d || 1) * k; if (!blocked(x, z, .35)) { p.x = x; p.z = z; } } // out of the way, sharpish
      p.wait -= dt; const near = d < 17, want = near ? Math.atan2(-dx, -dz) : p.turn; p.face = p.face || p.turn; p.face += Math.atan2(Math.sin(want - p.face), Math.cos(want - p.face)) * Math.min(1, 6 * dt);
      if (near && d > 3 && p.wait <= 0 && quiet <= 0 && you.ready && p.wind < 0) { p.wind = 0; quiet = 7; p.wait = 16 + 8 * Math.random(); }
      let raise = .12 + .06 * Math.sin(t * 1.3 + p.seed);
      if (p.wind >= 0) {
        const was = p.wind; p.wind += dt; raise = p.wind < .55 ? 3.6 * THREE.MathUtils.smoothstep(p.wind, 0, .5) : 3.6 - 2.6 * THREE.MathUtils.smoothstep(p.wind, .55, .72); if (p.wind > 1.1) p.wind = -1;
        if (was < .6 && p.wind >= .6) { // a nice slow lob at where you are going to be
          const c = cans.find(k => !k.on) ?? cans[0], T = .95 + d / 26; from.set(.2, 1.95, -.25).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.face); from.x += p.x; from.z += p.z;
          to.copy(you.eye); to.x += you.vx * T; to.z += you.vz * T; c.m.position.copy(from); c.v.copy(to).sub(from).divideScalar(T); c.v.y += 4.9 * T; c.on = c.m.visible = true; c.eta = T; c.age = 0; c.live = true; c.armed = eager > 0; eager = 0; news.thrown = true;
        }
      }
      p.arm.rotation.x = raise; p.group.position.set(p.x, .012 * Math.max(0, Math.sin(t * 2.2 + p.seed)), p.z); p.group.rotation.set(0, p.face, .035 * Math.sin(t * 1.1 + p.seed)); p.set = false;
    }
    for (const c of cans) if (c.on) {
      const p = c.m.position;
      if (c.armed && c.live) { // your hand is up: it comes to you, whichever way you turned
        if (!you.ready) c.armed = false;
        else if (c.eta <= dt || p.distanceTo(you.eye) < .6) { c.on = c.live = c.armed = c.m.visible = false; news.caught = true; continue; }
        else { to.copy(you.eye).sub(p).divideScalar(c.eta); to.x += you.vx; to.z += you.vz; to.y += 4.9 * c.eta; c.v.lerp(to, Math.min(1, 10 * dt)); }
      }
      c.v.y -= 9.8 * dt; p.addScaledVector(c.v, dt); c.m.rotation.x += 9 * dt * (c.age < 6 ? 1 : 0); c.m.rotation.z += 4 * dt; c.eta -= dt; c.age += dt;
      if (p.y < .033) { p.y = .033; c.live = false; c.v.y = Math.abs(c.v.y) > .8 ? -.4 * c.v.y : 0; c.v.x *= .7; c.v.z *= .7; c.m.rotation.set(Math.PI / 2, 0, c.m.rotation.z); if (c.age > 5) c.on = false; }
      if (!c.live) continue; const gap = p.distanceTo(you.eye);
      if (c.eta < .5 && gap < 6) { const e = Math.max(0, c.eta); to.copy(c.v).multiplyScalar(e).add(p); to.y -= 4.9 * e * e; to.sub(you.eye); to.x -= you.vx * e; to.z -= you.vz * e; if (to.length() < 1.8) close = true; }
      if (you.ready && (!incoming || c.eta < incoming.eta)) incoming = c;
      if (gap < .42 || c.eta <= 0 && gap < .8) { c.live = false; news.bonk = true; if (incoming === c) incoming = null; c.v.set(-c.v.x * .35 + you.vx, 2.2, -c.v.z * .35 + you.vz); }
      else if (c.eta < -.1) { c.live = false; if (incoming === c) incoming = null; }
    }
    return news;
  }
  return { list, update, cloth, get incoming() { return incoming?.m ?? null; }, get close() { return close; }, get armed() { return !!incoming?.armed; },
    grab() { if (incoming) incoming.armed = true; else eager = .8; return !!incoming; } }; // a little early still counts
}
