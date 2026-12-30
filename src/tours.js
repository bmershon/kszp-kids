// Rides. You get in, and the airplane or helicopter flies its own routine (RIDES in script.js) and brings you back. Each one is worked out as you
// climb in: a path flown a couple of metres at a time, then how fast it can go along it, then how it leans, all read back thirty times a second.
import * as THREE from 'three';
import { RIDES } from './script.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, G = 9.81, TAU = 2 * PI, HZ = 30, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), Y = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
const RUN = Math.atan(.113), RIVER = x => 214 + .113 * x, HEADS = { north: 0, west: PI / 2, south: PI, east: -PI / 2 }; // the riverbed, a little south of where the Pitts practices
const mod = a => { a %= TAU; if (a < 0) a += TAU; return a > TAU - 1e-6 ? 0 : a; };

/** The shortest way from one place and heading to another without turning tighter than R: turn, straight, turn. As [length, bend] pieces. */
export function route(x0, z0, h0, x1, z1, h1, R) {
  const dx = z0 - z1, dy = x0 - x1, D = Math.hypot(dx, dy) / R, th = Math.atan2(dy, dx), a = mod(h0 - th), b = mod(h1 - th), sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), c = Math.cos(a - b); let best = null;
  const offer = (one, p2, two, turns) => { if (p2 < 0) return; const p = Math.sqrt(p2), [t, q] = two(p), l = (t + p + q) * R; if (!best || l < best.l) best = { l, parts: [[t * R, turns[0] / R], [p * R, 0], [q * R, turns[1] / R]] }; };
  offer(0, 2 + D * D - 2 * c + 2 * D * (sa - sb), () => { const k = Math.atan2(cb - ca, D + sa - sb); return [mod(k - a), mod(b - k)]; }, [1, 1]);
  offer(0, 2 + D * D - 2 * c + 2 * D * (sb - sa), () => { const k = Math.atan2(ca - cb, D - sa + sb); return [mod(a - k), mod(k - b)]; }, [-1, -1]);
  offer(0, -2 + D * D + 2 * c + 2 * D * (sa + sb), p => { const k = Math.atan2(-ca - cb, D + sa + sb) - Math.atan2(-2, p); return [mod(k - a), mod(k - b)]; }, [1, -1]);
  offer(0, -2 + D * D + 2 * c - 2 * D * (sa + sb), p => { const k = Math.atan2(ca + cb, D - sa - sb) - Math.atan2(2, p); return [mod(a - k), mod(b - k)]; }, [-1, 1]);
  return best;
}
/** How fast it can be going at every point: never more than it wants, nor quicker than it can gain or lose speed on the way. */
function pace(S) {
  for (let i = 1; i < S.length; i++) S[i].v = Math.min(S[i].v, Math.sqrt(S[i - 1].v ** 2 + 2 * S[i].gain * S[i].ds));
  for (let i = S.length - 2; i >= 0; i--) S[i].v = Math.min(S[i].v, Math.sqrt(S[i + 1].v ** 2 + 2 * S[i].lose * S[i + 1].ds));
  let t = 0; for (let i = 0; i < S.length; i++) { if (i) t += S[i].dt || 2 * S[i].ds / Math.max(.5, S[i].v + S[i - 1].v); S[i].t = t; } return t;
}
const blur = (a, w) => { const n = a.length, sum = new Float64Array(n + 1), o = new Float32Array(n); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + a[i]; for (let i = 0; i < n; i++) { const p = Math.max(0, i - w), q = Math.min(n, i + w + 1); o[i] = (sum[q] - sum[p]) / (q - p); } return o; };
/** Thirty times a second: at(i) gets the sample before, the one after and how far between. */
function clock(S, total, at) { let j = 0; const n = Math.ceil(total * HZ) + 1; for (let i = 0; i < n; i++) { const t = Math.min(total, i / HZ); while (j < S.length - 2 && S[j + 1].t <= t) j++; at(i, S[j], S[j + 1], clamp((t - S[j].t) / (S[j + 1].t - S[j].t || 1), 0, 1)); } return n; }

