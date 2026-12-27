// Pete. He mows the long grass beside the runway, up and back, one stripe at a time. Leave Pete alone.
import * as THREE from 'three';
import { Merge, limb, soft, ball, tube } from './carts.js';
import { MOWN } from './airport.js';
import { physical } from './quality.js';

const X0 = -471, X1 = -48, Z0 = 10.4, LANE = 1.34, LANES = 14, LONG = X1 - X0, TURN = 2.6, LAP = LONG + TURN, PACE = 2.1; // metres, and metres a second

function model(envMap) {
  const m = new Merge(), RED = '#b8261c', BLACK = '#17181a', SHIRT = '#8a8466', JEANS = '#33415c', SKIN = '#b9805f', group = new THREE.Group(), body = new THREE.Group();
  m.add(soft(.56, .34, .72, .09), RED, 0, .66, -.62).add(soft(.5, .22, .05, .03), BLACK, 0, .64, -.99).add(soft(.6, .07, 1.5, .03), BLACK, 0, .42, -.1).add(soft(.98, .16, .62, .07), RED, 0, .62, .52); for (const s of [-1, 1]) m.add(ball, '#fff2cc', s * .17, .72, -.99, 0, 0, 0, .05, .04, .02).add(soft(.26, .05, .5, .02), RED, s * .42, .5, -.1);
  m.add(soft(1.26, .15, .74, .06), RED, 0, .2, -.08).add(soft(.3, .04, .5, .015), BLACK, .74, .22, -.08, 0, 0, -.25).add(soft(.46, .1, .42, .04), BLACK, 0, .77, .4).add(soft(.46, .42, .09, .04), BLACK, 0, 1.0, .62, .14); limb(m, [0, .8, -.36], [0, 1.02, -.16], .02, BLACK); m.add(new THREE.TorusGeometry(.16, .014, 8, 24), BLACK, 0, 1.03, -.15, -1.05); limb(m, [.2, .7, -.94], [.2, .98, -.94], .022, '#77797c'); m.add(tube(.034, .122), '#dfe4e8', .4, .77, .3);
  // The man himself.
  for (const s of [-1, 1]) { limb(m, [s * .1, .88, .38], [s * .17, .86, -.04], .085, JEANS); limb(m, [s * .17, .86, -.04], [s * .2, .52, -.2], .065, JEANS); m.add(soft(.11, .1, .28, .03), '#4a3524', s * .2, .5, -.27); limb(m, [s * .2, 1.32, .4], [s * .28, 1.08, .24], .058, SHIRT); limb(m, [s * .28, 1.08, .24], [s * .13, 1.08, -.06], .043, SKIN); m.add(ball, SKIN, s * .13, 1.09, -.09, 0, 0, 0, .045); }
  m.add(ball, SHIRT, 0, 1.14, .4, 0, 0, 0, .235, .33, .19).add(ball, SHIRT, 0, 1.0, .33, 0, 0, 0, .23, .19, .2).add(tube(.05, .1), SKIN, 0, 1.46, .39); for (const s of [-1, 1]) limb(m, [s * .11, 1.42, .3], [s * .12, 1.0, .17], .017, '#7a2a1e');
  const h = new Merge().add(ball, SKIN, 0, .1, -.02, 0, 0, 0, .1, .125, .112).add(ball, SKIN, 0, .09, -.135, 0, 0, 0, .022).add(ball, '#c9c5bb', 0, .045, -.118, 0, 0, 0, .062, .022, .026).add(soft(.17, .042, .03, .012), '#08090a', 0, .125, -.115); // glasses, and a moustache
  h.add(new THREE.CylinderGeometry(.21, .225, .014, 28), '#cdb277', 0, .19, -.01).add(new THREE.CylinderGeometry(.09, .115, .11, 24), '#cdb277', 0, .245, -.01).add(new THREE.CylinderGeometry(.117, .118, .028, 24), '#3a2a1c', 0, .207, -.01); for (const s of [-1, 1]) h.add(ball, '#d8a21e', s * .108, .1, 0, 0, 0, 0, .026, .045, .038);
  const paint = physical({ envMap, envMapIntensity: .7, vertexColors: true, roughness: .6 }), mesh = (g, to) => { const o = new THREE.Mesh(g, paint); o.castShadow = o.receiveShadow = true; to.add(o); return o; }; mesh(m.done(), body); const head = mesh(h.done(), body); head.position.set(0, 1.5, .38);
  const wheel = (r, w) => new Merge().add(tube(r, w).rotateZ(Math.PI / 2), '#171614').add(tube(r * .5, w + .02).rotateZ(Math.PI / 2), '#e3dcc4').add(new THREE.BoxGeometry(w + .03, r * .7, .04), '#b8261c').done(), big = wheel(.29, .24), little = wheel(.19, .15), wheels = [[-.4, .19, -.72, little], [.4, .19, -.72, little], [-.45, .29, .52, big], [.45, .29, .52, big]].map(([x, y, z, g]) => { const w = mesh(g, group); w.position.set(x, y, z); w.r = y; return w; });
  group.add(body); return { group, body, head, wheels };
}

