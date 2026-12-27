// Starter scene: sky, sun, runway, one Pitts pass and a Onewheel to ride. The full plan is in CLAUDE.md.
import * as THREE from 'three';
import { HELIPAD, RUNWAY, SUN } from './field.js';
import { APRONS, CORE, GRASS, ROADS, TAXI_LINES } from './map.js';
import { LITE, makePacer } from './quality.js';
import { edge, height, makeRiver } from './river.js';
import { pittsModel } from './pitts.js';
import { makeHints } from './hints.js';
import { makeReach } from './reach.js';
import { makeTip, place } from './tip.js';
import { makeFall } from './wreck.js';
import { makeTilt } from './tilt.js';
import { makeRider } from './rider.js';
import { makePitts } from './aerobatics.js';
import { makeCarts, ownCart } from './carts.js';
import { doorways, blocked, density, makeAirport, paved, randomRoof, randomStart, roof } from './airport.js';
import { makeKaren } from './karen.js';
import { makePeople } from './people.js';
import { COLORS, makeParty } from './party.js';
import { makeMinimap } from './minimap.js';
import { makeTruck } from './truck.js';
import { makePete } from './pete.js';
import { makeRc } from './rc.js';
import { makeRadio } from './radio.js';
import { makeReport } from './report.js';
import { makeSanta } from './santa.js';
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

const pitts = makePitts(scene, pittsModel(), roof);

