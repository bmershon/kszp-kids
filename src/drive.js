// How things move. The cart has four tires that only grip so much, weight that shifts, and a handbrake. The Onewheel
// leans to turn, and pushes back when you ask it for more than it has. Ask again and it stops being polite.
import { paved } from './airport.js';

const G = 9.8, FRONT = .92, BACK = .78, LONG = FRONT + BACK, SPIN = .8, H = 1 / 240, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** How well things grip there. wet: 0 to 1. */
export const grip = (x, z, wash, wet = 0) => (wash ? .62 : paved(x, z) ? 1.08 - .3 * wet : .68 - .16 * wet);

export function makeDrive() {
  const s = { side: 0, spin: 0, slip: 0, hard: 0, pitch: 0, sway: 0, heave: 0, push: 0, dive: 0, ax: 0, ay: 0 }, spring = { p: 0, r: 0, y: 0 }; // side: sliding to the left, m/s; slip, 0 to 1: how much the tires are giving up
  /** Springs under the seat: they lean out of turns, dip under brakes, and find every bump. */
  function settle(ax, ay, speed, rough, t, dt) {
    const n = Math.ceil(dt / .008), h = dt / n, v = Math.abs(speed), bump = rough * Math.min(1, v / 5);
    for (let i = 0; i < n; i++) { spring.p += (-150 * (s.pitch - .0085 * ax) - 13 * spring.p + bump * 9 * Math.sin(t * 23 + 1.3 * Math.sin(t * 7))) * h; spring.r += (-130 * (s.sway + .0125 * ay) - 11 * spring.r + bump * 11 * Math.sin(t * 19 + 2 * Math.sin(t * 5.3))) * h; spring.y += (-260 * s.heave - 15 * spring.y + bump * 5 * Math.sin(t * 29 + 3 * Math.sin(t * 3.1))) * h; s.pitch += spring.p * h; s.sway += spring.r * h; s.heave += spring.y * h; }
    s.pitch = clamp(s.pitch, -.12, .12); s.sway = clamp(s.sway, -.14, .14); s.heave = clamp(s.heave, -.06, .06);
  }
  return Object.assign(s, {
    reset() { Object.assign(s, { side: 0, spin: 0, slip: 0, push: 0, dive: 0 }); },
    jolt(k) { spring.y += k; spring.p += k * .6; },
    /** go: the pedals, -1 to 1. steer: -1 (right) to 1. pep: a zin. mu: grip. knock: { x, z } gets added to your speed, in world space. Changes ride.speed and ride.heading. */
    cart(ride, go, steer, brake, pep, mu, knock, t, dt) {
      const sn = Math.sin(ride.heading), cs = Math.cos(ride.heading); let u = ride.speed - knock.x * sn - knock.z * cs, v = s.side - knock.x * cs + knock.z * sn; if (knock.x || knock.z) { s.spin += clamp((knock.x * cs - knock.z * sn) * -.35, -3, 3); knock.x = knock.z = 0; }
      const top = 12.5 + 5 * pep, n = Math.max(1, Math.ceil(dt / H)), h = dt / n, wild = Math.min(.55, Math.atan(LONG * G * mu * 1.12 / Math.max(1, u * u))), turn = steer * (wild + (brake ? .12 : 0)), dir = u < -.2 ? -1 : 1; let ax = 0, ay = 0, lost = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.max(1.4, Math.abs(u)), load = clamp(s.ax * .32 / LONG, -2.4, 2.4), nf = G * BACK / LONG - load, nr = G * FRONT / LONG + load;
        const pedal = go > 0 ? go * (u < 0 ? 9 : (5.4 + 4 * pep) * Math.max(0, 1 - u / top) ** .7) : go < 0 ? (u > .3 ? 8.5 * go : go * 3.4 * Math.max(0, 1 + u / 3.6)) : 0, hold = brake ? -Math.sign(u) * Math.min(5.2 * mu, Math.abs(u) / h) : 0, drive = clamp(pedal, -mu * G, mu * G) + hold - (go ? .05 : .3) * u;
        const used = Math.min(.92, Math.abs(brake ? 5.2 * mu : go > 0 ? pedal : pedal * .5) / (mu * nr)), rear = 1.06 * mu * nr * (brake ? .34 : Math.sqrt(1 - used * used)), af = turn * dir - Math.atan2(v + FRONT * s.spin, w), ar = -Math.atan2(v - BACK * s.spin, w), bite = (a, most) => { const q = a * 9; return most * q / Math.sqrt(1 + q * q); };
        const ff = bite(af, mu * nf), fr = bite(ar, rear); lost = Math.max(lost, Math.abs(ar) * 2.4 - .28, brake && Math.abs(u) > 1.5 ? .5 : 0); ax = drive - ff * Math.sin(turn) * dir; ay = ff + fr;
        u += (ax + s.spin * v) * h; v += (ay - s.spin * u) * h; s.spin += (FRONT * ff - BACK * fr) / SPIN * h - s.spin * .5 * h; const still = Math.exp(-(Math.abs(u) < .8 ? 9 : 0) * h); v *= still; s.spin *= still; ride.heading += s.spin * h;
      }
      if (!go && Math.abs(u) < .25) u *= Math.exp(-6 * dt); ride.speed = clamp(u, -6, top + 8); s.side = v; lost = Math.max(lost, (Math.abs(ay) / (mu * G) - .84) * 3.4); s.slip += (clamp(lost, 0, 1) * Math.min(1, Math.hypot(u, v) / 3) - s.slip) * Math.min(1, 14 * dt); s.ax += (ax - s.ax) * Math.min(1, 12 * dt); s.ay = ay;
      settle(s.ax, ay, u, mu < .8 ? 1 : .22, t, dt); return ay;
    },
    /** The board: a lean, and how fast it goes round for one. Returns 'push' when it starts pushing back, 'dive' when it has had enough. */
    board(ride, go, mu, pep, t, dt) {
      const v = Math.abs(ride.speed), most = (mu < .8 ? 5.4 : 8.6) + 3 * pep, rate = Math.min(2.6, G * Math.tan(.72 * Math.abs(ride.roll)) / Math.max(1.6, v)) * Math.sign(ride.roll); s.spin = rate; ride.heading += rate * dt; s.side = 0; s.slip = 0;
      const was = s.push; s.push = clamp(s.push + (go > .5 && v > most - (s.push > .1 ? 2.6 : 1) ? .4 : -1.6) * dt, 0, 1); if (s.push >= 1) s.dive += dt; else s.dive = Math.max(0, s.dive - 2 * dt);
      ride.speed = Math.max(-1.5, ride.speed + (ride.lean * 3.4 * (1 - s.push * .5) - ride.speed * .22 - (v > most ? (v - most) * 3 * Math.sign(ride.speed) : 0) - 1.2 * s.push * Math.max(0, v - most + 1.2)) * dt);
      settle(0, 0, v, mu < .8 ? .8 : .15, t, dt); if (s.dive > 2.2) { s.dive = s.push = 0; return 'dive'; } return was < .5 && s.push >= .5 ? 'push' : '';
    },
  });
}
