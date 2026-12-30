// Everything comes together here: the light, the ground, you, and whatever you have got yourself into.
import * as THREE from 'three';
import { HELIPAD, RUNWAY, SUN } from './field.js';
import { APRONS, CORE, GRASS, ROADS, TAXI_LINES } from './map.js';
import { LITE, makePacer } from './quality.js';
import { edge, height, makeRiver } from './river.js';
import { pittsModel } from './pitts.js';
import { makeHints } from './hints.js';
import { makeReach } from './reach.js';
import { makeTip, place } from './tip.js';
import { makeFall, makeSpill } from './wreck.js';
import { makeTilt } from './tilt.js';
import { makeRider } from './rider.js';
import { makePitts } from './aerobatics.js';
import { makeCarts, ownCart, playerCart } from './carts.js';
import { bays, block, doorways, blocked, density, makeAirport, paved, randomRoof, randomStart, leap, roof } from './airport.js';
import { makeKaren } from './karen.js';
import { makePeople } from './people.js';
import { COLORS, makeParty } from './party.js';
import { makeMinimap } from './minimap.js';
import { makeTruck } from './truck.js';
import { makePete } from './pete.js';
import { makeRc } from './rc.js';
import { makeRadio } from './radio.js';
import { makeReport } from './report.js';
import { makeWrongWay } from './wrongway.js';
import { canGeometry, makeCans } from './cans.js';
import * as sound from './sound.js';
import { makeWeather } from './weather.js';
import { makeLook } from './look.js';
import { makeStyle } from './style.js';
import { bakeGround, pavement } from './ground.js';
import { helicopter, makeFleet } from './fleet.js';
import { balloon } from './balloon.js';
import { LADDER, makeSlide, POOL } from './slide.js';
import { compass, land, makeFlight } from './flight.js';
import { grip, makeDrive } from './drive.js';
import { makeMarks } from './marks.js';
import { makeChase } from './chase.js';
import { makeJobs } from './jobs.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); // smoothed in the target below, not twice
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setClearColor('#cbbfa8');
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(88, 1, .05, 12000);
scene.fog = new THREE.FogExp2('#b9c4d2', .00022);

