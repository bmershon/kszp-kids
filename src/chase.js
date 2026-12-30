// The camera behind you: it swings wide in a slide, pulls back with speed, squeezes past walls, and never goes through one.
import * as THREE from 'three';
import { blocked, roof } from './airport.js';
import { land } from './flight.js';

export function makeChase(camera) {
  const at = new THREE.Vector3(), want = new THREE.Vector3(), aim = new THREE.Vector3(), focus = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(); let yaw = 0, fresh = true, out = 5, idle = 0, turn = 0, tip = 0;
  const d = new THREE.Vector3(0, 0, -1), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), to3 = new THREE.Vector3(), turned = new THREE.Quaternion(), still = new THREE.Quaternion();
  return { reset() { fresh = true; },
    /** Behind an airplane, wherever it is going: up the front of a loop and over the top with it, never spinning round at the vertical. way: which way it is flying. top: its own up. */
    follow({ x, y, z, way, top, back, high, look, home = -.3, dragging, roll = 0 }, dt) {
      if (dragging) idle = 0; else if ((idle += dt) > 1.6) { look.yaw *= Math.exp(-2.2 * dt); look.pitch += (home - look.pitch) * (1 - Math.exp(-2.2 * dt)); }
      if (fresh) { fresh = false; d.copy(way); up.set(0, 1, 0); out = back; } turned.setFromUnitVectors(d, way); still.identity().slerp(turned, 1 - Math.exp(-5.5 * dt)); d.applyQuaternion(still).normalize(); up.applyQuaternion(still); up.addScaledVector(d, -up.dot(d)).normalize();
      // Then the horizon comes level, gently, and not at all while you are going over the top.
      to3.set(0, 1, 0).addScaledVector(d, -d.y); const flat = to3.length(); if (flat > .05) { to3.divideScalar(flat); const off = Math.atan2(side.crossVectors(up, to3).dot(d), up.dot(to3)), rate = up.dot(to3) > 0 ? 1.8 * flat : top.dot(to3) > .2 ? 3 : .15; up.applyAxisAngle(d, off * (1 - Math.exp(-rate * dt))); }
      side.crossVectors(d, up).normalize(); const swing = look.yaw, tilt = THREE.MathUtils.clamp(look.pitch - home, -.75, 1.15), h = Math.atan2(high, back) - tilt, r = Math.hypot(high, back); want.copy(d).multiplyScalar(-Math.cos(swing) * Math.cos(h)).addScaledVector(side, Math.sin(swing) * Math.cos(h)).addScaledVector(up, Math.sin(h));
      let reach = r; for (let k = 1; k <= r; k += .6) { const px = x + want.x * k, pz = z + want.z * k, py = y + want.y * k; if (py < roof(px, pz) + .3 && y > roof(x, z)) { reach = Math.max(1.5, k - .6); break; } } out += (reach - out) * (1 - Math.exp(-(reach < out ? 14 : 3) * dt)); at.set(x, y, z).addScaledVector(want, out); at.y = Math.max(at.y, land(at.x, at.z) + .5);
      camera.position.copy(at); aim.set(x, y, z).addScaledVector(up, .5); M.lookAt(at, aim, up); camera.quaternion.setFromRotationMatrix(M).multiply(q.setFromAxisAngle(aim.set(0, 0, 1), roll)); },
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
