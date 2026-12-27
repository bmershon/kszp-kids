// People standing around outside the hangars. Get close and one of them lobs you a beer, and you wear it.
import * as THREE from 'three';
import { blocked, paved } from './airport.js';
import { canGeometry } from './cans.js';
import { ball, limb, Merge, rudeArm, soft, tube } from './carts.js';
import { LITE, physical } from './quality.js';
import { FEET, makeDoll } from './wreck.js';

const SHOULDER = [.21, 1.43, 0];
/** Someone on foot, facing -z, feet at 0. The right arm is separate, so it can throw or wave. */
export function figure({ coat, legs = '#3a4a66', santa = false, vest = false, hat = 'santa', hair = '#4a3020', skin = '#c98d6c', beer = true, rc = false }) {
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
  else if (rc) { m.add(soft(.32, .19, .055, .02), '#2b2e35', .02, 1.2, -.42, -.7, .3).add(soft(.12, .05, .01, .004), '#9fd0c0', .02, 1.2, -.44, -.7, .3); for (const s of [-.08, .12]) limb(m, [s, 1.24, -.41 - s * .3], [s, 1.29, -.4 - s * .3], .007, '#d5d8da'); limb(m, [.02, 1.26, -.5], [.02, 1.6, -.74], .005, '#d5d8da'); } // a transmitter, aerial out
  else m.add(soft(.24, .33, .015, .004), '#7a5230', -.12, 1.28, -.38, -.5).add(soft(.21, .28, .006, .002), '#f7f5ee', -.12, 1.285, -.391, -.5).add(soft(.08, .03, .02, .005), '#c9ced2', -.12, 1.42, -.33, -.5);
  const a = new Merge(); limb(a, [0, 0, 0], [.05, -.27, 0], .056, coat); limb(a, [.05, -.27, 0], [.03, -.52, -.05], .048, coat); a.add(ball, skin, .03, -.57, -.06, 0, 0, 0, .047);
  return { body: m.done(), arm: a.done() };
}
const made = new Map(), once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); }; // people in the same clothes share a shape
export function stand(material, kind) {
  const { body, arm } = once(JSON.stringify(kind), () => figure(kind)), group = new THREE.Group(), b = new THREE.Mesh(body, material), a = new THREE.Mesh(arm, material); a.position.set(...SHOULDER); b.castShadow = a.castShadow = b.receiveShadow = a.receiveShadow = true; group.add(b, a); return { group, arm: a };
}

