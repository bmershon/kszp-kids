// Where you have been: black rubber on the pavement, two lines at a time, in one long strip that forgets its oldest end.
import * as THREE from 'three';
import { LITE } from './quality.js';
const N = LITE ? 400 : 1600;
export function makeMarks(scene) {
  const pos = new Float32Array(N * 12), ink = new Float32Array(N * 4), index = []; for (let i = 0; i < N; i++) { const k = 4 * i; index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), A = new THREE.BufferAttribute(ink, 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('ink', A); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float ink; varying float a; void main() { a = ink; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float a; void main() { gl_FragColor = vec4(.012, .012, .014, a); }' })); m.frustumCulled = false; m.renderOrder = -3; scene.add(m);
  let next = 0; const last = new Map();
  /** One tire: id, where it is, how wide, how dark (0 lifts it off). */
  return (id, x, z, wide, dark) => {
    const was = last.get(id); if (dark < .04) { last.delete(id); return; } if (!was) { last.set(id, { x, z, dark: 0 }); return; } const dx = x - was.x, dz = z - was.z, l = Math.hypot(dx, dz); if (l < .16) return; if (l > 3) { last.set(id, { x, z, dark: 0 }); return; }
    const nx = -dz / l * wide / 2, nz = dx / l * wide / 2, i = next++ % N, y = .008, w = was.nx === undefined ? [nx, nz] : [was.nx, was.nz]; pos.set([was.x + w[0], y, was.z + w[1], was.x - w[0], y, was.z - w[1], x + nx, y, z + nz, x - nx, y, z - nz], 12 * i); ink.set([was.dark, was.dark, dark, dark], 4 * i); P.needsUpdate = A.needsUpdate = true; last.set(id, { x, z, dark, nx, nz });
  };
}
