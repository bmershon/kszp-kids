// The transient ramp, by the cafe: a fuel pump, three places to stop, and airplanes that come out of their hangars, taxi over, wait a while and go home
// again. The ones standing here are the ones giving rides (tours.js).
import * as THREE from 'three';
import { block } from './airport.js';
import { limb, makeRoutes, Merge, soft, tube } from './carts.js';

export const PUMP = { x: 132, z: -64 }, SPOTS = [[106, -62], [120, -62], [144, -62]], IN = -86, OUT = -47;
/** Where nobody else should drive. */
export const RAMP_KEEP = []; for (const [x] of SPOTS.concat([[PUMP.x]])) for (let z = -78; z <= -54; z += 4) for (const d of [-4, 0, 4]) RAMP_KEEP.push([x + d, z]);
const FACING = Math.PI, SPEED = 7.5;

/** The pump, its tank and its sign. */
function pump(scene, material) {
  const m = new Merge(), { x, z } = PUMP; m.add(soft(2.6, .16, 9.4, .05), '#a9a59a', 0, .08, -2.6);
  m.add(soft(.95, 1.75, .6, .05), '#e9e6dc', 0, 1.03, .9).add(soft(.97, .32, .62, .03), '#b3261c', 0, 1.78, .9).add(soft(.6, .34, .04, .01), '#10161a', 0, 1.42, 1.22).add(soft(.34, .22, .04, .01), '#7fd6a0', -.08, 1.44, 1.235).add(soft(.2, .26, .05, .01), '#2a2c30', .3, 1.02, 1.22); // card reader, declined
  m.add(new THREE.TorusGeometry(.24, .035, 8, 24), '#16171a', .62, .85, .9, 0, Math.PI / 2).add(new THREE.TorusGeometry(.2, .035, 8, 24), '#16171a', .69, .85, .9, 0, Math.PI / 2); limb(m, [.6, 1.1, .9], [.55, 1.45, 1.02], .025, '#c9ccd0');
  m.add(new THREE.CapsuleGeometry(.95, 3.4, 8, 26).rotateX(Math.PI / 2), '#f0eee6', 0, 1.55, -3.6); for (const k of [-5, -3.6, -2.2]) m.add(new THREE.TorusGeometry(.965, .03, 6, 30), '#b9b6ad', 0, 1.55, k).add(soft(1.5, .7, .24, .03), '#5a5c60', 0, .5, k); m.add(soft(.06, .34, 2.6, .01), '#2f6fc2', .95, 1.6, -3.6).add(soft(.06, .34, 2.6, .01), '#2f6fc2', -.95, 1.6, -3.6); // blue is 100LL
  for (const [a, b] of [[-1.15, 1.9], [1.15, 1.9], [-1.15, -7], [1.15, -7]]) m.add(tube(.09, 1), '#f0b010', a, .5, b).add(tube(.094, .16), '#1a1b1e', a, .72, b); m.add(tube(.1, .5), '#c8281e', -.8, .42, .9); limb(m, [0, .1, -.4], [0, 3.3, -.4], .05, '#8d9196');
  const g = new THREE.Mesh(m.done(), material); g.position.set(x, 0, z); g.castShadow = g.receiveShadow = true; scene.add(g); block(x, z, 0, -1.2, 1.2, -7.2, 1.9);
  const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 512; c.height = 320; q.fillStyle = '#f4f0e2'; q.fillRect(0, 0, 512, 320); q.fillStyle = '#2f6fc2'; q.fillRect(0, 0, 512, 92); q.textAlign = 'center'; q.fillStyle = '#fff'; q.font = '900 70px Arial'; q.fillText('100LL', 256, 72); q.fillStyle = '#b3261c'; q.font = '900 74px Arial'; q.fillText('RIDES', 256, 176); q.fillStyle = '#22242a'; q.font = '700 36px Arial'; q.fillText('ask any airplane', 256, 226); q.font = '700 28px Arial'; q.fillText('SELF SERVE · NO CHECKS', 256, 286);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; for (const s of [0, Math.PI]) { const board = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.19), new THREE.MeshStandardMaterial({ map, roughness: .7 })); board.position.set(x, 3.1, z - .4 + (s ? -.07 : .07)); board.rotation.y = s; board.castShadow = true; scene.add(board); }
}

