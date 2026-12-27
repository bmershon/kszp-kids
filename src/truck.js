// The big blue pickup, lifted, with a tall blue cap over the bed, in no hurry at all: down the taxiway, then up and down the hangar rows, all day long.
// Its front wheels follow the route and the back ones trail along behind, as on anything with a long wheelbase. It waits for whatever is in the way, but not forever.
import * as THREE from 'three';
import { Merge, limb, soft, ball, tube } from './carts.js';
import { blocked } from './airport.js';
import { physical } from './quality.js';

// Round and round: along the taxiway, back through the rows. Measured between the buildings.
const TOUR = [[-370, -30], [-60, -30], [310, -29], [340, -76], [200, -88], [170, -128], [316, -103], [145, -107], [55, -80], [-228, -129], [-238, -157], [-150, -164], [-214, -76], [-150, -86], [-228, -58]];
const FRONT = 1.98, BACK = -1.98, WHEEL = .47, LONG = 3.12, WIDE = 1.1, PACE = 2.7;

/** Rounds off the shading where faces nearly line up, so curved panels do not look folded. */
function sleek(g) {
  g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position.array, N = g.attributes.normal.array, out = N.slice(), spots = new Map(); for (let i = 0; i < P.length; i += 3) { const k = `${Math.round(P[i] * 2e3)},${Math.round(P[i + 1] * 2e3)},${Math.round(P[i + 2] * 2e3)}`; if (!spots.has(k)) spots.set(k, []); spots.get(k).push(i); }
  for (const l of spots.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (N[i] * N[j] + N[i + 1] * N[j + 1] + N[i + 2] * N[j + 2] > .72) { x += N[j]; y += N[j + 1]; z += N[j + 2]; } const d = Math.hypot(x, y, z) || 1; out[i] = x / d; out[i + 1] = y / d; out[i + 2] = z / d; } N.set(out); return g;
}

