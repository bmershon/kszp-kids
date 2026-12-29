// The camera behind you: it swings wide in a slide, pulls back with speed, squeezes past walls, and never goes through one.
import * as THREE from 'three';
import { blocked, roof } from './airport.js';
import { land } from './flight.js';

export function makeChase(camera) {
  const at = new THREE.Vector3(), want = new THREE.Vector3(), aim = new THREE.Vector3(), focus = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(); let yaw = 0, fresh = true, out = 5, idle = 0, turn = 0, tip = 0;
  return { reset() { fresh = true; },
    /** target: { x, y, z } to look at, heading, back and high in metres, slide (which way it is really going, off the heading), look { yaw, pitch }, dragging, roll. */
    update({ x, y, z, heading, back, high, slide = 0, look, home = -.3, dragging, moving, roll = 0, air = false, stiff = 4.5 }, dt) {
      if (dragging) idle = 0; else if ((idle += dt) > 1.6 && moving) { look.yaw *= Math.exp(-2.2 * dt); look.pitch += (home - look.pitch) * (1 - Math.exp(-2.2 * dt)); }
      const to = heading + slide * .55; if (fresh) { yaw = to; focus.set(x, y, z); out = back; } yaw += Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * (1 - Math.exp(-stiff * dt)); focus.x = x; focus.z = z; focus.y += (y - focus.y) * (fresh ? 1 : 1 - Math.exp(-14 * dt));
      turn = yaw + look.yaw; tip = THREE.MathUtils.clamp(look.pitch - home, -.75, 1.15); const up = Math.atan2(high, back) - tip, r = Math.hypot(high, back), dx = Math.sin(turn) * Math.cos(up), dz = Math.cos(turn) * Math.cos(up), dy = Math.sin(up); let reach = r;
      const inside = !air && roof(x, z) > 2; for (let d = .5; d <= r; d += .3) { const px = x + dx * d, pz = z + dz * d, py = focus.y + dy * d, top = roof(px, pz), walls = blocked(px, pz, .22) && pz < 140 && py < (top || 1.4); if (walls && !air || top && py > top - .5 && py < top + .4 || !inside && top && py < top) { reach = Math.max(.7, d - .35); break; } }
      out += (reach - out) * (reach < out ? 1 - Math.exp(-16 * dt) : 1 - Math.exp(-3 * dt)); if (fresh) out = reach; want.set(x + dx * out, focus.y + dy * out, z + dz * out); want.y = Math.max(want.y, land(want.x, want.z) + .35); at.copy(want); fresh = false;
      camera.position.copy(at); aim.set(x, focus.y + (air ? .4 : .25), z); M.lookAt(at, aim, THREE.Object3D.DEFAULT_UP); camera.quaternion.setFromRotationMatrix(M).multiply(q.setFromAxisAngle(aim.set(0, 0, 1), roll)); return at;
    } };
}
