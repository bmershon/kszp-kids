// Santa, in the pattern the wrong way round. Low over the hangars dropping presents, then onto Runway 22 without looking.
import * as THREE from 'three';
import { ball, limb, Merge, soft, tube } from './carts.js';
import { figure } from './people.js';
import { physical } from './quality.js';

const LAP = [[420, 22, 0], [310, 6, 0], [235, 0, 0], [80, 0, 0], [-80, 0, 0], [-190, 8, 0], [-330, 26, -20], [-425, 34, -75], [-330, 31, -128], [-150, 27, -112], [20, 26, -98], [180, 27, -112], [340, 32, -112], [490, 36, -78], [535, 32, -28]];
function sleigh() {
  const m = new Merge(), red = '#a8141a', gold = '#d8a838', hide = '#7a5230';
  m.add(soft(1.1, .5, 1.7, .1), red, 0, .62, .2).add(soft(1.12, .55, .16, .06), red, 0, 1, 1).add(soft(1.0, .4, .3, .1), red, 0, .8, -.72, -.5).add(soft(1.18, .05, 1.74, .02), gold, 0, .88, .2);
  for (const s of [-1, 1]) { limb(m, [s * .45, .1, -1.15], [s * .45, .1, 1.15], .035, gold); limb(m, [s * .45, .1, -1.15], [s * .45, .42, -1.45], .035, gold); for (const z of [-.5, .7]) limb(m, [s * .45, .1, z], [s * .45, .42, z], .025, gold); }
  m.add(ball, '#6b2a1a', 0, 1.25, .75, 0, 0, 0, .52, .5, .42); for (const [x, y, z, c, r] of [[-.25, 1.7, .7, '#1c7a3e', .3], [.22, 1.72, .8, '#e8c04a', .7], [0, 1.85, .72, '#2450a8', 1.1]]) m.add(soft(.3, .3, .3, .02), c, x, y, z, .2, r, .15);
  const deer = [[-.42, -2.6], [.42, -2.6], [-.42, -4.4], [.42, -4.4], [0, -6]];
  deer.forEach(([x, z], i) => {
    m.add(ball, hide, x, 1.05, z, 0, 0, 0, .21, .24, .52).add(ball, hide, x, 1.42, z - .52, .7, 0, 0, .11, .27, .13).add(ball, hide, x, 1.65, z - .72, .3, 0, 0, .095, .1, .19).add(ball, '#e9e0cf', x, 1.12, z + .52, 0, 0, 0, .07).add(new THREE.TorusGeometry(.14, .022, 6, 16), '#b3161a', x, 1.38, z - .5, Math.PI / 2 - .5);
    for (const s of [-1, 1]) { limb(m, [x + s * .11, .95, z - .3], [x + s * .11, .5, z - .55], .045, hide); limb(m, [x + s * .11, .5, z - .55], [x + s * .11, .12, z - .4], .03, hide); limb(m, [x + s * .11, .95, z + .32], [x + s * .11, .5, z + .5], .05, hide); limb(m, [x + s * .11, .5, z + .5], [x + s * .11, .1, z + .62], .03, hide);
      limb(m, [x + s * .05, 1.74, z - .66], [x + s * .2, 2.05, z - .6], .016, '#d9c49a'); limb(m, [x + s * .13, 1.92, z - .63], [x + s * .28, 1.98, z - .72], .012, '#d9c49a'); limb(m, [x + s * .2, 2.05, z - .6], [x + s * .16, 2.22, z - .68], .012, '#d9c49a'); }
    if (i === 4) m.add(ball, '#ff2010', x, 1.63, z - .92, 0, 0, 0, .065);
  });
  for (const x of [-.12, .12]) limb(m, [x, 1.3, -.4], [x, 1.2, -5.6], .009, '#2a1a10'); return m.done();
}

