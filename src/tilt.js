// Steer by tipping a phone left or right, like a steering wheel or a tray. Level is straight ahead, however far back you hold it.
const DEAD = 3, FULL = 24; // degrees

/** Which way is up, along the screen's x axis: positive when the left side is the low one. angle is how far the screen has turned. */
export function steer(beta, gamma, angle) {
  const r = Math.PI / 180, x = -Math.cos(beta * r) * Math.sin(gamma * r), y = Math.sin(beta * r);
  const lean = Math.asin(Math.max(-1, Math.min(1, x * Math.cos(angle * r) - y * Math.sin(angle * r)))) / r;
  return Math.sign(lean) * Math.max(0, Math.min(1, (Math.abs(lean) - DEAD) / (FULL - DEAD)));
}

/** How upright the screen is, in degrees: 0 flat on its back, 90 straight up. */
export const upright = (beta, gamma, angle) => { const r = Math.PI / 180, x = -Math.cos(beta * r) * Math.sin(gamma * r), y = Math.sin(beta * r); return Math.atan2(x * Math.sin(angle * r) + y * Math.cos(angle * r), Math.cos(beta * r) * Math.cos(gamma * r)) / r; };

/** Returns a function giving -1 (right) to 1 (left), always 0 where there is no tilt sensor or it is switched off.
 *  For a helicopter: on() if it is working, level() makes the way you are holding it now the middle, fore() is 1 tipped away from you, -1 toward you. */
export function makeTilt(button) {
  const Sensor = globalThis.DeviceOrientationEvent; let wanted = true, sensed = false, turn = 0, settled = false, up = 40, middle = 40, hard = false;
  if (!Sensor || !matchMedia('(pointer: coarse)').matches) { button.hidden = true; return Object.assign(() => 0, { on: () => false, hard: () => false, level() {}, fore: () => 0 }); }
  const show = () => { const on = wanted && sensed; document.body.classList.toggle('tilting', on); button.setAttribute('aria-pressed', on); };
  addEventListener('deviceorientation', e => {
    if (e.beta === null || e.gamma === null) return;
    turn = steer(e.beta, e.gamma, screen.orientation?.angle ?? globalThis.orientation ?? 0);
    { const r = Math.PI / 180, q = (screen.orientation?.angle ?? globalThis.orientation ?? 0) * r; hard = Math.abs(-Math.cos(e.beta * r) * Math.sin(e.gamma * r) * Math.cos(q) - Math.sin(e.beta * r) * Math.sin(q)) > .68; } // past 43 degrees
    up = upright(e.beta, e.gamma, screen.orientation?.angle ?? globalThis.orientation ?? 0);
    if (!sensed) { sensed = settled = true; show(); }
  });
  const ask = async () => { // iPhones want permission, and only let you ask during a tap
    if (settled || !Sensor.requestPermission) return;
    settled = true; try { await Sensor.requestPermission(); } catch { settled = false; } // too early: the next tap asks again
  };
  addEventListener('touchend', ask); addEventListener('click', ask);
  button.addEventListener('click', () => { if (sensed) { wanted = !wanted; show(); } });
  return Object.assign(() => wanted && sensed ? turn : 0, { on: () => wanted && sensed, hard: () => wanted && sensed && hard, level() { middle = up; }, fore() { let d = middle - up; if (d > 180) d -= 360; if (d < -180) d += 360; return Math.sign(d) * Math.max(0, Math.min(1, (Math.abs(d) - DEAD) / (FULL - 4 - DEAD))); } });
}