const cans = makeCans(scene, environment, density, sun);
const airport = makeAirport(scene, environment, sun);
// The trees of cans: plain ones from a distance, better ones up close.
const trees = airport.props.map(([x, z], n) => {
  const each = airport.stack.length / airport.props.length, o = new THREE.Object3D(), list = airport.stack.slice(n * each, (n + 1) * each);
  const [far, near] = [canGeometry(0, false), canGeometry(0, true, 14)].map(g => { const m = new THREE.InstancedMesh(g, cans.material, each); list.forEach(([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.y = a; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; scene.add(m); return m; });
  return { x, z, far, near };
});
pitts.smoke.color.value.set('#f3e6d6');
const own = ownCart(environment, cans.material), rider = makeRider(environment, cans.material, own); scene.add(rider.group);
const score = document.getElementById('score'); let crunched = 0, wobble = 0, shake = 0;
for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(e, sound.start); // browsers want a click or a key first

// Riding: up and down lean the board to speed up and brake, left and right carve. Dragging only turns your head.
const ride = { cart: true, x: 30, z: -82.5, jolt: 0, heading: Math.PI / 2 - .2, speed: 0, lean: 0, roll: 0, beer: -1, y: 0, vy: 0, wash: false, aboard: null, walk: null }, look = { yaw: 0, pitch: -.3 }, keys = new Set();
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
const PILOTS = [[-60, -28.5], [70, -28.5], [200, -28.5], [-190, -28.5]].slice(0, LITE ? 3 : 4); // on the taxiway, runway side
const carts = makeCarts(scene, environment, [...airport.props, ...PILOTS], ride.x, ride.z);
const people = makePeople(scene, environment, cans.material, Array.from({ length: LITE ? 14 : 26 }, () => { const s = randomStart(airport.props); return [s.x, s.z]; }), [...airport.props, [ride.x, ride.z]], PILOTS, doorways()); // outside hangars, in the open ones, and on the taxiway with toy airplanes
const rc = makeRc(scene, environment, people.list.filter(p => p.rc));
const santa = makeSanta(scene, environment, cans.burst, roof), karen = makeKaren(scene, people.cloth, carts.routes), report = makeReport(), radio = makeRadio(() => tipsy);

// Every sip makes you slightly drunker, and every zin more so: more weave, more sway, slower hands, and in the end two of everything.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let sips = 0, level = 0, tipsy = 0, finger = -9, out = -1, elsewhere = false, blackouts = 0, sipping = -1, nextSip = 9, hiccup = 20, dodged = 0, flattened = 0, down = 0, safe = 0, moved = false, fell = 1; const thrown = { x: 0, z: 0 };
let treat = 'sip'; // what is on its way to your mouth: a sip, or in the cart a zin
let queued = ''; // pressed with your hands full: next
const take = what => { if (sipping >= 0) queued = what; else if (!down && !tip.over && !ride.walk && last - finger > 2.1) { treat = what; sipping = 0; } };
const drink = () => take('sip'), zin = () => { if (ride.cart) take('zin'); };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const act = { KeyC: swap, KeyB: drink, KeyZ: zin, KeyT: toggle, KeyM: mute, Enter: flipOff, NumpadEnter: flipOff, Space: blackOut }[e.code]; if (act) { e.preventDefault(); if (report.open) report.close(); else if (!e.repeat) act(); } if (e.code === 'Escape') report.close(); });
for (const [id, act] of [['sip', drink], ['zin', zin], ['finger', flipOff], ['out', blackOut], ['drunk', toggle], ['swap', swap], ['mute', mute]]) { // at once, since a second finger never gets a click while the first is on the gas; click is for keyboards
  const b = document.getElementById(id); b.addEventListener('pointerdown', act); b.addEventListener('click', e => { if (!e.detail) act(); });
}
const tip = makeTip(); let spills = 0; // your cart on two wheels, or none
let zins = 0, buzz = 0, pep = 0, bumps = 0; // buzz: seconds left of a zin; pep, 0 to 1: what you feel of it
let rush = 0, far = 0, trip = 0, odd = 0; // zins on top of each other; three of them and it all goes wrong for far seconds; trip, 0 to 1, is how wrong
const FULL = 60, FADE = 30; // a minute flat out, then half a minute wearing off
const pad = document.getElementById('pad'), tilt = makeTilt(document.getElementById('tilt')); pad.addEventListener('contextmenu', e => e.preventDefault());
/** Between the Onewheel and a golf cart of your own. */
function swap() {
  if (ride.aboard) return hopOff(); if (down || out >= 0 || ride.walk || ride.y > .5) return; ride.cart = !ride.cart; tip.reset(); look.pitch = ride.cart ? -.3 : -.5; queued = ''; sipping = ride.beer = -1; ride.sip = 0; nextSip = last + (ride.cart ? 4 : 10); ride.speed *= .5; pad.classList.toggle('board', !ride.cart);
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
function flipOff() { // that hand puts the beer down first; and the Pitts takes it personally
  if (ride.walk) return; finger = last + (ride.beer >= 0 ? 3.8 - ride.beer : 0); tale.birds++; karen.heat += .5; if (last < grudge || pitts.busy) return; grudge = last + 28; if (pitts.buzz(last + 8, { get x() { return ride.x; }, get y() { return Math.max(0, ride.y); }, get z() { return ride.z; } })) { radio.call('bird', 0); buzzing = true; }
}
// Everything else that can happen to you, for the score and the police report.
const tale = { birds: 0, buzzed: 0, bonked: 0, santa: 0, passed: 0, failed: 0 }; let grudge = 0, buzzing = false, why = '', where = 'THE RAMP', blink = -1, then = null, wet = 0, eyeAt = new THREE.Vector3(), called = false;
/** Catch the beer that is on its way to your head, and drink it. */
const pick = a => a[Math.floor(Math.random() * a.length)];
/** A quick blink, with something different on the other side of it. */
function cut(f) { if (blink < 0) { blink = 0; then = f; } }
function hopOff() { if (ride.aboard) cut(() => { const k = ride.aboard; ride.aboard = null; ride.cart = true; ride.speed = 2; ride.heading += Math.PI; ride.x = k?.x ?? ride.x; ride.z = k?.z ?? ride.z; makeRoom(); safe = last + 4; look.yaw = 0; radio.say('You have a cart again.', 3); }); }
/** Where you come round. Never the same sort of place twice running. */
let woke = ''; const WAKE = new URLSearchParams(location.search).get('wake'); // ?wake=roof, river, aboard, santa or field picks it
function wake() {
  let kind = pick(['roof', 'river', 'aboard', 'santa', 'field', 'field'].filter(k => k !== woke)); if (WAKE) kind = WAKE; woke = kind; far = trip = rush = 0; if (fall.on) { fall.end(); rider.loose(false); } const from = [ride.x, ride.z]; Object.assign(ride, { speed: 0, roll: 0, lean: 0, y: 0, vy: 0, wash: false, aboard: null, walk: null }); rider.dress(kind === 'santa'); if (karen.mode) karen.leave(45);
  if (kind === 'roof') { Object.assign(ride, randomRoof(from), { cart: true }); ride.y = roof(ride.x, ride.z); radio.say(pick(['You are on a roof.', 'How did you get a golf cart up here?']), 5, 'There is only one way down.'); where = 'ON A HANGAR ROOF'; radio.call('roof'); }
  else if (kind === 'river') { const x = -250 + 500 * Math.random(); Object.assign(ride, { x, z: edge(x) + 42, heading: Math.PI * (.6 + .8 * Math.random()), wash: true }); ride.heading = .5 - Math.random(); ride.y = height(ride.x, ride.z); radio.say(pick(['You are in the river.', 'This is not the taxiway.']), 5, 'It is mostly sand. The airport is up the bank.'); where = 'IN THE RIVERBED'; radio.call('river'); }
  else if (kind === 'aboard') { const k = pick(carts.list.filter(c => c.path && !c.crash)); if (!k) { woke = 'field'; Object.assign(ride, randomStart(airport.props, from)); } else { ride.aboard = k; ride.cart = true; radio.say(pick(['Whose cart is this?', 'You are not driving.']), 6, touch ? 'Press go to get off.' : 'Press up to get off.'); where = 'ON SOMEONE ELSE\'S CART'; } }
  else { Object.assign(ride, randomStart(airport.props, from)); if (kind === 'santa') { radio.say(pick(['You are Santa now.', 'Why are you dressed like this?']), 5, pick(['The suit is not yours.', 'Children are counting on you.'])); where = 'IN A SANTA SUIT'; } else { radio.say(pick(['You own a Stearman now.', 'It is still December 25th.', 'You have been elected airport manager.', 'Somebody has signed your cast.', 'You just bought a hangar.']), 5, pick(['Check your bank account.', 'Congratulations.', 'No one will say what happened.'])); where = 'ON THE RAMP'; } }
  pad.classList.toggle('board', !ride.cart); if (ride.cart && !ride.aboard && !ride.wash && ride.y < 1) makeRoom(); look.pitch = ride.cart ? -.3 : -.5;
}
const touch = matchMedia('(pointer: coarse)').matches;
function blackOut(reason) { if (out < 0) { out = 0; elsewhere = false; why = typeof reason === 'string' ? reason : ''; snapping = true; } } // lights out, and you come to somewhere else
const fall = makeFall(scene, people.cloth); let nap = 0; // off a roof; and how much longer to stay out
const truck = makeTruck(scene, environment, carts.routes, [ride.x, ride.z]);
const pete = makePete(scene, environment, [ride.x, ride.z]); let warned = false;
const party = makeParty({ truck, pete, scene, environment, cloth: people.cloth, ride, carts, people, rc, calm: () => calm.matches, paint: own.paint, say: (a, b) => radio.say(a, 3, b),
  status: () => ({ angle: ride.cart ? tip.angle : 0, bird: ride.flip > .3, out: out >= 0, falling: fall.on }),
  arrive(x, z, heading) { if (fall.on) { fall.end(); rider.loose(false); } Object.assign(ride, { x: x + 3, z: z + 3, heading, speed: 0, y: 0, vy: 0, wash: false, aboard: null, walk: null, cart: true }); makeRoom(); look.yaw = 0; safe = last + 4; radio.say('You are in.', 3, 'Anything glowing is a person. White carts are nobody.'); },
  rammed({ vx, vz, force, by }) { thrown.x += vx; thrown.z += vz; shake += Math.min(14, 1.2 * force); ride.speed *= .5; sound.crunch(); if (by) { bumps++; tally(); if (ride.cart) tip.shove((vx * Math.cos(ride.heading) - vz * Math.sin(ride.heading) > 0 ? -1 : 1) * Math.min(3.2, .28 * force)); cans.burst(ride.x, ride.z, 6); radio.say(`${by} hit you!`, 1.8); } } });
const minimap = makeMinimap({ ride, party, carts, truck, pete, people, rc, pitts, santa, karen, me: () => fall.on ? 'falling off a roof' : out >= 0 ? 'blacked out' : ride.walk ? 'taking a sobriety test' : ride.aboard ? 'on the back of a stranger\'s cart' : down > 0 ? 'on the ground' : trip > .3 ? 'on far too many zins' : ride.flip > .3 ? 'making a point with one finger' : sipping >= 0 ? 'having a sip' : '' }, COLORS);
let snapping = false; const shown = new Map();
const count = (n, one, many = one + 's') => n ? `${n} ${n > 1 ? many : one}` : '';
const tally = () => { // the half dozen that changed last, so it fits on a phone
  const all = [count(sips, 'sip'), count(zins, 'zin'), count(crunched, 'can crunched', 'cans crunched'), count(blackouts, 'blackout'), count(bumps, 'fender bender'), count(spills, 'rollover'), tip.best > 1 ? `${tip.best.toFixed(1)} s on two wheels` : '', count(dodged, 'cart dodged', 'carts dodged'), flattened ? `flattened ${flattened > 1 ? flattened + ' times' : 'once'}` : '', count(tale.bonked, 'beer to the head', 'beers to the head'), count(knocked, 'person bowled over', 'people bowled over'), tale.buzzed ? `buzzed ${tale.buzzed > 1 ? tale.buzzed + ' times' : 'once'}` : '', count(tale.passed, 'sobriety test passed', 'sobriety tests passed'), count(tale.failed, 'sobriety test failed', 'sobriety tests failed')];
  all.forEach((s, i) => { if (s && shown.get(i)?.[0] !== s) shown.set(i, [s, performance.now()]); }); const top = [...shown.entries()].sort((a, b) => b[1][1] - a[1][1]).slice(0, touch ? 4 : 6).sort((a, b) => a[0] - b[0]); score.textContent = top.map(([, [s]]) => s).join(' · ');
};
function paperwork() {
  const charge = why || (tipsy > .6 ? 'DRUNK AND DECORATED' : pick(['LOITERING WITH INTENT TO TAXI', 'IMPERSONATING AN AIRCRAFT', 'UNLICENSED MERRIMENT', 'OPERATING A CART WHILE JOLLY'])), row = (a, b) => b ? [[a, b]] : [];
  report.write({ number: 'SZP-' + (1000 + Math.floor(Math.random() * 9000)), charge, found: where, lines: [...row('Beers', sips), ...row('Zins', zins), ...row('Middle fingers', tale.birds), ...row('Golf carts flipped', spills), ...row('Beers to the head', tale.bonked), ...row('Run over by Santa', tale.santa), ...row('Longest on two wheels', tip.best > .5 ? tip.best.toFixed(1) + ' s' : 0), ...row('Sobriety tests failed', tale.failed), ...row('Cans crunched', crunched), ...row('Blackouts', blackouts)] });
}
// What you see goes through your eyes last.
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LITE ? 2 : 4, stencilBuffer: true }), eyes = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { view: { value: target.texture }, drunk: { value: 0 }, pep: { value: 0 }, t: { value: 0 }, still: { value: 0 }, lids: { value: 0 }, wet: { value: 0 }, trip: { value: 0 } },
  vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 p; uniform sampler2D view; uniform float drunk, pep, t, still, lids, wet, trip;
    void main() {
      float k = drunk * (1. - still); vec2 c = p - .5; float edge = dot(c, c);
      vec2 q = p + k * .011 * vec2(sin(p.y * 7. + t * 1.3), sin(p.x * 6. + t * 1.05)); q = (q - .5) * (1. - .03 * k) + .5; float drop = 0.;
      if (trip > .01) { float m = trip * (1. - still), a = m * .5 * sin(t * .45) * (1. - 1.6 * edge); vec2 r = (q - .5) * (1. - .14 * m); q = vec2(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a)) + .5 + m * .013 * vec2(sin(p.y * 15. + t * 2.), cos(p.x * 13. + t * 1.7)); } // the world goes to jelly
      if (wet > .01) for (int i = 0; i < 9; i++) { float f = float(i); vec2 s = fract(vec2(sin(f * 12.9 + 1.), sin(f * 78.2 + 2.)) * 437.5); s.y -= (1. - wet) * (.15 + .5 * fract(f * .37)); vec2 e = (p - s) * vec2(1., .72); float r = .03 + .06 * fract(f * .61), l = length(e) / r; if (l < 1.) { q -= e * (1. - l * l) * 1.3 * min(1., wet * 2.); drop = max(drop, (1. - l) * min(1., wet * 2.)); } }
      vec2 two = k * k * .03 * vec2(1. + .5 * sin(t * .7), .25 * sin(t * .9)), soft = c * drunk * .035 * smoothstep(.04, .4, edge);
      vec3 a = texture2D(view, q + two).rgb, b = texture2D(view, q - two).rgb;
      vec3 col = mix(a, b, .5 * smoothstep(0., .25, k) * .85);
      if (drunk > .002) col = mix(col, (texture2D(view, q + soft).rgb + texture2D(view, q - soft).rgb + texture2D(view, q + 2. * soft).rgb + texture2D(view, q - 2. * soft).rgb) * .25, smoothstep(.03, .3, edge) * min(1., drunk * 1.6));
      col = mix(vec3(dot(col, vec3(.3, .6, .1))), col, 1. + .25 * drunk) * mix(vec3(1), vec3(1.07, 1., .9), drunk) * (1. - drunk * .9 * smoothstep(.12, .6, edge));
      float grey = dot(col, vec3(.3, .6, .1)), dull = 1. - (max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b))) / (max(col.r, max(col.g, col.b)) + .001);
      col = max(mix(vec3(grey), col, 1. + pep * (.55 + .6 * dull)), 0.); // a zin: every color turned up, the dull ones most
      col = mix(col, col * vec3(1.25, 1.02, .6) + .05, min(1., drop * 1.5));
      float open = (1. - lids) * (.75 - .5 * c.x * c.x); float shut = smoothstep(open + .02, open - .1, abs(c.y)) * (1. - lids * lids * lids); col *= shut; // eyelids
      gl_FragColor = vec4(max(col, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      if (trip > .001) { vec3 n = 1. - gl_FragColor.rgb, x = vec3(.57735); float h = (1. - still) * .9 * sin(t * .35); n = n * cos(h) + cross(x, n) * sin(h) + x * dot(x, n) * (1. - cos(h)); gl_FragColor.rgb = mix(gl_FragColor.rgb, clamp(n, 0., 1.) * shut, trip); } // inside out
    }` }), lens = new THREE.Scene(), flatEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), eyes); m.frustumCulled = false; lens.add(m); }
function see(t) { eyes.uniforms.drunk.value = tipsy; eyes.uniforms.pep.value = pep; eyes.uniforms.t.value = t; eyes.uniforms.still.value = calm.matches ? 1 : 0; eyes.uniforms.wet.value = wet; eyes.uniforms.trip.value = trip; renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(lens, flatEye); }
canvas.addEventListener('pointerdown', e => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove', e => {
  if (!e.buttons || reach.holding(e.pointerId)) return;
  look.yaw += e.movementX * .004; look.pitch = Math.max(-1.15, Math.min(1.4, look.pitch + e.movementY * .004));
});
function size() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; ride.narrow = Math.min(1, camera.aspect); camera.updateProjectionMatrix(); const d = renderer.getDrawingBufferSize(new THREE.Vector2()); target.setSize(d.x, d.y); pitts.smoke.px.value = d.y / 2; }
addEventListener('resize', size); size();
const pace = makePacer(renderer.getPixelRatio(), r => { renderer.setPixelRatio(r); size(); });

const hints = makeHints(rider, camera), reach = makeReach(canvas, camera, rider.things, name => { // the thing itself, instead of its key
  const [act, code] = { sip: [drink, 'KeyB'], zin: [zin, 'KeyZ'], hello: [flipOff, 'Enter'] }[name]; act(); hints.press(code);
});
/** Pete does not want to talk to you. */
function mowing(dt, apart) {
  const here = !apart && !fall.on && out < 0 && !ride.aboard && !ride.walk; pete.update(dt, here ? ride : null, (x, z, fx, fz, v) => { const d = Math.hypot(x - ride.x, z - ride.z); if (d < 90 && cans.plow(x, z, fx, fz, v, d) && d < 16) sound.crunch(); });
  const dx = ride.x - pete.x, dz = ride.z - pete.z, d = Math.hypot(dx, dz) || 1, r = ride.cart ? 1.6 : 1.1, warn = () => { warned = true; pete.glare(); carts.tell?.({ k: 'pete' }); radio.say("You got too close to Pete. You shouldn't have done that.", 5); }; if (d > 9) warned = false; if (!here || !moved) return;
  if (d < 4.5 && !warned) warn(); if (d >= r) return; const nx = dx / d, nz = dz / d, force = -((-Math.sin(ride.heading) * ride.speed + thrown.x) * nx + (-Math.cos(ride.heading) * ride.speed + thrown.z) * nz); ride.x = pete.x + nx * r; ride.z = pete.z + nz * r; if (force < .4) return;
  const v = Math.min(6, .5 * force + 1); thrown.x = nx * v; thrown.z = nz * v; ride.speed *= force > 2.5 ? -.15 : .4; if (force < 2) return; shake += Math.min(14, 1.3 * force); bumps++; tally(); sound.crunch(); warn(); // he does not move an inch
}
/** The blue pickup: it waits for you, you bounce off it, and it does not care. */
function pickup(dt, apart) {
  const here = !apart && !fall.on && out < 0 && !ride.aboard && !ride.walk, things = here ? [[ride.x, ride.z, .6, true]] : [], lead = party.mode !== 'join';
  if (lead) { for (const k of carts.list) if (!k.off) things.push([k.x, k.z, .5]); for (const o of party.others.values()) if (o.s && !(o.s.flags & 28) && o.y < 1) things.push([o.x, o.z, .6]);
    people.list.forEach((p, i) => { if (p.fall || p.indoors) return; const [f, o] = truck.local(p.x, p.z); if (f < -2 || f > 7 || Math.abs(o) > 1.7) return; things.push([p.x, p.z, .2]); if (p.mood) return; const side = Math.sign(o) || 1, e = { k: 'mood', i, m: 'step', u: [Math.cos(truck.heading) * side, -Math.sin(truck.heading) * side] }; people.play(e); carts.tell?.(e); }); } // people shuffle out of its way
  if (truck.update(dt, things, (x, z, fx, fz, v) => { const d = Math.hypot(x - ride.x, z - ride.z); if (d < 90 && cans.plow(x, z, fx, fz, v, d) && d < 14 && Math.random() < .4) sound.crunch(); })) radio.say(pick(['Scoot over, bud.', 'Any day now.', 'You gonna move?', 'I got all day. I really do.']), 2);
  const fx = -Math.sin(truck.heading) * truck.speed, fz = -Math.cos(truck.heading) * truck.speed;
  if (lead) for (const k of carts.list) if (!k.off && !k.crash && k !== ride.aboard) { const hit = truck.touch(k.x, k.z, .5); if (hit) carts.shove(k, [hit.nx, hit.nz], 4.5, [fx + 2.5 * hit.nx, fz + 2.5 * hit.nz]); }
  const hit = here && truck.touch(ride.x, ride.z, ride.cart ? .68 : .32); if (!hit) return; const vx = -Math.sin(ride.heading) * ride.speed + thrown.x - fx, vz = -Math.cos(ride.heading) * ride.speed + thrown.z - fz, force = -(vx * hit.nx + vz * hit.nz);
  if (!blocked(hit.x, hit.z, .3)) { ride.x = hit.x; ride.z = hit.z; } if (force < .4) return; const v = Math.min(6, .45 * force + 1); thrown.x = hit.nx * v; thrown.z = hit.nz * v; ride.speed *= force > 2.5 ? -.15 : .5; if (force < 2.5) return;
  shake += Math.min(14, 1.3 * force); bumps++; tally(); sound.crunch(); cans.burst(ride.x, ride.z, 4); radio.say(pick(['NOT THE TRUCK!', 'I just waxed it!', 'That better buff out.', 'You scratched my truck!']), 2);
  if (ride.cart) tip.shove((hit.nx * Math.cos(ride.heading) - hit.nz * Math.sin(ride.heading) > 0 ? -1 : 1) * Math.min(2.6, .22 * force)); else if (force > 5) { down = 3; safe = last + 6; ride.speed = 0; sipping = ride.beer = -1; ride.sip = 0; flattened++; tally(); fell = hit.nx * Math.cos(ride.heading) - hit.nz * Math.sin(ride.heading) > 0 ? -1 : 1; }
}
let last = 0, before = 0; const slope = new THREE.Vector3(0, 1, 0), steep = new THREE.Vector3(0, 1, 0), tiltQ = new THREE.Quaternion(), look2 = new THREE.Vector3();
const flown = () => Math.hypot(pitts.group.position.x - ride.x, pitts.group.position.z - ride.z);
let knocked = 0, vx = 0, vz = 0, near = 1e9, onRunway = 0;
/** Beers, Santa, the Pitts and airport management, once a frame. */
function happenings(t, dt, px, pz, apart, turn) {
  if (dt > 0) { vx = ease(vx, Math.max(-14, Math.min(14, (ride.x - px) / dt)), 6, dt); vz = ease(vz, Math.max(-14, Math.min(14, (ride.z - pz) / dt)), 6, dt); }
  const awake = out < 0 && blink < 0 && !down && !tip.over, open = awake && !apart;
  const lob = people.update({ x: ride.x, z: ride.z, vx, vz, eye: eyeAt, ready: open && moved, wide: ride.cart ? .6 : .3, long: ride.cart ? 1.15 : .45, trip }, t, dt);
  rc.update(ride, dt); if (lob.leapt) radio.say(pick(lob.leapt === 'rc' ? ['My airplane!', 'I had it trimmed!', 'NOT NOW!'] : ['HEY!', 'Whoa!', 'Watch it!', 'Not the beer!', 'Merry Christmas to you too!']), 1.4);
  if (lob.hit) { const p = lob.hit, v = Math.abs(ride.speed); ride.speed *= ride.cart ? .8 : .55; shake += 7; sound.crunch(); carts.splash(p.x, p.z, 4); cans.burst(p.x, p.z, 4); knocked++; tally(); radio.say(pick(p.rc ? ['My airplane!', 'I had it trimmed!'] : ['OOF!', 'My beer!', 'Who gave you a license?', 'I am fine!', 'Man down!']), 1.8); }
  else if (lob.mood && !lob.leapt) radio.say(pick({ scared: ['NO NO NO!', 'Not like this!', 'I have a family!', 'AAAAAH!'], rude: ['Go ahead, try it!', 'You will not!', 'I am not moving!'], step: ['Easy!', 'Hey, hey, hey!', 'Look out!'] }[lob.mood]), 1.4);
  if (lob.rude && !lob.leapt && !lob.hit && !lob.mood) radio.say(pick(['Nice cart!', 'Slow down!', 'Shut the door!', 'Get a real airplane!']), 1.4);
  if (lob.bonk) { tale.bonked++; tally(); wet = 1; shake += 13; level += (1 - level) * .008; sound.crunch(); radio.say(pick(['Bonk.', 'Right in the forehead.', 'Free beer!']), 1.6); }
  wet = Math.max(0, wet - dt / 4.5);
  const him = santa.update({ x: ride.x, z: ride.z, safe: !open || !moved || t < safe || ride.y > 2 }, t, dt); if (him.landed) radio.call('land', 30);
  if (him.popped) { shake += 3; sound.crunch(); }
  if (him.hit) { tale.santa++; tally(); shake += 14; sound.crunch(); radio.call('santa', 0); radio.say('Run over by Santa.', 3); blackOut('STANDING IN FRONT OF SANTA'); }
  if (buzzing) { // wait for the moment it goes over
    const d = flown(); if (d < near) near = d; else if (near < 40) { buzzing = false; tale.buzzed++; tally(); shake += 12 * (calm.matches ? .3 : 1); const f = look2.set(0, 0, -1).applyQuaternion(pitts.group.quaternion), l = Math.hypot(f.x, f.z) || 1; if (!apart) { cans.blast(ride.x, ride.z, f.x / l, f.z / l, LITE ? 60 : 160); if (ride.cart) tip.gust((f.x * Math.cos(ride.heading) - f.z * Math.sin(ride.heading) > 0 ? -1 : 1) * 24); } sound.crunch(); radio.call('buzzed', 0); }
    if (!pitts.busy) buzzing = false;
  } else near = 1e9;
  onRunway = open && Math.abs(ride.z) < 9 && Math.abs(ride.x) < 413 ? onRunway + dt : 0; if (onRunway > 2.5) radio.call('runway', 90);
  const she = karen.update({ x: ride.x, z: ride.z, free: open }, t, dt);
  if (she === 'coming') { radio.call('karen', 0); radio.say('Airport management would like a word.', 4, 'Do not let them catch you.'); }
  if (she === 'lost') { radio.call('lost', 0); radio.say('You lost them.', 2.5); }
  if (she === 'caught') { radio.call('caught', 0); cut(() => { const at = karen.begin(ride.x); Object.assign(ride, at, { speed: 0, roll: 0, lean: 0, beer: -1, sip: 0, walk: { far: 0, moving: false } }); sipping = -1; tip.reset(); look.yaw = 0; look.pitch = -.8; radio.say('Walk the yellow line.', 4.5, touch ? 'Tilt, or use the arrows, to stay on it.' : 'Left and right arrows to stay on it.'); }); }
  radio.update(dt);
}
function testOver(how) {
  if (how === 'pass') { tale.passed++; tally(); radio.say('Somehow, you pass.', 3.5); radio.call('pass', 0); cut(() => { ride.walk = null; ride.cart = true; karen.leave(70); makeRoom(); safe = last + 4; look.pitch = -.3; pad.classList.remove('board'); }); }
  else { tale.failed++; tally(); radio.say('That was not the line.', 3); blackOut('FAILING TO WALK A STRAIGHT LINE'); }
}
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
// Shaders compile in the background while the page still says it is loading.
renderer.setRenderTarget(target); const ready = renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(null); await ready;
const loading = document.getElementById('loading');
renderer.setAnimationLoop(ms => {
  if (loading.isConnected && last) { loading.classList.add('done'); setTimeout(() => loading.remove(), 500); }
  pace(ms);
  const real = Math.min(ms / 1000 - before, .05); before = ms / 1000;
  buzz = Math.max(0, buzz - real); pep = ease(pep, Math.min(1, buzz / FADE), 3, real); rush = Math.max(0, rush - real / 15); far = Math.max(0, far - real); trip = ease(trip, far > 0 ? 1 : 0, 1.3, real);
  if (far > 0 && out < 0 && (odd -= real) < 0) { odd = 2.4; cans.blast(ride.x, ride.z, 0, 0, 40); radio.call('trip', 8); } // the cans are jumping
  const dt = real * (1 + .35 * pep), t = last + dt; last = t; // and the whole world hurries up
  const on = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
  const go = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS'), steer = on('ArrowLeft', 'KeyA') - on('ArrowRight', 'KeyD'), turn = tip.over || ride.walk ? 0 : steer || tilt();
  if (ride.aboard && go > 0 && out < 0) hopOff();
  if (go || steer) moved = true;
  if (sipping < 0 && t > nextSip && !ride.walk) drink(); // now and then, by itself; zins are up to you
  if (sipping >= 0) { // up, three gulps, down
    const was = sipping, cup = ride.cart && treat === 'sip', gulp = cup ? 1.4 : 1, long = cup ? 3.8 : 3.3; sipping += dt; ride.beer = cup ? sipping : -1; ride.sip = cup ? 0 : THREE.MathUtils.smoothstep(sipping, 0, .9) * (1 - THREE.MathUtils.smoothstep(sipping, 2.4, 3.3));
    if (was < gulp && sipping >= gulp) { if (treat === 'zin') { zins++; buzz = FULL + FADE; level += (1 - level) * .024; if (++rush > 2.2) { if (!far) radio.say('Too many zins.', 3.5); far = 25; } radio.call('zin', 60); } else { sips++; level += (1 - level) * .014; } tally(); } // zins hit harder
    if (sipping > long) { sipping = ride.beer = -1; ride.sip = 0; nextSip = t + 14; const next = queued; queued = ''; if (next === 'zin') zin(); else if (next) drink(); }
  }
  tipsy = ease(tipsy, level, 1.2, dt);
  const sway = calm.matches ? .2 : 1; if (tipsy > .15 && t > hiccup) { hiccup = t + 5 + 14 * (1 - tipsy) * (.5 + Math.random()); shake += 5 * sway; }
  if (out >= 0) {
    out += dt; if (out > .95 && nap > 0) { const was = nap; nap -= real; out = .95; for (const s of [5.6, 2.9]) if (was > s && nap <= s) radio.say(pick(s > 3 ? ['Are they breathing?', 'Was that a golf cart?', 'Nobody touch anything.'] : ['Save the beer.', 'Somebody get the clipboard.', 'They do this every year.']), 2.2); }
    eyes.uniforms.lids.value = THREE.MathUtils.smoothstep(out, 0, .8) * (1 - .75 * THREE.MathUtils.smoothstep(out, 1.9, 2.3) + .55 * THREE.MathUtils.smoothstep(out, 2.4, 2.7)) * (1 - THREE.MathUtils.smoothstep(out, 2.9, 3.9)); // one slow blink on the way back
    if (out > 1 && !elsewhere) { elsewhere = true; wake(); thrown.x = thrown.z = 0; down = 0; tip.reset(); look.yaw = 0; safe = t + 6; blackouts++; tally(); paperwork(); }
    if (out > 3.9) { out = -1; eyes.uniforms.lids.value = 0; }
  } else if (blink >= 0) { const was = blink; blink += real * 3; eyes.uniforms.lids.value = Math.sin(Math.min(1, blink / 2) * Math.PI) ** .5; if (was < 1 && blink >= 1) then(); if (blink >= 2) { blink = -1; eyes.uniforms.lids.value = 0; } }
  const up = t - finger; ride.flip = THREE.MathUtils.smoothstep(up, 0, .22) * (1 - THREE.MathUtils.smoothstep(up, 1.7, 2.1));
  if (down) { down = Math.max(0, down - dt); keys.size && (ride.lean = 0); } // on the ground: nothing you press helps
  const slow = 5 - 3 * tipsy;
  ride.lean = ease(ride.lean, down || tip.over ? 0 : go, slow, dt);
  if (ride.walk || ride.aboard) ride.lean = ride.speed = ride.roll = 0;
  const top = ride.cart ? 10 + 5 * pep : 8 + 3 * pep; // 8 m/s is 18 mph
  ride.speed = Math.max(ride.cart ? -3 : -1.5, Math.min(Math.max(top, ride.speed - 6 * dt), ride.speed + (ride.lean * (ride.cart ? 4 + 4 * pep : 3.2 + pep) - ride.speed * .25) * dt));
  const fov = 88 + 24 * (1 - ride.narrow) + 7 * pep * (calm.matches ? 0 : 1); if (Math.abs(fov - camera.fov) > .02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  ride.roll = ease(ride.roll, (down ? 0 : turn) * Math.min(1, Math.abs(ride.speed) / 2), ride.cart && Math.abs(tip.angle) > .1 && turn * Math.sign(ride.roll) < Math.abs(ride.roll) ? 22 : slow, dt); // up on two wheels, letting go lets go at once
  const yaw = ride.cart ? tip.turn(ride.roll * 1.25 * Math.sign(ride.speed), ride.speed) : ride.roll * 1.1; ride.heading += yaw * dt;
  if (ride.cart && !ride.aboard && !ride.walk) {
    const what = tip.update(yaw, ride.speed, tipsy, t, dt); if (tip.over) { ride.speed *= Math.exp(-2.6 * dt); blackOut('PARKING A GOLF CART ON ITS SIDE'); } // slides to a stop on its side while you go out
    if (what === 'over') { spills++; shake += 14; safe = t + 6; sipping = ride.beer = -1; ride.sip = 0; sound.crunch(); tally(); karen.heat++; radio.call('flip', 5); } else if (what) { shake += 8; tally(); }
    if (tip.held > 1.1) radio.call('wheels', 30);
  }
  const drunk = (1 + 6 * tipsy) * (.05 * Math.sin(t * .83) + .035 * Math.sin(t * 1.9 + 1)); // you have had a few
  if (!ride.walk && !ride.aboard) ride.heading += drunk * Math.min(1, Math.abs(ride.speed) / 3) * dt;
  const wide = ride.cart ? 1.1 : .6, nx = ride.x + (thrown.x - Math.sin(ride.heading) * ride.speed) * dt, nz = ride.z + (thrown.z - Math.cos(ride.heading) * ride.speed) * dt; thrown.x *= Math.exp(-3 * dt); thrown.z *= Math.exp(-3 * dt);
  const px = ride.x, pz = ride.z, high = ride.y > .6;
  const wall = (x, z, r) => high ? roof(x, z) > ride.y + 1.1 : ride.wash ? Math.abs(x) > 700 || z > edge(x) + 120 || z < edge(x) + 2 && blocked(x, Math.min(z, edge(x) - 1), r) : blocked(x, z, r); // on a roof, in the river, or the usual
  if (ride.aboard) { const k = ride.aboard, s = Math.sin(k.heading), c = Math.cos(k.heading); ride.heading = k.heading + Math.PI; ride.x = k.x - .27 * c + 1.15 * s; ride.z = k.z + .27 * s + 1.15 * c; if (k.crash) hopOff(); }
  else if (ride.walk) { const how = karen.walk(steer || tilt(), tipsy, t, dt); Object.assign(ride.walk, { far: karen.walked, moving: karen.time > 1.6 }); ride.x = karen.start - karen.walked; ride.z = 36 + karen.off; if (how && blink < 0 && out < 0) testOver(how); }
  else if (!wall(nx, nz, wide)) { ride.x = nx; ride.z = nz; }
  else { // scrape along a wall, or stop dead against it
    if (!wall(nx, ride.z, wide)) ride.x = nx; else if (!wall(ride.x, nz, wide)) ride.z = nz;
    if (Math.abs(ride.speed) > 2) shake += 2 * Math.sign(Math.sin(t * 9)); ride.speed *= Math.exp(-2.5 * dt);
  }
  // Up and down: roofs, the riverbed, and falling off things.
  if (ride.wash && ride.z < edge(ride.x) + 1) { ride.wash = false; makeRoom(); radio.say('Back on the field.', 2.5); }
  const floor = high ? roof(ride.x, ride.z) : ride.wash ? height(ride.x, ride.z) : 0;
  if (high && ride.cart && !fall.on && out < 0 && ride.y > 2.5 && floor < .5) { fall.begin(rider.group, ride.heading, ride.speed); rider.loose(true); sipping = ride.beer = -1; queued = ''; radio.say(pick(['Uh oh.', 'Oh no no no.', 'Santa makes this look easy.']), 1.2); }
  if (fall.on) { ride.y = 1; ride.vy = ride.speed = 0; thrown.x = thrown.z = 0; }
  else if (ride.y > floor + .35 && high) { ride.vy -= 9.8 * dt; ride.y += ride.vy * dt; if (ride.y <= floor) { ride.y = floor; } if (ride.y < .6) { ride.y = 0; ride.vy = 0; shake += 14; ride.speed *= .5; makeRoom(); for (let i = 0; i < 3; i++) sound.crunch(); cans.blast(ride.x, ride.z, 0, 0, 40); radio.say(pick(['Stuck the landing.', 'That was the only way down.']), 2.5); safe = t + 3; } }
  else { ride.y = floor; ride.vy = 0; }
  const flying = ride.y > .6, apart = flying || ride.wash || !!ride.aboard || !!ride.walk;
  const hit = cans.update(ride.x, ride.z, ride.heading, ride.cart || apart ? 0 : ride.speed, dt);
  if (ride.cart && !apart && Math.abs(ride.speed) > .5) { const s = Math.sign(ride.speed); hit.crunched = cans.plow(ride.x, ride.z, -Math.sin(ride.heading) * s, -Math.cos(ride.heading) * s, Math.abs(ride.speed), 0); }
  if (hit.crunched) { crunched += hit.crunched; tally(); shake += (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 3) * (ride.cart ? .3 : 1); if (!ride.cart) ride.speed *= .97; sound.crunch(); }
  const news = carts.update({ x: ride.x, z: ride.z, speed: ride.speed, vx: -Math.sin(ride.heading) * ride.speed, vz: -Math.cos(ride.heading) * ride.speed, cart: ride.cart, solid: ride.cart && !apart, trip, aboard: ride.aboard, truck, safe: !moved || down > 0 || t < safe || apart || out >= 0 }, t, dt, (x, z, fx, fz, speed, d) => { if (cans.plow(x, z, fx, fz, speed, d) && d < 9 && Math.random() < .25) sound.crunch(); });
  pickup(dt, apart); mowing(dt, apart); happenings(t, dt, px, pz, apart, turn);
  if (news.rude) radio.say(pick(['Hey, watch it!', 'Learn to drive!', 'Nice driving!', 'Merry Christmas, pal!']), 1.4);
  if (news.drag) ride.speed *= Math.exp(-3.5 * dt);
  if (news.wreck) { cans.burst(news.hit.x, news.hit.z, news.fire ? 16 : 9); cans.blast(news.hit.x, news.hit.z, 0, 0, 24); shake += Math.min(14, news.force); radio.call(news.fire ? 'fire' : 'wreck', 15); radio.say(pick(news.fire ? ['It is on FIRE!', 'My cart!', 'THE BEER!'] : ['The beer!', 'Man down!', 'Oh no.', 'Not again!']), 2); }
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
  if (!fall.on) { rider.group.position.set(ride.x + across * Math.cos(ride.heading), .16 * flatOut + lift + ride.y + (ride.aboard ? .02 : 0), ride.z - across * Math.sin(ride.heading)); rider.group.rotation.set(0, ride.heading, fell * 1.32 * flatOut + lean, 'YXZ'); }
  { // the slope of whatever you are on
    const h = flying ? roof : ride.wash ? height : null, e = .7, x = ride.x, z = ride.z; slope.set(0, 1, 0); if (h && !(flying && ride.vy)) slope.set((h(x - e, z) - h(x + e, z)) / (2 * e), 1, (h(x, z - e) - h(x, z + e)) / (2 * e)).normalize(); steep.lerp(slope, Math.min(1, 7 * dt)).normalize();
    if (steep.y < .9999 && !fall.on) rider.group.quaternion.premultiply(tiltQ.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, steep));
  }
  if (fall.on) {
    if (fall.step(rider.group, dt)) { wet = 1; for (let i = 0; i < 4; i++) sound.crunch(); carts.splash(camera.position.x, camera.position.z, 9); cans.burst(camera.position.x, camera.position.z, 14); cans.blast(camera.position.x, camera.position.z, 0, 0, 40); radio.say(pick(['Ow.', 'Found the ground.', 'Nailed it.']), 1.5); radio.call('drop', 0); }
    if (fall.hit > 1.3 && out < 0) { nap = 7; blackOut('FLYING A GOLF CART WITHOUT A LICENSE'); }
  } else camera.position.copy(rider.update(ride, t, dt)).applyMatrix4(rider.group.matrixWorld);
  if (fall.on) { fall.eye(camera, calm.matches); ride.x = camera.position.x; ride.z = camera.position.z; } eyeAt.copy(camera.position);
  // Shadows follow you, in whole steps so their edges do not crawl.
  light.target.position.set(Math.round(ride.x / 4) * 4, 3, Math.round(ride.z / 4) * 4); light.position.copy(light.target.position).addScaledVector(sun, 200);
  if (!fall.on) camera.rotation.set(look.pitch - .06 * ride.lean + tipsy * sway * .05 * Math.sin(t * .61) + .3 * flatOut, look.yaw + tipsy * sway * .06 * Math.sin(t * .47), .16 * ride.roll + sway * (.025 + .13 * tipsy) * Math.sin(t * .7) + .22 * trip * sway * Math.sin(t * .5) + .06 * wobble * (ride.cart ? .4 : 1) - (calm.matches ? .9 : .4) * lean +  .0025 * pep * sway * Math.sin(t * 47), 'YXZ');
  if (!fall.on) camera.quaternion.premultiply(rider.group.quaternion);
  reach.update(); hints.update(ride.cart, down > 0 || out >= 0 || !!ride.walk || !!ride.aboard || fall.on, dt);
  party.update(real, t); minimap.update(real); pitts.update(t + 8, dt);
  see(t); if (snapping) { snapping = false; report.snap(canvas); }
});
