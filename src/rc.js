// Little radio-controlled airplanes, buzzing round whoever is holding the transmitter. Knock the pilot over and see how the airplane does.
import * as THREE from 'three';
import { limb, Merge, soft, tube } from './carts.js';
import { physical } from './quality.js';

const UP = new THREE.Vector3(0, 1, 0), LOOP = 3.6;
/** A high-wing trainer about 2 m across, nose toward -z. */
function plane(color, trim) {
  const m = new Merge();
  m.add(soft(.15, .17, .62, .03), color, 0, 0, -.18).add(soft(.09, .1, .62, .025), color, 0, .015, .38).add(soft(.12, .11, .14, .03), '#22242a', 0, -.01, -.53).add(soft(.12, .08, .2, .02), '#20303c', 0, .1, -.13);
  m.add(soft(1.3, .035, .3, .012), color, 0, .15, -.08); for (const s of [-1, 1]) { m.add(soft(.36, .035, .3, .012), trim, s * .82, .165, -.08, 0, 0, s * .08); limb(m, [s * .06, -.06, -.12], [s * .42, .13, -.1], .008, '#d5d8da'); limb(m, [s * .05, -.07, -.28], [s * .17, -.2, -.3], .009, '#d5d8da'); m.add(tube(.055, .035), '#141416', s * .18, -.21, -.3, 0, 0, Math.PI / 2); }
  m.add(soft(.6, .022, .17, .008), trim, 0, .04, .64).add(soft(.022, .26, .18, .008), trim, 0, .16, .65).add(new THREE.ConeGeometry(.035, .08, 12), trim, 0, 0, -.64, -Math.PI / 2);
  return m.done();
}

/** pilots: people from people.js, each { x, z, leap, fall }. Gives each one a `watch`, which is where to look. */
export function makeRc(scene, envMap, pilots) {
  const paint = physical({ envMap, vertexColors: true, roughness: .35, clearcoat: .6 }), blur = new THREE.MeshBasicMaterial({ color: '#d8d2c4', transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }), disc = new THREE.CircleGeometry(.2, 24);
  const COLORS = [['#e0301e', '#f6efe0'], ['#f2c21c', '#1c3f94'], ['#f4f1e8', '#d2261e'], ['#2a8a4a', '#f2c21c'], ['#ff7a1a', '#20242c']];
  const list = pilots.map((pilot, i) => {
    const group = new THREE.Group(), body = new THREE.Mesh(plane(...COLORS[i % 5]), paint), prop = new THREE.Mesh(disc, blur); body.castShadow = true; prop.position.z = -.66; group.add(body, prop); scene.add(group); pilot.watch = group.position;
    return { pilot, group, u: i * 2.3, x: pilot.x, z: 0, wide: 26 + 3 * (i % 3), high: 5.6 + .5 * (i % 3), v: 11 + i % 3, pull: new THREE.Vector3(), trick: '', done: 0, next: 3 + 2 * i, roll: 0, lost: 0 };
  });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), back = new THREE.Vector3(), basis = new THREE.Matrix4(), turn = new THREE.Quaternion();
  const track = (p, u, out) => out.set(p.x + p.wide * Math.sin(u), p.high + 2.6 * Math.sin(u * 1.5 + 1), p.z + .5 * p.wide * Math.sin(2 * u)); // a lazy figure eight, never quite the same height
  /** you: { x, z }. They fly over the runway, and drift along it to buzz whoever is near. */
  function update(you, dt) {
    if (dt <= 0) return;
    for (const p of list) { if (p.idle) continue;
      const home = p.pilot, gx = you.x - home.x, gz = you.z - home.z, g = Math.hypot(gx, gz); p.group.visible = g < 320; if (!p.group.visible) continue;
      const near = g < 60 ? Math.min(1, 24 / (Math.abs(gx) || 1)) : 0, wx = home.x + gx * near - p.x, w = Math.abs(wx), go = Math.min(w, 2.5 * dt); if (w > .01) { p.x += wx / w * go; }
      p.lost += ((home.leap >= 0 || home.fall ? 1 : 0) - p.lost) * Math.min(1, 3 * dt); // nobody has the sticks
      track(p, p.u, a); track(p, p.u + .01, b); f.copy(b).sub(a); const per = f.length() / .01; f.normalize(); // metres for each unit of u
      p.next -= dt; if (!p.trick && p.next < 0 && p.lost < .1) { p.trick = Math.random() < .5 ? 'loop' : 'roll'; p.done = 0; }
      if (p.trick === 'loop') { // straight up and over, back to where it started
        p.done += p.v / LOOP * dt; const s = Math.min(p.done, 2 * Math.PI); up.copy(UP).addScaledVector(f, -f.y).normalize(); p.group.position.copy(a).addScaledVector(f, LOOP * Math.sin(s)).addScaledVector(up, LOOP * (1 - Math.cos(s)));
        side.copy(f); f.multiplyScalar(Math.cos(s)).addScaledVector(up, Math.sin(s)); up.multiplyScalar(Math.cos(s)).addScaledVector(side, -Math.sin(s)); p.pull.multiplyScalar(Math.exp(-4 * dt));
        if (s >= 2 * Math.PI) { p.trick = ''; p.next = 5 + 7 * Math.random(); }
      } else {
        p.u += p.v * dt / per; track(p, p.u + .05, b); track(p, p.u - .05, c); b.add(c).addScaledVector(a, -2).multiplyScalar(p.v * p.v / (.05 * per) ** 2); b.addScaledVector(f, -b.dot(f)); b.y = 0; p.pull.lerp(b.clampLength(0, 22), Math.min(1, 5 * dt)); // which way it is turning, and how hard
        p.group.position.copy(a); p.group.position.y = Math.max(1.9, a.y - 2.2 * p.lost + .8 * p.lost * Math.sin(p.u * 40));
        up.set(0, 9.8, 0).add(p.pull); // so it banks into the turn
        if (p.trick === 'roll') { p.done += 7 * dt; if (p.done >= 2 * Math.PI) { p.trick = ''; p.done = 0; p.next = 4 + 6 * Math.random(); } }
      }
      up.addScaledVector(f, -up.dot(f)).normalize();
      if (p.lost > .02) p.roll += 11 * p.lost * dt; else p.roll += (Math.round(p.roll / (2 * Math.PI)) * 2 * Math.PI - p.roll) * Math.min(1, 4 * dt);
      up.applyAxisAngle(f, p.roll + (p.trick === 'roll' ? p.done : 0)); back.copy(f).negate(); side.crossVectors(up, back); p.group.quaternion.slerp(turn.setFromRotationMatrix(basis.makeBasis(side, up, back)), Math.min(1, 14 * dt)); // eased, so a loop never starts with a jerk
    }
  }
  return { list, update, adopt(all) { list.forEach((p, i) => { p.group.visible = !!all[i]; if (all[i]) { p.pilot = all[i]; p.pilot.watch = p.group.position; p.x = p.pilot.x; } p.idle = !all[i]; }); } };
}