export function makePete(scene, envMap, near) {
  const { group, body, head, wheels } = model(envMap); scene.add(group); let still = 0, heard = null;
  let gone = (2 + Math.floor(Math.random() * 7)) * LAP; { const lane = Math.round(gone / LAP), x = Math.min(X1 - 30, Math.max(X0 + 30, near[0] + (Math.random() < .5 ? -45 : 45))); gone += lane % 2 ? X1 - x : x - X0; }
  const P = { group, x: 0, z: 0, heading: 0, speed: PACE, get staring() { return still > 0; },
    /** you: { x, z }, or null if you are nowhere he can see. flatten: cans going under the deck. */
    update(dt, you, flatten) {
      still = Math.max(0, still - dt); const go = still > 0 ? 0 : PACE; P.speed += (go - P.speed) * Math.min(1, 4 * dt); gone += P.speed * dt; if (heard !== null) { const off = heard - gone; gone = Math.abs(off) > 12 ? heard : gone + off * Math.min(1, 2 * dt); heard += P.speed * dt; } gone %= 2 * LANES * LAP;
      const i = Math.floor(gone / LAP), r = gone - i * LAP, u = Math.max(0, r - LONG) / TURN, lane = k => (k %= 2 * LANES) < LANES ? k : 2 * LANES - 1 - k, a = lane(i), b = lane(i + 1), dir = i % 2 ? -1 : 1, at = k => Z0 + (k + .5) * LANE;
      P.x = (dir > 0 ? X0 : X1) + dir * (Math.min(r, LONG) + .7 * Math.sin(Math.PI * u)); P.z = at(a) + (at(b) - at(a)) * (1 - Math.cos(Math.PI * u)) / 2; P.heading = -dir * (Math.PI / 2 + Math.PI * u * (b >= a ? 1 : -1));
      MOWN.value.set(Z0, LANE, i >= LANES ? 99 : a, u ? dir * 1e4 : P.x); const fx = -Math.sin(P.heading), fz = -Math.cos(P.heading); if (P.speed > .3) flatten(P.x + .3 * fx, P.z + .3 * fz, fx, fz, 2.4 * P.speed); // they come out of the side at a fair clip
      group.position.set(P.x, 0, P.z); group.rotation.y = P.heading; body.position.y = .004 * Math.sin(gone * 31) + .006 * Math.sin(gone * 2.7); for (const w of wheels) w.rotation.x -= P.speed / w.r * dt;
      let turn = 0; if (you) { const d = Math.hypot(you.x - P.x, you.z - P.z); if (d < 16) { turn = Math.atan2(P.x - you.x, P.z - you.z) - P.heading; turn = Math.max(-2.2, Math.min(2.2, Math.atan2(Math.sin(turn), Math.cos(turn)))); } } head.rotation.y += (turn - head.rotation.y) * Math.min(1, 2.2 * dt); // he sees you
    },
    glare() { still = 5; }, state: () => Math.round(gone * 100) / 100, follow(v) { heard = v === null ? null : Number.isFinite(v) && v >= 0 && v < 1e5 ? v : heard; } };
  return P;
}
