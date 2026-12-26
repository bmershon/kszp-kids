// Click, tap or flick a thing in front of you to use it. It gets a warm outline under the mouse, or under your thumb.
import * as THREE from 'three';

const outline = new THREE.MeshBasicMaterial({ color: '#ffc861', side: THREE.BackSide, toneMapped: false });
outline.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * .0028;'); };

/** things: () => [{ name, meshes }], what is in reach right now. use(name) does it. */
export function makeReach(canvas, camera, things, use) {
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), box = new THREE.Box3(), p = new THREE.Vector3(), shells = new Map(), held = new Map();
  let lit = null, off = Infinity;
  function find(e) { // what the ray hits, or failing that whatever is close enough for a thumb
    const r = canvas.getBoundingClientRect(), list = things(), near = e.pointerType === 'mouse' ? 14 : 34;
    at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); camera.updateMatrixWorld(); ray.setFromCamera(at, camera);
    let best = null, d = Infinity;
    for (const thing of list) { const hit = ray.intersectObjects(thing.meshes, false)[0]; if (hit && hit.distance < d) { d = hit.distance; best = thing; } }
    if (best) return best; d = near;
    for (const thing of list) {
      box.makeEmpty(); for (const m of thing.meshes) box.expandByPoint(m.geometry.boundingSphere ? p.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld) : p.setFromMatrixPosition(m.matrixWorld));
      box.getCenter(p).project(camera); if (p.z > 1) continue;
      const far = Math.hypot((p.x - at.x) / 2 * r.width, (p.y - at.y) / 2 * r.height); if (far < d) { d = far; best = thing; }
    }
    return best;
  }
  function light(thing) {
    if (lit === thing?.meshes) return;
    if (lit) for (const m of lit) shells.get(m).visible = false;
    lit = thing?.meshes ?? null;
    if (lit) for (const m of lit) { if (!shells.has(m)) { const s = new THREE.Mesh(m.geometry, outline); s.frustumCulled = false; m.add(s); shells.set(m, s); } shells.get(m).visible = true; }
  }
  canvas.addEventListener('pointerdown', e => { const thing = find(e); if (thing) { held.set(e.pointerId, { thing, t: e.timeStamp }); light(thing); off = Infinity; } });
  canvas.addEventListener('pointermove', e => { if (e.buttons || e.pointerType !== 'mouse') return; const thing = find(e); light(thing); off = Infinity; canvas.style.cursor = thing ? 'pointer' : ''; });
  canvas.addEventListener('pointerup', e => { const h = held.get(e.pointerId); held.delete(e.pointerId); if (!h) return; if (e.timeStamp - h.t < 700) use(h.thing.name); off = performance.now() + 350; });
  canvas.addEventListener('pointercancel', e => { held.delete(e.pointerId); light(null); }); canvas.addEventListener('pointerleave', () => { if (!held.size) off = 0; });
  return { holding: id => held.has(id), update() { if (performance.now() > off) { light(null); off = Infinity; } } };
}