const sun = new THREE.Vector3(...SUN), weather = makeWeather(scene, (now, settled) => daylight(now, settled));
const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 12, 0, 2 * Math.PI, 0, Math.PI / 2), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: sun }, ...weather.uniforms },
  vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float cloud, gloom, clock;
    float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float value(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float puffs(vec3 v) { vec3 p = v * vec3(4.6, 8., 4.6) + 11. + vec3(clock * .004, 0., 0.); float n = 0., a = .55; for (int i = 0; i < 6; i++) { n += a * value(p); p = p * 2.13 + 5.1; a *= .47; } return n; }
    void main() {
      vec3 v = normalize(d); float up = max(v.y, 0.), s = max(dot(v, sun), 0.), west = .5 + .5 * dot(normalize(v.xz + 1e-5), normalize(sun.xz));
      vec3 high = mix(vec3(.15, .3, .62), vec3(.2, .25, .5), west), low = mix(vec3(.56, .5, .62), vec3(1.25, .56, .2), pow(west, 3.)), mid = mix(vec3(.4, .46, .66), vec3(.82, .55, .44), pow(west, 3.));
      vec3 c = mix(mix(low, mid, smoothstep(0., .13, up)), high, smoothstep(.08, .55, up)); c += vec3(1., .5, .16) * (pow(s, 9.) * .34 + pow(s, 90.) * .9) * (1. - gloom) + vec3(26., 17., 8.) * smoothstep(.99982, .9999, s) * (1. - gloom);
      if (up > .02) { vec2 q = v.xz / (up + .18); float w = value(vec3(q * vec2(.8, 3.2) + 4., 2.)) * .6 + value(vec3(q * vec2(2.4, 9.) + 9., 5.)) * .4; c = mix(c, mix(vec3(.62, .5, .66), vec3(1.5, .72, .42), pow(west, 2.)), smoothstep(.55, .85, w) * .5 * smoothstep(.02, .2, up)); } // high streaks, pink before anything else is
      float lo = mix(.7, .3, cloud), n = puffs(v), cover = smoothstep(lo, lo + mix(.075, .2, gloom), n) * smoothstep(.0, mix(.05, .012, gloom), up);
      if (cover > .002) { float lit = clamp(.45 + (n - puffs(v + (sun + vec3(0, .35, 0)) * .035)) * 7., 0., 1.); vec3 fair = mix(vec3(.33, .31, .43), mix(vec3(.98, .7, .62), vec3(1.7, .92, .48), pow(west, 2.)), lit), dull = mix(vec3(.3, .32, .37), vec3(.52, .53, .56), clamp(.2 + (n - .3) * 1.3, 0., 1.)) * (1. - .25 * up) + vec3(.3, .16, .06) * pow(s, 5.); c = mix(c, mix(fair, dull, gloom), cover * mix(.93, 1., gloom)); }
      c = mix(c, vec3(.5, .52, .56) + vec3(.2, .1, .03) * pow(s, 4.), gloom * .75 * (1. - smoothstep(0., .12, up)));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
const ambient = new THREE.HemisphereLight('#a9b4d8', '#7a6148', .62);
const light = new THREE.DirectionalLight('#ffab62', 5.4);
scene.add(sky, ambient, light, light.target);
const REACH = LITE ? 60 : 110, MAP = LITE ? 2048 : 4096;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; light.castShadow = true; light.shadow.mapSize.set(MAP, MAP); light.shadow.normalBias = .035; light.shadow.bias = -.0003;
Object.assign(light.shadow.camera, { left: -REACH, right: REACH, top: 24, bottom: -24, near: 1, far: 420 });
// The sky, as light on everything that has a sheen.
const skyOnly = new THREE.Scene(), below = new THREE.Mesh(new THREE.CircleGeometry(8000, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3a342e' }));
below.position.y = -300; skyOnly.add(new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), sky.material), below);
const pmrem = new THREE.PMREMGenerator(renderer), reflect = () => pmrem.fromScene(skyOnly, 0, 1, 12000); let mirror = reflect(); const environment = mirror.texture, HAZE = new THREE.Color(), DAY = [new THREE.Color('#c9a48e'), new THREE.Color('#9aa0aa')], SUNNY = [new THREE.Color('#ffbd85'), new THREE.Color('#d8d4cc')];
/** The light, for this weather. settled: it is going to stay like this, so it is worth doing the reflections again. */
function daylight(now, settled) {
  const g = now.gloom; light.intensity = 5.4 * (1 - .93 * g); light.color.lerpColors(...SUNNY, g); ambient.intensity = 1 + .6 * g; ambient.color.set('#a9b4d8').lerp(HAZE.set('#c3c6c9'), g); scene.fog.color.copy(HAZE.lerpColors(...DAY, g)); scene.fog.density = .00016 + .0011 * now.rain + .011 * now.fog ** 2.2; renderer.setClearColor(scene.fog.color); shine = 1 - g; airport?.blow(now.wind, 0);
  if (!settled || !airport) return; const old = mirror; mirror = reflect(); const swap = m => { if (m?.envMap === old.texture) m.envMap = mirror.texture; }; scene.traverse(o => { if (Array.isArray(o.material)) o.material.forEach(swap); else swap(o.material); }); old.dispose();
}
let shine = 1, airport = null; daylight(weather.now, false);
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
      diffuseColor.rgb *= 1. + .9 * stones(.005, wide) + .55 * stones(.014, wide) + .3 * stones(.09, wide) + .3 * stones(.9, wide) + .25 * stones(5., wide); }`);
};
const LANES = [[[-160, -119], [44, -77.5]], [[190, -132], [310, -106]], [[-262, -92], [-250, -172]], [[-233, -48], [-226, -98], [-222, -122]], [[-418, -32], [-412, -140]], [[385, 66], [440, 71], [540, 84]], [[-210, -165], [-175, -165]], [[-160, -88], [-30, -62]]];
// Paving, grass and paint are all flat and stacked. They go into one mesh, top layer first, and the stencil keeps each
// pixel to whichever got there first: nothing flickers, and nothing is painted that something else will cover.
const layers = [], KIND = { '#474c55': 1, '#40454e': 1, '#2d3036': 1, '#4b4846': 1, '#55534f': 1, '#75746e': 2, '#e0a820': 3, '#f1ede2': 3, '#e9e4d8': 3 }, lay = (geometry, color) => { layers.push([(geometry.index ? geometry.toNonIndexed() : geometry).attributes.position.array, new THREE.Color(color), KIND[color] ?? 0]); };
function pave() {
  const pos = [], col = [], kind = [];
  for (const [p, c, k0] of layers.reverse()) for (let i = 0; i < p.length; i += 9) {
    const up = (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]); if (!up) continue;
    for (const k of up > 0 ? [0, 3, 6] : [0, 6, 3]) { pos.push(p[i + k], 0, p[i + k + 2]); col.push(c.r, c.g, c.b); kind.push(k0); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); const material = pavement(bakeGround(renderer), weather.uniforms, grain);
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
airport = makeAirport(scene, environment, sun); airport.blow(weather.now.wind, 0);
const PILOTS = [[-60, -28.5], [70, -28.5], [200, -28.5], [-190, -28.5]].slice(0, LITE ? 3 : 4); // on the taxiway, runway side
const slidePaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, envMap: environment, envMapIntensity: .5, side: THREE.DoubleSide }), slide = makeSlide(scene, slidePaint, (x, y, z, a, b, c, s) => carts.puff(7, x, y, z, a, b, c, .7 + .7 * Math.random(), s));
const fleet = makeFleet(scene, environment, [...airport.props, ...PILOTS], bays()), fly = makeFlight(scene, fleet); // before anybody works out where they can drive
// The pyramids of cans: plain ones from a distance, better ones up close.
const trees = airport.props.map(([x, z], n) => {
  const each = airport.stack.length / airport.props.length, o = new THREE.Object3D(), list = airport.stack.slice(n * each, (n + 1) * each);
  const [far, near] = [canGeometry(0, false), canGeometry(0, true, 14)].map(g => { const m = new THREE.InstancedMesh(g, cans.material, each); list.forEach(([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.y = a; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; scene.add(m); return m; });
  return { x, z, far, near };
});
pitts.smoke.color.value.set('#f3e6d6');
const own = ownCart(environment, cans.material), rider = makeRider(environment, cans.material, own); scene.add(rider.group); const drive = makeDrive(), marks = makeMarks(scene), chase = makeChase(camera);
const score = document.getElementById('score'); let crunched = 0, wobble = 0, shake = 0;
for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(e, sound.start); // browsers want a click or a key first

// Riding: up and down lean the board to speed up and brake, left and right carve. Dragging only turns your head.
const ride = { cart: true, x: 30, z: -82.5, jolt: 0, heading: Math.PI / 2 - .2, speed: 0, lean: 0, roll: 0, beer: -1, y: 0, vy: 0, wash: false, aboard: null, walk: null, foot: null }, look = { yaw: 0, pitch: -.3 }, keys = new Set();
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code.startsWith('Arrow')) e.preventDefault(); keys.add(e.code); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
for (const b of document.querySelectorAll('#pad button[value]')) { // the same keys, for thumbs
  b.addEventListener('pointerdown', e => { e.preventDefault(); keys.add(b.value); }); for (const end of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(end, () => keys.delete(b.value));
}
const spot = new URLSearchParams(location.search).get('at')?.split(',').map(Number); // ?at=x,z,degrees starts you somewhere else
if (spot?.length === 3 && spot.every(Number.isFinite)) Object.assign(ride, { x: spot[0], z: spot[1], heading: spot[2] * Math.PI / 180 });
else { // otherwise a different part of the field every time
  let last; try { last = JSON.parse(sessionStorage.getItem('start')); } catch { /* storage can be off */ }
  Object.assign(ride, randomStart(airport.props, last)); try { sessionStorage.setItem('start', JSON.stringify([ride.x, ride.z])); } catch { /* fine */ }
}
const carts = makeCarts(scene, environment, [...airport.props, ...PILOTS], ride.x, ride.z);
const people = makePeople(scene, environment, cans.material, Array.from({ length: LITE ? 14 : 26 }, () => { const s = randomStart(airport.props); return [s.x, s.z]; }), [...airport.props, [ride.x, ride.z]], PILOTS, doorways()); // outside hangars, in the open ones, and on the taxiway with toy airplanes
const rc = makeRc(scene, environment, people.list.filter(p => p.rc));
const stray = makeWrongWay(scene, fleet, cans.burst, roof), karen = makeKaren(scene, people.cloth, carts.routes), report = makeReport(), radio = makeRadio();

// Every sip makes you slightly drunker, and every zin more so: more weave, more sway, slower hands, and in the end two of everything.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let sips = 0, level = 0, tipsy = 0, finger = -9, out = -1, elsewhere = false, blackouts = 0, sipping = -1, nextSip = 9, hiccup = 20, dodged = 0, flattened = 0, down = 0, safe = 0, moved = false, fell = 1; const thrown = { x: 0, z: 0 };
let treat = 'sip'; // what is on its way to your mouth: a sip, or in the cart a zin
let queued = ''; // pressed with your hands full: next
const take = what => { if (sipping >= 0) queued = what; else if (!down && !tip.over && !ride.walk && !fly.on && !slide.on && last - finger > 2.1) { treat = what; sipping = 0; } };
const drink = () => take('sip'), zin = () => { if (ride.cart) take('zin'); };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const act = { KeyC: swap, KeyB: drink, KeyZ: zin, KeyT: toggle, KeyM: mute, KeyF: use, KeyV: view, Enter: flipOff, NumpadEnter: flipOff, Space: blackOut }[e.code]; if (act) { e.preventDefault(); if (report.open) report.close(); else if (!e.repeat) act(); } if (e.code === 'Escape') report.close(); });
for (const [id, act] of [['sip', drink], ['zin', zin], ['finger', flipOff], ['out', blackOut], ['drunk', toggle], ['swap', swap], ['mute', mute], ['use', use], ['look', view]]) { // at once, since a second finger never gets a click while the first is on the gas; click is for keyboards
  const b = document.getElementById(id); b.addEventListener('pointerdown', act); b.addEventListener('click', e => { if (!e.detail) act(); });
}
const tip = makeTip(); let spills = 0; // your cart on two wheels, or none
let zins = 0, buzz = 0, pep = 0, bumps = 0; // buzz: seconds left of a zin; pep, 0 to 1: what you feel of it
let rush = 0, far = 0, trip = 0, odd = 0; // zins on top of each other; three of them and it all goes wrong for far seconds; trip, 0 to 1, is how wrong
const FULL = 60, FADE = 30; // a minute flat out, then half a minute wearing off
const pad = document.getElementById('pad'), tilt = makeTilt(document.getElementById('tilt')); pad.addEventListener('contextmenu', e => e.preventDefault());
/** Between the Onewheel and a golf cart of your own. */
function swap() {
  if (slide.on) return;  if (ride.aboard) return hopOff(); if (fly.on) { if (!fly.heli && !fly.balloon) radio.say(fly.toggle() ? 'Power on.' : 'Power off.', 1.2); return; } if (ride.foot) { ride.foot = null; ride.cart = true; } if (down || out >= 0 || ride.walk || ride.y > .5) return; ride.cart = !ride.cart; tip.reset(); look.pitch = ride.cart ? -.3 : -.5; queued = ''; sipping = ride.beer = -1; ride.sip = 0; nextSip = last + (ride.cart ? 4 : 10); ride.speed *= .5; drive.reset(); if (ride.cart) leave(false); chase.reset(); pad.classList.toggle('board', !ride.cart);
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
  if (ride.walk || fly.on || slide.on) return; finger = last + (ride.beer >= 0 ? 3.8 - ride.beer : 0); tale.birds++; karen.heat += .5; if (last < grudge || pitts.busy) return; grudge = last + 28; if (pitts.buzz(last + 8, { get x() { return ride.x; }, get y() { return Math.max(0, ride.y); }, get z() { return ride.z; } })) { buzzing = true; }
}
// Everything else that can happen to you, for the score and the police report.
const tale = { birds: 0, buzzed: 0, bonked: 0, stray: 0, passed: 0, failed: 0 }; let grudge = 0, buzzing = false, why = '', where = 'THE RAMP', blink = -1, then = null, wet = 0, eyeAt = new THREE.Vector3(), called = false;
/** Catch the beer that is on its way to your head, and drink it. */
const pick = a => a[Math.floor(Math.random() * a.length)];
/** A quick blink, with something different on the other side of it. */
function cut(f) { if (blink < 0) { blink = 0; then = f; } }
function hopOff() { if (ride.aboard) cut(() => { const k = ride.aboard; ride.aboard = null; ride.cart = true; ride.speed = 2; ride.heading += Math.PI; ride.x = k?.x ?? ride.x; ride.z = k?.z ?? ride.z; makeRoom(); safe = last + 4; look.yaw = 0; radio.say('You have a cart again.', 3); }); }
/** Where you come round. Never the same sort of place twice running. */
let woke = ''; const WAKE = new URLSearchParams(location.search).get('wake'); // ?wake=roof, river, aboard, coveralls or field picks it
function wake() {
  let kind = pick(['roof', 'river', 'aboard', 'coveralls', 'field', 'field'].filter(k => k !== woke)); if (WAKE) kind = WAKE; woke = kind; far = trip = rush = 0; if (fall.on) { fall.end(); rider.loose(false); } const from = [ride.x, ride.z]; Object.assign(ride, { speed: 0, roll: 0, lean: 0, y: 0, vy: 0, wash: false, aboard: null, walk: null }); rider.dress(kind === 'coveralls'); if (karen.mode) karen.leave(45); if (fly.on) fly.end(!fly.ground); getUp(); ride.foot = null; leave(false); drive.reset(); chase.reset(); rider.group.visible = true; ride.cart = true;
  hop = null; roofs = 0; slide.end(); wasted(false);
  if (kind === 'roof') { Object.assign(ride, randomRoof(from), { cart: true }); ride.y = roof(ride.x, ride.z); radio.say(pick(['You are on a roof.', 'How did you get a golf cart up here?']), 5, 'Get a run at the edge and you can jump to the next one.'); where = 'ON A HANGAR ROOF'; }
  else if (kind === 'river') { const x = -250 + 500 * Math.random(); Object.assign(ride, { x, z: edge(x) + 42, heading: Math.PI * (.6 + .8 * Math.random()), wash: true }); ride.heading = .5 - Math.random(); ride.y = height(ride.x, ride.z); radio.say(pick(['You are in the river.', 'This is not the taxiway.']), 5, 'It is mostly sand. The airport is up the bank.'); where = 'IN THE RIVERBED'; }
  else if (kind === 'aboard') { const k = pick(carts.list.filter(c => c.path && !c.crash)); if (!k) { woke = 'field'; Object.assign(ride, randomStart(airport.props, from)); } else { ride.aboard = k; ride.cart = true; radio.say(pick(['Whose cart is this?', 'You are not driving.']), 6, touch ? 'Press go to get off.' : 'Press up to get off.'); where = 'ON SOMEONE ELSE\'S CART'; } }
  else { Object.assign(ride, randomStart(airport.props, from)); if (kind === 'coveralls') { radio.say(pick(['You are the mechanic now.', 'Why are you dressed like this?']), 5, pick(['The coveralls are not yours.', 'Somebody\'s annual is due today.'])); where = 'IN SOMEONE ELSE\'S COVERALLS'; } else { radio.say(pick(['You own a Stearman now.', 'It is Tuesday.', 'You have been elected airport manager.', 'Somebody has signed your cast.', 'You just bought a hangar.']), 5, pick(['Check your bank account.', 'Congratulations.', 'No one will say what happened.'])); where = 'ON THE RAMP'; } }
  pad.classList.toggle('board', !ride.cart); if (ride.cart && !ride.aboard && !ride.wash && ride.y < 1) makeRoom(); look.pitch = ride.cart ? -.3 : -.5;
}
const touch = matchMedia('(pointer: coarse)').matches, tomb = document.createElement('div'); tomb.id = 'wasted'; tomb.textContent = 'WASTED'; tomb.setAttribute('role', 'status'); tomb.hidden = true; document.body.append(tomb);
/** You died, or near enough. */
function wasted(on) { tomb.hidden = !on; document.body.classList.toggle('dead', on); }
function blackOut(reason) { if (out < 0) { out = 0; elsewhere = false; why = typeof reason === 'string' ? reason : ''; snapping = true; if (why && !/STRAIGHT LINE/.test(why)) { wasted(true); nap = Math.max(nap, 2.8); } } } // lights out, and you come to somewhere else
const spill = makeSpill(scene, people.cloth), evicted = makeSpill(scene, people.cloth, { coat: '#3d6b46', legs: '#4a3a2c' }), fall = makeFall(scene, people.cloth); let nap = 0; // off a roof; and how much longer to stay out
const truck = makeTruck(scene, environment, carts.routes, [ride.x, ride.z]);
const pete = makePete(scene, environment, [ride.x, ride.z]); let warned = false;
const party = makeParty({ truck, pete, scene, environment, cloth: people.cloth, ride, carts, people, rc, calm: () => calm.matches, paint: own.paint, say: (a, b) => radio.say(a, 3, b),
  status: () => ({ angle: ride.cart ? tip.angle : 0, bird: ride.flip > .3, out: out >= 0, falling: fall.on || spill.on, ...(fly.on ? { angle: -fly.bank, fast: fly.v.length(), wings: !fly.heli && !fly.balloon, rotor: fly.heli, basket: fly.balloon } : null) }), plane: (turns, basket) => { if (basket) { const g = balloon(fleet.paint); g.userData.pilot.visible = true; return g; } const g = turns ? helicopter('r44', fleet.paint, fleet.pane) : new THREE.Group(); if (!turns) { const s = fleet.shapes.get('cub') ?? fleet.shapes.values().next().value; g.add(new THREE.Mesh(s.paint, fleet.paint), new THREE.Mesh(s.glass, fleet.pane)); } g.traverse(o => { o.castShadow = o.isMesh; }); return g; },
  arrive(x, z, heading) { if (fall.on) { fall.end(); rider.loose(false); } if (fly.on) fly.end(!fly.ground); slide.end(); getUp(); ride.foot = null; leave(false); rider.group.visible = true; Object.assign(ride, { x: x + 3, z: z + 3, heading, speed: 0, y: 0, vy: 0, wash: false, aboard: null, walk: null, cart: true }); makeRoom(); look.yaw = 0; safe = last + 4; radio.say('You are in.', 3, 'Anything glowing is a person. White carts are nobody.'); },
  rammed({ vx, vz, force, by }) { thrown.x += vx; thrown.z += vz; shake += Math.min(14, 1.2 * force); ride.speed *= .5; sound.crunch(); if (by) { bumps++; tally(); if (ride.cart) tip.shove((vx * Math.cos(ride.heading) - vz * Math.sin(ride.heading) > 0 ? -1 : 1) * Math.min(3.2, .28 * force)); cans.burst(ride.x, ride.z, 6); radio.say(`${by} hit you!`, 1.8); } } });
const minimap = makeMinimap({ ride, party, carts, truck, pete, people, rc, pitts, stray, karen, blips: () => jobs?.blips() ?? [], fleet, me: () => fall.on ? 'falling off a roof' : fly.on ? `flying the ${fly.plane.spec.name}` : slide.on ? 'on the water slide' : ride.foot && !spill.on ? 'on foot' : out >= 0 ? 'blacked out' : ride.walk ? 'taking a sobriety test' : ride.aboard ? 'on the back of a stranger\'s cart' : down > 0 ? 'on the ground' : trip > .3 ? 'on far too many zins' : ride.flip > .3 ? 'making a point with one finger' : sipping >= 0 ? 'having a sip' : '' }, COLORS);
let snapping = false; const shown = new Map();
const count = (n, one, many = one + 's') => n ? `${n} ${n > 1 ? many : one}` : '';
const tally = () => { // the half dozen that changed last, so it fits on a phone
  const all = [count(sips, 'sip'), count(zins, 'zin'), count(crunched, 'can crunched', 'cans crunched'), count(blackouts, 'blackout'), count(bumps, 'fender bender'), count(spills, 'rollover'), tip.best > 1 ? `${tip.best.toFixed(1)} s on two wheels` : '', count(dodged, 'cart dodged', 'carts dodged'), flattened ? `flattened ${flattened > 1 ? flattened + ' times' : 'once'}` : '', count(tale.bonked, 'beer to the head', 'beers to the head'), count(knocked, 'person bowled over', 'people bowled over'), tale.buzzed ? `buzzed ${tale.buzzed > 1 ? tale.buzzed + ' times' : 'once'}` : '', count(tale.passed, 'sobriety test passed', 'sobriety tests passed'), count(tale.failed, 'sobriety test failed', 'sobriety tests failed')];
  all.forEach((s, i) => { if (s && shown.get(i)?.[0] !== s) shown.set(i, [s, performance.now()]); }); const top = [...shown.entries()].sort((a, b) => b[1][1] - a[1][1]).slice(0, touch ? 4 : 6).sort((a, b) => a[0] - b[0]); score.textContent = top.map(([, [s]]) => s).join(' · ');
};
function paperwork() {
  const charge = why || (tipsy > .6 ? 'DRUNK AND DECORATED' : pick(['LOITERING WITH INTENT TO TAXI', 'IMPERSONATING AN AIRCRAFT', 'UNLICENSED MERRIMENT', 'OPERATING A CART WHILE JOLLY'])), row = (a, b) => b ? [[a, b]] : [];
  report.write({ number: 'SZP-' + (1000 + Math.floor(Math.random() * 9000)), charge, found: where, lines: [...row('Beers', sips), ...row('Zins', zins), ...row('Middle fingers', tale.birds), ...row('Golf carts flipped', spills), ...row('Beers to the head', tale.bonked), ...row('Run over by a Kitfox', tale.stray), ...row('Longest on two wheels', tip.best > .5 ? tip.best.toFixed(1) + ' s' : 0), ...row('Sobriety tests failed', tale.failed), ...row('Cans crunched', crunched), ...row('Blackouts', blackouts)] });
}
// What you see goes through your eyes last.
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LITE ? 2 : 4, stencilBuffer: true }), lookout = makeLook(renderer, target, sun), style = makeStyle(renderer, target, lookout), eyes = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { view: { value: target.texture }, drunk: { value: 0 }, pep: { value: 0 }, t: { value: 0 }, still: { value: 0 }, lids: { value: 0 }, wet: { value: 0 }, trip: { value: 0 }, ao: { value: lookout.ao }, glow: { value: lookout.glow }, shafts: { value: lookout.shafts }, rushing: { value: 0 }, plain: { value: 0 } },
  vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 p; uniform sampler2D view; uniform sampler2D ao, glow, shafts; uniform float drunk, pep, t, still, lids, wet, trip, rushing, plain;
    vec3 seen(vec2 q) { if (plain > .5) return texture2D(view, q).rgb; vec3 c = texture2D(view, q).rgb * ${LITE ? '1.' : 'texture2D(ao, q).r'}; return c + texture2D(glow, q).rgb * .045${LITE ? '' : ' + texture2D(shafts, q).rgb * .5'}; }
    void main() {
      float k = drunk * (1. - still); vec2 c = p - .5; float edge = dot(c, c);
      vec2 q = p + k * .011 * vec2(sin(p.y * 7. + t * 1.3), sin(p.x * 6. + t * 1.05)); q = (q - .5) * (1. - .03 * k) + .5; float drop = 0.;
      if (trip > .01) { float m = trip * (1. - still), a = m * .5 * sin(t * .45) * (1. - 1.6 * edge); vec2 r = (q - .5) * (1. - .14 * m); q = vec2(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a)) + .5 + m * .013 * vec2(sin(p.y * 15. + t * 2.), cos(p.x * 13. + t * 1.7)); } // the world goes to jelly
      if (wet > .01) for (int i = 0; i < 9; i++) { float f = float(i); vec2 s = fract(vec2(sin(f * 12.9 + 1.), sin(f * 78.2 + 2.)) * 437.5); s.y -= (1. - wet) * (.15 + .5 * fract(f * .37)); vec2 e = (p - s) * vec2(1., .72); float r = .03 + .06 * fract(f * .61), l = length(e) / r; if (l < 1.) { q -= e * (1. - l * l) * 1.3 * min(1., wet * 2.); drop = max(drop, (1. - l) * min(1., wet * 2.)); } }
      vec2 two = k * k * .03 * vec2(1. + .5 * sin(t * .7), .25 * sin(t * .9)), soft = c * drunk * .035 * smoothstep(.04, .4, edge);
      vec3 a = seen(q + two), b = k > .001 ? seen(q - two) : a;
      vec3 col = mix(a, b, .5 * smoothstep(0., .25, k) * .85);
      if (drunk > .002) col = mix(col, (texture2D(view, q + soft).rgb + texture2D(view, q - soft).rgb + texture2D(view, q + 2. * soft).rgb + texture2D(view, q - 2. * soft).rgb) * .25, smoothstep(.03, .3, edge) * min(1., drunk * 1.6));
      if (rushing > .01) { vec2 r = c * rushing * .05 * smoothstep(.05, .5, edge); vec3 m = vec3(0.); for (int i = 1; i <= 5; i++) m += texture2D(view, q - r * float(i) / 5.).rgb; col = mix(col, m / 5., smoothstep(.05, .35, edge) * min(1., rushing * 1.5)); } // the edges smear with speed
      { float l = dot(col, vec3(.3, .6, .1)); col = max(mix(vec3(l), col, 1.08), 0.) * mix(vec3(.93, .97, 1.08), vec3(1.05, 1., .93), smoothstep(.02, .5, l)); } // cool shadows, warm light
      col *= 1. - mix(.32, .1, plain) * smoothstep(.16, .62, edge);
      col = mix(vec3(dot(col, vec3(.3, .6, .1))), col, 1. + .25 * drunk) * mix(vec3(1), vec3(1.07, 1., .9), drunk) * (1. - drunk * .9 * smoothstep(.12, .6, edge));
      float grey = dot(col, vec3(.3, .6, .1)), dull = 1. - (max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b))) / (max(col.r, max(col.g, col.b)) + .001);
      col = max(mix(vec3(grey), col, 1. + pep * (.55 + .6 * dull)), 0.); // a zin: every color turned up, the dull ones most
      col = mix(col, col * vec3(1.25, 1.02, .6) + .05, min(1., drop * 1.5));
      float open = (1. - lids) * (.75 - .5 * c.x * c.x); float shut = smoothstep(open + .02, open - .1, abs(c.y)) * (1. - lids * lids * lids); col *= shut; // eyelids
      gl_FragColor = vec4(max(col, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + fract(t) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022; // a little grain
      if (trip > .001) { vec3 n = 1. - gl_FragColor.rgb, x = vec3(.57735); float h = (1. - still) * .9 * sin(t * .35); n = n * cos(h) + cross(x, n) * sin(h) + x * dot(x, n) * (1. - cos(h)); gl_FragColor.rgb = mix(gl_FragColor.rgb, clamp(n, 0., 1.) * shut, trip); } // inside out
    }` }), lens = new THREE.Scene(), flatEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), eyes); m.frustumCulled = false; lens.add(m); }