function model(envMap) {
  const paint = new Merge(), chrome = new Merge(), dark = new Merge(), glass = new Merge(), lamps = new Merge(), group = new THREE.Group(), body = new THREE.Group(), BLUE = '#0a2a9c', BLACK = '#141518', TINT = '#090d12';
  /** A side view, [forward, up], given some width. */
  const slab = (draw, w, r = .035) => { const s = new THREE.Shape(); if (Array.isArray(draw)) { s.moveTo(...draw[0]); for (const p of draw.slice(1)) s.lineTo(...p); } else draw(s); return sleek(new THREE.ExtrudeGeometry(s, { depth: w - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 4, curveSegments: 24 }).translate(0, 0, -(w - 2 * r) / 2).rotateY(Math.PI / 2)); };
  const at = (m, g, color, x, y, s, rx = 0, ry = 0, rz = 0) => m.add(g, color, x, y, -s, rx, ry, rz);
  // Sides, with the arches cut out of them. Fenders low, hood high: that is the look.
  const arch = (s, c) => { const R = .6, a = Math.asin(.2 / R); s.absarc(c, .6, R, Math.PI - a, a, true); };
  paint.add(slab(s => { s.moveTo(-3.0, .86); arch(s, BACK); arch(s, FRONT); s.lineTo(2.78, .95); s.quadraticCurveTo(2.84, 1.2, 2.72, 1.32); s.quadraticCurveTo(2.2, 1.46, 1.3, 1.46); s.lineTo(-3.0, 1.46); s.lineTo(-3.04, 1.2); }, 1.98, .05), BLUE);
  paint.add(slab(s => { s.moveTo(1.2, 1); s.lineTo(2.84, 1); s.quadraticCurveTo(2.86, 1.42, 2.7, 1.5); s.quadraticCurveTo(2.1, 1.62, 1.2, 1.63); }, 1.3, .09), BLUE); paint.add(slab([[1.35, 1.35], [1.3, 1.54], [-.86, 1.54], [-.86, 1.35]], 1.88, .06), BLUE); // hood; shoulders
  for (const x of [-1, 1]) for (const c of [FRONT, BACK]) paint.add(new THREE.TorusGeometry(.63, .062, 10, 40, Math.PI + .5).rotateZ(-.25).rotateY(Math.PI / 2), BLUE, .965 * x, .6, -c, 0, 0, 0, 1.15, 1, 1); // flares
  // The cab, with the little back doors.
  glass.add(slab([[1.3, 1.48], [.52, 2.12], [-.78, 2.14], [-.84, 1.48]], 1.7, .06), TINT); paint.add(slab(s => { s.moveTo(.62, 2.08); s.quadraticCurveTo(.4, 2.22, 0, 2.23); s.lineTo(-.7, 2.22); s.lineTo(-.84, 2.1); }, 1.72, .06), BLUE); paint.add(slab([[-.72, 1.46], [-.7, 2.2], [-.86, 2.2], [-.86, 1.46]], 1.76, .04), BLUE);
  for (const x of [-1, 1]) { limb(paint, [.86 * x, 1.5, -1.3], [.82 * x, 2.13, -.54], .05, BLUE); limb(dark, [.865 * x, 1.52, .1], [.835 * x, 2.12, .06], .04, BLACK);
    for (const s of [1.2, -.12, -.88]) at(dark, new THREE.BoxGeometry(.012, .62, .012), '#08143a', x * .986, 1.15, s); at(dark, new THREE.BoxGeometry(.012, .012, 1.9), '#0d2160', x * .987, 1.02, .16); at(dark, soft(.04, .07, .17, .015), BLACK, x * .995, 1.36, .02);
    at(dark, soft(.2, .26, .15, .05), BLACK, x * 1.17, 1.7, .98); limb(dark, [x * .88, 1.56, -1.02], [x * 1.12, 1.62, -.98], .03, BLACK); at(chrome, soft(.16, .2, .01, .004), '#dfe5ea', x * 1.17, 1.71, .9); } // seams, handles, tow mirrors
  // The cap: as tall as the cab, same blue, dark windows down its sides.
  paint.add(slab(s => { s.moveTo(-.92, 1.48); s.lineTo(-.92, 2.18); s.quadraticCurveTo(-1.2, 2.28, -1.7, 2.27); s.quadraticCurveTo(-2.4, 2.25, -2.72, 2.14); s.lineTo(-3.0, 1.48); }, 1.86, .07), BLUE);
  dark.add(slab([[-1.12, 1.62], [-1.06, 2.06], [-2.62, 2.0], [-2.79, 1.64]], 1.875, .012), BLACK); glass.add(slab([[-1.17, 1.66], [-1.12, 2.02], [-2.59, 1.96], [-2.73, 1.68]], 1.89, .012), '#070a0e'); at(dark, new THREE.BoxGeometry(1.9, .33, .03), BLACK, 0, 1.83, -1.94);
  { const tilt = Math.atan2(.28, .66); at(dark, soft(1.5, .5, .04, .015), BLACK, 0, 1.8, -2.93, -tilt); at(glass, soft(1.4, .42, .04, .015), TINT, 0, 1.8, -2.945, -tilt); at(chrome, soft(.12, .04, .04, .012), '#dfe3e6', 0, 1.54, -3.06); } at(dark, new THREE.BoxGeometry(1.86, .02, 2.06), '#08143a', 0, 1.475, -1.95);
  dark.add(new THREE.BoxGeometry(1.5, .55, 5.5), '#0b0b0c', 0, 1.02, 0); dark.add(new THREE.BoxGeometry(.85, .16, 5.2), '#131313', 0, .66, 0); for (const s of [FRONT, BACK]) { at(dark, tube(.055, 1.7).rotateZ(Math.PI / 2), '#1b1b1c', 0, WHEEL, s); dark.add(ball, '#1b1b1c', .2, WHEEL, -s, 0, 0, 0, .14); for (const x of [-.6, .6]) at(dark, tube(.045, .5), '#3a3c40', x, .72, s); } limb(dark, [.55, .6, .6], [.62, .58, 2.85], .04, '#2a2a2b');
  // The face: a tall chrome grille in four, headlamps with an amber corner, a bumper of black, chrome and grey.
  chrome.add(slab([[2.8, 1.02], [2.95, 1.02], [2.92, 1.47], [2.82, 1.47]], 1.16, .04), '#e6eaed'); for (const x of [-.26, .26]) for (const y of [1.14, 1.36]) dark.add(new THREE.BoxGeometry(.44, .17, .04), '#0b0c0d', x, y, -2.985);
  chrome.add(soft(.95, .26, .2, .05), '#dde1e4', 0, .78, -3.0); dark.add(soft(2.02, .12, .24, .04), BLACK, 0, .95, -2.94); for (const x of [-.74, .74]) dark.add(soft(.56, .3, .24, .06), '#8b9096', x, .76, -2.92); dark.add(soft(1.8, .12, .2, .04), BLACK, 0, .58, -2.86); dark.add(new THREE.BoxGeometry(.4, .1, .04), '#0b0c0d', 0, .79, -3.095);
  for (const x of [-1, 1]) { lamps.add(soft(.36, .23, .12, .04), '#e8e6dc', x * .79, 1.15, -2.84); lamps.add(soft(.1, .07, .1, .02), '#ff8a1a', x * .91, 1.15, -2.875); lamps.add(soft(.13, .42, .06, .02), '#d01410', x * .9, 1.2, 3.03); }
  chrome.add(soft(1.9, .2, .2, .05), '#d5d9dc', 0, .82, 3.06); dark.add(new THREE.BoxGeometry(1.6, .012, .012), '#08143a', 0, .98, 3.05); dark.add(soft(.26, .08, .04, .015), BLACK, 0, 1.36, 3.05); limb(dark, [.75, 1.45, -1.5], [.75, 2.05, -1.42], .005, BLACK);
  // Christmas: a wreath tied to the grille.
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; dark.add(ball, i % 3 ? '#1c5a2a' : '#246b33', .15 * Math.cos(a), 1.26 + .15 * Math.sin(a), -3.02, 0, 0, 0, .045); if (i % 4 === 0) dark.add(ball, '#d01c1c', .15 * Math.cos(a), 1.26 + .15 * Math.sin(a), -3.065, 0, 0, 0, .02); } for (const s of [-1, 1]) dark.add(ball, '#c4161a', s * .055, 1.11, -3.06, 0, 0, s * .5, .06, .032, .025);
  // An elbow out of the window, and what it is holding.
  limb(dark, [-.76, 1.62, -.2], [-1.04, 1.59, -.42], .055, '#7d2020'); limb(dark, [-1.04, 1.59, -.42], [-1.0, 1.74, -.64], .045, '#7d2020'); dark.add(ball, '#c98d6c', -1.0, 1.79, -.68, 0, 0, 0, .05); chrome.add(tube(.033, .122), '#e8ecef', -1.0, 1.84, -.72);
  const own = (m, o) => { const mesh = new THREE.Mesh(m.done(), o); mesh.castShadow = mesh.receiveShadow = true; body.add(mesh); };
  own(paint, physical({ envMap, envMapIntensity: 1, vertexColors: true, roughness: .32, metalness: .45, clearcoat: 1, clearcoatRoughness: .06 })); own(dark, new THREE.MeshStandardMaterial({ envMap, vertexColors: true, roughness: .75 })); own(chrome, new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 1.2, vertexColors: true, roughness: .14, metalness: 1 })); own(glass, new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 1.3, vertexColors: true, roughness: .05, metalness: .3 }));
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, emissive: '#ffffff', emissiveIntensity: .35 }); lit.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 2.;'); }; own(lamps, lit);
  // All-terrain tires, and eight-spoke wheels.
  const tread = new Merge().add(new THREE.LatheGeometry([[.25, -.13], [.3, -.15], [.42, -.15], [.455, -.12], [.455, .12], [.42, .15], [.3, .15], [.25, .13]].map(p => new THREE.Vector2(...p)), 40).rotateZ(Math.PI / 2), '#1a1a1a'); for (let i = 0; i < 34; i++) for (let k = 0; k < 4; k++) { const a = (i + k % 2 * .5) / 34 * 6.283; tread.add(new THREE.BoxGeometry(.062, .03, .055).translate(0, .458, 0), '#202020', -.11 + k * .073, 0, 0, a); }
  const tire = tread.done(), rim = new Merge().add(tube(.24, .16).rotateZ(Math.PI / 2), '#26282a'); for (const s of [-1, 1]) { rim.add(new THREE.TorusGeometry(.245, .022, 8, 36).rotateY(Math.PI / 2), '#c9cdd1', s * .13); for (let i = 0; i < 8; i++) rim.add(soft(.04, .15, .06, .012).translate(0, .155, 0), '#d6dade', s * .115, 0, 0, i / 8 * 6.283); rim.add(tube(.085, .05).rotateZ(Math.PI / 2), '#c4c8cc', s * .12); rim.add(tube(.04, .05).rotateZ(Math.PI / 2), '#5a4a38', s * .15); }
  const rimG = rim.done(), rubber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide }), alloy = new THREE.MeshStandardMaterial({ envMap, vertexColors: true, roughness: .3, metalness: 1 });
  const wheels = [[-.88, FRONT], [.88, FRONT], [-.88, BACK], [.88, BACK]].map(([x, s]) => { const w = new THREE.Group(), a = new THREE.Mesh(tire, rubber), b = new THREE.Mesh(rimG, alloy); a.castShadow = true; w.add(a, b); w.position.set(x, WHEEL, -s); w.rotation.order = 'YXZ'; group.add(w); return w; });
  group.add(body); return { group, body, wheels };
}

