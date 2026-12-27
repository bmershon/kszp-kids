// Empty beer cans, everywhere. Seeded 8 m cells, so the same mess is there every time; cans you hit stay hit.
import * as THREE from 'three';
import { LITE } from './quality.js';

const R = .033, H = .122, CELL = 8, NEAR = 10, FAR = LITE ? 25 : 46, SHAPES = 5, SHARE = LITE ? .3 : 1, MOST = LITE ? 1500 : 5000; // SHARE: how much of the mess a phone gets
export function label() { // an invented brand: Tailwind Light
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#b4b9bf'; g.fillRect(0, 0, 1024, 512);
  for (const cx of [256, 768]) {
    g.save(); g.beginPath(); g.rect(cx - 256, 0, 512, 512); g.clip();
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI; g.beginPath(); g.moveTo(cx, 250); g.arc(cx, 250, 420, a, a + .11); g.fillStyle = '#93a3b6'; g.fill(); }
    g.fillStyle = '#17479a'; g.beginPath(); g.ellipse(cx, 262, 205, 118, 0, 0, 7); g.fill(); g.strokeStyle = '#f2f4f5'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#e8641c'; g.beginPath(); g.moveTo(cx - 70, 48); g.lineTo(cx + 80, 74); g.lineTo(cx + 80, 98); g.lineTo(cx - 70, 126); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 30, 54, 28, 66); g.fillRect(cx + 26, 65, 24, 44);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'italic 900 82px Georgia, serif'; g.fillText('Tailwind', cx, 272, 370); g.font = '700 50px Georgia, serif'; g.fillText('LIGHT', cx, 330); g.restore();
  }
  g.fillStyle = '#17479a'; g.fillRect(0, 432, 1024, 24); g.fillRect(0, 10, 1024, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const SIDE = [[0, .008], [.021, .004], [.025, 0], [.029, .004], [R, .013], [R, .03], [R, .045], [R, .058], [R, .07], [R, .085], [R, .104], [.0275, .117], [.0275, H], [.0255, H], [.0245, .117], [0, .117]];
const COARSE = [[0, .004], [.027, 0], [R, .012], [R, .06], [R, .104], [.0275, H], [0, .119]];
/** 0 intact, 1 dented, 2 crushed at the waist, 3 stomped flat, 4 twisted. Centred, standing on y. */
export function canGeometry(kind = 0, fine = true, around = fine ? 26 : 8) {
  const pts = (fine ? SIDE : COARSE).map(p => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(pts, around), P = g.attributes.position, U = g.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); const y = v.y / H, a = Math.atan2(v.z, v.x), mid = Math.exp(-(((y - .5) / .2) ** 2)), r = Math.hypot(v.x, v.z), side = r > .031 || (y > .02 && y < .93);
    U.setXY(i, side ? U.getX(i) : .99, side ? .06 + .88 * y : .93); // the ends stay plain
    const wrinkle = .0035 * Math.sin(a * 5 + y * 21) + .002 * Math.sin(a * 9 - y * 33);
    if (kind === 1) v.x -= Math.max(0, v.x) * 1.05 * mid;
    if (kind === 2) { const k = 1 - .5 * mid + 9 * wrinkle * mid; v.x *= k * (1 - .35 * mid); v.z *= k * 1.2; v.y = v.y * .8; v.x += .016 * (y - .5); }
    if (kind === 3) { const k = r / R; v.x *= 1.12 + .1 * Math.sin(a * 3); v.z *= 1.1; v.y = .004 + .02 * y + wrinkle * k * 1.4 * Math.sin(Math.PI * y); }
    if (kind === 4) { const t = 1.5 * (y - .5), k = 1 - .38 * mid; v.set((v.x * Math.cos(t) - v.z * Math.sin(t)) * k, v.y * .72 + wrinkle * 1.5 * mid + .25 * v.x * mid, (v.x * Math.sin(t) + v.z * Math.cos(t)) * k); }
    P.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingBox(); const m = (g.boundingBox.max.y + g.boundingBox.min.y) / 2; g.translate(0, -m, 0); g.computeVertexNormals(); return g;
}
const HALF = [H / 2, H / 2, .049, .013, .046]; // half height of each, standing

/** density(x, z): cans per square metre; 0 where there is a wall. */
export function makeCans(scene, envMap, density, sun) {
  const material = new THREE.MeshStandardMaterial({ map: label(), envMap, envMapIntensity: 1.15, metalness: .92, roughness: .27, side: THREE.DoubleSide });
  const mesh = (g, n, m = material) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.count = 0; scene.add(i); return i; };
  const near = Array.from({ length: SHAPES }, (_, k) => { const m = mesh(canGeometry(k, true, LITE ? 10 : 18), 600); m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; });
  const far = Array.from({ length: SHAPES }, (_, k) => mesh(canGeometry(k, false, LITE ? 6 : 8), MOST));
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d'), im = g.createImageData(128, 32);
  for (let y = 0, i = 3; y < 32; y++) for (let x = 0; x < 128; x++, i += 4) { // dark under the can, then trailing off away from the sun
    const u = (x - 20) / 108, v = Math.abs(y - 15.5) / 16, foot = Math.max(0, 1 - Math.hypot((x - 20) / 20, v)); im.data[i] = 255 * Math.min(.85, foot * 1.3 + (u > 0 ? .42 * (1 - u) * Math.max(0, 1 - v * 1.6) : 0));
  }
  g.putImageData(im, 0, 0);
  const blob = mesh(new THREE.PlaneGeometry(.62, .15).rotateX(-Math.PI / 2).translate(.2, 0, 0).rotateY(Math.atan2(sun.z, -sun.x)), 1500, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#07050a', transparent: true, depthWrite: false }));
  blob.renderOrder = -1;

  const o = new THREE.Object3D(), cells = new Map(), moving = new Set();
  const place = k => { o.position.set(k.x, k.y, k.z); o.rotation.set(k.rx, k.ry, k.rz, 'YXZ'); o.updateMatrix(); k.m.set(o.matrix.elements); };
  const rest = k => k.shape === 3 || k.up ? HALF[k.shape] : .032;
  function cell(i, j) {
    const id = i + ',' + j; let list = cells.get(id); if (list) return list;
    let s = (Math.imul(i + 900, 73856093) ^ Math.imul(j + 900, 19349663)) >>> 0;
    const rnd = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    list = []; const heaps = Array.from({ length: 3 }, () => [rnd() * CELL, rnd() * CELL]);
    for (let n = 0; n < 6 * CELL * CELL; n++) {
      let x = rnd() * CELL, z = rnd() * CELL; const pick = rnd(), h = heaps[n % 3];
      if (n % 2) { const f = .12 + .35 * rnd(); x = h[0] + (x - h[0]) * f; z = h[1] + (z - h[1]) * f; } // half of them gather in drifts
      x += i * CELL; z += j * CELL;
      const kind = rnd(), up = rnd() < .1, turn = rnd() * 6.283, roll = rnd() * 6.283; if (pick * 6 > 2.2 * SHARE || pick * 6 > SHARE * density(x, z)) continue; // never denser than 2.2
      const k = { x, z, shape: kind < .3 ? 0 : kind < .5 ? 1 : kind < .7 ? 2 : kind < .85 ? 3 : 4, up, ry: turn, m: new Float32Array(16) };
      k.rx = k.shape === 3 || up ? 0 : Math.PI / 2; k.rz = k.rx ? roll : 0; k.y = rest(k); place(k); list.push(k);
    }
    cells.set(id, list); return list;
  }
  const around = (x, z, r, f) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) f(i, j); };
  const send = (m, n) => { m.count = n; if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, 16 * n); m.instanceMatrix.needsUpdate = true; } }; // only the ones in use
  let at = '', dirty = 0;
  /** Move, hit and draw. Returns { crunched, kicked } for this frame. */
  function update(x, z, heading, speed, dt) {
    const hit = { crunched: 0, kicked: 0 }, fx = -Math.sin(heading), fz = -Math.cos(heading), pace = Math.abs(speed), sign = Math.sign(speed);
    const now = Math.floor(x / 4) + ',' + Math.floor(z / 4);
    dirty -= dt; if (now !== at || dirty < 0 && dirty > -9) { dirty = -99; // the distant ones only change when you have gone somewhere
      at = now; const n = Array(SHAPES).fill(0);
      around(x, z, FAR, (i, j) => { const cx = (i + .5) * CELL - x, cz = (j + .5) * CELL - z; if (cx * cx + cz * cz > FAR * FAR) return;
        for (const k of cell(i, j)) if (n[k.shape] < MOST && Math.max(Math.abs(k.x - x), Math.abs(k.z - z)) > NEAR - 3) far[k.shape].instanceMatrix.array.set(k.m, 16 * n[k.shape]++); });
      far.forEach((m, k) => send(m, n[k]));
    }
    for (const k of moving) {
      k.vy -= 9.8 * dt; k.x += k.vx * dt; k.z += k.vz * dt; k.y += k.vy * dt; k.rx += k.wx * dt; k.ry += k.wy * dt;
      const floor = rest(k);
      if (k.y < floor) { k.y = floor; k.vy = Math.abs(k.vy) > .5 ? -.42 * k.vy : 0; k.vx *= .8; k.vz *= .8; k.wx *= .7; k.wy *= .8; }
      if (!density(k.x, k.z)) { k.x -= 2 * k.vx * dt; k.z -= 2 * k.vz * dt; k.vx *= -.4; k.vz *= -.4; }
      if (k.y === floor && Math.hypot(k.vx, k.vz) < .12) { moving.delete(k); k.up = false; k.rx = k.shape === 3 ? 0 : Math.PI / 2; k.y = rest(k); }
      place(k);
    }
    const n = Array(SHAPES).fill(0); let b = 0;
    around(x, z, NEAR, (i, j) => { for (const k of cell(i, j)) {
      const dx = k.x - x, dz = k.z - z; if (Math.max(Math.abs(dx), Math.abs(dz)) > NEAR - 3) continue;
      const along = dx * fx + dz * fz, off = dx * -fz + dz * fx;
      if (pace > .3 && k.y < .2 && Math.abs(along) < .3 && Math.abs(off) < .16) {
        if (Math.abs(off) < .1 && Math.abs(along) < .15) { if (k.shape !== 3) { hit.crunched++; k.shape = 3; k.rx = k.rz = 0; k.y = rest(k); moving.delete(k); place(k); } }
        else if (Math.abs(off) >= .1 && !moving.has(k) && k.shape !== 3 && along * sign > 0) { // clipped by the edge of the board
          const s = Math.sign(off) || 1, v = pace * (.5 + Math.random() * .7), w = s * (.6 + pace * .3 * Math.random());
          Object.assign(k, { vx: fx * v * sign - fz * w, vz: fz * v * sign + fx * w, vy: .6 + pace * .35 * Math.random(), wx: 25 * (Math.random() - .5), wy: 16 * (Math.random() - .5) }); moving.add(k); hit.kicked++;
        }
      }
      if (n[k.shape] < 600) near[k.shape].instanceMatrix.array.set(k.m, 16 * n[k.shape]++);
      if (b < 1500) { const a = blob.instanceMatrix.array, q = 16 * b++, f = 1 / (1 + 4 * k.y); a.fill(0, q, q + 16); a[q] = a[q + 5] = a[q + 10] = f; a[q + 15] = 1; a[q + 12] = k.x; a[q + 13] = .004; a[q + 14] = k.z; }
    } });
    near.forEach((m, k) => send(m, n[k])); send(blob, b);
    return hit;
  }
  /** A cart going through them: flattened, or knocked aside if you are near enough to see it. */
  function plow(x, z, fx, fz, speed, away) {
    let n = 0; around(x, z, 1.5, (i, j) => { for (const k of cell(i, j)) {
      const dx = k.x - x, dz = k.z - z, along = dx * fx + dz * fz, off = dx * -fz + dz * fx; if (k.shape === 3 || k.y > .3 || Math.abs(along) > 1.25 || Math.abs(off) > .62 || moving.has(k)) continue;
      n++; if (dirty < -9) dirty = .5;
      if (away > NEAR - 4 || Math.random() < .5) { k.shape = 3; k.rx = k.rz = 0; k.y = rest(k); place(k); }
      else { const w = (Math.sign(off) || 1) * (1 + 2.5 * Math.random()), v = speed * (.5 + .7 * Math.random()); Object.assign(k, { vx: fx * v - fz * w, vz: fz * v + fx * w, vy: 1 + 2.5 * Math.random(), wx: 25 * (Math.random() - .5), wy: 16 * (Math.random() - .5) }); moving.add(k); }
    } }); return n;
  }
  const spin = () => 25 * (Math.random() - .5);
  /** A present full of them, going off. */
  function burst(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = 1 + 3.5 * Math.random(), k = { x: x + .2 * Math.cos(a), z: z + .2 * Math.sin(a), y: .3 + .4 * Math.random(), shape: Math.random() < .7 ? 0 : 1, up: false, rx: a, ry: a, rz: 0, m: new Float32Array(16), vx: v * Math.cos(a), vz: v * Math.sin(a), vy: 2 + 3.5 * Math.random(), wx: spin(), wy: spin() };
      cell(Math.floor(x / CELL), Math.floor(z / CELL)).push(k); moving.add(k); place(k);
    }
    dirty = .5;
  }
  /** Something fast went over at (x, z), heading (fx, fz): everything near takes off after it. */
  function blast(x, z, fx, fz, most) {
    let n = 0; around(x, z, 13, (i, j) => { for (const k of cell(i, j)) { const a = k.x - x, b = k.z - z, d = Math.hypot(a, b); if (n >= most || d > 13 || k.shape === 3 || moving.has(k) || Math.random() < .3) continue;
      n++; const v = (1 - d / 16) * (.5 + .8 * Math.random()), w = 4 * v / (d + 1); Object.assign(k, { vx: fx * 9 * v + a * w, vz: fz * 9 * v + b * w, vy: 5.5 * v, wx: spin(), wy: spin() }); moving.add(k); } }); dirty = .5;
  }
  return { update, plow, burst, blast, material };
}