function see(t) { eyes.uniforms.drunk.value = tipsy; eyes.uniforms.pep.value = pep; eyes.uniforms.t.value = t; eyes.uniforms.still.value = calm.matches ? 1 : 0; eyes.uniforms.wet.value = wet; eyes.uniforms.trip.value = trip; eyes.uniforms.rushing.value = calm.matches ? 0 : rushing; renderer.setRenderTarget(target); renderer.render(scene, camera); lookout.render(camera, shine); if (style.on) style.render(camera); { const u = eyes.uniforms, on = style.on; u.view.value = on ? style.out : target.texture; u.plain.value = on ? 1 : 0; } renderer.setRenderTarget(null); renderer.render(lens, flatEye); }
let hop = null, roofs = 0; // jumping from roof to roof
let dragging = false; canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); }); for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { dragging = false; });
canvas.addEventListener('pointermove', e => {
  if (!e.buttons || reach.holding(e.pointerId)) return; dragging = true;
  look.yaw += e.movementX * .004; look.pitch = Math.max(-1.15, Math.min(1.4, look.pitch + e.movementY * .004));
});
function size() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; ride.narrow = Math.min(1, camera.aspect); camera.updateProjectionMatrix(); const d = renderer.getDrawingBufferSize(new THREE.Vector2()); target.setSize(d.x, d.y); lookout.size(d.x, d.y); style.size(d.x, d.y, renderer.getPixelRatio()); pitts.smoke.px.value = d.y / 2; }
addEventListener('resize', size); size();
const pace = makePacer(renderer.getPixelRatio(), r => { renderer.setPixelRatio(r); size(); });