const FLIES = LITE ? 4 : 6;
export function makePeople(scene, envMap, canMaterial, homes, avoid, pilots = [], doors = []) {
  const cloth = physical({ envMap, envMapIntensity: .6, vertexColors: true, roughness: .8 }), list = [], pick = a => a[Math.floor(Math.random() * a.length)];
  const KINDS = [{ coat: '#b3161a', legs: '#a31418', santa: true }, { coat: '#5a3a22' }, { coat: '#1f5a38', legs: '#2c2f36' }, { coat: '#24478f', legs: '#6b5a40', skin: '#8a5a3c' }];
  const add = (kind, x, z, turn, more) => { const it = stand(cloth, kind); scene.add(it.group); list.push({ ...it, x, z, turn, face: 0, wait: 0, wind: -1, leap: -1, ux: 0, uz: 0, seed: list.length * 1.7, kind, bird: null, rude: 0, mood: '', calm: 0, fall: null, ...more }); };
  let tell = null; const say = (k, p, more) => tell?.({ k, i: list.indexOf(p), ...more }), r2 = v => Math.round(v * 100) / 100;
  const flip = (p, long) => { if (!p.bird) { p.bird = new THREE.Mesh(once('bird' + p.kind.coat, () => rudeArm(p.kind.coat, p.kind.skin)), cloth); p.bird.position.set(...SHOULDER); p.group.add(p.bird); } p.rude = long; };
  const spare = new Map(); // loose bodies, shared by people in the same clothes
  for (const [x, z, a] of doors) { // and more of them just inside the open hangars, facing each other until you come by
    const n = LITE ? 2 : 3 + Math.floor(Math.random() * 2), first = Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) {
      const b = a + (i + .5) / n * 6.283, px = x + 1.05 * Math.sin(b), pz = z + 1.05 * Math.cos(b), kind = KINDS[(first + i) % 4]; if (blocked(px, pz, .4)) continue; add(kind, px, pz, Math.atan2(px - x, pz - z), { indoors: true, told: false });
    }
  }
  const crowd = list.length;
  for (let tries = 0; list.length - crowd < (LITE ? 9 : 18) && tries < 600; tries++) { // twos and threes, just outside the doors
    const [x, z] = pick(homes); if (!paved(x, z) || blocked(x, z, 1.6) || avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < 5) || list.some(p => Math.hypot(p.x - x, p.z - z) < (p.indoors ? 9 : 38))) continue;
    const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(), px = x + .85 * Math.cos(a), pz = z + .85 * Math.sin(a); add(KINDS[list.length % 4], px, pz, Math.atan2(px - x, pz - z)); }
  }
  pilots.forEach(([x, z], i) => { if (!blocked(x, z, 1)) add({ ...KINDS[i % 4], beer: false, rc: true }, x, z, Math.random() * 6.28, { rc: true, watch: null }); }); // busy with an airplane: rc.js flies it
  const cans = Array.from({ length: FLIES }, () => { const m = new THREE.Mesh(canGeometry(0), canMaterial); m.castShadow = true; m.visible = false; m.frustumCulled = false; scene.add(m); return { m, on: false, v: new THREE.Vector3(), eta: 0 }; }), to = new THREE.Vector3(), from = new THREE.Vector3();
  const axis = new THREE.Vector3(), lying = new THREE.Quaternion(); let quiet = 3;
  const LEAP = .5, UP = 1.5, DONE = 2.1; // in the air, starting to get up, standing again
  const put = p => (x, y, z, out) => { const c = Math.cos(p.face), s = Math.sin(p.face); out.set(p.x + x * c + z * s, y, p.z - x * s + z * c); };
  function knock(p, you, fast) { // over they go
    const key = p.kind.coat, free = spare.get(key) ?? [], doll = free.pop() ?? makeDoll(scene, cloth, p.kind, FEET); spare.set(key, free); const v = .8 + .25 * Math.random();
    if (you.eye) say('knock', p, { v: [r2(you.vx), r2(you.vz)], fast: r2(fast), at: [r2(p.x), r2(p.z), r2(p.face)] });
    p.face ||= p.turn; doll.launch(put(p), you.vx * v + Math.random() - .5, 1.8 + .28 * fast, you.vz * v + Math.random() - .5, [you.vz * .5, 4 * Math.random() - 2, -you.vx * .5]); p.fall = { doll, key, t: 0, still: 0, rise: -1, left: 0 }; p.leap = p.wind = -1; p.rude = 0; p.mood = ''; p.group.visible = false;
  }
  function tumble(p, dt) {
    const f = p.fall, d = f.doll; f.t += dt; p.group.visible = false;
    if (f.rise < 0) {
      f.left = Math.min(.1, f.left + dt); while (f.left >= 1 / 120) { f.left -= 1 / 120; d.step(); } d.draw(); f.still = d.fast < .6 ? f.still + dt : 0;
      if (f.away && !f.to ? f.t > 11 : f.still > 1.5 || f.t > 7) { const o = d.points[3].p; let x = o.x, z = o.z; for (let i = 0; i < 200 && blocked(x, z, .5); i++) { const a = i * 2.4, r = .03 * i; x = o.x + r * Math.cos(a); z = o.z + r * Math.sin(a); } if (f.to) { [x, z] = f.to; } else say('up', p, { at: [r2(x), r2(z), r2(p.face)] }); p.x = x; p.z = z; d.aim(put(p)); f.rise = 0; }
    } else if ((f.rise += dt / .9) < 1) d.rise(f.rise, .15);
    else { d.group.visible = false; spare.get(f.key).push(d); p.fall = null; p.calm = 2; p.set = false; if (Math.random() < .6) flip(p, 2.8); }
  }
  const MOODS = ['dive', 'dive', 'dive', 'scared', 'scared', 'scared', 'rude', 'rude', 'step', 'step'];
  /** you: { x, z, vx, vz, eye, ready, wide, long (half of what you are riding) }. Returns { bonk } when a beer gets you, { leapt } when somebody had to jump, { rude } when somebody flips you off, { mood } when somebody sees you coming, { hit } when you run into someone. */
  function update(you, t, dt) {
    const news = { bonk: false, thrown: false, leapt: false, rude: false, mood: '', hit: null }, fast = Math.hypot(you.vx, you.vz), hx = you.vx / (fast || 1), hz = you.vz / (fast || 1); quiet -= dt;
    for (const p of list) {
      if (p.fall) { tumble(p, dt); continue; }
      const dx = you.x - p.x, dz = you.z - p.z, d = Math.hypot(dx, dz); p.group.visible = d < (p.indoors ? 90 : 170); if (d > 60) { if (!p.set) { p.group.position.set(p.x, 0, p.z); p.group.rotation.y = p.turn; p.group.scale.setScalar(1); p.set = true; } continue; }
      p.calm -= dt; const ahead = -dx * hx - dz * hz, off = dx * hz - dz * hx; // off: how far they are to one side of your line
      if (you.ready && fast > 2 && Math.abs(ahead) < you.long + .25 && Math.abs(off) < you.wide + .2) { knock(p, you, fast); news.hit = p; continue; }
      if (p.calm <= 0 && p.leap < 0 && you.ready && fast > 2.5 && ahead > 0 && ahead < 3 + 1.25 * fast && Math.abs(off) < 1.5) { // you are driving right at them, and everybody takes it differently
        const s = off < 0 ? -1 : 1, side = [s, -s].find(k => [1, 2.2, 3.4].every(r => !blocked(p.x - hz * k * r, p.z + hx * k * r, .35))) ?? 0;
        if (!p.mood) { p.mood = pick(MOODS); p.wind = -1; if (p.mood === 'dive' && !side) p.mood = 'scared'; if (p.mood === 'rude') flip(p, 3); if (p.mood !== 'dive') { news.mood = p.mood; say('mood', p, { m: p.mood, u: [r2(-hz * side), r2(hx * side)] }); } } p.scare = 1.2; p.ux = -hz * side; p.uz = hx * side;
        if (p.mood === 'dive' && ahead < 2 + .8 * fast) { p.leap = 0; p.far = Math.max(1.6, 2.1 - side * off); p.rude = 0; if (p.bird) { p.bird.visible = false; p.arm.visible = true; } news.leapt = p.rc ? 'rc' : true; say('dive', p, { u: [r2(p.ux), r2(p.uz)], far: r2(p.far), at: [r2(p.x), r2(p.z), r2(p.face)] }); }
      }
      if (p.mood && p.leap < 0) { // a little out of the way, if that
        p.scare -= dt; if (p.scare <= 0) { p.mood = ''; p.calm = .5; } const v = { scared: .75, step: 1.5 }[p.mood] ?? 0, x = p.x + p.ux * v * dt, z = p.z + p.uz * v * dt; if (v && !blocked(x, z, .35)) { p.x = x; p.z = z; }
      }
      if (p.leap >= 0) { // a dive, a lie down, and back up
        const was = Math.min(1, p.leap / LEAP); p.leap += dt; const k = Math.min(1, p.leap / LEAP), a = 1.4 * THREE.MathUtils.smoothstep(k, 0, 1) * (1 - THREE.MathUtils.smoothstep(p.leap, UP, DONE));
        p.x += p.ux * p.far * (k - was); p.z += p.uz * p.far * (k - was); p.group.position.set(p.x, 2.4 * k * (1 - k) + .16 * Math.sin(a), p.z);
        p.group.scale.y = p.group.scale.x; p.group.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.face || p.turn).premultiply(lying.setFromAxisAngle(axis.set(p.uz, 0, -p.ux), a)); p.arm.rotation.x = 2.9 * Math.min(1, a); p.set = false; if (p.leap > DONE) { p.leap = -1; p.mood = ''; p.calm = 1; } continue;
      }
      if (d < 1.7 && you.ready && fast < 2) { const k = Math.min(1.7 - d, 6 * dt), x = p.x - dx / (d || 1) * k, z = p.z - dz / (d || 1) * k; if (!blocked(x, z, .35)) { p.x = x; p.z = z; } } // out of the way, sharpish
      p.wait -= dt; const near = d < (p.indoors ? 24 : 17), want = p.watch && !p.mood ? Math.atan2(p.x - p.watch.x, p.z - p.watch.z) : near || p.mood ? Math.atan2(-dx, -dz) : p.turn; p.face = p.face || p.turn; p.face += Math.atan2(Math.sin(want - p.face), Math.cos(want - p.face)) * Math.min(1, 6 * dt);
      if (near && !p.rc && !p.indoors && d > 3 && p.wait <= 0 && quiet <= 0 && you.ready && p.wind < 0) { p.wind = 0; quiet = 7; p.wait = 16 + 8 * Math.random(); }
      let raise = p.rc ? .85 + .02 * Math.sin(t * 7 + p.seed) : .12 + .06 * Math.sin(t * 1.3 + p.seed);
      if (p.wind >= 0) {
        const was = p.wind; p.wind += dt; raise = p.wind < .55 ? 3.6 * THREE.MathUtils.smoothstep(p.wind, 0, .5) : 3.6 - 2.6 * THREE.MathUtils.smoothstep(p.wind, .55, .72); if (p.wind > 1.1) p.wind = -1;
        if (was < .6 && p.wind >= .6) { // a nice slow lob at where you are going to be
          const c = cans.find(k => !k.on) ?? cans[0], T = .95 + d / 26; from.set(.2, 1.95, -.25).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.face); from.x += p.x; from.z += p.z;
          to.copy(you.eye); to.x += you.vx * T; to.z += you.vz * T; c.m.position.copy(from); c.v.copy(to).sub(from).divideScalar(T); c.v.y += 4.9 * T; c.on = c.m.visible = true; c.eta = T; c.age = 0; c.live = true; news.thrown = true;
        }
      }
      if (p.indoors) { if (d > 24) p.told = false; else if (d < 13 && !p.told && you.ready && fast > 1) { p.told = true; if (Math.random() < .45) { flip(p, 2.6 + 1.2 * Math.random()); news.rude = true; } } } // every head turns, and some of them have something to say
      p.rude -= dt; if (p.bird) { const up = p.rude > 0; p.bird.visible = up; p.arm.visible = !up; if (up) p.bird.rotation.x = -1.3 * (1 - THREE.MathUtils.smoothstep(p.rude, 0, .25)) + .06 * Math.sin(t * 13 + p.seed); }
      const afraid = p.mood === 'scared'; p.cower = (p.cower ?? 0) + ((afraid ? 1 : 0) - (p.cower ?? 0)) * Math.min(1, 9 * dt); if (p.cower > .01) raise += (2.75 + .16 * Math.sin(t * 38) - raise) * p.cower; // hand up, knees bent, shaking
      const odd = you.trip || 0, big = 1 + .6 * odd * Math.sin(t * 1.4 + p.seed * 2); p.group.scale.set(big, big * (1 - .13 * p.cower), big); // odd: you have had too many zins, and they swell and shrink
      p.arm.rotation.x = raise; p.group.position.set(p.x, .012 * Math.max(0, Math.sin(t * 2.2 + p.seed)), p.z); p.group.rotation.set(.16 * p.cower, p.face + .9 * odd * Math.sin(t * 2.1 + p.seed), .035 * Math.sin(t * 1.1 + p.seed) + .035 * p.cower * Math.sin(t * 43)); p.set = false;
    }
    for (const c of cans) if (c.on) {
      const p = c.m.position;
      c.v.y -= 9.8 * dt; p.addScaledVector(c.v, dt); c.m.rotation.x += 9 * dt * (c.age < 6 ? 1 : 0); c.m.rotation.z += 4 * dt; c.eta -= dt; c.age += dt;
      if (p.y < .033) { p.y = .033; c.live = false; c.v.y = Math.abs(c.v.y) > .8 ? -.4 * c.v.y : 0; c.v.x *= .7; c.v.z *= .7; c.m.rotation.set(Math.PI / 2, 0, c.m.rotation.z); if (c.age > 5) c.on = false; }
      if (!c.live) continue; const gap = p.distanceTo(you.eye);
      if (gap < .42 || c.eta <= 0 && gap < .8) { c.live = false; news.bonk = true; c.v.set(-c.v.x * .35 + you.vx, 2.2, -c.v.z * .35 + you.vz); }
      else if (c.eta < -.1) c.live = false;
    }
    return news;
  }
  const ok = v => Number.isFinite(v) && Math.abs(v) < 2000, three = v => Array.isArray(v) && v.length > 1 && v.every(ok);
  return { list, update, cloth, set tell(f) { tell = f; },
    /** Who is standing where, and the same again on somebody else's phone. */
    cast: () => list.map(p => [r2(p.x), r2(p.z), r2(p.turn), KINDS.findIndex(k => k.coat === p.kind.coat), p.rc ? 2 : p.indoors ? 1 : 0]),
    recast(all) {
      for (const p of list) { scene.remove(p.group); if (p.fall) { p.fall.doll.group.visible = false; spare.get(p.fall.key).push(p.fall.doll); } } list.length = 0;
      for (const s of all) if (Array.isArray(s) && s.length === 5 && s.every(ok)) { const kind = KINDS[s[3]] ?? KINDS[0]; add(s[4] === 2 ? { ...kind, beer: false, rc: true } : kind, s[0], s[1], s[2], s[4] === 2 ? { rc: true, watch: null } : s[4] === 1 ? { indoors: true, told: false } : {}); }
    },
    /** Something somebody else did to one of them. */
    play(e) {
      const p = list[e.i]; if (!p) return; const put = () => { if (three(e.at)) [p.x, p.z] = e.at; };
      if (e.k === 'knock' && three(e.v) && ok(e.fast)) { if (p.fall) return; put(); knock(p, { vx: e.v[0], vz: e.v[1] }, Math.min(20, Math.abs(e.fast))); p.fall.away = true; }
      else if (e.k === 'up' && three(e.at)) { if (p.fall) { p.fall.to = e.at.slice(0, 2); if (p.fall.rise < 0) p.fall.t = 8; } else put(); }
      else if (e.k === 'dive' && three(e.u) && !p.fall) { put(); p.leap = 0; p.mood = 'dive'; p.scare = 1; p.ux = e.u[0]; p.uz = e.u[1]; p.far = Math.min(3, Math.abs(ok(e.far) ? e.far : 2)); p.wind = -1; }
      else if (e.k === 'mood' && ['scared', 'rude', 'step'].includes(e.m) && three(e.u) && !p.fall) { p.mood = e.m; p.scare = 1.5; p.ux = e.u[0]; p.uz = e.u[1]; if (e.m === 'rude') flip(p, 3); }
    } };
}
