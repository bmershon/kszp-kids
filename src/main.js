// Starter scene: sky, sun, runway, one Pitts pass and a Onewheel to ride. The full plan is in CLAUDE.md.
import * as THREE from 'three';
import { HELIPAD, RUNWAY, SUN } from './field.js';
import { APRONS, CORE, GRASS, ROADS, TAXI_LINES } from './map.js';
import { LITE, makePacer } from './quality.js';
import { makeRiver } from './river.js';
import { pittsModel } from './pitts.js';
import { makeHints } from './hints.js';
import { makeReach } from './reach.js';
import { makeTip, place } from './tip.js';
import { makeTilt } from './tilt.js';
import { makeRider } from './rider.js';
import { makePitts } from './aerobatics.js';
import { makeCarts, ownCart } from './carts.js';
import { blocked, density, makeAirport, randomStart } from './airport.js';
import { canGeometry, makeCans } from './cans.js';
import * as sound from './sound.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); // smoothed in the target below, not twice
renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.5 : 2)); renderer.setClearColor('#cbbfa8');
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(88, 1, .05, 12000);
scene.fog = new THREE.FogExp2('#b9c4d2', .00022);

const sun = new THREE.Vector3(...SUN);
const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 12, 0, 2 * Math.PI, 0, Math.PI / 2), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: sun } },
  vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 sun;
    float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float value(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float puffs(vec3 v) { vec3 p = v * vec3(4.6, 8., 4.6) + 11.; float n = 0., a = .55; for (int i = 0; i < 6; i++) { n += a * value(p); p = p * 2.13 + 5.1; a *= .47; } return n; }
    void main() {
      vec3 v = normalize(d); float up = max(v.y, 0.), s = max(dot(v, sun), 0.);
      vec3 day = mix(vec3(.6, .7, .8), vec3(.17, .36, .72), smoothstep(0., .5, up)); day = mix(day, vec3(1.1, .78, .42), pow(s, 5.) * .6 * (1. - smoothstep(.05, .6, up)));
      vec3 c = day + vec3(1., .6, .25) * (pow(s, 9.) * .25 + pow(s, 90.) * .7) + vec3(9., 7., 4.) * smoothstep(.99985, .9999, s);
      // Cumulus: thick where the noise is high, brighter where it thins toward the sun.
      float n = puffs(v), cover = smoothstep(.565, .64, n) * smoothstep(.0, .05, up), lit = 0.;
      if (cover > .002) { lit = clamp(.5 + (n - puffs(v + (sun + vec3(0, .35, 0)) * .035)) * 7., 0., 1.); c = mix(c, mix(vec3(.42, .44, .5), vec3(1.25, 1.06, .82), lit), cover * .93); }
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
const ambient = new THREE.HemisphereLight('#9dbcf0', '#6b5a48', 1);
const light = new THREE.DirectionalLight('#ffc07a', 5);
scene.add(sky, ambient, light, light.target);
const REACH = LITE ? 60 : 110, MAP = LITE ? 2048 : 4096;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; light.castShadow = true; light.shadow.mapSize.set(MAP, MAP); light.shadow.normalBias = .035; light.shadow.bias = -.0003;
Object.assign(light.shadow.camera, { left: -REACH, right: REACH, top: 24, bottom: -24, near: 1, far: 420 });
// The sky, as light on everything that has a sheen.
const skyOnly = new THREE.Scene(), below = new THREE.Mesh(new THREE.CircleGeometry(8000, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3a342e' }));
below.position.y = -300; skyOnly.add(new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), sky.material), below);
const environment = new THREE.PMREMGenerator(renderer).fromScene(skyOnly, 0, 1, 12000).texture;
// Stones and stains from world position, fading out before they shimmer. Stands in until there are scanned textures.
const grain = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 ground;').replace('#include <begin_vertex>', '#include <begin_vertex>\nground = (modelMatrix * vec4(position, 1.)).xz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec2 ground;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float value(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float stones(float size, float wide) { return wide < .8 * size ? (value(ground / size) - .5) * (1. - smoothstep(.25, .8, wide / size)) : 0.; }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    { float wide = max(length(dFdx(ground)), length(dFdy(ground)));
      diffuseColor.rgb *= 1. + .9 * stones(.005, wide) + .55 * stones(.014, wide) + .3 * stones(.09, wide) + .3 * stones(.9, wide) + .25 * stones(5., wide); }
    { float deep = length(vViewPosition), far = smoothstep(${LITE ? '16., 25.' : '34., 47.'}, deep) * smoothstep(420., 90., deep); // cans too far away to draw
      if (far > 0.) { vec2 p = ground / .5; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .82, .86), far * step(${LITE ? '.965' : '.93'}, hash(floor(p))) * step(length(fract(p) - .5), .3) * step(.3, value(ground / 9.)) * .6); } }`);
};
const LANES = [[[-160, -119], [44, -77.5]], [[190, -132], [310, -106]], [[-262, -92], [-250, -172]], [[-233, -48], [-226, -98], [-222, -122]], [[-418, -32], [-412, -140]], [[385, 66], [440, 71], [540, 84]], [[-210, -165], [-175, -165]], [[-160, -88], [-30, -62]]];
// Paving, grass and paint are all flat and stacked. They go into one mesh, top layer first, and the stencil keeps each
// pixel to whichever got there first: nothing flickers, and nothing is painted that something else will cover.
const layers = [], lay = (geometry, color) => { layers.push([(geometry.index ? geometry.toNonIndexed() : geometry).attributes.position.array, new THREE.Color(color)]); };
function pave() {
  const pos = [], col = [];
  for (const [p, c] of layers.reverse()) for (let i = 0; i < p.length; i += 9) {
    const up = (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]); if (!up) continue;
    for (const k of up > 0 ? [0, 3, 6] : [0, 6, 3]) { pos.push(p[i + k], 0, p[i + k + 2]); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp }); material.onBeforeCompile = grain;
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.renderOrder = -1000; m.frustumCulled = false; scene.add(m);
}
const area = (points, color) => lay(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), color);
const line = (points, width, color) => { // a painted line or a road, with mitred corners
  const pos = [], index = []; points.forEach(([x, z], i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * width / 2, nz = (b[0] - a[0]) / l * width / 2; pos.push(x + nx, 0, z + nz, x - nx, 0, z - nz); if (i) index.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); lay(g, color);
};
const middle = points => { // a point every few metres, moved to halfway between the hangars on either side
  const out = []; for (let i = 1; i < points.length; i++) { const [a, b] = points[i - 1], [c, d] = points[i], l = Math.hypot(c - a, d - b), n = Math.ceil(l / 4), nx = -(d - b) / l, nz = (c - a) / l;
    for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a + (c - a) * k / n, z = b + (d - b) * k / n, room = s => { let q = 0; while (q < 22 && !blocked(x + s * nx * q, z + s * nz * q)) q += .25; return q; }, p = room(1), m = room(-1); out.push([x, z, p < 22 && m < 22 ? (p - m) / 2 : null, nx, nz]); } }
  const known = out.filter(o => o[2] !== null).map(o => o[2]).sort((a, b) => a - b), usual = known[known.length >> 1] ?? 0; return out.map(([x, z, , nx, nz]) => [x + nx * usual, z + nz * usual]);
};
const flat = (w, d, x, z, color) => lay(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0, z), color);
sky.renderOrder = 900; // after everything solid, so only the sky you can see gets drawn
flat(14000, 14000, 0, 0, '#8a7a45');
makeRiver(scene, grain);
area(CORE, '#474c55');
for (const p of APRONS) area(p, '#474c55');
for (const [w, p] of ROADS) line(p, w, '#55534f');
for (const p of TAXI_LINES) { line(p, 11, '#40454e'); line(p, .16, '#e0a820'); }
for (const p of LANES) line(middle(p), .22, '#e0a820'); // yellow down the hangar rows too
line([[-478, 36], [390, 36]], .16, '#e0a820'); // the south taxiway
flat(23, 32, 59.5, 46, '#75746e'); // concrete by the helipad
for (const [a, b, c, d] of GRASS) { const r = Math.min(9, (d - b) / 2), p = []; for (const [x, z, q] of [[c - r, d - r, 0], [a + r, d - r, 1], [a + r, b + r, 2], [c - r, b + r, 3]]) for (let k = 0; k <= 6; k++) { const t = (q + k / 6) * Math.PI / 2; p.push([x + r * Math.cos(t), z + r * Math.sin(t)]); } area(p, '#56702f'); }
flat(RUNWAY.length, RUNWAY.width, 0, 0, '#2d3036');
for (let i = 0; i < 12; i++) flat(33, .95, -301 + i * 602 / 11, 0, '#f1ede2'); // thick white dashes between the numbers
for (const s of [-1, 1]) flat(RUNWAY.length, .3, 0, s * 8.7, '#e9e4d8');
// Each end, from the aerial: a long arrow, four arrowheads and a bar across, then the number. s is the side of the field.
for (const [s, bar, tail, tip] of [[1, 344, 411, 375], [-1, 352, 410, 384]]) {
  flat(3, 17, s * bar, 0, '#f1ede2'); for (const z of [-6.3, -2.1, 2.1, 6.3]) area([[s * (bar + 3), z], [s * (bar + 11), z - 1.6], [s * (bar + 11), z - .7], [s * (bar + 6.5), z], [s * (bar + 11), z + .7], [s * (bar + 11), z + 1.6]], '#f1ede2');
  flat(tail - tip - 6, .7, s * (tail + tip + 6) / 2, 0, '#f1ede2'); area([[s * tip, 0], [s * (tip + 8), -2], [s * (tip + 8), 2]], '#f1ede2');
}
flat(HELIPAD.size, HELIPAD.size, HELIPAD.x, HELIPAD.z, '#4b4846');
const paint = (text, x, z, w, h, turn) => { // painted letters, the top toward -z before turning
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#e9e4d8'; g.textAlign = 'center'; g.font = '700 560px Arial, sans-serif'; g.fillText(text, 256, 456, 500);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), alphaTest: .5, roughness: 1, depthWrite: false })); m.position.set(x, 0, z); m.rotation.y = turn; m.renderOrder = -900; scene.add(m);
};
pave();
paint('22', 329, 0, 15, 20, Math.PI / 2); paint('4', -337, 0, 9, 20, -Math.PI / 2); // each read on landing
paint('H', HELIPAD.x, HELIPAD.z, 8, 10, Math.PI / 2);

const pitts = makePitts(scene, pittsModel());

const cans = makeCans(scene, environment, density, sun);
const airport = makeAirport(scene, environment, sun);
// The trees of cans: plain ones from a distance, better ones up close.
const trees = airport.props.map(([x, z], n) => {
  const each = airport.stack.length / airport.props.length, o = new THREE.Object3D(), list = airport.stack.slice(n * each, (n + 1) * each);
  const [far, near] = [canGeometry(0, false), canGeometry(0, true, 14)].map(g => { const m = new THREE.InstancedMesh(g, cans.material, each); list.forEach(([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.y = a; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; scene.add(m); return m; });
  return { x, z, far, near };
});
pitts.smoke.color.value.set('#f3e6d6');
const rider = makeRider(environment, cans.material, ownCart(environment, cans.material)); scene.add(rider.group);
const score = document.getElementById('score'); let crunched = 0, wobble = 0, shake = 0;
for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(e, sound.start); // browsers want a click or a key first

// Riding: up and down lean the board to speed up and brake, left and right carve. Dragging only turns your head.
const ride = { cart: true, x: 30, z: -82.5, jolt: 0, heading: Math.PI / 2 - .2, speed: 0, lean: 0, roll: 0, beer: -1 }, look = { yaw: 0, pitch: -.3 }, keys = new Set();
addEventListener('keydown', e => { if (e.code.startsWith('Arrow')) e.preventDefault(); keys.add(e.code); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
for (const b of document.querySelectorAll('#pad button[value]')) { // the same keys, for thumbs
  b.addEventListener('pointerdown', e => { e.preventDefault(); keys.add(b.value); }); for (const end of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(end, () => keys.delete(b.value));
}
const spot = new URLSearchParams(location.search).get('at')?.split(',').map(Number); // ?at=x,z,degrees starts you somewhere else
if (spot?.length === 3 && spot.every(Number.isFinite)) Object.assign(ride, { x: spot[0], z: spot[1], heading: spot[2] * Math.PI / 180 });
else { // otherwise a different part of the field every time
  let last; try { last = JSON.parse(sessionStorage.getItem('start')); } catch { /* storage can be off */ }
  Object.assign(ride, randomStart(airport.props, last)); try { sessionStorage.setItem('start', JSON.stringify([ride.x, ride.z])); } catch { /* fine */ }
}
const carts = makeCarts(scene, environment, airport.props, ride.x, ride.z);

// Every sip makes you slightly drunker, and every zin more so: more weave, more sway, slower hands, and in the end two of everything.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let sips = 0, level = 0, tipsy = 0, finger = -9, out = -1, elsewhere = false, blackouts = 0, sipping = -1, nextSip = 9, hiccup = 20, dodged = 0, flattened = 0, down = 0, safe = 0, moved = false, fell = 1; const thrown = { x: 0, z: 0 };
let treat = 'sip'; // what is on its way to your mouth: a sip, or in the cart a zin
const take = what => { if (sipping < 0 && !down && !tip.over && last - finger > 2.1) { treat = what; sipping = 0; } };
const drink = () => take('sip'), zin = () => { if (ride.cart) take('zin'); }, usual = () => ride.cart ? zin() : drink();
addEventListener('keydown', e => { const act = { KeyC: swap, KeyE: usual, KeyQ: drink,  KeyT: toggle, KeyM: mute, Enter: flipOff, NumpadEnter: flipOff, Space: blackOut }[e.code]; if (act) { e.preventDefault(); if (!e.repeat) act(); } });
for (const [id, act] of [['sip', drink], ['zin', zin], ['finger', flipOff], ['out', blackOut], ['drunk', toggle], ['swap', swap], ['mute', mute]]) { // at once, since a second finger never gets a click while the first is on the gas; click is for keyboards
  const b = document.getElementById(id); b.addEventListener('pointerdown', act); b.addEventListener('click', e => { if (!e.detail) act(); });
}
const tip = makeTip(); let spills = 0; // your cart on two wheels, or none
let zins = 0, buzz = 0, pep = 0, bumps = 0; // buzz runs from 1 to 0 after a zin; pep is what you feel of it
const pad = document.getElementById('pad'), tilt = makeTilt(document.getElementById('tilt')); pad.addEventListener('contextmenu', e => e.preventDefault());
/** Between the Onewheel and a golf cart of your own. */
function swap() {
  if (down || out >= 0) return; ride.cart = !ride.cart; tip.reset(); look.pitch = ride.cart ? -.3 : -.5; sipping = ride.beer = -1; ride.sip = 0; nextSip = last + (ride.cart ? 4 : 10); ride.speed *= .5; pad.classList.toggle('board', !ride.cart);
  makeRoom();
}
function makeRoom() {
  for (let k = 0; ride.cart && blocked(ride.x, ride.z, 1.2) && k < 400; k++) { const a = k * 2.4, d = .02 * k, x = ride.x + d * Math.cos(a), z = ride.z + d * Math.sin(a); if (!blocked(x, z, 1.2)) { ride.x = x; ride.z = z; } } // a cart needs more room
}
makeRoom(); // you start in the cart
function mute() { sound.mute(); showMute(); }
function showMute() { const b = document.getElementById('mute'); b.setAttribute('aria-pressed', sound.muted()); b.textContent = sound.muted() ? '🔇' : '🔊'; }
showMute();
function toggle() { level = level > .4 ? 0 : .8; } // sober, or hammered; sips carry on from there
function flipOff() { finger = last + (ride.beer >= 0 ? 3.8 - ride.beer : 0); } // that hand puts the beer down first
function blackOut() { if (out < 0) { out = 0; elsewhere = false; } } // lights out, and you come to somewhere else
const count = (n, one, many = one + 's') => n ? `${n} ${n > 1 ? many : one}` : '';
const tally = () => { score.textContent = [count(sips, 'sip'), count(zins, 'zin'), count(crunched, 'can crunched', 'cans crunched'), count(blackouts, 'blackout'), count(bumps, 'fender bender'), count(spills, 'rollover'), tip.best > 1 ? `${tip.best.toFixed(1)} s on two wheels` : '', count(dodged, 'cart dodged', 'carts dodged'), flattened ? `flattened ${flattened > 1 ? flattened + ' times' : 'once'}` : ''].filter(Boolean).join(' · '); };
// What you see goes through your eyes last.
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LITE ? 2 : 4, stencilBuffer: true }), eyes = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { view: { value: target.texture }, drunk: { value: 0 }, pep: { value: 0 }, t: { value: 0 }, still: { value: 0 }, lids: { value: 0 } },
  vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 p; uniform sampler2D view; uniform float drunk, pep, t, still, lids;
    void main() {
      float k = drunk * (1. - still); vec2 c = p - .5; float edge = dot(c, c);
      vec2 q = p + k * .011 * vec2(sin(p.y * 7. + t * 1.3), sin(p.x * 6. + t * 1.05)); q = (q - .5) * (1. - .03 * k) + .5;
      vec2 two = k * k * .03 * vec2(1. + .5 * sin(t * .7), .25 * sin(t * .9)), soft = c * drunk * .035 * smoothstep(.04, .4, edge);
      vec3 a = texture2D(view, q + two).rgb, b = texture2D(view, q - two).rgb;
      vec3 col = mix(a, b, .5 * smoothstep(0., .25, k) * .85);
      if (drunk > .002) col = mix(col, (texture2D(view, q + soft).rgb + texture2D(view, q - soft).rgb + texture2D(view, q + 2. * soft).rgb + texture2D(view, q - 2. * soft).rgb) * .25, smoothstep(.03, .3, edge) * min(1., drunk * 1.6));
      col = mix(vec3(dot(col, vec3(.3, .6, .1))), col, 1. + .25 * drunk) * mix(vec3(1), vec3(1.07, 1., .9), drunk) * (1. - drunk * .9 * smoothstep(.12, .6, edge));
      float grey = dot(col, vec3(.3, .6, .1)), dull = 1. - (max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b))) / (max(col.r, max(col.g, col.b)) + .001);
      col = max(mix(vec3(grey), col, 1. + pep * (.55 + .6 * dull)), 0.); // a zin: every color turned up, the dull ones most
      float open = (1. - lids) * (.75 - .5 * c.x * c.x); col *= smoothstep(open + .02, open - .1, abs(c.y)) * (1. - lids * lids * lids); // eyelids
      gl_FragColor = vec4(max(col, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), lens = new THREE.Scene(), flatEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), eyes); m.frustumCulled = false; lens.add(m); }
function see(t) { eyes.uniforms.drunk.value = tipsy; eyes.uniforms.pep.value = pep; eyes.uniforms.t.value = t; eyes.uniforms.still.value = calm.matches ? 1 : 0; renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(lens, flatEye); }
canvas.addEventListener('pointerdown', e => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove', e => {
  if (!e.buttons || reach.holding(e.pointerId)) return;
  look.yaw += e.movementX * .004; look.pitch = Math.max(-1.15, Math.min(1.4, look.pitch + e.movementY * .004));
});
function size() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; ride.narrow = Math.min(1, camera.aspect); camera.updateProjectionMatrix(); const d = renderer.getDrawingBufferSize(new THREE.Vector2()); target.setSize(d.x, d.y); pitts.smoke.px.value = d.y / 2; }
addEventListener('resize', size); size();
const pace = makePacer(renderer.getPixelRatio(), r => { renderer.setPixelRatio(r); size(); });

const hints = makeHints(rider, camera), reach = makeReach(canvas, camera, rider.things, name => { // the thing itself, instead of its key
  const [act, code] = { sip: [drink, 'KeyQ'], zin: [zin, 'KeyE'], hello: [flipOff, 'Enter'] }[name]; act(); hints.press(code);
});
let last = 0, before = 0;
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
// Shaders compile in the background while the page still says it is loading.
renderer.setRenderTarget(target); const ready = renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(null); await ready;
const loading = document.getElementById('loading');
renderer.setAnimationLoop(ms => {
  if (loading.isConnected && last) { loading.classList.add('done'); setTimeout(() => loading.remove(), 500); }
  pace(ms);
  const real = Math.min(ms / 1000 - before, .05); before = ms / 1000;
  buzz = Math.max(0, buzz - real / 14); pep = ease(pep, THREE.MathUtils.smoothstep(buzz, 0, .4), 3, real); // a zin: fourteen seconds, fading at the end
  const dt = real * (1 + .35 * pep), t = last + dt; last = t; // and the whole world hurries up
  const on = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
  const go = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS'), steer = on('ArrowLeft', 'KeyA') - on('ArrowRight', 'KeyD'), turn = tip.over ? 0 : steer || tilt();
  if (go || steer) moved = true;
  if (sipping < 0 && t > nextSip) ride.cart && treat === 'sip' ? zin() : drink(); // in the cart, turn and turn about
  if (sipping >= 0) { // up, three gulps, down
    const was = sipping, cup = ride.cart && treat === 'sip', gulp = cup ? 1.4 : 1, long = cup ? 3.8 : 3.3; sipping += dt; ride.beer = cup ? sipping : -1; ride.sip = cup ? 0 : THREE.MathUtils.smoothstep(sipping, 0, .9) * (1 - THREE.MathUtils.smoothstep(sipping, 2.4, 3.3));
    if (was < gulp && sipping >= gulp) { const k = 1 + pep; if (treat === 'zin') { zins++; buzz = 1; level += (1 - level) * .1 * k; } else { sips++; level += (1 - level) * .06 * k; } tally(); } // zins hit harder, and everything hits harder on one
    if (sipping > long) { sipping = ride.beer = -1; ride.sip = 0; nextSip = t + 14; }
  }
  tipsy = ease(tipsy, level, 1.2, dt);
  const sway = calm.matches ? .2 : 1; if (tipsy > .15 && t > hiccup) { hiccup = t + 5 + 14 * (1 - tipsy) * (.5 + Math.random()); shake += 5 * sway; }
  if (out >= 0) {
    out += dt; eyes.uniforms.lids.value = THREE.MathUtils.smoothstep(out, 0, .8) * (1 - .75 * THREE.MathUtils.smoothstep(out, 1.9, 2.3) + .55 * THREE.MathUtils.smoothstep(out, 2.4, 2.7)) * (1 - THREE.MathUtils.smoothstep(out, 2.9, 3.9)); // one slow blink on the way back
    if (out > 1 && !elsewhere) { elsewhere = true; Object.assign(ride, randomStart(airport.props, [ride.x, ride.z]), { speed: 0, roll: 0, lean: 0 }); thrown.x = thrown.z = 0; down = 0; tip.reset(); look.yaw = 0; safe = t + 6; blackouts++; tally(); }
    if (out > 3.9) { out = -1; eyes.uniforms.lids.value = 0; }
  }
  const up = t - finger; ride.flip = THREE.MathUtils.smoothstep(up, 0, .22) * (1 - THREE.MathUtils.smoothstep(up, 1.7, 2.1));
  if (down) { down = Math.max(0, down - dt); keys.size && (ride.lean = 0); } // on the ground: nothing you press helps
  const slow = 5 - 3 * tipsy;
  ride.lean = ease(ride.lean, down || tip.over ? 0 : go, slow, dt);
  const top = ride.cart ? 10 + 3 * pep : 8; // 8 m/s is 18 mph
  ride.speed = Math.max(ride.cart ? -3 : -1.5, Math.min(Math.max(top, ride.speed - 6 * dt), ride.speed + (ride.lean * (ride.cart ? 4 + 3 * pep : 3.2) - ride.speed * .25) * dt));
  const fov = 88 + 24 * (1 - ride.narrow) + 7 * pep * (calm.matches ? 0 : 1); if (Math.abs(fov - camera.fov) > .02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  ride.roll = ease(ride.roll, (down ? 0 : turn) * Math.min(1, Math.abs(ride.speed) / 2), ride.cart && Math.abs(tip.angle) > .1 && turn * Math.sign(ride.roll) < Math.abs(ride.roll) ? 22 : slow, dt); // up on two wheels, letting go lets go at once
  const yaw = ride.cart ? tip.turn(ride.roll * 1.25 * Math.sign(ride.speed), ride.speed) : ride.roll * 1.1; ride.heading += yaw * dt;
  if (ride.cart) {
    const what = tip.update(yaw, ride.speed, tipsy, t, dt); if (tip.over) { ride.speed *= Math.exp(-2.6 * dt); blackOut(); } // slides to a stop on its side while you go out
    if (what === 'over') { spills++; shake += 14; safe = t + 6; sipping = ride.beer = -1; ride.sip = 0; sound.crunch(); tally(); } else if (what) { shake += 8; tally(); }
  }
  const drunk = (1 + 6 * tipsy) * (.05 * Math.sin(t * .83) + .035 * Math.sin(t * 1.9 + 1)); // you have had a few
  ride.heading += drunk * Math.min(1, Math.abs(ride.speed) / 3) * dt;
  const wide = ride.cart ? 1.1 : .6, nx = ride.x + (thrown.x - Math.sin(ride.heading) * ride.speed) * dt, nz = ride.z + (thrown.z - Math.cos(ride.heading) * ride.speed) * dt; thrown.x *= Math.exp(-3 * dt); thrown.z *= Math.exp(-3 * dt);
  if (!blocked(nx, nz, wide)) { ride.x = nx; ride.z = nz; }
  else { // scrape along a wall, or stop dead against it
    if (!blocked(nx, ride.z, wide)) ride.x = nx; else if (!blocked(ride.x, nz, wide)) ride.z = nz;
    if (Math.abs(ride.speed) > 2) shake += 2 * Math.sign(Math.sin(t * 9)); ride.speed *= Math.exp(-2.5 * dt);
  }
  const hit = cans.update(ride.x, ride.z, ride.heading, ride.cart ? 0 : ride.speed, dt);
  if (ride.cart && Math.abs(ride.speed) > .5) { const s = Math.sign(ride.speed); hit.crunched = cans.plow(ride.x, ride.z, -Math.sin(ride.heading) * s, -Math.cos(ride.heading) * s, Math.abs(ride.speed), 0); }
  if (hit.crunched) { crunched += hit.crunched; tally(); shake += (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 3) * (ride.cart ? .3 : 1); if (!ride.cart) ride.speed *= .97; sound.crunch(); }
  const news = carts.update({ x: ride.x, z: ride.z, safe: !moved || down > 0 || t < safe }, t, dt, (x, z, fx, fz, speed, d) => { if (cans.plow(x, z, fx, fz, speed, d) && d < 9 && Math.random() < .25) sound.crunch(); });
  if (news.dodged) { dodged += news.dodged; tally(); }
  if (news.hit && ride.cart) { const k = news.hit, v = 2 + .5 * k.speed; thrown.x = -Math.sin(k.heading) * v; thrown.z = -Math.cos(k.heading) * v; ride.speed *= -.3; shake += 9; safe = t + 2; bumps++; tip.shove((thrown.x * Math.cos(ride.heading) - thrown.z * Math.sin(ride.heading) > 0 ? -1 : 1) * 1.5); tally(); sound.crunch(); }
  else if (news.hit) { // off you go
    const k = news.hit, fx = -Math.sin(k.heading), fz = -Math.cos(k.heading), v = 3 + k.speed; thrown.x = fx * v; thrown.z = fz * v; down = 3; safe = t + 6; ride.speed = 0; sipping = ride.beer = -1; ride.sip = 0; flattened++; tally(); sound.crunch();
    fell = fx * Math.cos(ride.heading) - fz * Math.sin(ride.heading) > 0 ? -1 : 1; // over the way it pushed you
  }
  const flatOut = down ? THREE.MathUtils.smoothstep(3 - down, 0, .35) * THREE.MathUtils.smoothstep(down, 0, .9) * (calm.matches ? .25 : 1) : 0;
  shake += (-90 * wobble - 9 * shake) * dt; wobble = Math.max(-1, Math.min(1, wobble + shake * dt)); ride.jolt = wobble; // a damped spring
  airport.update(ride.x, ride.z);
  for (const k of trees) { const close = !LITE && Math.hypot(k.x - ride.x, k.z - ride.z) < 14; k.near.visible = close; k.far.visible = !close; }
  const lean = ride.cart ? tip.angle : 0, { across, up: lift } = place(lean);
  rider.group.position.set(ride.x + across * Math.cos(ride.heading), .16 * flatOut + lift, ride.z - across * Math.sin(ride.heading)); rider.group.rotation.set(0, ride.heading, fell * 1.32 * flatOut + lean, 'YXZ');
  camera.position.copy(rider.update(ride, t, dt)).applyMatrix4(rider.group.matrixWorld);
  // Shadows follow you, in whole steps so their edges do not crawl.
  light.target.position.set(Math.round(ride.x / 4) * 4, 3, Math.round(ride.z / 4) * 4); light.position.copy(light.target.position).addScaledVector(sun, 200);
  camera.rotation.set(look.pitch - .06 * ride.lean + tipsy * sway * .05 * Math.sin(t * .61) + .3 * flatOut, look.yaw + tipsy * sway * .06 * Math.sin(t * .47), .16 * ride.roll + sway * (.025 + .13 * tipsy) * Math.sin(t * .7) + .06 * wobble * (ride.cart ? .4 : 1) - (calm.matches ? .9 : .4) * lean +  .0025 * pep * sway * Math.sin(t * 47), 'YXZ');
  camera.quaternion.premultiply(rider.group.quaternion);
  reach.update(); hints.update(ride.cart, down > 0 || out >= 0, dt);
  pitts.update(t + 8, dt);
  see(t);
});
