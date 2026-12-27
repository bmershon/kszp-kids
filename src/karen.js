// Airport management. Misbehave enough and she comes after you in a faster cart; get caught and you walk the line.
import * as THREE from 'three';
import { blocked } from './airport.js';
import { ball, limb, Merge, soft } from './carts.js';
import { stand } from './people.js';

const LINE = 36, FAR = 14; // the south taxiway's yellow line, and how many metres of it you have to walk
function cart() {
  const m = new Merge(); m.add(soft(1.12, .12, 2.2), '#22242a', 0, .34, .02).add(soft(1.16, .42, .5, .09), '#f2f2ee', 0, .56, -.92, -.18).add(soft(1.16, .4, .85, .07), '#f2f2ee', 0, .55, .66).add(soft(1.17, .09, .86, .02), '#ff7a00', 0, .55, .66).add(soft(1.08, .12, .5, .04), '#2a2c31', 0, .76, .32);
  for (const s of [-1, 1]) { for (const z of [-.8, .74]) m.add(new THREE.CylinderGeometry(.22, .22, .17, 20), '#1a1918', s * .5, .22, z, 0, 0, Math.PI / 2); }
  limb(m, [.45, .7, .95], [.45, 1.95, .95], .018, '#d5d8da'); limb(m, [-.5, 1.12, -.6], [.5, 1.12, -.6], .022, '#d5d8da'); for (const s of [-1, 1]) limb(m, [s * .5, .7, -.66], [s * .5, 1.12, -.6], .022, '#d5d8da'); // no roof, so she can stand up and point
  m.add(new THREE.TorusGeometry(.17, .014, 8, 24), '#141416', -.27, 1.08, -.3, -.9); return m.done();
}

export function makeKaren(scene, cloth, routes) {
  const group = new THREE.Group(), body = new THREE.Mesh(cart(), cloth), her = stand(cloth, { coat: '#3b4452', legs: '#23262d', vest: true, hat: '', hair: '#c9a25a', skin: '#e0ac8c', beer: false }); body.castShadow = true;
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .14, 14), new THREE.MeshBasicMaterial({ color: '#ff9a10' })); beacon.position.set(.45, 2.02, .95); group.add(body, beacon); group.visible = her.group.visible = false; scene.add(group, her.group);
  const k = { x: 0, z: 0, heading: 0, speed: 0, mode: '', time: 0, heat: 0, rest: 40, path: null, i: 0, plan: 0, walked: 0, off: 0, drift: 0, start: 0 }, clear = (x, z, X, Z) => { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / 1.5); for (let i = 1; i < n; i++) if (blocked(x + (X - x) * i / n, z + (Z - z) * i / n, .9)) return false; return true; };
  /** you: { x, z, free (she can get at you) }. Returns 'coming', 'caught' or 'lost' as it happens. */
  k.update = (you, t, dt) => {
    k.rest -= dt; beacon.material.color.setRGB(Math.sin(t * 9) > 0 ? 6 : .6, Math.sin(t * 9) > 0 ? 2.6 : .25, .05);
    if (!k.mode) {
      if (k.heat < 3 || k.rest > 0 || !you.free) return '';
      const spots = routes.nodes.map(routes.at).filter(p => { const d = Math.hypot(p[0] - you.x, p[1] - you.z); return d > 38 && d < 60; }); if (!spots.length) return '';
      [k.x, k.z] = spots[Math.floor(Math.random() * spots.length)]; Object.assign(k, { mode: 'chase', time: 0, speed: 4, path: null, plan: 0, heading: Math.atan2(k.x - you.x, k.z - you.z) }); group.visible = her.group.visible = true; return 'coming';
    }
    if (k.mode !== 'chase') return '';
    k.time += dt; k.plan -= dt; const d = Math.hypot(you.x - k.x, you.z - k.z);
    if (k.time > 45 || d > 140) { k.leave(50); return 'lost'; }
    let aim = [you.x, you.z];
    if (d > 32 || !clear(k.x, k.z, you.x, you.z)) { // round the hangars, not through them
      if (k.plan <= 0 || !k.path) { k.plan = 1.6; k.path = routes.route([k.x, k.z], [you.x, you.z]); k.i = 0; }
      while (k.i < k.path.length - 1 && Math.hypot(k.path[k.i][0] - k.x, k.path[k.i][1] - k.z) < 3) k.i++; aim = k.path[k.i];
    } else k.path = null;
    const to = Math.atan2(k.x - aim[0], k.z - aim[1]), turn = Math.atan2(Math.sin(to - k.heading), Math.cos(to - k.heading)); k.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
    k.speed += (Math.min(11.6, 4 + k.time * 3) * (Math.abs(turn) > .7 ? .45 : 1) - k.speed) * Math.min(1, 2.2 * dt);
    const x = k.x - Math.sin(k.heading) * k.speed * dt, z = k.z - Math.cos(k.heading) * k.speed * dt; if (!blocked(x, z, .85)) { k.x = x; k.z = z; } else if (!blocked(x, k.z, .85)) k.x = x; else if (!blocked(k.x, z, .85)) k.z = z; else { k.plan = 0; k.path = null; }
    group.position.set(k.x, .008 * Math.sin(t * 31), k.z); group.rotation.y = k.heading; her.group.position.set(k.x, .42, k.z); her.group.rotation.y = k.heading; her.arm.rotation.set(2.6 + .5 * Math.sin(t * 11), 0, .3 * Math.sin(t * 9)); // standing up, waving
    return d < 2.5 && you.free ? 'caught' : '';
  };
  k.leave = rest => { k.mode = ''; k.heat = 0; k.rest = rest; group.visible = her.group.visible = false; };
  /** Puts you at the start of the line. Returns { x, z, heading }. */
  k.begin = (x) => { x = Math.max(-430, Math.min(330, x)); if (x > 42 && x < 94) x = x > 68 ? 94 : 42; // no paint on the concrete by the helipad
    for (let n = 0; n < 60 && (blocked(x, LINE, 2) || blocked(x - FAR, LINE, 2)); n++) x += 12; Object.assign(k, { mode: 'test', walked: 0, off: 0, drift: 0, start: x, time: 0 }); return { x, z: LINE, heading: Math.PI / 2 }; };
  /** One step of the walk: steer is 1 for left. Returns 'pass', 'fail' or ''. */
  k.walk = (steer, tipsy, t, dt) => {
    k.time += dt; const ready = k.time > 1.6; if (ready) { k.walked += 1.05 * dt; const lurch = (.4 + tipsy) * (Math.sin(t * 1.3) + .7 * Math.sin(t * 2.9 + 1)) + (.5 + .8 * tipsy) * k.off; k.drift += (lurch + 3.1 * steer - 1.5 * k.drift) * dt; k.off += k.drift * dt; } // off: metres to the left of the line
    group.position.set(k.start - FAR - 5, 0, LINE - 4); group.rotation.y = -1.2; her.group.position.set(k.start - k.walked - 3.6, 0, LINE - 1.15); her.group.rotation.y = -Math.PI / 2 - .3; her.arm.rotation.set(.9 + .15 * Math.sin(t * 3), 0, 0); group.visible = her.group.visible = true;
    return Math.abs(k.off) > .62 ? 'fail' : k.walked > FAR ? 'pass' : '';
  };
  return k;
}