/** cans.burst(x, z, n) is what is in the presents; over(x, z) is how high the roofs are. */
export function makeSanta(scene, envMap, burst, over) {
  const cloth = physical({ envMap, envMapIntensity: .7, vertexColors: true, roughness: .55 }), group = new THREE.Group(), add = (g, x, y, z) => { const m = new THREE.Mesh(g, cloth); m.position.set(x, y, z); m.castShadow = true; group.add(m); return m; };
  add(sleigh(), 0, 0, 0); const him = figure({ coat: '#b3161a', legs: '#a31418', santa: true }); add(him.body, 0, .12, .15); const arm = add(him.arm, .24, 1.55, .15); scene.add(group); group.rotation.order = 'YXZ';
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, .5, .2) })); nose.position.set(0, 1.63, -6.93); group.add(nose);
  const curve = new THREE.CatmullRomCurve3(LAP.map(p => new THREE.Vector3(...p)), true, 'centripetal'), p = new THREE.Vector3(), q = new THREE.Vector3(); curve.arcLengthDivisions = 600; const long = curve.getLength();
  const wrap = [['#b3161a', '#f0e2b0'], ['#1c7a3e', '#e8c04a'], ['#2450a8', '#f4efe2']].map(([c, r]) => new Merge().add(soft(.55, .42, .55, .02), c).add(soft(.565, .435, .09, .01), r).add(soft(.09, .435, .565, .01), r).add(ball, r, -.09, .25, 0, 0, 0, .5, .11, .05, .06).add(ball, r, .09, .25, 0, 0, 0, -.5, .11, .05, .06).done());
  const falling = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(wrap[i % 3], cloth); m.scale.setScalar(1.7); m.castShadow = true; m.visible = false; scene.add(m); return { m, v: new THREE.Vector3() }; });
  let s = long * .78, speed = 24, bank = 0, before = 0, next = 0, wave = 0, n = 0;
  const santa = { x: 0, y: 99, z: 0, heading: 0, speed: 0, rolling: false };
  /** Returns { landed, hit, popped }: just touched down; ran into you; presents that burst close to you. */
  function update(you, t, dt) {
    const news = { landed: false, hit: false, popped: 0 }; s = (s + speed * dt) % long; curve.getPointAt(s / long, p); curve.getPointAt((s + 6) / long % 1, q);
    const y = Math.max(0, p.y - .15), ground = y < .3; speed += ((ground ? 15 : 25) - speed) * Math.min(1, .6 * dt); if (ground && !santa.rolling) news.landed = true;
    const h = Math.atan2(p.x - q.x, p.z - q.z), turn = Math.atan2(Math.sin(h - before), Math.cos(h - before)) / (dt || 1); before = h; bank += (Math.max(-.6, Math.min(.6, turn * speed / 9.8)) - bank) * Math.min(1, 2 * dt);
    group.position.set(p.x, y + (ground ? .015 * Math.sin(t * 40) : .12 * Math.sin(t * 2)), p.z); group.rotation.set(ground ? 0 : Math.atan2(q.y - p.y, 6) * .8, h, ground ? 0 : bank); wave = Math.sin(t * 5) * .4; arm.rotation.set(2.9, 0, wave - .3);
    Object.assign(santa, { x: p.x, y, z: p.z, heading: h, speed, rolling: ground });
    const a = you.x - p.x, b = you.z - p.z, fx = -Math.sin(h), fz = -Math.cos(h), on = a * fx + b * fz, off = a * -fz + b * fx; if (!you.safe && y < 1.6 && on > -1.5 && on < 7.5 && Math.abs(off) < 1.35) news.hit = true;
    if (p.z < -60 && Math.abs(p.x) < 380 && t > next) { next = t + 1.5 + Math.random(); const f = falling[n++ % 6]; f.m.visible = true; f.m.position.set(p.x, y + .6, p.z); f.v.set(fx * 6 + 5 * (Math.random() - .5), 0, fz * 6 + 9 * (Math.random() - .5));
      if (Math.hypot(a, b) < 85) { const T = Math.sqrt(y / 4.9), r = 4 + 6 * Math.random(), q = Math.random() * 6.283; f.v.set((a + r * Math.cos(q)) / T, 0, (b + r * Math.sin(q)) / T); } } // you, specifically
    for (const f of falling) if (f.m.visible) {
      f.v.y = Math.max(-19, f.v.y - 9.8 * dt); const c = f.m.position.addScaledVector(f.v, dt); f.m.rotation.x += 2.1 * dt; f.m.rotation.y += 1.3 * dt; const floor = over(c.x, c.z);
      if (c.y < floor + .4) { f.m.visible = false; if (!floor) { burst(c.x, c.z, 24); if (Math.hypot(c.x - you.x, c.z - you.z) < 28) news.popped++; } }
    }
    return news;
  }
  return Object.assign(santa, { update });
}