function airplane(spec, steps) {
  const [stall, cruise, push, , acro] = spec.fly, v0 = Math.min(acro ? 62 : 52, cruise * .92), R = v0 * v0 / (G * Math.tan(acro ? 1.05 : .84)), tight = v0 * v0 / (G * (acro ? 4.4 : 2.9)), S = [], said = []; let base = 0;
  const p = V(386, 0, 0), f = V(-1, 0, 0), u = V(0, 1, 0), r = V(), add = o => S.push({ p: p.clone(), f: f.clone(), u: u.clone(), v: v0, bank: 0, tip: 0, tumble: 0, gain: 7, lose: 9, ds: 0, dt: 0, ground: false, smoke: false, ...o });
  const spin = (axis, a) => { f.applyAxisAngle(axis, a).normalize(); u.applyAxisAngle(axis, a); u.addScaledVector(f, -u.dot(f)).normalize(); }, level = () => { f.y = 0; f.normalize(); u.set(0, 1, 0); }, head = () => Math.atan2(-f.x, -f.z);
  /** Some metres of flying, with this much pulling, rolling or tumbling spread along it. */
  const go = (len, { pitch = 0, roll = 0, tumble = 0, v = 0, bank = 0, smoke = true } = {}) => { const n = Math.max(1, Math.ceil(len / (tumble ? .3 : 2))), d = len / n; for (let i = 1; i <= n; i++) { const half = () => { if (pitch) spin(r.crossVectors(f, u).normalize().clone(), pitch / n / 2); if (roll) spin(f.clone(), roll / n / 2); }; half(); p.addScaledVector(f, d); half(); add({ ds: d, tumble: tumble * i / n, bank: typeof bank === 'function' ? bank(i / n) : bank, v: v || Math.sqrt(Math.max((.42 * v0) ** 2, v0 * v0 - 1.8 * G * (p.y - base))), smoke: smoke && !!acro }); } };
  const pull = (a, R = tight) => go(Math.abs(a) * R, { pitch: a }), top = .86 * v0 * v0 / (1.8 * G);
  /** Round to a place and heading, changing height on the way. */
  const fly = (x, z, h, y, slow = 1) => { go(50, { smoke: false }); level(); const w = route(p.x, p.z, head(), x, z, h, R), y0 = p.y; let done = 0, at = head(); for (const [len, k] of w.parts) { const n = Math.ceil(len / 2), d = len / (n || 1); for (let i = 0; i < n; i++) { at += k * d / 2; f.set(-Math.sin(at), 0, -Math.cos(at)); p.addScaledVector(f, d); at += k * d / 2; done += d; const s = done / w.l, was = p.y; p.y = y0 + (y - y0) * ease(s); f.y = (p.y - was) / d; f.normalize(); add({ ds: d, bank: Math.atan(v0 * v0 * slow * slow * k / G), v: v0 * slow }); } } p.y = y; f.set(-Math.sin(h), 0, -Math.cos(h)); u.set(0, 1, 0); base = y; };
  const pass = (dir, y) => { // onto a line down the riverbed, wherever is the shortest way round
    const sign = dir === 'west' ? 1 : -1, h = dir === 'west' ? PI / 2 - RUN : -PI / 2 - RUN; let best = null; for (let x = -500; x <= 500; x += 50) { const l = route(p.x, p.z, head(), x, RIVER(x), h, R).l + 3 * Math.max(0, -sign * x - 50); if (!best || l < best[0]) best = [l, x]; } fly(best[1], RIVER(best[1]), h, y); go(90, { smoke: false }); };
  const DO = {
    loop: n => { for (let i = 0; i < n; i++) pull(TAU); }, roll: n => { go(20); go(Math.abs(n) * v0 * TAU / Math.max(1.6, spec.fly[3]), { roll: TAU * n }); go(20); }, slow: n => go(n * 260, { roll: TAU * n }), points: n => { for (let i = 0; i < n; i++) { go(14, { roll: TAU / n }); go(34); } },
    barrel: () => { level(); const o = p.clone(), F = f.clone(), side = V().crossVectors(f, Y), L = 6.5 * v0, n = Math.ceil(L / 2), wide = v0 * .3, was = V(); for (let i = 1; i <= n; i++) { const a = TAU * ease(i / n); was.copy(p); p.copy(o).addScaledVector(F, L * i / n).addScaledVector(Y, wide * (1 - Math.cos(a))).addScaledVector(side, -wide * Math.sin(a)); const d = f.subVectors(p, was).length(); f.divideScalar(d); u.copy(Y).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)); u.addScaledVector(f, -u.dot(f)).normalize(); add({ ds: d, smoke: !!acro }); } level(); }, wag: n => go(n * 1.5 * v0, { bank: k => .7 * Math.sin(k * n * TAU) * Math.sin(PI * k) }),
    cuban: () => { pull(1.25 * PI); go(30); go(40, { roll: PI }); go(Math.max(4, (p.y - base) * Math.SQRT2 - tight * .83)); pull(PI / 4); }, immelmann: () => { pull(PI); go(50, { roll: PI }); base = p.y; }, splits: () => { go(50, { roll: PI }); base = p.y - 2 * tight; pull(PI); },
    hammer: () => { pull(PI / 2); go(Math.max(20, top - tight)); for (let i = 1; i <= 50; i++) { spin(u.clone(), PI / 50); add({ dt: .036, v: 2.5, smoke: true }); } go(Math.max(20, top - tight)); pull(PI / 2); },
    knife: m => { go(24, { roll: PI / 2 }); go(m); go(24, { roll: -PI / 2 }); }, inverted: m => { go(40, { roll: PI }); go(m); go(40, { roll: PI }); }, float: () => { pull(.55, tight * 1.3); go(4.2 * v0, { pitch: -1.1 }); pull(.55, tight * 1.3); },
    spin: n => { pull(.45); go(20, { v: stall }); go(30, { pitch: -PI / 2 - .45, v: stall * .8 }); go(n * 22, { roll: -TAU * n, v: stall * .9 }); base = 32; go(Math.max(20, p.y - base - tight)); pull(PI / 2); }, // stalled, over, and round
    tumble: n => { pull(PI / 2); go(top * .6); go(26, { v: 11, tumble: -TAU * n }); for (let i = 1; i <= 40; i++) { spin(u.clone(), PI / 40); add({ dt: .03, v: 2.5, smoke: true }); } go(top * .6 + 26); pull(PI / 2); },
    hang: s => { pull(PI / 2); go(top * .55); go(s * 2.4, { v: 2.4, roll: .9 * s }); for (let i = 1; i <= 50; i++) { spin(u.clone(), PI / 50); add({ dt: .036, v: 4, smoke: true }); } go(top * .55 + s * 2.4); pull(PI / 2); },
  };
  // Away: along Runway 22 with the tail coming up, then a climb.
  const off = 1.12 * stall, need = off * off / (2 * push * .85), sit = spec.sit; add({ v: .1, ground: true, tip: sit, gain: push * .85 }); for (let s = 2; s <= need; s += 2) { p.x -= 2; const k = s / need; add({ ds: 2, ground: true, gain: push * .85, tip: sit * (1 - ease(clamp(k * 2.2, 0, 1))) + .1 * ease(clamp(k * 6 - 5, 0, 1)), smoke: false }); }
  { const L = acro ? 330 : 420, y = acro ? 56 : 36; for (let s = 2; s <= L; s += 2) { const was = p.y; p.x -= 2; p.y = y * ease(s / L); f.set(-2, p.y - was, 0).normalize(); add({ ds: 2, gain: 3, tip: .05 * (1 - s / L), ground: p.y < .02 }); } level(); base = p.y; }
  for (const k of steps) {
    if (k.pass) k.pass === 'runway' ? fly(420, 0, PI / 2, k.y ?? 5) : pass(k.pass, k.y ?? (acro ? 40 : 30)); else if (k.to) fly(k.to[0], k.to[1], HEADS[k.dir], k.y ?? 60); if (k.say) said.push([S.length - 1, k.say, k.small ?? '']); if (k.pass === 'runway') go(780, { smoke: true });
    if (k.level) go(k.level, { smoke: false }); for (const [name, n] of Object.entries(k)) if (DO[name]) { DO[name](n === true ? 1 : n); u.addScaledVector(Y, .001).normalize(); go(16); }
  }
  // Home: a long left turn to line up, down a gentle slope, a flare, and brakes.
  const DOWN = 300, slope = .1, y = 32, x = DOWN + y / slope; fly(x + 50, 0, PI / 2, y, .82); said.push([S.length - 1, 'home']); const slowly = 1.28 * stall; while (p.x > DOWN) { const was = p.y, left = p.x - 2 - DOWN; p.x -= 2; p.y = left > 90 ? Math.min(y, 3.2 + (left - 90) * (y - 3.2) / (x + 50 - DOWN - 90)) : 3.2 * (left / 90) ** 2; if (left <= 0) p.y = 0; f.set(-2, p.y - was, 0).normalize(); add({ ds: 2, v: left > 120 ? slowly : 1.12 * stall, lose: 2.2, tip: .06 + (left < 90 ? .07 * (1 - left / 90) : 0) }); }
  f.set(-1, 0, 0); const roll = (1.12 * stall) ** 2 / (2 * 3); for (let s = 0; s < roll; s += 2) { p.x -= 2; add({ ds: 2, v: s + 2 >= roll ? .1 : 1.12 * stall, lose: 3, ground: true, tip: sit * ease(clamp(s / roll, 0, 1)) + .1 * (1 - ease(clamp(s / roll * 3, 0, 1))) }); } for (let i = 0; i < 30; i++) add({ dt: 1 / 30, v: .1, ground: true, tip: sit });

  const total = pace(S), pos = [], quat = [], bank = [], tip = [], tum = [], flags = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), Q = new THREE.Quaternion(); const qs = S.map(s => { r.crossVectors(s.f, s.u).normalize(); return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(r, V().crossVectors(r, s.f), s.f.clone().negate())); });
  S.forEach((s, i) => { s.q = qs[i]; }); const n = clock(S, total, (i, a, b, k) => { pos.push(V().lerpVectors(a.p, b.p, k)); quat.push(new THREE.Quaternion().slerpQuaternions(a.q, b.q, k)); bank.push(a.bank + (b.bank - a.bank) * k); tip.push(a.tip + (b.tip - a.tip) * k); tum.push(a.tumble === 0 || b.tumble === 0 ? 0 : a.tumble + (b.tumble - a.tumble) * k); flags.push((b.ground ? 1 : 0) | (b.smoke ? 2 : 0)); });
  const lean = blur(blur(bank, 17), 14), nose = blur(tip, 9); for (let i = 0; i < n; i++) quat[i].multiply(q.setFromAxisAngle(Z, lean[i])).multiply(Q.setFromAxisAngle(X, nose[i] + tum[i])); // it takes a moment to roll into a turn
  return { pos, quat, flags, said: said.map(([i, ...w]) => [S[i].t, ...w]), total };
}