/** routes: from the carts. near: start somewhere around here. */
export function makeTruck(scene, envMap, routes, near) {
  const { group, body, wheels } = model(envMap); scene.add(group); let leg = 0, path = [], s = 0, waited = 0, patience = 0, puppet = null, said = 0, lean = 0; const T = { group, x: 0, z: 0, heading: 0, speed: 0, get waiting() { return waited; } };
  const more = () => { const r = routes.route(TOUR[leg], TOUR[(leg + 1) % TOUR.length]); leg = (leg + 1) % TOUR.length; path = path.slice(Math.max(0, Math.floor(s) - 8)).concat(path.length ? r.slice(1) : r); s = Math.min(s, 8 + s % 1); };
  const spot = k => { const i = Math.min(path.length - 2, Math.floor(k)), f = Math.min(1, k - i), p = path[i], q = path[i + 1]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
  { let best = 1e9; for (let i = 0; i < TOUR.length; i++) { const a = TOUR[i], b = TOUR[(i + 1) % TOUR.length], d = Math.abs(Math.hypot((a[0] + b[0]) / 2 - near[0], (a[1] + b[1]) / 2 - near[1]) - 60); if (d < best) { best = d; leg = i; } }
    more(); const far = path.findIndex((p, i) => i > 4 && Math.hypot(p[0] - near[0], p[1] - near[1]) > 25); s = far < 0 ? 4 : Math.min(far, path.length - 2); const [x, z] = spot(s), [a, b] = spot(Math.max(0, s - 4)); T.heading = Math.atan2(a - x, b - z); T.x = x + Math.sin(T.heading) * FRONT; T.z = z + Math.cos(T.heading) * FRONT; }
  /** Where something is, as the truck sees it: [ahead, to the right]. */
  T.local = (x, z) => { const a = x - T.x, b = z - T.z, c = Math.cos(T.heading), n = Math.sin(T.heading); return [-a * n - b * c, a * c - b * n]; };
  /** Pushes something round out of it: { x, z, nx, nz } where it ends up and which way is out, or null if it is not touching. */
  T.touch = (x, z, r) => {
    const [f, o] = T.local(x, z), df = LONG + r - Math.abs(f), d = WIDE + r - Math.abs(o); if (df <= 0 || d <= 0) return null; const c = Math.cos(T.heading), n = Math.sin(T.heading);
    const end = df < d, k = Math.sign(end ? f : o) || 1, nx = end ? -n * k : c * k, nz = end ? -c * k : -n * k, by = end ? df : d; return { x: x + nx * by, z: z + nz * by, nx, nz };
  };
  /** things: what it should wait for, as [x, z, how wide]. flatten(x, z, fx, fz, speed): cans under a wheel. Returns true when the driver has something to say to you. */
  T.update = (dt, things, flatten) => {
    let steer = 0; said -= dt; let speak = false;
    if (puppet) { const p = puppet, near = Math.min(1, 8 * dt), turn = Math.atan2(Math.sin(p.heading - T.heading), Math.cos(p.heading - T.heading)); p.age += dt; const go = p.speed * Math.min(.35, p.age); T.x += (p.x - Math.sin(p.heading) * go - T.x) * near; T.z += (p.z - Math.cos(p.heading) * go - T.z) * near; T.heading += turn * near; T.speed = p.speed; steer = p.steer; }
    else {
      if (s > path.length - 30) more();
      let stop = false; for (const [x, z, r, you] of things) { const [f, o] = T.local(x, z); if (f > LONG - .5 && f < LONG + 3.2 + r && Math.abs(o) < WIDE + r + .1) { stop = true; if (you && waited > 1.2 && said <= 0) { said = 12; speak = true; } } }
      patience -= dt; if (stop && patience <= 0) { waited += dt; if (waited > 6) { waited = 0; patience = 4; } } else if (!stop) waited = 0; const [ax, az] = spot(s), [bx, bz] = spot(Math.min(path.length - 1, s + 1.6)); steer = Math.atan2(ax - bx, az - bz) - T.heading; steer = Math.atan2(Math.sin(steer), Math.cos(steer));
      const want = stop && patience <= 0 ? 0 : (patience > 0 && stop ? .9 : PACE) * (1 - .55 * Math.min(1, Math.abs(steer) / .7)); T.speed += Math.max(-6 * dt, Math.min(1.1 * dt, want - T.speed)); s += T.speed * dt;
      const [x, z] = spot(s), rx = T.x + Math.sin(T.heading) * -BACK, rz = T.z + Math.cos(T.heading) * -BACK; T.heading = Math.atan2(rx - x, rz - z); T.x = x + Math.sin(T.heading) * FRONT; T.z = z + Math.cos(T.heading) * FRONT; // the back wheels are dragged along
    }
    T.steer = steer; const fx = -Math.sin(T.heading), fz = -Math.cos(T.heading); if (T.speed > .3) for (const w of [-.88, .88]) flatten(T.x + fx * FRONT - fz * w, T.z + fz * FRONT + fx * w, fx, fz, T.speed);
    group.position.set(T.x, 0, T.z); group.rotation.y = T.heading; wheels.forEach((w, i) => { w.rotation.x -= T.speed / WHEEL * dt; if (i < 2) w.rotation.y += (Math.max(-.6, Math.min(.6, steer)) - w.rotation.y) * Math.min(1, 6 * dt); }); lean += (.03 * Math.max(-1, Math.min(1, steer)) * T.speed / PACE - lean) * Math.min(1, 3 * dt); body.rotation.z = -lean; body.position.y = .004 * Math.sin(s * 2.3); return speak;
  };
  T.state = () => [T.x, T.z, T.heading, T.speed, T.steer ?? 0].map(v => Math.round(v * 100) / 100);
  /** Somebody else's phone is driving; or with null, back to its own route from wherever it is. */
  T.follow = p => {
    if (!p) { if (puppet) { puppet = null; path = []; s = 0; leg = TOUR.reduce((b, q, i) => Math.hypot(q[0] - T.x, q[1] - T.z) < Math.hypot(TOUR[b][0] - T.x, TOUR[b][1] - T.z) ? i : b, 0); path = routes.route([T.x, T.z], TOUR[leg]); if (path.length < 3) more(); } return; }
    if (!Array.isArray(p) || p.length !== 5 || !p.every(v => Number.isFinite(v) && Math.abs(v) < 2000)) return; const first = !puppet; puppet = { x: p[0], z: p[1], heading: p[2], speed: Math.max(-5, Math.min(5, p[3])), steer: p[4], age: 0 }; if (first || Math.hypot(T.x - p[0], T.z - p[1]) > 15) { T.x = p[0]; T.z = p[1]; T.heading = p[2]; }
  };
  T.clear = () => [[FRONT + .8, .95], [FRONT + .8, -.95], [-3, .95], [-3, -.95], [0, .98], [0, -.98]].every(([f, o]) => !blocked(T.x - Math.sin(T.heading) * f + Math.cos(T.heading) * o, T.z - Math.cos(T.heading) * f - Math.sin(T.heading) * o)); // for checking
  return T;
}