const hints = makeHints(rider, camera), reach = makeReach(canvas, camera, () => fly.on || slide.on || spill.on || chasing() ? [] : rider.things(), name => { // the thing itself, instead of its key
  const [act, code] = { sip: [drink, 'KeyB'], zin: [zin, 'KeyZ'], hello: [flipOff, 'Enter'] }[name]; act(); hints.press(code);
});
// --- on foot, in the air, and flat on your back ---
const NONE = { pitch: 0, sway: 0, heave: 0 }, views = { ground: false, air: true }; try { views.ground = localStorage.getItem('kszp-view') === '1'; } catch { /* fine */ }
const chasing = () => fly.on ? views.air : views.ground && !ride.walk; /** From your own eyes, or from behind. */
function view() { const k = fly.on ? 'air' : 'ground'; views[k] = !views[k]; look.yaw = 0; look.pitch = ride.cart ? -.3 : -.5; chase.reset(); try { localStorage.setItem('kszp-view', views.ground ? '1' : '0'); } catch { /* fine */ } }
const parked = playerCart(environment, '#b3161a'); parked.group.visible = false; scene.add(parked.group); let left = null, bail = 0; // your cart, where you left it
/** Your cart stays behind when you walk off, or stops staying. */
function leave(on) { left?.off(); left = null; parked.group.visible = on; if (!on) return; left = { x: ride.x, z: ride.z, heading: ride.heading, off: block(ride.x, ride.z, ride.heading, -.6, .6, -1.15, 1.1) }; parked.group.position.set(ride.x, 0, ride.z); parked.group.rotation.set(0, ride.heading, 0); }
/** Knocked off whatever you were on: a real body, thrown this fast. */
function knock(x, y, z, side = 1) {
  down = 3; safe = last + 6; ride.speed = 0; drive.reset(); sipping = ride.beer = -1; ride.sip = 0; queued = ''; fell = side; thrown.x = x; thrown.z = z; if (calm.matches || ride.y > .6) return;
  thrown.x = thrown.z = 0; spill.begin(ride.x, .16, ride.z, ride.heading, x, y, z, false); rider.shed(true, !ride.foot); chase.reset();
}
function getUp() { if (!spill.on) return; spill.end(); rider.shed(false); chase.reset(); ride.y = 0; if (ride.wash || fly.on) return; for (let k = 0; blocked(ride.x, ride.z, .6) && k < 400; k++) { const a = k * 2.4, d = .02 * k, x = ride.x + d * Math.cos(a), z = ride.z + d * Math.sin(a); if (!blocked(x, z, .6)) { ride.x = x; ride.z = z; } } }
function tumble(dt) { spill.seen = !!(chasing() || spill.air); spill.step(dt); const p = spill.hips; ride.x = p.x; ride.z = p.z; ride.speed = 0; if (spill.air) { ride.y = Math.max(0, p.y - .6); if (p.y < land(p.x, p.z) + .55 && out < 0) { spill.air = false; ride.y = 0; sound.crunch(); cans.blast(p.x, p.z, 0, 0, 40); nap = 5; blackOut(spill.why); } } else if (out < 0 && down > 1 && spill.still > .5) down = 1; }
const sparks = (x, z, n) => { for (let i = 0; i < (LITE ? n / 2 : n); i++) carts.puff(5, x, .3 + .3 * Math.random(), z, 6 * (Math.random() - .5), 1 + 3 * Math.random(), 6 * (Math.random() - .5), .3 + .4 * Math.random(), .035); };
/** Off a wall: bounces, scrapes, and turns you round if you caught a corner. */
function bounce(nx, nz, wide, wall, t) {
  let a = 0, b = 0; for (let k = 0; k < 16; k++) { const c = Math.cos(k * .3927), s = Math.sin(k * .3927); if (wall(nx + c * .22, nz + s * .22, wide)) { a -= c; b -= s; } } const l = Math.hypot(a, b), sn = Math.sin(ride.heading), cs = Math.cos(ride.heading);
  if (l < .3) { ride.speed *= -.2; drive.side = 0; thrown.x = thrown.z = 0; return; } a /= l; b /= l; let x = thrown.x - sn * ride.speed - cs * drive.side, z = thrown.z - cs * ride.speed + sn * drive.side; const into = -(x * a + z * b);
  if (into > 0) { x += 1.28 * into * a; z += 1.28 * into * b; const rub = Math.min(1, .25 * into / (Math.hypot(x, z) + .1)); x *= 1 - rub; z *= 1 - rub; if (ride.cart) { drive.spin += Math.max(-2.6, Math.min(2.6, .34 * into * Math.sign(-(a * cs - b * sn) * ride.speed || 1) * Math.abs(a * cs - b * sn))); }
    thrown.x = thrown.z = 0; ride.speed = -x * sn - z * cs; drive.side = ride.cart ? -x * cs + z * sn : 0; if (into > 1.5) { drive.jolt(.25 * into); shake += Math.min(12, 1.2 * into) * Math.sign(Math.sin(t * 9)); } if (into > 3) { sound.crunch(); sparks(ride.x - a * wide, ride.z - b * wide, 3 * into); if (ride.cart) { bumps++; tally(); if (into > 5) tip.shove((a * cs - b * sn > 0 ? 1 : -1) * Math.abs(a * cs - b * sn) * Math.min(2.4, .24 * into)); } }
    if (!ride.cart && !ride.foot && into > 5.5) { flattened++; tally(); knock(-a * into * .5, 2, -b * into * .5); } }
  const ox = ride.x + a * .03, oz = ride.z + b * .03; if (!wall(ox, oz, wide)) { ride.x = ox; ride.z = oz; }
}
/** Rubber, smoke and dust from the back wheels. */
let gripped = 1, dusty = 0; function wheels(t, dt) {
  const sn = Math.sin(ride.heading), cs = Math.cos(ride.heading), v = Math.hypot(ride.speed, drive.side), hard = paved(ride.x, ride.z), dry = 1 - weather.now.wet, up = Math.abs(tip.angle) > .1; for (const [i, a, b] of [[0, -.5, .74], [1, .5, .74], [2, -.5, -.8], [3, .5, -.8]]) { const on = !up || (tip.angle > 0 ? a < 0 : a > 0); marks(i, ride.x + a * cs + b * sn, ride.z - a * sn + b * cs, .15, on && hard && v > 1.5 ? Math.max(0, drive.slip * (i < 2 ? 1 : .4) - .12) * .75 * (.3 + .7 * dry) : !hard && v > 1 && on ? .1 : 0); }
  const many = hard ? drive.slip > .3 && v > 2.5 ? 26 * drive.slip * dry : 0 : v > 2 ? (4 + 16 * drive.slip) * Math.min(1, v / 8) * dry : 0; dusty += many * dt * (LITE ? .5 : 1); while (dusty > 1) { dusty--; const s = Math.random() < .5 ? -.5 : .5; carts.puff(hard ? 4 : 3, ride.x + s * cs + .74 * sn, .1, ride.z - s * sn + .74 * cs, weather.now.wind.x * .2 + Math.random() - .5, .3 + .5 * Math.random(), weather.now.wind.z * .2 + Math.random() - .5, .7 + .8 * Math.random(), .45 + .5 * Math.random()); }
}
/** What F would do right now: { say, act }, or nothing. */
function option() {
  if (out >= 0 || blink >= 0 || down || slide.on || spill.on || fall.on || tip.over || ride.walk || ride.aboard || ride.y > .6 && !fly.on) return null;
  if (fly.on) return fly.ground && fly.speed < 4 ? { say: 'Get out', quiet: fly.flown < 60 && !fly.touched, act: climbOut } : fly.ground ? null : { say: last < bail ? 'Jump. Really' : 'Jump', quiet: last >= bail, act: () => { if (last > bail) { bail = last + 3; radio.say('Jump?', 2, 'Once more and you mean it.'); } else jump(); } };
  if (!ride.wash && Math.hypot(ride.x - LADDER.x, ride.z - LADDER.z) < 3.4 && Math.abs(ride.speed) < 4) return { say: 'Climb the water slide', act: climbUp };
  const plane = fleet.nearest(ride.x, ride.z, ride.foot ? 7.5 : 9.5), slow = Math.abs(ride.speed) < 4; if (plane && slow) return { say: `Fly the ${plane.spec.name}`, act: () => climbIn(plane) }; if (ride.wash) return null;
  if (!ride.foot) return slow ? { say: 'Get out and walk', quiet: true, act: () => { sipping = ride.beer = -1; ride.sip = 0; if (ride.cart) leave(true); const c = Math.cos(ride.heading), s = Math.sin(ride.heading); for (const k of [-1.25, 1.25, -1.9, 1.9]) if (!blocked(ride.x + k * c, ride.z - k * s, .35)) { ride.x += k * c; ride.z -= k * s; break; } ride.foot = { far: 0, pace: 0 }; ride.cart = false; ride.speed = 0; drive.reset(); look.pitch = -.2; chase.reset(); pad.classList.add('board'); } } : null;
  if (left && Math.hypot(left.x - ride.x, left.z - ride.z) < 2.6) return { say: 'Drive your cart', act: () => { const { x, z, heading } = left; leave(false); take2(x, z, heading); } };
  if (!party.others.size) { let k = null, d = 3.1; for (const c of carts.list) { const l = Math.hypot(c.x - ride.x, c.z - ride.z); if (!c.crash && !c.off && l < d) { d = l; k = c; } } if (k) return { say: 'Steal this cart', act: () => steal(k) }; }
  return { say: 'Hop on the Onewheel', quiet: true, act: () => { ride.foot = null; ride.cart = false; chase.reset(); } };
}
function take2(x, z, heading) { Object.assign(ride, { foot: null, cart: true, x, z, heading, speed: 0 }); drive.reset(); tip.reset(); makeRoom(); look.pitch = -.3; look.yaw = 0; chase.reset(); pad.classList.remove('board'); }
/** Somebody was using that. */
function steal(k) {
  const { x, z, heading } = k, c = Math.cos(heading), s = Math.sin(heading); evicted.begin(x + 1.1 * c, .3, z - 1.1 * s, heading, 3.4 * c, 2.8, -3.4 * s, true); let at; for (let i = 0; i < 20; i++) { at = randomStart(airport.props, [x, z]); if (Math.hypot(at.x - x, at.z - z) > 90) break; }
  Object.assign(k, { path: null, s: 0, end: [at.x, at.z], x: at.x, z: at.z, going: false, passed: true, speed: 3 }); k.group.position.set(at.x, 0, at.z); leave(false); take2(x, z, heading); stolen++; tally(); karen.heat += 1.2; radio.say(pick(['HEY! That is MY cart!', 'I just charged that!', 'My beer is in there!']), 2);
}
let helped = false, stolen = 0, flights = 0, prompt = null, prompted = '', asked = 0; const promptBox = document.getElementById('prompt'), useButton = document.getElementById('use');
function use() { const o = option(); if (o) o.act(); }
const skidButton = document.querySelector('#more .skid'), thumbs = [...document.querySelectorAll('#drive button')].map(b => [b, b.textContent, b.getAttribute('aria-label')]), BURNER = { ArrowLeft: ['⟲', 'Turn left'], ArrowRight: ['⟳', 'Turn right'], ArrowDown: ['▼ vent', 'Open the vent'], ArrowUp: ['🔥 burn', 'Burner'] }, COLLECTIVE = { ArrowLeft: ['⟲', 'Turn left'], ArrowRight: ['⟳', 'Turn right'], ArrowDown: ['▼ down', 'Go down'], ArrowUp: ['▲ up', 'Go up'] }; let labeled = null;
/** The four big buttons say what they do in a helicopter, or a balloon. */
function relabel(words) { if (words === labeled) return; labeled = words; document.body.classList.toggle('cyclic', !!words); for (const [b, text, name] of thumbs) { const [a, c] = words ? words[b.value] : [text, name]; b.textContent = a; b.setAttribute('aria-label', c); } }
function climbIn(plane) {
  const { balloon: basket } = plane.spec, heli = !!plane.spec.heli || !!basket /* starts where it is */; ride.wash = false; sipping = ride.beer = -1; ride.sip = 0; cut(() => {
    if (ride.cart) leave(true); fly.begin(plane, heli ? null : { x: 386, z: 0, heading: Math.PI / 2 }, !touch); Object.assign(ride, { foot: null, speed: 0, roll: 0, lean: 0, cart: false }); drive.reset(); rider.group.visible = false; look.yaw = 0; look.pitch = -.3; chase.reset(); flights++; tally(); landed = '';
    if (basket) radio.say('The hot air balloon.', 5.5, touch ? 'Hold burn to go up, vent to come down. It is slow to answer.' : 'Hold the up arrow to burn, the down arrow to open the vent. It is slow to answer.'); else radio.say(heli ? `The ${plane.spec.name}.` : pick(['Runway 22.', 'You taxied out. Apparently.']), 4.5, touch ? heli ? tilt.on() ? 'Tip the phone to lean. Left thumb turns, right thumb goes up and down. Flip does a flip.' : 'Up and down on the left, arrows to go.' : 'Go is power. Then brake to pull up.' : heli ? 'W up, S down, A and D turn, arrows lean, Shift flips.' : `Hold W for power. At ${Math.round(plane.spec.fly[0] * 2.3 / 5) * 5} knots, hold the down arrow to pull up. Let go once you are climbing.`); });
}
function climbOut() { cut(() => { const c = Math.cos(fly.heading), s = Math.sin(fly.heading), roofed = fly.p.y > 3, w = fly.plane.spec.wide + .6; let x = fly.p.x, z = fly.p.z; if (!roofed) for (const [k, b] of [[-1.7, 0], [1.7, 0], [-w, 0], [w, 0], [0, -4]]) { const q = fly.p.x + k * c + b * s, r = fly.p.z - k * s + b * c; if (!blocked(q, r, .4)) { x = q; z = r; break; } } const y = roofed ? roof(x, z) : 0, heading = fly.heading; fly.end(roofed); Object.assign(ride, { x, z, y, vy: 0, heading, speed: 0, foot: { far: 0, pace: 0 }, cart: false }); rider.group.visible = true; chase.reset(); for (let k = 0; !roofed && blocked(ride.x, ride.z, .4) && k < 600; k++) { const a = k * 2.4, d = .02 * k, q = x + d * Math.cos(a), r = z + d * Math.sin(a); if (!blocked(q, r, .4)) { ride.x = q; ride.z = r; } } }); }
/** Out of a perfectly good airplane. */
function jump(why = 'LEAVING AN AIRCRAFT BEFORE IT LANDED', gone = true) { const { p, v } = fly; spill.air = true; spill.why = why; spill.begin(p.x, Math.max(.3, p.y - .6), p.z, fly.heading, v.x * (fly.crashed ? .22 : .8), Math.max(v.y, 0) * .5 + (fly.crashed ? 5 : 2), v.z * (fly.crashed ? .22 : .8), true); if (gone && !fly.crashed) wreckage = { x: p.x + v.x * 2.5, z: p.z + v.z * 2.5, wait: 2.5, t: 0 }; fly.end(true); chase.reset(); radio.say(pick(fly.crashed ? ['You bent it.', 'That was not yours.', 'Insurance job.'] : ['AAAAAAAA', 'Worth it.', 'No parachute?']), 2); }
/** Up the ladder, and down the other way. */
function climbUp() { sipping = ride.beer = -1; ride.sip = 0; cut(() => { if (ride.cart) leave(true); Object.assign(ride, { foot: null, cart: false, speed: 0, roll: 0, lean: 0 }); drive.reset(); rider.group.visible = false; look.yaw = 0; look.pitch = -.3; chase.reset(); slide.begin(); radio.say('Short final.', 4, touch ? 'Lean left and right. Go lies flat, brake drags your hands.' : 'Left and right to lean. Up lies flat, down drags your hands.'); }); }
let soaked = false; function sliding(go, steer, dt) {
  const news = soaked ? '' : slide.step(go, steer, dt), { p, v } = slide; ride.x = p.x; ride.z = p.z; ride.y = Math.max(0, p.y - .6); ride.speed = 0; ride.heading = Math.atan2(-slide.way.x, -slide.way.z);
  if (news === 'splash') { soaked = true; slide.on = true; wet = 1; shake += 6; radio.say(pick(['SPLASH.', 'Stuck it.', 'Cleared to swim.']), 4, `${Math.round(slide.best * 2.237)} mph, ${slide.air.toFixed(1)} s in the air${slide.wall > 1.2 ? ', and nearly over the side' : ''}.`); setTimeout(() => cut(() => { if (!soaked) return; soaked = false; slide.end(); const d = Math.hypot(LADDER.x - POOL.x, LADDER.z - POOL.z), x = POOL.x + (LADDER.x - POOL.x) / d * (POOL.r + 1.2), z = POOL.z + (LADDER.z - POOL.z) / d * (POOL.r + 1.2); Object.assign(ride, { x, z, y: height(x, z), vy: 0, wash: true, heading: Math.atan2(x - LADDER.x, z - LADDER.z), foot: { far: 0, pace: 0 }, cart: false }); rider.group.visible = true; chase.reset(); }), 1100); }
  if (news === 'out' || news === 'miss') { slide.end(); spill.air = true; spill.why = `GOING ${slide.thrown} OF THE WATER SLIDE`.replace('THE TANK OF', 'THE TANK ON').replace('THE HUMP OF', 'THE HUMP ON'); spill.begin(p.x, p.y, p.z, ride.heading, v.x, v.y, v.z, true); chase.reset(); radio.say(pick(['Too fast.', 'No lifeguard.', 'That was the whole safety system.']), 2); }
}
let wreckage = null, smoke = 0, blaze = null, tank = 1; const stains = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a8283c', roughness: .85, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 90); stains.count = 0; stains.frustumCulled = false; stains.renderOrder = -2; stains.receiveShadow = true; scene.add(stains); let blot = 0; const dab = new THREE.Matrix4();
const flames = (x, z, wide, dt, n = 40) => { smoke += n * dt * (LITE ? .5 : 1); while (smoke > 1) { smoke--; const a = Math.random() * 6.283, r = wide * Math.random(); carts.puff(0, x + r * Math.cos(a), .2 + Math.random(), z + r * Math.sin(a), Math.random() - .5, 1.5 + 2 * Math.random(), Math.random() - .5, .5 + .6 * Math.random(), .8 + .9 * Math.random()); if (Math.random() < .3) carts.puff(1, x + r * Math.cos(a), 2, z + r * Math.sin(a), weather.now.wind.x * .2, 2 + Math.random(), weather.now.wind.z * .2, 2 + 2 * Math.random(), 1 + 1.2 * Math.random()); } };
const boom = (x, z) => { sparks(x, z, 60); for (let i = 0; i < (LITE ? 24 : 70); i++) { const a = Math.random() * 6.283, v = 7 * Math.random(); carts.puff(i % 3 ? 0 : 1, x, .8, z, v * Math.cos(a), 2 + 5 * Math.random(), v * Math.sin(a), .7 + 1.2 * Math.random(), 1.2 + 1.6 * Math.random()); } for (let i = 0; i < 4; i++) sound.crunch(); if (Math.hypot(x - ride.x, z - ride.z) < 60) { shake += 14; cans.blast(x, z, 0, 0, 80); } };
function smoulder(dt) { if (wreckage) { wreckage.t += dt; if (wreckage.wait > 0) { if ((wreckage.wait -= dt) <= 0) boom(wreckage.x, wreckage.z); } else flames(wreckage.x, wreckage.z, 1.6, dt); if (wreckage.t > 40) wreckage = null; } if (blaze) flames(blaze.x, blaze.z, 1.1, dt); if (evicted.on) { evicted.step(dt); if (evicted.t > 7) evicted.end(); } }
/** One frame of flying, and what becomes of it. */
function airborne(go, steer, brake, on, t, dt) {
  if (touch && tilt.on() && !on('ArrowLeft', 'ArrowRight')) steer = tilt.hard() ? Math.sign(steer) : steer * .9; // tip it a long way to roll right over
  // With a keyboard the arrows are the stick and W, A, S, D are the throttle and the rudder. On a phone, go is power, as it always was.
  // In a helicopter on a phone, tipping the phone leans it, one thumb turns it and the other goes up and down.
  const cyclic = touch && fly.heli && tilt.on(); if (cyclic && fly.ground) tilt.level(); if (cyclic) { go = tilt.fore(); steer = tilt(); }
  const hand = cyclic ? { throttle: on('ArrowUp') - on('ArrowDown'), rudder: on('ArrowLeft') - on('ArrowRight') } : touch ? null : { throttle: on('KeyW') - on('KeyS'), rudder: on('KeyA') - on('KeyD') }; if (hand && !cyclic) { go = on('ArrowUp') - on('ArrowDown'); steer = on('ArrowLeft') - on('ArrowRight'); }
  if (fly.balloon) { go = on('ArrowUp', 'KeyW', 'Enter', 'NumpadEnter') - on('ArrowDown', 'KeyS'); steer = on('ArrowLeft', 'KeyA') - on('ArrowRight', 'KeyD'); }
  fly.wild = !!on('ShiftLeft', 'ShiftRight'); const lift = on('KeyE', 'PageUp') - on('KeyQ', 'PageDown'), news = out >= 0 ? '' : fly.step(go, steer, weather.now.wind, tipsy, t, dt, lift, hand), { p } = fly; ride.x = p.x; ride.z = p.z; ride.heading = fly.heading; ride.y = Math.max(0, p.y - fly.plane.spec.cg); ride.speed = 0; ride.cart = false;
  if (news === 'up') { landed = ''; if (fly.balloon) radio.say('Up you go.', 4, 'The wind goes a different way higher up. That is the steering.'); else if (!fly.heli) radio.say(pick(['You are flying.', 'Up you go.', 'This is a terrible idea.']), 2); }
  if (news === 'stall') { shake += 6; radio.say('STALL', 1.6, touch ? 'Go, to push the nose down.' : 'Up arrow, to push the nose down.'); } if (news === 'bounce') { shake += 9; sound.crunch(); radio.say(pick(['Bounce.', 'And again.']), 1.2); }
  if (news === 'touch') { const { sink, runway, roof: top, aloft } = fly.touched; if (aloft > 3) { radio.say(top ? 'Rooftop.' : sink < .7 ? 'Greased it.' : sink < 1.8 ? 'Not bad.' : 'We have arrived.', 2.5, top ? 'F to get out up here.' : runway ? '' : 'That was not the runway.'); shake += 2 * sink; } if (top) landed = 'roof'; }
  if (fly.ground && !fly.heli && !fly.balloon && fly.touched?.runway && fly.touched.aloft > 8 && fly.speed < 14 && !landed) { landed = 'runway'; radio.say('You landed it.', 2.5, 'People clapped.'); }
  if (fly.fire) { const wants = on('KeyX') || on('Drop'); if (fly.ground && Math.hypot(p.x - 53, p.z - 51) < 25) tank = Math.min(1, tank + .4 * dt); if (wants && tank > 0 && !fly.ground) { tank = Math.max(0, tank - dt / 7); for (let i = 0; i < (LITE ? 4 : 9); i++) carts.puff(6, p.x + 1.6 * (Math.random() - .5), p.y - 1.2, p.z + 1.6 * (Math.random() - .5), fly.v.x + 2.4 * (Math.random() - .5), fly.v.y - 2, fly.v.z + 2.4 * (Math.random() - .5), 3.5, .5 + .5 * Math.random());
      const fallFor = Math.sqrt(2 * Math.max(.1, p.y) / 9.8), x = p.x + fly.v.x * fallFor * .9, z = p.z + fly.v.z * fallFor * .9; if ((blot += dt) > .09) { blot = 0; const i = (stains.at = ((stains.at ?? -1) + 1) % 90), r = 1.2 + 1.5 * Math.random(); stains.setMatrixAt(i, dab.makeScale(r, 1, r).setPosition(x + 2 * (Math.random() - .5), .009, z + 2 * (Math.random() - .5))); stains.count = Math.max(stains.count, i + 1); stains.instanceMatrix.needsUpdate = true; }
      if (blaze && Math.hypot(blaze.x - x, blaze.z - z) < 7) { blaze = null; doused++; radio.say('Fire out.', 2.5); } for (const k of carts.list) if (k.crash?.fire && Math.hypot(k.x - x, k.z - z) < 7 && carts.douse(k)) { doused++; radio.say('Fire out.', 2.5); } if (wreckage && Math.hypot(wreckage.x - x, wreckage.z - z) < 8) wreckage = null; } }
  if (news === 'crash') { boom(p.x, p.z); wreckage = { x: p.x, z: p.z, wait: 0, t: 0 }; jobs.quit('You bent it.'); jump(`HITTING ${fly.crashed.toUpperCase()} IN THE ${fly.plane.spec.name.toUpperCase()}`, false); }
}
const way = new THREE.Vector3(), tail = new THREE.Vector3(), NOSE = new THREE.Vector3(), M4 = new THREE.Matrix4(), spun = new THREE.Quaternion(), turned = new THREE.Euler();
/** Where the camera is when it is not in your head on wheels. True: it has been seen to. */
function watch(t, dt, flatOut, lean) {
  if (fall.on) return true; const sway = (calm.matches ? .2 : 1) * tipsy, wave = { yaw: sway * .05 * Math.sin(t * .47), roll: sway * .09 * Math.sin(t * .7) + .04 * wobble };
  if (spill.on) { if (spill.seen || spill.air) { const p = spill.hips; chase.update({ x: p.x, y: p.y + .3, z: p.z, heading: ride.heading + wave.yaw, back: 4.4, high: 1.9, look, home: -.3, dragging, moving: true, roll: wave.roll, air: p.y > 3, stiff: 2 }, dt); } else spill.eye(camera); return true; }
  if (fly.on) { const s = fly.plane.spec; if (s.balloon) fly.plane.group.userData.pilot.visible = views.air; if (views.air && s.balloon) chase.update({ x: fly.p.x, y: fly.p.y + 8, z: fly.p.z, heading: fly.heading, back: 31, high: 5, look, home: -.3, dragging, moving: true, roll: wave.roll, air: true, stiff: 2 }, dt); else if (views.air && !s.heli) { const quick = fly.v.length() > 9; way.copy(quick ? fly.v : NOSE.set(-Math.sin(fly.heading), 0, -Math.cos(fly.heading))).normalize(); chase.follow({ x: fly.p.x, y: fly.p.y + .8, z: fly.p.z, way, top: tail.set(0, 1, 0).applyQuaternion(fly.q), back: 6 + .92 * s.wide, high: 2.7, look, dragging, roll: wave.roll }, dt); } else if (views.air) { const big = s.big ? 1.5 : 1; chase.update({ x: fly.p.x, y: fly.p.y + .8, z: fly.p.z, heading: Math.hypot(fly.v.x, fly.v.z) > 9 ? Math.atan2(-fly.v.x, -fly.v.z) + wave.yaw : fly.heading, back: (6 + 1.15 * s.wide * (s.heli ? 3 : 1) * .8) * big, high: 2.9 * big, look, home: -.3, dragging, moving: true, roll: wave.roll - (s.heli ? 0 : .12 * fly.bank), air: true, stiff: 3.2 }, dt); } else { fly.eye(camera.position); camera.rotation.set(look.pitch + .24 + wave.yaw * .3, look.yaw, wave.roll, 'YXZ'); camera.quaternion.premultiply(fly.q); if (!dragging) { look.yaw *= Math.exp(-1.2 * dt); look.pitch += (-.3 - look.pitch) * (1 - Math.exp(-1.2 * dt)); } } return true; }
  if (slide.on) { slide.first(!views.ground); if (soaked) chase.update({ x: slide.p.x, y: slide.p.y + .4, z: slide.p.z, heading: ride.heading, back: 6, high: 2.4, look, home: -.3, dragging, moving: true, roll: 0, air: true, stiff: 1 }, dt); else if (views.ground) chase.follow({ x: slide.p.x, y: slide.p.y + .5, z: slide.p.z, way: slide.way, top: slide.up, back: 4.6, high: 1.7, look, dragging, roll: 0 }, dt); else { slide.eye(camera.position); M4.lookAt(way.set(0, 0, 0), tail.copy(slide.way), NOSE.copy(slide.up)); camera.quaternion.setFromRotationMatrix(M4).multiply(spun.setFromEuler(turned.set(look.pitch + .16, look.yaw, wave.roll, 'YXZ'))); } return true; }
  if (!chasing() || ride.aboard) return false; const v = Math.abs(ride.speed), c = ride.cart; chase.update({ x: ride.x, y: ride.y + (c ? 1.35 : 1.3), z: ride.z, heading: ride.heading + wave.yaw, back: (c ? 4.3 : 3.1) + .11 * v, high: c ? 1.35 : .85, slide: v > 2 && c ? Math.atan2(drive.side, v) : 0, look, home: c ? -.3 : -.5, dragging, moving: v > .5, roll: wave.roll, stiff: 4 }, dt); if (v > 1) { camera.position.y += drive.heave * .5; } return true;
}
/** The nearest bit of open pavement. */
const near2 = (x, z) => { for (let k = 0; k < 4000; k++) { const a = k * 2.39996, d = .45 * Math.sqrt(k), q = x + d * Math.cos(a), r = z + d * Math.sin(a); if (paved(q, r) && !blocked(q, r, 2.4)) return [q, r]; } return [x, z]; };
const jobs = makeJobs(scene, near2, { start(id) { if (id === 'hunted') { karen.heat = 9; karen.rest = 0; } if (id === 'fire') { const [x, z] = near2(-120, -34); blaze = { x, z }; tank = 1; } if (id === 'pattern' || id === 'roof') landed = ''; }, blaze: () => blaze && [blaze.x, blaze.z] });
{ const kind = new URLSearchParams(location.search).get('fly'), plane = kind && fleet.list.find(p => p.type === kind); if (plane) setTimeout(() => climbIn(plane), 400); } // ?fly=cub, stearman, as350 and so on puts you straight in one
if (new URLSearchParams(location.search).has('dev')) window.kszp = { scene, camera, ride, look, carts, karen, fly, fleet, jobs, drive, tip, pete, truck, spill, knock, option, steal, climbIn, weather, party, slide, climbUp, climbOut, blackOut, get soaked() { return soaked; }, get blaze() { return blaze; }, get doused() { return doused; } }; // for testing
let heard = false; weather.heard = now => { if (heard) return; heard = true; const words = `${now.name}${Number.isFinite(now.temp) ? `, ${Math.round(now.temp * 1.8 + 32)}°` : ''}`; };
/** Jobs, prompts and dials, last thing in the frame. */
function chores(t, dt, apart) {
  const d = Math.hypot(pete.x - ride.x, pete.z - ride.z), a = party.mode ? 0 : 1, line = fly.on ? `${Math.round(fly.speed * 1.944)} kt · ${Math.round(ride.y * 3.281 / 10) * 10} ft · ${String(Math.round(compass(fly.heading)) || 360).padStart(3, '0')}°${fly.balloon ? ` · ${fly.climb > .15 ? '▲' : fly.climb < -.15 ? '▼' : '='} ${Math.round(Math.abs(fly.climb) * 19.685) * 10} fpm` : fly.heli ? fly.fire ? ` · tank ${Math.round(tank * 100)}%` : '' : touch ? fly.power ? '' : ' · power off' : ` · power ${Math.round(fly.power * 100)}%`}` : slide.on ? `${Math.round(slide.speed * 2.237)} mph` : ride.cart && !apart ? `${Math.round(Math.hypot(ride.speed, drive.side) * 2.237)} mph` : '';
  jobs.update({ x: ride.x, y: fly.on ? ride.y : Math.max(0, ride.y), z: ride.z, free: moved && out < 0 && !down && !apart, out: out >= 0, crunched, truck: rammed, buzzed: tale.buzzed, doused, sips, wheels: ride.cart && Math.abs(tip.angle) > .1 && !tip.over, pete: d < 14 && d > 5 && !fly.on && out < 0, hunted: karen.mode === 'chase' && out < 0 && !fly.on, flying: fly.on && !fly.balloon, heli: fly.on && fly.heli, fire: fly.on && fly.fire, cart: ride.cart, board: !ride.cart && !ride.foot && !fly.on, landed }, karen.mode ? 5 : Math.min(4, karen.heat * 1.34), line, t, dt);
  if ((asked -= dt) < 0) { asked = .15; prompt = option(); const say = prompt ? prompt.say : ''; if (say !== prompted) { prompted = say; promptBox.replaceChildren(); if (say) { const k = document.createElement('kbd'); k.textContent = 'F'; promptBox.append(k, say); useButton.lastChild.textContent = say; } useButton.hidden = !say; } promptBox.classList.toggle('on', !!say && !prompt.quiet); useButton.classList.toggle('quiet', !!prompt?.quiet); document.body.classList.toggle('heli', fly.on && fly.heli); document.body.classList.toggle('balloon', fly.on && fly.balloon); relabel(fly.on && fly.balloon ? BURNER : fly.on && fly.heli && tilt.on() ? COLLECTIVE : null); skidButton.textContent = fly.on ? 'flip' : 'skid'; document.body.classList.toggle('tanker', fly.on && fly.fire); document.body.classList.toggle('flying', fly.on); document.body.classList.toggle('driving', ride.cart && !apart); }
  if (moved && !helped && t > 9) { helped = true; document.getElementById('help').classList.add('done'); }
  sound.burner(fly.on && fly.balloon && out < 0 ? fly.burn : 0);
  slide.tick(dt); const v = slide.on ? soaked ? 0 : Math.min(1, slide.speed / 24) : fly.on ? Math.min(1, fly.speed / 70) * (ride.y < 40 ? 1 : .5) : Math.min(1, Math.max(0, Math.hypot(ride.speed, drive.side) - 5) / 11); rushing += (v - rushing) * Math.min(1, 3 * dt); sky.position.set(camera.position.x, 0, camera.position.z);
}
/** Pete does not want to talk to you. */
function mowing(dt, apart) {
  const here = !apart && !fall.on && !spill.on && out < 0 && !ride.aboard && !ride.walk; pete.update(dt, here ? ride : null, (x, z, fx, fz, v) => { const d = Math.hypot(x - ride.x, z - ride.z); if (d < 90 && cans.plow(x, z, fx, fz, v, d) && d < 16) sound.crunch(); });
  const dx = ride.x - pete.x, dz = ride.z - pete.z, d = Math.hypot(dx, dz) || 1, r = ride.cart ? 1.6 : 1.1, warn = () => { warned = true; pete.glare(); carts.tell?.({ k: 'pete' }); radio.say("You got too close to Pete. You shouldn't have done that.", 5); }; if (d > 9) warned = false; if (!here || !moved) return;
  if (d < 4.5 && !warned) warn(); if (d >= r) return; const nx = dx / d, nz = dz / d, force = -((-Math.sin(ride.heading) * ride.speed + thrown.x) * nx + (-Math.cos(ride.heading) * ride.speed + thrown.z) * nz); ride.x = pete.x + nx * r; ride.z = pete.z + nz * r; if (force < .4) return;
  const v = Math.min(6, .5 * force + 1); thrown.x = nx * v; thrown.z = nz * v; ride.speed *= force > 2.5 ? -.15 : .4; if (force < 2) return; shake += Math.min(14, 1.3 * force); bumps++; tally(); sound.crunch(); warn(); // he does not move an inch
}
/** The blue pickup: it waits for you, you bounce off it, and it does not care. */
function pickup(dt, apart) {
  const here = !apart && !fall.on && !spill.on && out < 0 && !ride.aboard && !ride.walk, things = here ? [[ride.x, ride.z, .6, true]] : [], lead = party.mode !== 'join';
  if (lead) { for (const k of carts.list) if (!k.off) things.push([k.x, k.z, .5]); for (const o of party.others.values()) if (o.s && !(o.s.flags & 28) && o.y < 1) things.push([o.x, o.z, .6]);
    people.list.forEach((p, i) => { if (p.fall || p.indoors) return; const [f, o] = truck.local(p.x, p.z); if (f < -2 || f > 7 || Math.abs(o) > 1.7) return; things.push([p.x, p.z, .2]); if (p.mood) return; const side = Math.sign(o) || 1, e = { k: 'mood', i, m: 'step', u: [Math.cos(truck.heading) * side, -Math.sin(truck.heading) * side] }; people.play(e); carts.tell?.(e); }); } // people shuffle out of its way
  if (truck.update(dt, things, (x, z, fx, fz, v) => { const d = Math.hypot(x - ride.x, z - ride.z); if (d < 90 && cans.plow(x, z, fx, fz, v, d) && d < 14 && Math.random() < .4) sound.crunch(); })) radio.say(pick(['Scoot over, bud.', 'Any day now.', 'You gonna move?', 'I got all day. I really do.']), 2);
  const fx = -Math.sin(truck.heading) * truck.speed, fz = -Math.cos(truck.heading) * truck.speed;
  if (lead) for (const k of carts.list) if (!k.off && !k.crash && k !== ride.aboard) { const hit = truck.touch(k.x, k.z, .5); if (hit) carts.shove(k, [hit.nx, hit.nz], 4.5, [fx + 2.5 * hit.nx, fz + 2.5 * hit.nz]); }
  const hit = here && truck.touch(ride.x, ride.z, ride.cart ? .68 : .32); if (!hit) return; const vx = -Math.sin(ride.heading) * ride.speed + thrown.x - fx, vz = -Math.cos(ride.heading) * ride.speed + thrown.z - fz, force = -(vx * hit.nx + vz * hit.nz);
  if (!blocked(hit.x, hit.z, .3)) { ride.x = hit.x; ride.z = hit.z; } if (force < .4) return; const v = Math.min(6, .45 * force + 1); thrown.x = hit.nx * v; thrown.z = hit.nz * v; ride.speed *= force > 2.5 ? -.15 : .5; if (force < 2.5) return;
  rammed++; shake += Math.min(14, 1.3 * force); bumps++; tally(); sound.crunch(); cans.burst(ride.x, ride.z, 4); sparks(ride.x - hit.nx * .7, ride.z - hit.nz * .7, 14); radio.say(pick(['NOT THE TRUCK!', 'I just waxed it!', 'That better buff out.', 'You scratched my truck!']), 2);
  if (ride.cart) tip.shove((hit.nx * Math.cos(ride.heading) - hit.nz * Math.sin(ride.heading) > 0 ? -1 : 1) * Math.min(2.6, .22 * force)); else if (force > 5) knock(hit.nx * v * 1.4, 2.4, hit.nz * v * 1.4, hit.nx * Math.cos(ride.heading) - hit.nz * Math.sin(ride.heading) > 0 ? -1 : 1);
}
let last = 0, before = 0; const slope = new THREE.Vector3(0, 1, 0), steep = new THREE.Vector3(0, 1, 0), tiltQ = new THREE.Quaternion(), look2 = new THREE.Vector3();
const flown = () => Math.hypot(pitts.group.position.x - ride.x, pitts.group.position.z - ride.z);
let rammed = 0, doused = 0, landed = '', rushing = 0, knocked = 0, vx = 0, vz = 0, near = 1e9;
/** Beers, the yellow Kitfox, the Pitts and airport management, once a frame. */
function happenings(t, dt, px, pz, apart, turn) {
  if (dt > 0) { vx = ease(vx, Math.max(-14, Math.min(14, (ride.x - px) / dt)), 6, dt); vz = ease(vz, Math.max(-14, Math.min(14, (ride.z - pz) / dt)), 6, dt); }
  const awake = out < 0 && blink < 0 && !down && !tip.over, open = awake && !apart;
  const lob = people.update({ x: ride.x, z: ride.z, vx, vz, eye: eyeAt, ready: open && moved, wide: ride.cart ? .6 : .3, long: ride.cart ? 1.15 : .45, trip }, t, dt);
  rc.update(ride, dt); if (lob.leapt) radio.say(pick(lob.leapt === 'rc' ? ['My airplane!', 'I had it trimmed!', 'NOT NOW!'] : ['HEY!', 'Whoa!', 'Watch it!', 'Not the beer!', 'Same to you, pal!']), 1.4);
  if (lob.hit) { const p = lob.hit, v = Math.abs(ride.speed); ride.speed *= ride.cart ? .8 : .55; shake += 7; sound.crunch(); carts.splash(p.x, p.z, 4); cans.burst(p.x, p.z, 4); knocked++; tally(); radio.say(pick(p.rc ? ['My airplane!', 'I had it trimmed!'] : ['OOF!', 'My beer!', 'Who gave you a license?', 'I am fine!', 'Man down!']), 1.8); }
  else if (lob.mood && !lob.leapt) radio.say(pick({ scared: ['NO NO NO!', 'Not like this!', 'I have a family!', 'AAAAAH!'], rude: ['Go ahead, try it!', 'You will not!', 'I am not moving!'], step: ['Easy!', 'Hey, hey, hey!', 'Look out!'] }[lob.mood]), 1.4);
  if (lob.rude && !lob.leapt && !lob.hit && !lob.mood) radio.say(pick(['Nice cart!', 'Slow down!', 'Shut the door!', 'Get a real airplane!']), 1.4);
  if (lob.bonk) { tale.bonked++; tally(); wet = 1; shake += 13; level += (1 - level) * .008; sound.crunch(); radio.say(pick(['Bonk.', 'Right in the forehead.', 'Free beer!']), 1.6); }
  wet = Math.max(0, wet - dt / 4.5);
  const him = stray.update({ x: ride.x, z: ride.z, safe: !open || !moved || t < safe || ride.y > 2 }, t, dt); 
  if (him.popped) { shake += 3; sound.crunch(); }
  if (him.hit) { tale.stray++; tally(); shake += 14; sound.crunch(); radio.say('Run over by a Kitfox.', 3); blackOut('STANDING ON AN ACTIVE RUNWAY'); }
  if (buzzing) { // wait for the moment it goes over
    const d = flown(); if (d < near) near = d; else if (near < 40) { buzzing = false; tale.buzzed++; tally(); shake += 12 * (calm.matches ? .3 : 1); const f = look2.set(0, 0, -1).applyQuaternion(pitts.group.quaternion), l = Math.hypot(f.x, f.z) || 1; if (!apart) { cans.blast(ride.x, ride.z, f.x / l, f.z / l, LITE ? 60 : 160); if (ride.cart) tip.gust((f.x * Math.cos(ride.heading) - f.z * Math.sin(ride.heading) > 0 ? -1 : 1) * 24); } sound.crunch(); }
    if (!pitts.busy) buzzing = false;
  } else near = 1e9;

  const she = karen.update({ x: ride.x, z: ride.z, free: open }, t, dt);
  if (she === 'coming') { radio.say('Airport management would like a word.', 4, 'Do not let them catch you.'); }
  if (she === 'lost') { radio.say('You lost them.', 2.5); }
  if (she === 'caught') { cut(() => { const at = karen.begin(ride.x); Object.assign(ride, at, { speed: 0, roll: 0, lean: 0, beer: -1, sip: 0, walk: { far: 0, moving: false } }); sipping = -1; tip.reset(); look.yaw = 0; look.pitch = -.8; radio.say('Walk the yellow line.', 4.5, touch ? 'Tilt, or use the arrows, to stay on it.' : 'Left and right arrows to stay on it.'); }); }
  radio.update(dt);
}
function testOver(how) {
  if (how === 'pass') { tale.passed++; tally(); radio.say('Somehow, you pass.', 3.5); cut(() => { ride.walk = null; ride.cart = true; karen.leave(70); makeRoom(); safe = last + 4; look.pitch = -.3; pad.classList.remove('board'); }); }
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
  weather.update(real, camera.position); if (weather.now.wind.lengthSq()) airport.blow(weather.now.wind, last);
  buzz = Math.max(0, buzz - real); pep = ease(pep, Math.min(1, buzz / FADE), 3, real); rush = Math.max(0, rush - real / 15); far = Math.max(0, far - real); trip = ease(trip, far > 0 ? 1 : 0, 1.3, real);
  if (far > 0 && out < 0 && (odd -= real) < 0) { odd = 2.4; cans.blast(ride.x, ride.z, 0, 0, 40); } // the cans are jumping
  const dt = real * (1 + .35 * pep), t = last + dt; last = t; // and the whole world hurries up
  const on = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
  const go = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS'), steer = on('ArrowLeft', 'KeyA') - on('ArrowRight', 'KeyD'), turn = tip.over || ride.walk ? 0 : steer || tilt(), brake = on('ShiftLeft', 'ShiftRight', 'KeyX');
  if (ride.aboard && go > 0 && out < 0) hopOff();
  if (go || steer) moved = true;
  if (sipping < 0 && t > nextSip && !ride.walk && !fly.on && !slide.on && !spill.on) drink(); // now and then, by itself; zins are up to you
  if (sipping >= 0) { // up, three gulps, down
    const was = sipping, cup = ride.cart && treat === 'sip', gulp = cup ? 1.4 : 1, long = cup ? 3.8 : 3.3; sipping += dt; ride.beer = cup ? sipping : -1; ride.sip = cup ? 0 : THREE.MathUtils.smoothstep(sipping, 0, .9) * (1 - THREE.MathUtils.smoothstep(sipping, 2.4, 3.3));
    if (was < gulp && sipping >= gulp) { if (treat === 'zin') { zins++; buzz = FULL + FADE; level += (1 - level) * .024; if (++rush > 2.2) { if (!far) radio.say('Too many zins.', 3.5); far = 25; } } else { sips++; level += (1 - level) * .014; } tally(); } // zins hit harder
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
  if (down) { down = Math.max(0, down - dt); keys.size && (ride.lean = 0); if (!down) getUp(); } // on the ground: nothing you press helps
  const slow = 5 - 3 * tipsy;
  ride.lean = ease(ride.lean, down || tip.over ? 0 : go, slow, dt);
  if (ride.walk || ride.aboard) ride.lean = ride.speed = ride.roll = 0;
  const fov = 88 + 24 * (1 - ride.narrow) + 7 * pep * (calm.matches ? 0 : 1) - (chasing() ? 22 : 0) + (calm.matches ? 0 : 7 * rushing); if (Math.abs(fov - camera.fov) > .02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const afoot = !!ride.foot, apart0 = ride.y > .6 || ride.wash || !!ride.aboard || !!ride.walk || fly.on || slide.on || spill.on, mu = apart0 && !ride.wash ? .9 : grip(ride.x, ride.z, ride.wash, weather.now.wet);
  ride.roll = ease(ride.roll, (down ? 0 : turn) * (ride.cart ? 1 : Math.min(1, Math.abs(ride.speed) / 2)), ride.cart && Math.abs(tip.angle) > .1 && turn * Math.sign(ride.roll) < Math.abs(ride.roll) ? 22 : slow, dt); // up on two wheels, letting go lets go at once
  let yaw = 0, pull = 0;
  if (spill.on || slide.on || fly.on || ride.aboard || ride.walk) { ride.roll = ride.aboard || ride.walk || fly.on ? 0 : ride.roll; }
  else if (afoot) { ride.heading += turn * 2.5 * dt; const want = down ? 0 : (go > 0 ? brake ? 5.6 : touch ? 3.8 : 3.1 : go < 0 ? -1.5 : 0) * (1 + .4 * pep) * (paved(ride.x, ride.z) ? 1 : .85); ride.speed = ease(ride.speed, want, 7, dt); ride.foot.far += ride.speed * dt; ride.foot.pace = ride.speed; ride.roll = drive.side = 0; }
  else if (ride.cart && (Math.abs(tip.angle) > .1 || tip.over)) { // on two wheels: it is all balance now
    const top = 12.5 + 5 * pep; ride.speed = Math.max(-3, Math.min(Math.max(top, ride.speed - 6 * dt), ride.speed + (ride.lean * (4 + 4 * pep) - ride.speed * .25) * dt)); yaw = tip.turn(ride.roll * 1.25 * Math.sign(ride.speed), ride.speed); pull = yaw * ride.speed; ride.heading += yaw * dt; drive.side *= Math.exp(-5 * dt); drive.spin = yaw; drive.slip = .5;
  } else if (ride.cart) { pull = drive.cart(ride, down ? 0 : ride.lean * (go ? 1 : .3), ride.roll, brake && !down, pep, mu, thrown, t, dt); yaw = drive.spin; }
  else { const what = drive.board(ride, down ? 0 : go, mu, pep, t, dt); yaw = drive.spin; if (what === 'push') radio.say('Pushback.', 1.6, 'It is asking nicely.'); if (what === 'dive') { flattened++; tally(); radio.say('Nosedive.', 2, 'It did ask.'); sound.crunch(); knock(-Math.sin(ride.heading) * 7, 2.2, -Math.cos(ride.heading) * 7); } }
  if (ride.cart && !ride.aboard && !ride.walk) {
    if (!apart0 && Math.abs(drive.side) > 2.4 && gripped > .9 && mu < .8) tip.shove(Math.sign(drive.side) * Math.min(1.5, .22 * Math.abs(drive.side))); gripped = mu; // sideways onto the grass: it trips
    const what = tip.update(pull / Math.max(1, Math.abs(ride.speed)) * (Math.sign(ride.speed) || 1), ride.speed, tipsy, t, dt); if (tip.over) { ride.speed *= Math.exp(-2.6 * dt); blackOut('PARKING A GOLF CART ON ITS SIDE'); } // slides to a stop on its side while you go out
    if (what === 'over') { spills++; shake += 14; safe = t + 6; sipping = ride.beer = -1; ride.sip = 0; sound.crunch(); tally(); karen.heat++; } else if (what) { shake += 8; tally(); }
   
  }
  const drunk = (1 + 6 * tipsy) * (.05 * Math.sin(t * .83) + .035 * Math.sin(t * 1.9 + 1)); // you have had a few
  if (!ride.walk && !ride.aboard && !fly.on && !slide.on && !spill.on) ride.heading += drunk * Math.min(1, Math.abs(ride.speed) / 3) * dt;
  const wide = ride.cart ? 1.1 : ride.foot ? .32 : .6, nx = ride.x + (thrown.x - Math.sin(ride.heading) * ride.speed - Math.cos(ride.heading) * drive.side) * dt, nz = ride.z + (thrown.z - Math.cos(ride.heading) * ride.speed + Math.sin(ride.heading) * drive.side) * dt; thrown.x *= Math.exp(-3 * dt); thrown.z *= Math.exp(-3 * dt);
  const px = ride.x, pz = ride.z, high = ride.y > .6 && !fly.on;
  const wall = (x, z, r) => high ? roof(x, z) > ride.y + 1.1 : ride.wash ? Math.abs(x) > 700 || z > edge(x) + 120 || z < edge(x) + 2 && blocked(x, Math.min(z, edge(x) - 1), r) : blocked(x, z, r); // on a roof, in the river, or the usual
  if (fly.on) airborne(go, steer || tilt(), brake, on, t, dt); else if (slide.on) sliding(go, steer || tilt(), dt); else if (spill.on) tumble(dt);
  else if (ride.aboard) { const k = ride.aboard, s = Math.sin(k.heading), c = Math.cos(k.heading); ride.heading = k.heading + Math.PI; ride.x = k.x - .27 * c + 1.15 * s; ride.z = k.z + .27 * s + 1.15 * c; if (k.crash) hopOff(); }
  else if (ride.walk) { const how = karen.walk(steer || tilt(), tipsy, t, dt); Object.assign(ride.walk, { far: karen.walked, moving: karen.time > 1.6 }); ride.x = karen.start - karen.walked; ride.z = 36 + karen.off; if (how && blink < 0 && out < 0) testOver(how); }
  else if (hop) { ride.x += hop.vx * dt; ride.z += hop.vz * dt; ride.heading = hop.heading; ride.speed = hop.speed; drive.spin = 0; }
  else if (!wall(nx, nz, wide)) { ride.x = nx; ride.z = nz; }
  else { // scrape along a wall, or stop dead against it
    if (ride.foot) { if (!wall(nx, ride.z, wide)) ride.x = nx; else if (!wall(ride.x, nz, wide)) ride.z = nz; } else bounce(nx, nz, wide, wall, t);
  }
  // Up and down: roofs, the riverbed, and falling off things.
  if (ride.wash && ride.z < edge(ride.x) + 1) { ride.wash = false; makeRoom(); radio.say('Back on the field.', 2.5); }
  const floor = high ? roof(ride.x, ride.z) : ride.wash ? height(ride.x, ride.z) : 0;
  if (high && ride.cart && !hop && !fall.on && !tip.over && out < 0 && ride.y > 2.5 && floor < .5 && dt > 0 && (hop = leap(ride.x, ride.y, ride.z, (ride.x - px) / dt, (ride.z - pz) / dt))) { hop.heading = ride.heading; hop.speed = ride.speed; } // roof to roof, with a run at it
  if (high && ride.cart && !hop && !fall.on && out < 0 && ride.y > 2.5 && floor < .5) { fall.begin(rider.group, ride.heading, ride.speed); rider.loose(true); sipping = ride.beer = -1; queued = ''; radio.say(pick(['Uh oh.', 'Oh no no no.', 'Pete makes this look easy.']), 1.2); }
  if (fall.on) { ride.y = 1; ride.vy = ride.speed = 0; thrown.x = thrown.z = 0; }
  else if (fly.on || slide.on || spill.on) { /* it has its own ideas about up and down */ }
  else if (hop) { hop.t += dt; ride.y = hop.y + hop.up * hop.t - 4.9 * hop.t * hop.t; if (hop.t >= hop.T) { ride.y = roof(ride.x, ride.z) || hop.to; ride.vy = 0; if (hop.gap > 1) { shake += 5; roofs++; radio.say(pick(['Still up there.', 'Roof to roof.', 'Nobody saw that.', 'That one had an airplane in it.']), 1.6, roofs > 1 ? `${roofs} roofs so far.` : ''); } drive.jolt(-1.2); hop = null; } }
  else if (ride.y > floor + .35 && high) { ride.vy -= 9.8 * dt; ride.y += ride.vy * dt; if (ride.y <= floor) { ride.y = floor; } if (ride.y < .6) { ride.y = 0; ride.vy = 0; shake += 14; ride.speed *= .5; makeRoom(); for (let i = 0; i < 3; i++) sound.crunch(); cans.blast(ride.x, ride.z, 0, 0, 40); radio.say(pick(['Stuck the landing.', 'That was the only way down.']), 2.5); safe = t + 3; } }
  else { ride.y = floor; ride.vy = 0; }
  const flying = ride.y > .6 && !fly.on, apart = flying || ride.wash || !!ride.aboard || !!ride.walk || fly.on || slide.on || spill.on;
  const hit = cans.update(ride.x, ride.z, ride.heading, ride.cart || apart ? 0 : ride.speed, dt); if (ride.foot) hit.crunched &&= Math.random() < .5 ? 1 : 0;
  if (ride.cart && !apart && Math.abs(ride.speed) > .5) { const s = Math.sign(ride.speed); hit.crunched = cans.plow(ride.x, ride.z, -Math.sin(ride.heading) * s, -Math.cos(ride.heading) * s, Math.abs(ride.speed), 0); }
  if (hit.crunched) { crunched += hit.crunched; tally(); shake += (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 3) * (ride.cart ? .3 : 1); if (!ride.cart) ride.speed *= .97; sound.crunch(); }
  if (!apart && ride.cart) wheels(t, dt); smoulder(dt);
  const news = carts.update({ x: ride.x, z: ride.z, speed: ride.speed, vx: -Math.sin(ride.heading) * ride.speed, vz: -Math.cos(ride.heading) * ride.speed, cart: ride.cart, solid: ride.cart && !apart, trip, aboard: ride.aboard, truck, safe: !moved || down > 0 || t < safe || apart || out >= 0 }, t, dt, (x, z, fx, fz, speed, d) => { if (cans.plow(x, z, fx, fz, speed, d) && d < 9 && Math.random() < .25) sound.crunch(); });
  pickup(dt, apart); mowing(dt, apart); happenings(t, dt, px, pz, apart, turn);
  if (news.rude) radio.say(pick(['Hey, watch it!', 'Learn to drive!', 'Nice driving!', 'I am walking here!']), 1.4);
  if (news.drag) ride.speed *= Math.exp(-3.5 * dt);
  if (news.wreck) { sparks(news.hit.x, news.hit.z, 18); cans.burst(news.hit.x, news.hit.z, news.fire ? 16 : 9); cans.blast(news.hit.x, news.hit.z, 0, 0, 24); shake += Math.min(14, news.force); radio.say(pick(news.fire ? ['It is on FIRE!', 'My cart!', 'THE BEER!'] : ['The beer!', 'Man down!', 'Oh no.', 'Not again!']), 2); }
  if (news.dodged) { dodged += news.dodged; tally(); }
  if (news.hit && ride.cart) { const k = news.hit, v = 2 + .5 * k.speed; thrown.x = -Math.sin(k.heading) * v; thrown.z = -Math.cos(k.heading) * v; ride.speed *= .35; drive.side *= .5; drive.jolt(1.2); shake += 9; safe = t + 2; bumps++; tip.shove((thrown.x * Math.cos(ride.heading) - thrown.z * Math.sin(ride.heading) > 0 ? -1 : 1) * 1.5); tally(); sound.crunch(); }
  else if (news.hit) { // off you go
    const k = news.hit, fx = -Math.sin(k.heading), fz = -Math.cos(k.heading), v = 3 + k.speed; flattened++; tally(); sound.crunch(); knock(fx * v, 2.6, fz * v, fx * Math.cos(ride.heading) - fz * Math.sin(ride.heading) > 0 ? -1 : 1);
  }
  const flatOut = down ? THREE.MathUtils.smoothstep(3 - down, 0, .35) * THREE.MathUtils.smoothstep(down, 0, .9) * (calm.matches ? .25 : 1) : 0;
  shake += (-90 * wobble - 9 * shake) * dt; wobble = Math.max(-1, Math.min(1, wobble + shake * dt)); ride.jolt = wobble; // a damped spring
  airport.update(ride.x, ride.z);
  for (const k of trees) { const close = !LITE && Math.hypot(k.x - ride.x, k.z - ride.z) < 14; k.near.visible = close; k.far.visible = !close; }
  const lean = ride.cart ? tip.angle : 0, { across, up: lift } = place(lean);
  if (!fall.on && !spill.on && !slide.on && !fly.on) { const s = ride.cart && !ride.aboard && !ride.walk ? drive : NONE; rider.ride(s, !!brake && ride.cart); rider.group.position.set(ride.x + across * Math.cos(ride.heading), .16 * flatOut + lift + s.heave + ride.y + (ride.aboard ? .02 : 0), ride.z - across * Math.sin(ride.heading)); rider.group.rotation.set(s.pitch, ride.heading, fell * 1.32 * flatOut + lean + s.sway, 'YXZ'); }
  { // the slope of whatever you are on
    const h = flying ? (a, b) => roof(a, b) || ride.y /* past the edge there is nothing to lean on */ : ride.wash ? height : null, e = .7, x = ride.x, z = ride.z; slope.set(0, 1, 0); if (h && !hop && !(flying && ride.vy)) slope.set((h(x - e, z) - h(x + e, z)) / (2 * e), 1, (h(x, z - e) - h(x, z + e)) / (2 * e)).normalize(); steep.lerp(slope, Math.min(1, 7 * dt)).normalize();
    if (steep.y < .9999 && !fall.on && !spill.on && !slide.on && !fly.on) rider.group.quaternion.premultiply(tiltQ.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, steep));
  }
  if (fall.on) {
    if (fall.step(rider.group, dt)) { wet = 1; for (let i = 0; i < 4; i++) sound.crunch(); carts.splash(camera.position.x, camera.position.z, 9); cans.burst(camera.position.x, camera.position.z, 14); cans.blast(camera.position.x, camera.position.z, 0, 0, 40); radio.say(pick(['Ow.', 'Found the ground.', 'Nailed it.']), 1.5); }
    if (fall.hit > 1.3 && out < 0) { nap = 7; blackOut('FLYING A GOLF CART WITHOUT A LICENSE'); }
  } else if (!spill.on && !slide.on && !fly.on) { ride.chase = chasing(); ride.glance = look.yaw; camera.position.copy(rider.update(ride, t, dt)).applyMatrix4(rider.group.matrixWorld); }
  if (fall.on) { fall.eye(camera, calm.matches); ride.x = camera.position.x; ride.z = camera.position.z; } if (!fly.on && !slide.on && !spill.on) eyeAt.copy(camera.position); else eyeAt.set(ride.x, ride.y + 1, ride.z);
  // Shadows follow you, in whole steps so their edges do not crawl.
  light.target.position.set(Math.round(ride.x / 4) * 4, 3, Math.round(ride.z / 4) * 4); light.position.copy(light.target.position).addScaledVector(sun, 200);
  const fixed = watch(t, dt, flatOut, lean); if (!fall.on && !fixed) camera.rotation.set(look.pitch - .06 * ride.lean + tipsy * sway * .05 * Math.sin(t * .61) + .3 * flatOut, look.yaw + tipsy * sway * .06 * Math.sin(t * .47), .16 * ride.roll + sway * (.025 + .13 * tipsy) * Math.sin(t * .7) + .22 * trip * sway * Math.sin(t * .5) + .06 * wobble * (ride.cart ? .4 : 1) - (calm.matches ? .9 : .4) * lean +  .0025 * pep * sway * Math.sin(t * 47), 'YXZ');
  if (!fall.on && !fixed) camera.quaternion.premultiply(rider.group.quaternion);
  reach.update(); hints.update(ride.cart, down > 0 || out >= 0 || !!ride.walk || !!ride.aboard || fall.on || fly.on || slide.on || spill.on || !!ride.foot || !!jobs.job || chasing(), dt);
  chores(t, dt, apart); party.update(real, t); minimap.update(real); pitts.update(t + 8, dt);
  see(t); if (snapping) { snapping = false; report.snap(canvas); }
});
