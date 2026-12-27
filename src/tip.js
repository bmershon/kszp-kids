// Your golf cart is tall, narrow and badly driven. Corner too hard and it goes up on two wheels; feather the steering
// near the balance point and it stays there; let go and it drops back; overdo it and it goes over, and so do you (main.js
// blacks you out). There are 300 lbs of batteries under the seat, so the weight is low and it drops hard.
const EDGE = .585, HALF = .5, HIGH = .6, LOW = .1, G = 9.8, GRIP = 11, SIDE = 1.54, GONE = 1.25;
export const BALANCE = Math.atan(HALF / HIGH); // where it neither falls back nor over
/** Where the cart's origin is for a lean, sideways (positive right) and up: it tips about the wheels still on the ground. */
export const place = angle => ({ across: (angle > 0 ? -1 : 1) * EDGE * (1 - Math.cos(angle)), up: EDGE * Math.sin(Math.abs(angle)) });

export function makeTip() {
  const s = { angle: 0, rate: 0, over: 0, held: 0, best: 0, wind: 0 }; // angle: positive leans left. over: seconds since it went; it stays over until reset
  let side = 1;
  return Object.assign(s, {
    reset() { s.angle = s.rate = s.over = s.held = s.wind = 0; },
    /** Knocked: positive to the left. */
    shove(k) { if (!s.over) s.rate += k; },
    /** A gust or a lance, in m/s², dying away over about half a second: positive to the left. */
    gust(k) { if (!s.over) s.wind = k; },
    /** The tires only hold so much: how fast it can turn at this speed. */
    turn: (rate, speed) => { const most = GRIP / Math.max(.1, Math.abs(speed)); return Math.max(-most, Math.min(most, rate)); },
    /** turning in radians a second, positive left. Returns 'over' the moment it goes, 'down' when all four are back. */
    update(turning, speed, tipsy, t, dt) {
      if (s.over) { const o = s.over += dt, k = Math.min(1, o / .1); s.angle = side * (GONE + (SIDE - GONE) * k - (o > .1 ? .09 * Math.exp(-6 * (o - .1)) * Math.abs(Math.sin(14 * (o - .1))) : 0)); return ''; }
      const push = -turning * speed + s.wind, was = s.angle; let event = ''; s.wind *= Math.exp(-3.2 * dt);
      for (let n = Math.ceil(dt / .008), h = dt / n, i = 0; i < n; i++) {
        const lean = Math.sign(s.angle) || Math.sign(s.rate) || Math.sign(push), a = Math.abs(s.angle), out = push * lean, hold = Math.max(0, Math.min(1, (out - 1) / 7)); let r = s.rate * lean;
        let fall = -G * (HALF * Math.cos(a) - (LOW + (HIGH - LOW) * hold) * Math.sin(a)); // under the balance point it wants back down, past it over; let go and the batteries win
        const easy = Math.min(1, Math.abs(speed) / 4) * Math.max(0, 1 - Math.abs(a - BALANCE) / .5) * Math.max(0, 1 - Math.max(0, out) / 7) * (a > .1 ? 1 : 0);
        fall *= 1 - .4 * easy * hold; // you throw your weight about, which helps
        r += (fall + out * (HIGH * Math.cos(a) + HALF * Math.sin(a)) + easy * tipsy * .9 * Math.sin(t * 2.7)) / (.6 + .9 * hold) * h; r = Math.min(a > BALANCE + .15 ? 6 : 1.3, r * Math.exp(-(a > .1 && (r > 0 || hold) ? .3 + 4 * easy : 0) * h));
        let next = a + r * h; if (next <= 0) { next = 0; r = r < -1.2 ? -.22 * r : 0; } // lands, maybe with a bounce
        s.angle = next * lean; s.rate = r * lean;
        if (next > GONE) { side = lean; s.over = 1e-6; s.angle = side * GONE; s.rate = s.held = 0; return 'over'; }
      }
      if (Math.abs(s.angle) > .1) { s.held += dt; s.best = Math.max(s.best, s.held); } else { if (Math.abs(was) > .1 && s.held > .4) event = 'down'; s.held = 0; }
      return event;
    },
  });
}
