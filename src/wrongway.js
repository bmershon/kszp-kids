// Somebody in a yellow Kitfox, in the pattern the wrong way round. Low over the hangars dropping coolers, then onto Runway 22 without looking.
import * as THREE from 'three';
import { Merge, soft, tube } from './carts.js';
import { airplane, makeStick, propGeometry, TYPES } from './fleet.js';

const LAP = [[420, 22, 0], [310, 6, 0], [235, 0, 0], [80, 0, 0], [-80, 0, 0], [-190, 8, 0], [-330, 26, -20], [-425, 34, -75], [-330, 31, -128], [-150, 27, -112], [20, 26, -98], [180, 27, -112], [340, 32, -112], [490, 36, -78], [535, 32, -28]];

/** burst(x, z, n) is what is in the coolers; over(x, z) is how high the roofs are. */
export function makeWrongWay(scene, { paint, pane }, burst, over) {
  const shape = airplane('kitfox', ['#e8b81c', '#1d4fa0']), group = new THREE.Group(), body = new THREE.Group(), add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; body.add(o); return o; }; const stick = makeStick(paint); add(shape.paint, stick.material); add(shape.glass, pane); const prop = add(propGeometry(), paint); prop.position.set(...shape.prop); group.add(body); scene.add(group); group.rotation.order = 'YXZ';
  const disc = new THREE.Mesh(new THREE.CircleGeometry(.9, 36), new THREE.MeshBasicMaterial({ color: '#d8d4c8', transparent: true, opacity: .14, side: THREE.DoubleSide, depthWrite: false })); disc.position.set(...shape.prop); body.add(disc);
  const curve = new THREE.CatmullRomCurve3(LAP.map(p => new THREE.Vector3(...p)), true, 'centripetal'), p = new THREE.Vector3(), q = new THREE.Vector3(); curve.arcLengthDivisions = 600; const long = curve.getLength();
  const cooler = ['#c8281e', '#1f5fae', '#d8781a'].map(c => { const m = new Merge().add(soft(.62, .36, .4, .04), c).add(soft(.65, .1, .43, .035), '#f2f0ea', 0, .22, 0); for (const s of [-1, 1]) m.add(tube(.014, .42).rotateX(Math.PI / 2), '#f2f0ea', s * .35, .12, 0); return m.done(); });
  const falling = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(cooler[i % 3], paint); m.scale.setScalar(1.7); m.castShadow = true; m.visible = false; scene.add(m); return { m, v: new THREE.Vector3() }; });
  let s = long * .78, speed = 24, bank = 0, before = 0, next = 0, n = 0, up = 0;
  const me = { x: 0, y: 99, z: 0, heading: 0, speed: 0, rolling: false };
  /** Returns { landed, hit, popped }: just touched down; ran into you; coolers that burst close to you. */
  function update(you, t, dt) {
    const news = { landed: false, hit: false, popped: 0 }; s = (s + speed * dt) % long; curve.getPointAt(s / long, p); curve.getPointAt((s + 6) / long % 1, q);
    const y = Math.max(0, p.y - .15), ground = y < .3; speed += ((ground ? 15 : 25) - speed) * Math.min(1, .6 * dt); if (ground && !me.rolling) news.landed = true;
    const h = Math.atan2(p.x - q.x, p.z - q.z), turn = Math.atan2(Math.sin(h - before), Math.cos(h - before)) / (dt || 1); before = h; bank += (Math.max(-.6, Math.min(.6, turn * speed / 9.8)) - bank) * Math.min(1, 2 * dt); up += ((ground ? TYPES.kitfox.sit : Math.atan2(q.y - p.y, 6) * .8) - up) * Math.min(1, 3 * dt);
    group.position.set(p.x, y + (ground ? .012 * Math.sin(t * 40) - .075 : .12 * Math.sin(t * 2)), p.z); group.rotation.set(up, h, ground ? 0 : bank + .05 * Math.sin(t * 1.3)); prop.rotation.z -= 31 * dt; const wag = Math.sin(t * 2.3); stick.set(ground ? .2 * wag : bank * 1.2 + .25 * wag, .3 + .3 * Math.sin(t * 1.7), .35 * Math.sin(t * 1.1));
    Object.assign(me, { x: p.x, y, z: p.z, heading: h, speed, rolling: ground });
    const a = you.x - p.x, b = you.z - p.z, fx = -Math.sin(h), fz = -Math.cos(h), on = a * fx + b * fz, off = a * -fz + b * fx; if (!you.safe && y < 1.2 && on > -2 && on < 3 && Math.abs(off) < 1.5) news.hit = true;
    if (p.z < -60 && Math.abs(p.x) < 380 && t > next) { next = t + 1.5 + Math.random(); const f = falling[n++ % 6]; f.m.visible = true; f.m.position.set(p.x, y + .6, p.z); f.v.set(fx * 6 + 5 * (Math.random() - .5), 0, fz * 6 + 9 * (Math.random() - .5));
      if (Math.hypot(a, b) < 85) { const T = Math.sqrt(y / 4.9), r = 4 + 6 * Math.random(), q = Math.random() * 6.283; f.v.set((a + r * Math.cos(q)) / T, 0, (b + r * Math.sin(q)) / T); } } // you, specifically
    for (const f of falling) if (f.m.visible) {
      f.v.y = Math.max(-19, f.v.y - 9.8 * dt); const c = f.m.position.addScaledVector(f.v, dt); f.m.rotation.x += 2.1 * dt; f.m.rotation.y += 1.3 * dt; const floor = over(c.x, c.z);
      if (c.y < floor + .4) { f.m.visible = false; if (!floor) { burst(c.x, c.z, 24); if (Math.hypot(c.x - you.x, c.z - you.z) < 28) news.popped++; } }
    }
    return news;
  }
  return Object.assign(me, { update });
}