/** people: who to steer round. busy(x, z, r): is something in the way there? taken(plane): are you out riding in it? */
export function makeTaxi(scene, fleet, material, people, busy, taken) {
  pump(scene, material); const keep = [...RAMP_KEEP, ...people], routers = new Map(), router = gap => { if (!routers.has(gap)) routers.set(gap, makeRoutes(keep, gap)); return routers.get(gap); };
  const pool = fleet.list.filter(a => !a.spec.heli && !a.spec.balloon), slots = SPOTS.map(([x, z]) => ({ x, z, a: null, mode: '', path: null, s: 0, wait: 0, stuck: 0, speed: 0, due: 0 })), pick = a => a[Math.floor(Math.random() * a.length)]; let recent = [], rest = 6;
  const straight = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l)); return Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]); };
  /** From its door to anywhere on the ramp, with as much room for the wings as there is. */
  const way = (a, x, z) => { const [hx, hz, h] = a.home, front = [hx - Math.sin(h) * 9, hz - Math.cos(h) * 9]; for (const gap of [5.8, 4.2, 2.6]) { const R = router(gap), near = p => Math.min(...R.nodes.map(i => { const q = R.at(i); return Math.hypot(q[0] - p[0], q[1] - p[1]); })); if (gap > 3 && (near(front) > 9 || near([x, z]) > 9)) continue; const r = R.route(front, [x, z]); return [[hx, hz], ...straight([hx, hz], front), ...straight(front, r[0]), ...r.slice(1), ...straight(r.at(-1), [x, z])]; } };
  const next = () => { const free = pool.filter(a => !a.gone && !a.moving && !a.pump && !recent.includes(a.type)), a = pick(free.length ? free : pool.filter(a => !a.gone && !a.moving && !a.pump)); recent = [a.type, ...recent].slice(0, 12); return a; };
  const settle = (k, a) => { a.moving = false; a.pump = true; a.off(); fleet.park(a, k.x, k.z, FACING); Object.assign(k, { a, mode: 'wait', wait: 70 + 70 * Math.random(), path: null }); };
  const send = (k, a, path, mode) => { a.moving = true; a.pump = false; Object.assign(k, { a, path, mode, s: 0, speed: 0, stuck: 0, due: 0 }); };
  /** One airplane, following a spot a little way ahead of it. True: it is there. */
  function roll(k, dt) {
    const { a, path } = k, f = [-Math.sin(a.heading), -Math.cos(a.heading)], reach = a.spec.wide * .5 - a.spec.n; let hold = false; for (const d of [reach + 1.5, reach + 4.5]) if (busy(a.x + f[0] * d, a.z + f[1] * d, 2.6)) hold = true;
    for (const o of slots) if (o !== k && o.a && !o.a.gone) { const dx = o.a.x - a.x, dz = o.a.z - a.z, ahead = dx * f[0] + dz * f[1]; if (ahead > 1 && Math.hypot(dx, dz) < 15 && (o.mode !== 'wait' || Math.abs(dx * f[1] - dz * f[0]) < 6)) hold = true; }
    k.stuck = hold ? k.stuck + dt : Math.max(0, k.stuck - 2 * dt); if (k.stuck > 7) hold = false; if (k.stuck > 11) k.stuck = 0; // waits its turn, for a while
    const far = Math.min(path.length - 1, Math.floor(k.s + 5)), [tx, tz] = path[far], left = Math.hypot(path.at(-1)[0] - a.x, path.at(-1)[1] - a.z), to = Math.atan2(a.x - tx, a.z - tz), off = Math.atan2(Math.sin(to - a.heading), Math.cos(to - a.heading)), ending = far === path.length - 1, want = hold ? 0 : Math.min(SPEED / (1 + 2.2 * Math.abs(off)), ending ? .7 + left * .7 : SPEED);
    k.speed += Math.max(-7 * dt, Math.min(2.2 * dt, want - k.speed)); if (!(ending && left < 1.6)) a.heading += Math.max(-1, Math.min(1, off * 2)) * Math.min(1, k.speed / 2) * dt; a.x += f[0] * k.speed * dt; a.z += f[1] * k.speed * dt;
    while (k.s < path.length - 1 && Math.hypot(path[Math.floor(k.s) + 1]?.[0] - a.x, path[Math.floor(k.s) + 1]?.[1] - a.z) <= Math.hypot(path[Math.floor(k.s)][0] - a.x, path[Math.floor(k.s)][1] - a.z)) k.s++; if (Math.hypot(path[Math.floor(k.s)][0] - a.x, path[Math.floor(k.s)][1] - a.z) > 9) k.s = Math.min(path.length - 1, k.s + 6 * dt);
    a.spin = (a.spin ?? 0) + 34 * dt; fleet.place(a, (k.due -= dt) < 0); if (k.due < 0) k.due = .4; return left < .5 || ending && left < 3 && (path.at(-1)[0] - a.x) * f[0] + (path.at(-1)[1] - a.z) * f[1] < .1;
  }
  router(5.8); slots.forEach((k, i) => { const a = next(); settle(k, a); k.wait = 45 + 55 * i; }); // there is always something to ride in
  return { slots, pump: PUMP, update(dt) {
    rest -= dt; for (const k of slots) {
      const { a } = k; if (!a) { if (rest < 0 && !slots.some(o => o.mode === 'in')) { const b = next(); send(k, b, [...way(b, k.x, IN), ...straight([k.x, IN], [k.x, k.z])], 'in'); rest = 5; } continue; }
      if (a.gone) { if (!taken(a)) { a.pump = a.moving = false; k.a = null; k.mode = ''; rest = Math.max(rest, 4); } else k.wait = Math.max(k.wait, 40); continue; } // out for a ride, or in pieces
      if (k.mode === 'in') { if (roll(k, dt)) settle(k, a); }
      else if (k.mode === 'wait') { if ((k.wait -= dt) < 0 && !slots.some(o => o.mode === 'out' || o.mode === 'in') && !busy(a.x, a.z, 9)) send(k, a, [...straight([k.x, k.z], [k.x, OUT]), ...way(a, k.x, OUT).reverse()], 'out'); }
      else if (roll2(k, dt)) { a.moving = false; a.off(); fleet.park(a, ...a.home); k.a = null; k.mode = ''; rest = 3; }
    }
  } };
  /** Home: nose first as far as its own door, then somebody pushes it in backwards while you are not looking. */
  function roll2(k, dt) { const { a } = k; return roll(k, dt) || Math.hypot(a.x - a.home[0], a.z - a.home[1]) < 7; }
}