/** at: { x, y, z, heading } where it is parked. ctx.target: [x, z] what to drop on. ctx.roof(x, z): how high the top of a hangar is. */
function helicopter(spec, steps, at, ctx) {
  const S = [], said = [], p = V(at.x, at.y, at.z), v0 = spec.fly[1] * .62; let yaw = at.heading; const add = o => S.push({ p: p.clone(), v: v0, gain: 4.2, lose: 3.4, ds: 0, dt: 0, turn: 0, over: 0, rolled: 0, ground: false, drop: false, ...o });
  const wait = (s, o = {}) => { const n = Math.ceil(s * HZ); for (let i = 1; i <= n; i++) add({ dt: 1 / HZ, v: .05, ...o, turn: o.turn ? o.turn * (ease(i / n) - ease((i - 1) / n)) : 0 }); };
  const run = (points, { v = v0, flip = 0, roll = 0, drop = null } = {}) => { const c = new THREE.CatmullRomCurve3([p.clone(), ...points.map(a => V(...a))], false, 'centripetal'); c.arcLengthDivisions = 60 * points.length; const L = c.getLength(), n = Math.max(2, Math.ceil(L / .5)), T = [0, 1, 2].map(() => V()); let k = 0; for (let i = 1; i <= n; i++) { c.getPointAt(i / n, T[0]); c.getPointAt(Math.max(0, i / n - 4 / L), T[1]); c.getPointAt(Math.min(1, i / n + 4 / L), T[2]); const a = V().subVectors(T[0], T[1]), b = V().subVectors(T[2], T[0]); k = a.length() && b.length() ? a.angleTo(b) / 4 : 0; p.copy(T[0]); const m = ease(clamp((i / n - .36) / .34, 0, 1)) * TAU; add({ ds: L / n, v: i === n ? .05 : Math.min(v, Math.sqrt(11 / Math.max(.004, k))), over: flip * m, rolled: roll * m, drop: !!drop && Math.hypot(p.x - drop[0], p.z - drop[1]) < 15 }); } };
  const down = (x, z, y) => { run([[x, y, z]], { v: 4.5 }); };
  add({ v: .05, ground: true }); wait(3, { ground: true });
  for (const k of steps) {
    if (k.say) said.push([S.length - 1, k.say, k.small ?? '']);
    if (k.up) run([[p.x, k.up, p.z]], { v: 6 }); if (k.go) run(k.go.map(([x, y, z]) => [x, y, z]), k); if (k.hover) wait(k.hover, { turn: k.turn ?? 0 });
    if (k.roof) { const [x, z] = k.roof, y = ctx.roof(x, z) + spec.cg; run([[(p.x + x) / 2, y + 22, (p.z + z) / 2], [x, y + 9, z]], { v: k.v ?? v0 }); down(x, z, y); wait(k.wait ?? 6, { ground: true }); run([[x, y + 14, z]], { v: 5 }); }
    if (k.drop) { const [x, z] = ctx.target, ahead = 22, y = 14 + spec.cg; run([[x + 110, 34, z + 24], [x + 62, y, z]], { v: 24 }); run([[x, y, z], [x - 90, y + 14, z + 6]], { v: 17, drop: [x + ahead, z] }); }
  }
  said.push([S.length - 1, 'home']); { const far = Math.hypot(at.x - p.x, at.z - p.z); if (far > 3) run([[(p.x + at.x) / 2, Math.max(26, p.y * .7), (p.z + at.z) / 2 + 20], [at.x, at.y + 12, at.z]]); if (Math.abs(p.y - at.y - 12) > 1 && far <= 3) run([[at.x, at.y + 12, at.z]], { v: 7 }); wait(2.4, { settle: true }); down(at.x, at.z, at.y); wait(1.6, { ground: true, settle: true }); }

  // Where it points and how it leans come out of how it moves.
  const total = pace(S), pos = [], over = [], rolled = [], turn = [], flags = [], settle = []; let last = -1; const n = clock(S, total, (i, a, b, k) => { pos.push(V().lerpVectors(a.p, b.p, k)); const wrap = (x, y) => y < x - 3 ? x : x + (y - x) * k; over.push(b.over === 0 ? 0 : wrap(a.over, b.over)); rolled.push(b.rolled === 0 ? 0 : wrap(a.rolled, b.rolled)); turn.push(b === last ? 0 : b.turn); last = b; flags.push((b.ground ? 1 : 0) | (b.drop ? 4 : 0)); settle.push(b.settle); });
  const diff = a => a.map((_, i) => (a[Math.min(n - 1, i + 1)] - a[Math.max(0, i - 1)]) * HZ / 2), vx = blur(diff(pos.map(o => o.x)), 5), vz = blur(diff(pos.map(o => o.z)), 5), ax = blur(diff([...vx]), 10), az = blur(diff([...vz]), 10), quat = [], e = new THREE.Euler(), q = new THREE.Quaternion(); let rate = 0;
  for (let i = 0; i < n; i++) {
    const speed = Math.hypot(vx[i], vz[i]); let want = 0; const to = settle[i] ? at.heading : speed > 3 ? Math.atan2(-vx[i], -vz[i]) : null; if (to !== null && !(flags[i] & 1 && i < n - 60)) { const d = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)); want = clamp(d * 2.2, -1.5, 1.5); } rate += (want - rate) * Math.min(1, 5 / HZ); if (flags[i] & 1) rate = 0; yaw += rate / HZ + turn[i];
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), run = vx[i] * fx + vz[i] * fz, push = ax[i] * fx + az[i] * fz, side = ax[i] * -fz + az[i] * fx, on = flags[i] & 1 ? 0 : 1; quat.push(new THREE.Quaternion().setFromEuler(e.set(clamp(-push / G * .8 - run * .0035, -.45, .45) * on, yaw, clamp(-Math.atan(side / G), -.95, .95) * on, 'YXZ')).multiply(q.setFromAxisAngle(X, over[i])).multiply(q.setFromAxisAngle(Z, rolled[i])));
  }
  return { pos, quat, flags, said: said.map(([i, ...w]) => [S[i].t, ...w]), total };
}

/** The whole ride for this type: pos and quat thirty times a second (heights from the bottom of it for an airplane, its middle for a helicopter), said: [when, big, small]. */
export function tour(type, spec, at, ctx) { const ride = RIDES[type] ?? RIDES[spec.heli ? 'r44' : 'c172']; return { rate: HZ, title: ride.title, says: ride.says, ...(spec.heli ? helicopter(spec, ride.do, at, ctx) : airplane(spec, ride.do)) }; }
