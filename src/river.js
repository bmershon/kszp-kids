// The Santa Clara riverbed: a wide dry sandy wash four metres below the field, behind a bank of scrub, with the
// green river corridor beyond it and farmland on the far side. Shaped by eye from aerial photos.
import * as THREE from 'three';
import { LITE } from './quality.js';

const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, ss = THREE.MathUtils.smoothstep;
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), k = t => t * t * (3 - 2 * t), a = k(x - i), b = k(y - j); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const along = table => x => { let i = 1; while (i < table.length - 1 && x > table[i][0]) i++; const [a, b] = table[i - 1], [c, d] = table[i]; return b + (d - b) * Math.max(0, Math.min(1, (x - a) / (c - a))); };
/** Where the field stops and the bank starts. */
export const edge = along([[-1500, 70], [-520, 52], [-404, 55], [-90, 57], [27, 64], [205, 76], [250, 92], [400, 101], [520, 112], [570, 113], [1500, 170]]);
const river = along([[-1500, 260], [-480, 195], [-200, 235], [53, 285], [300, 330], [520, 350], [1500, 410]]);
const water = x => river(x) + 13 * Math.sin(x / 95) + 7 * Math.sin(x / 41);
export function height(x, z) {
  const e = z - edge(x), far = river(x) + 85 - z; if (e < 0 || far < 0) return 0;
  const bed = -4 + .9 * (noise(x / 60, z / 14) - .5) + .35 * (noise(x / 11, z / 5) - .5) - 1.1 * Math.exp(-(((z - water(x)) / 7) ** 2));
  return bed * ss(e, 0, 13) * ss(far, 0, 30) * ss(1480 - Math.abs(x), 0, 120);
}

export function makeRiver(scene, grain) {
  const NX = LITE ? 210 : 420, NZ = LITE ? 90 : 150, pos = [], col = [], index = [], c = new THREE.Color(), C = s => new THREE.Color(s);
  const sand = C('#cdb995'), pale = C('#e0d2b4'), mud = C('#94805f'), scrub = C('#5f6238'), green = C('#33451f'), wet = C('#2c3a35'), FIELDS = ['#7d6248', '#8c7456', '#4f6b2c', '#6a5540', '#9a8560'].map(C);
  for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1, x = 1500 * Math.sign(u) * Math.abs(u) ** 1.25;
    for (let j = 0; j <= NZ; j++) { const z = edge(x) + 560 * (j / NZ) ** 1.45; pos.push(x, height(x, z), z);
      const e = z - edge(x), r = z - river(x), streak = noise(x / 130 + z / 90, (z - .1 * x) / 7), patch = noise(x / 34 + 40, z / 13), fine = noise(x / 6, z / 3);
      c.copy(sand).lerp(pale, ss(streak, .45, .75)).lerp(mud, .7 * ss(1 - streak, .62, .9)).lerp(scrub, .8 * ss(patch + .25 * fine + .3 * ss(r, -70, -25), .72, .95));
      c.lerp(scrub, .85 * (1 - ss(e, 9, 19))).lerp(green, .9 * ss(r, -34, -16) * (1 - ss(r, 45, 75) * .5)).lerp(wet, Math.exp(-(((z - water(x)) / 4.5) ** 4)));
      if (r > 85) c.copy(FIELDS[Math.floor(h2(Math.floor((x + .3 * z) / 130), Math.floor(r / 150)) * 5)]).multiplyScalar(.9 + .2 * noise(x / 3, z / 40));
      col.push(c.r, c.g, c.b); if (i && j) { const k = i * (NZ + 1) + j, q = NZ + 1; index.push(k, k - 1, k - q - 1, k, k - q - 1, k - q); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
  if (g.attributes.normal.getY(200) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); m.onBeforeCompile = grain;
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; scene.add(mesh);
  // The paving writes no depth, so this stands in for it where the field hides the bottom of the bank.
  const p = [], q = []; for (let i = 0; i <= 60; i++) { const x = -1500 + 50 * i; p.push(x, -.03, -900, x, -.03, edge(x)); if (i) { const k = 2 * i; q.push(k - 2, k - 1, k, k, k - 1, k + 1); } }
  const lid = new THREE.BufferGeometry(); lid.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lid.setIndex(q); const hide = new THREE.Mesh(lid, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })); hide.renderOrder = -5; hide.frustumCulled = false; scene.add(hide);
}
/** Places for bushes: thick along the bank and the river, a few out on the sand. Returns [x, y, z, size]. */
export function bush(rnd) {
  const x = -1200 + 2400 * rnd(), k = rnd(); let z, s;
  if (k < .62) { z = edge(x) + 4 + 14 * rnd() ** 1.4; s = .5 + (x > 60 ? 1.9 : 1.1) * rnd(); } else if (k < .92) { z = river(x) + (rnd() - .4) * 75; s = 1.2 + 2.6 * rnd(); if (Math.abs(z - water(x)) < 6) z += 14; } else { z = edge(x) + 20 + rnd() * (river(x) - edge(x) - 50); s = .35 + .7 * rnd(); }
  return [x, height(x, z), z, s];
}
