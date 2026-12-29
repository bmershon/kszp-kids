// You, from the chest down, on a one-wheeled board. Metres: x right, y up, nose toward -z.
// You stand sideways, left foot forward, so your toes point to +x and your head is turned along -z.
import * as THREE from 'three';
import { canGeometry } from './cans.js';
import { Merge } from './carts.js';
import { LITE, physical as material } from './quality.js';
import { head as headOn } from './shapes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TIRE = .145, DECK = .192, STANCE = .235;
const THIGH = .455, SHIN = .435, HOLD = .75; // HOLD: how far your right hand turns to take a can
const noise = (() => { // smooth 2D value noise, the same every time
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, k = t => t * t * (3 - 2 * t);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = k(x - i), b = k(y - j); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
})();

function texture(size, repeat, color, pixel) { // pixel(x, y) gives [r, g, b], or one number for a bump map
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), im = g.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const p = pixel(x, y), a = Array.isArray(p) ? p : [p, p, p];
    im.data[i] = a[0]; im.data[i + 1] = a[1]; im.data[i + 2] = a[2]; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grit = () => Math.random();

/** A skin of rings: rows x (n + 1) points, open at both ends, with matching normals where it closes. */
function skin(rows, n, material) {
  const g = new THREE.BufferGeometry(), count = rows * (n + 1), uv = new Float32Array(count * 2), index = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  for (let i = 0, k = 0; i < rows; i++) for (let j = 0; j <= n; j++, k++) {
    uv[2 * k] = j / n; uv[2 * k + 1] = i / (rows - 1);
    if (i && j) index.push(k, k - n - 2, k - 1, k, k - n - 1, k - n - 2);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index);
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.finish = () => {
    const p = g.attributes.position.array, N = g.attributes.normal, q = N.array; q.fill(0);
    for (let t = 0; t < index.length; t += 3) { // same sums as computeVertexNormals, without the objects: this runs every frame
      const a = 3 * index[t], b = 3 * index[t + 1], c = 3 * index[t + 2], ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; q[a] += x; q[a + 1] += y; q[a + 2] += z; q[b] += x; q[b + 1] += y; q[b + 2] += z; q[c] += x; q[c + 1] += y; q[c + 2] += z;
    }
    for (let i = 0; i < q.length; i += 3) { const l = Math.sqrt(q[i] * q[i] + q[i + 1] * q[i + 1] + q[i + 2] * q[i + 2]) || 1; q[i] /= l; q[i + 1] /= l; q[i + 2] /= l; }
    for (let i = 0; i < rows; i++) {
      const a = i * (n + 1), b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1;
      N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l);
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = N.needsUpdate = true;
  };
  return m;
}
/** Fill a skin once from at(v, angle) -> [x, y, z, shade]. */
function shape(rows, n, material, at) {
  const m = skin(rows, n, material), P = m.geometry.attributes.position, C = m.geometry.attributes.color;
  for (let i = 0, k = 0; i < rows; i++) for (let j = 0; j <= n; j++, k++) { const [x, y, z, s = 1] = at(i / (rows - 1), (j % n) / n * 2 * Math.PI); P.setXYZ(k, x, y, z); C.setXYZ(k, s, s, s); }
  m.finish(); return m;
}
const lerp = (table, t) => { // table of [t, ...values], eased between rows
  let i = 1; while (i < table.length - 1 && t > table[i][0]) i++;
  const a = table[i - 1], b = table[i], f = THREE.MathUtils.smoothstep(t, a[0], b[0]); return a.slice(1).map((v, k) => v + (b[k + 1] - v) * f);
};

export function makeRider(envMap, canMaterial, cart) {
  const physical = o => material({ envMap, envMapIntensity: .8, side: THREE.DoubleSide, ...o });
  const group = new THREE.Group(), board = new THREE.Group(); group.add(board, cart.group); board.position.y = TIRE; // tilts about the axle
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  // --- the board ---
  const gritBump = texture(256, [5, 5], false, () => 90 + 165 * grit() ** 2);
  const alloy = physical({ color: '#8d9296', metalness: 1, roughness: .38, bumpMap: texture(128, [2, 2], false, (x, y) => 120 + 30 * grit()), bumpScale: .15 });
  const plastic = physical({ color: '#17181a', roughness: .55 }), pad = physical({ color: '#ffffff', roughness: .95, bumpMap: gritBump, bumpScale: 1.4, envMapIntensity: .45,
    map: texture(512, [5, 5], true, (x, y) => { const v = 26 + 26 * grit() + (grit() > .985 ? 70 : 0); return [v, v, v * 1.03]; }) });
  const rubber = physical({ color: '#1b1a19', roughness: .82, bumpMap: texture(256, [14, 2], false, () => 130 + 60 * grit()), bumpScale: .4 });

  const wheel = new THREE.Group(); board.add(wheel);
  const half = .082, profile = [];
  for (let i = 0; i <= 28; i++) { const a = -1 + i / 14, groove = [.0, .42, -.42].some(g => Math.abs(a - g) < .04) ? .005 : 0; profile.push(new THREE.Vector2(TIRE - .034 * Math.abs(a) ** 3.2 - groove, a * half)); }
  profile.unshift(new THREE.Vector2(.078, -half * .86)); profile.push(new THREE.Vector2(.078, half * .86));
  add(wheel, new THREE.LatheGeometry(profile, 72).rotateZ(Math.PI / 2), rubber);
  add(wheel, new THREE.CylinderGeometry(.08, .08, half * 1.66, 48).rotateZ(Math.PI / 2), alloy);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(wheel, new THREE.CylinderGeometry(.006, .006, .006, 6).rotateZ(Math.PI / 2), plastic, s * half * .85, .055 * Math.cos(i * Math.PI / 3), .055 * Math.sin(i * Math.PI / 3));

  const slab = (points, width, bevel) => { // outline in [z, y], as wide as this across x
    const s = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
    return new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4 }).translate(0, 0, bevel - width / 2).rotateY(-Math.PI / 2);
  };
  for (const s of [-1, 1]) {
    add(board, slab([[-.345, .0], [-.345, .03], [-.16, .024], [.16, .024], [.345, .03], [.345, .0], [.16, -.022], [-.16, -.022]], .014, .003), alloy, s * .113);
    for (const z of [-.3, -.19, 0, .19, .3]) add(board, new THREE.CylinderGeometry(.007, .007, .005, 12).rotateZ(Math.PI / 2), plastic, s * .122, .008, z);
  }
  const lamp = (color, k) => physical({ color: '#ffffff', emissive: color, emissiveIntensity: k, roughness: .3 });
  for (const s of [-1, 1]) { // front, then back
    add(board, slab([[s * .158, -.025], [s * .158, .03], [s * .345, .034], [s * .345, -.012]], .208, .004), plastic);
    add(board, slab([[s * .16, .036], [s * .16, .042], [s * .342, .047], [s * .342, .041]], .226, .003), pad);
    add(board, slab([[s * .345, -.012], [s * .345, .042], [s * .368, .036], [s * .384, .016], [s * .372, -.008]], .236, .006), plastic);
    add(board, slab([[s * .388, .012], [s * .388, .02], [s * .3915, .018], [s * .3915, .014]], .15, .001), lamp(s < 0 ? '#fff0d0' : '#ff2010', s < 0 ? 5 : 3));
  }

  // --- shoes: canvas high-tops, fixed to the board ---
  const weave = texture(256, [22, 22], false, (x, y) => 128 + 70 * Math.sin(x * Math.PI / 4) * Math.sin(y * Math.PI / 4) + 30 * grit());
  const cloth = physical({ color: '#7d1a1c', roughness: .92, bumpMap: weave, bumpScale: .5, vertexColors: true, sheen: .4, sheenRoughness: .7, sheenColor: '#c06a60' });
  const whiteRubber = physical({ color: '#cfc8b8', roughness: .58, clearcoat: .15, clearcoatRoughness: .5, vertexColors: true }), lace = physical({ color: '#ddd8cc', roughness: .9 });
  const width = [[0, .012], [.06, .031], [.25, .035], [.5, .036], [.74, .049], [.9, .041], [.97, .024], [1, .004]], LONG = .292;
  const top = [[0, .06], [.1, .098], [.3, .102], [.45, .086], [.62, .062], [.78, .05], [.92, .04], [1, .018]];
  const shoes = [-1, 1].map(s => {
    const shoe = new THREE.Group(); shoe.position.set(-.006, DECK - TIRE + .002, s * STANCE); shoe.rotation.y = s < 0 ? .22 : -.1; board.add(shoe);
    const bend = u => -s * .012 * Math.sin(Math.PI * Math.max(0, u - .2) / .8); // big toes point at each other
    const X = u => (u - .36) * LONG;
    shoe.add(shape(48, 40, cloth, (u, a) => {
      const [w] = lerp(width, u), [h] = lerp(top, u), c = Math.cos(a), y = Math.sin(a), k = y < 0 ? .3 : 1;
      const crease = .0022 * Math.sin(u * 95) * Math.max(0, 1 - Math.abs(u - .66) / .1) * Math.max(0, y);
      return [X(u), .024 + (h - .024) * Math.max(0, y) ** .85 * k + crease, bend(u) + w * Math.sign(c) * Math.abs(c) ** .75, .72 + .28 * noise(u * 14, a * 3) - 30 * Math.max(0, -crease)];
    }));
    shoe.add(shape(48, 40, whiteRubber, (u, a) => { // sole and its rounded edge
      const [w] = lerp(width, u), c = Math.cos(a), y = Math.sin(a), e = .0055;
      return [X(u) + (u - .5) * .012, .015 + .0145 * Math.sign(y) * Math.abs(y) ** .4, bend(u) + (w + e) * Math.sign(c) * Math.abs(c) ** .3, .7 + .3 * noise(u * 30, a * 5)];
    }));
    shoe.add(shape(16, 40, whiteRubber, (v, a) => { // toe cap
      const u = .845 + .155 * v, [w] = lerp(width, u), [h] = lerp(top, u), c = Math.cos(a), y = Math.max(0, Math.sin(a));
      return [X(u) + .002, .024 + (h - .0215) * y ** .85, bend(u) + (w + .0025) * Math.sign(c) * Math.abs(c) ** .75, .72 + .28 * noise(u * 40, a * 4)];
    }));
    shoe.add(shape(20, 36, cloth, (v, a) => { // the high part, up under the cuff
      const r = .043 - .004 * v; return [X(.21) + .012 * v + r * 1.18 * Math.cos(a), .055 + .115 * v, r * Math.sin(a) * .86, .75 + .25 * noise(v * 6, a * 4)];
    }));
    const string = points => add(shoe, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, .0028, 7), lace);
    const at = (u, z, up = .0035) => V(X(u), lerp(top, u)[0] * (1 - .16 * (Math.abs(z) / .02) ** 2) + up, bend(u) + z);
    for (let i = 0; i < 6; i++) { const u = .72 - i * .052; for (const d of [-1, 1]) string([at(u, -.021 * d, .001), at(u - .02, 0, .004 + .002 * (d > 0)), at(u - .045, .021 * d, .001)]); }
    for (const d of [-1, 1]) { // the bow
      string([at(.41, 0, .006), at(.45, .024 * d, .014), at(.5, .042 * d, -.002), at(.47, .026 * d, .006), at(.41, 0, .007)]);
      string([at(.41, 0, .006), at(.5, .014 * d, .01), at(.6, .034 * d, -.004)]);
    }
    return shoe;
  });

  // --- jeans: two skins posed every frame from hip, knee and ankle ---
  const twill = (x, y) => Math.sin((x + y) * Math.PI / 4);
  const denim = physical({ roughness: .94, vertexColors: true, sheen: .25, sheenRoughness: .8, sheenColor: '#8fa3c4', envMapIntensity: .7,
    map: texture(512, [3, 7], true, (x, y) => { const v = .8 + .13 * twill(x, y) + .22 * (grit() - .5) + .1 * (noise(x * .5, y / 40) - .5); return [62 * v, 82 * v, 118 * v]; }),
    bumpMap: texture(512, [3, 7], false, (x, y) => 128 + 60 * twill(x, y) + 50 * grit()), bumpScale: .6 });
  const thread = physical({ color: '#a8703a', roughness: .8 });
  const ROWS = LITE ? 48 : 84, AROUND = LITE ? 24 : 40, legs = [-1, 1].map(s => {
    const m = skin(ROWS, AROUND, denim), seam = [-1, 1].map(() => { const t = skin(ROWS, 5, thread); group.add(t); return t; }); group.add(m); return { s, m, seam };
  });
  const radius = [[0, .098], [.2, .09], [.42, .07], [.5, .068], [.6, .066], [.8, .061], [1, .066]];
  const P = V(), T = V(), A = V(), B = V(), Q = V(), d = V();
  const front = V(1, 0, 0), pedals = shoes.map(s => { const c = s.clone(); cart.group.add(c); return c; });
  const wrinkles = s => { // everything about the cloth that does not depend on the pose, worked out once
    const n = ROWS * (AROUND + 1), rest = new Float32Array(n), bunch = new Float32Array(n), worn = new Float32Array(n), size = new Float32Array(n), cos = [], sin = [];
    for (let j = 0; j <= AROUND; j++) { const a = (j % AROUND) / AROUND * 2 * Math.PI; cos.push(Math.cos(a)); sin.push(Math.sin(a)); }
    for (let i = 0, k = 0; i < ROWS; i++) {
      const v = i / (ROWS - 1), [r] = lerp(radius, v), nearKnee = Math.exp(-(((v - .5) / .09) ** 2)), nearHem = THREE.MathUtils.smoothstep(v, .74, .95), nearHip = 1 - THREE.MathUtils.smoothstep(v, .02, .24);
      for (let j = 0; j <= AROUND; j++, k++) {
        const c = cos[j], q = sin[j], wob = noise(c * 1.7 + 9 * s + 20, q * 1.7 + v * 5 + 20) - .5;
        const ridge = (f, slope, o) => { const w = Math.sin(v * f + slope * q + 5 * wob + o); return Math.sign(w) * Math.abs(w) ** .8; };
        bunch[k] = .0065 * nearKnee * (.35 + .65 * Math.max(0, -c)) * ridge(120, 1.6, 0); // behind the knee, more as it bends
        rest[k] = .0055 * nearHem * ridge(92, 1.3 * s, 1) + .005 * nearHip * ridge(60, 2.6, 2) + .0028 * ridge(31, 2.2, s) + .012 * wob;
        size[k] = r + (v > .975 ? .0022 : 0) + .008 * nearKnee * Math.max(0, c); worn[k] = .5 * Math.max(0, c) ** 2 * (Math.exp(-(((v - .25) / .16) ** 2)) + .8 * nearKnee);
      }
    }
    return { rest, bunch, worn, size, cos, sin };
  };
  for (const leg of legs) leg.cloth = wrinkles(leg.s);
  function poseLeg({ m, seam, cloth: { rest, bunch, worn, size, cos, sin } }, hip, knee, ankle) {
    const pos = m.geometry.attributes.position.array, col = m.geometry.attributes.color.array;
    const bend = Math.PI - d.copy(hip).sub(knee).angleTo(Q.copy(ankle).sub(knee)), e = .1; // knee turns over this much of the length
    for (let i = 0, k = 0; i < ROWS; i++) {
      const v = i / (ROWS - 1), t = v * 2 - 1; // -1 hip, 0 knee, 1 hem
      const soft = (Math.sqrt(t * t + e * e) - e) / (Math.sqrt(1 + e * e) - e), dt = t / Math.sqrt(t * t + e * e), h = (soft - t) / 2, l = (soft + t) / 2, cuff = .82 + (v > .97 ? .15 : 0);
      P.copy(knee).multiplyScalar(1 - h - l).addScaledVector(hip, h).addScaledVector(ankle, l);
      T.copy(ankle).sub(knee).multiplyScalar((dt + 1) / 2).addScaledVector(d.copy(knee).sub(hip), (1 - dt) / 2).normalize();
      A.copy(front).addScaledVector(T, -front.dot(T)).normalize(); B.crossVectors(T, A); // A is the front of the leg
      for (let j = 0; j <= AROUND; j++, k++) {
        const fold = rest[k] + bend * bunch[k], R = size[k] + fold, c = R * cos[j] * 1.06, q = R * sin[j], o = 3 * k;
        pos[o] = P.x + A.x * c + B.x * q; pos[o + 1] = P.y + A.y * c + B.y * q; pos[o + 2] = P.z + A.z * c + B.z * q;
        const shade = Math.max(.3, cuff + 42 * fold + worn[k]); col[o] = col[o + 1] = shade; col[o + 2] = shade * (1 - .06 * worn[k]);
      }
      seam.forEach((t, side) => { // a stitched ridge down each side
        const o = 3 * (i * (AROUND + 1) + Math.round((side ? .275 : .75) * AROUND)), tp = t.geometry.attributes.position.array;
        for (let j = 0; j <= 5; j++) { const a = j / 5 * 2 * Math.PI, w = (i * 7 % 3 ? .0013 : .0008), n = 3 * (i * 6 + j); tp[n] = pos[o] + w * Math.cos(a); tp[n + 1] = pos[o + 1]; tp[n + 2] = pos[o + 2] + w * Math.sin(a); }
      });
    }
    m.finish(); seam.forEach(t => t.finish());
  }

  // --- hips and the front of a jacket, for looking straight down ---
  const body = new THREE.Group(); group.add(body);
  const seat = [[0, .02, .02], [.12, .105, .1], [.5, .12, .165], [1, .115, .16]];
  body.add(shape(16, 40, denim, (v, a) => { const [x, z] = lerp(seat, v); return [x * Math.cos(a), -.1 + .2 * v, z * Math.sin(a), .75]; }));
  const plaid = physical({ roughness: .95, vertexColors: true, bumpMap: weave, bumpScale: .5, map: texture(256, [5, 3], true, (x, y) => {
    const a = x % 128 < 60, b = y % 128 < 60, l = x % 128 === 94 || y % 128 === 94, v = .85 + .3 * grit(); return (l ? [190, 170, 120] : a && b ? [18, 22, 20] : a || b ? [70, 16, 18] : [138, 24, 26]).map(k => k * v); }) });
  const belly = [[0, .112, .15], [.5, .11, .15], [.85, .085, .12], [1, .002, .002]];
  const shirt = shape(30, 48, plaid, (v, a) => { const [x, z] = lerp(belly, v), f = .006 * Math.sin(a * 7 + 6 * noise(v * 4, a)) * (1 - v); return [(x + f) * Math.cos(a), .02 + .2 * v, (z + f) * Math.sin(a), .8 + 25 * f]; });
  { const p = shirt.geometry.attributes.position, u = shirt.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) * 1.3 + .5, (p.getX(i) + p.getY(i)) * 2.2); }
  body.add(shirt);

  // --- your front arm, and the can you are still working on ---
  const arm = skin(44, 24, plaid), arm2 = skin(44, 24, plaid), hand2 = new THREE.Group(), hand = new THREE.Group(), flesh = physical({ color: '#c98d6c', roughness: .62, sheen: .3, sheenColor: '#ff9070', bumpMap: gritBump, bumpScale: .12 }); group.add(arm, arm2, hand, hand2);
  const beer = add(hand, canGeometry(0), canMaterial); beer.rotation.y = 1.2;
  // In the cart that hand holds a tin of zins instead: same grip, a lid that flips, and a pouch that goes where they go.
  const tin = new THREE.Group(), lid = new THREE.Group(); hand.add(tin); tin.position.y = .03; { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f4f6f7'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1aa39a'; g.beginPath(); g.arc(128, 128, 122, .25, 2.9); g.fill(); g.fillStyle = '#14202a'; g.textAlign = 'center'; g.font = '900 78px Arial, sans-serif'; g.fillText('ZINS', 128, 122); g.fillStyle = '#fff'; g.font = '700 26px Arial, sans-serif'; g.fillText('COOL TAILWIND', 128, 172); g.fillText('6 MG', 128, 206);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const white = physical({ color: '#eceff0', roughness: .35, clearcoat: .4 }), face = physical({ map: t, roughness: .35, clearcoat: .4 });
    add(tin, new THREE.CylinderGeometry(.034, .034, .014, 40, 1, true), white); add(tin, new THREE.CircleGeometry(.034, 40).rotateX(-Math.PI / 2), white, 0, -.006, 0); for (let i = 0; i < 9; i++) add(tin, new THREE.CapsuleGeometry(.004, .012, 4, 8).rotateZ(Math.PI / 2), white, .021 * Math.cos(i * .7), 0, .021 * Math.sin(i * .7)).rotation.y = -i * .7;
    lid.position.set(0, .008, -.034); tin.add(lid); add(lid, new THREE.CylinderGeometry(.0345, .0345, .008, 40, 1, true), white, 0, .003, .034); add(lid, new THREE.CircleGeometry(.0345, 40).rotateX(-Math.PI / 2), face, 0, .007, .034); }
  const pouch = add(group, new THREE.CapsuleGeometry(.0055, .014, 6, 12).rotateZ(Math.PI / 2), physical({ color: '#ffffff', roughness: .7 })), grip = new THREE.Group(); group.add(grip);
  const palm = add(hand, new THREE.SphereGeometry(.045, 20, 14), flesh, .002, -.006, .045); palm.scale.set(.72, .88, .36);
  for (let i = 0; i < 4; i++) { // fingers round the far side, thumb round the near one
    const y = .03 - .0215 * i, r = .0098 - .0006 * i, pts = []; for (let k = 0; k <= 8; k++) { const a = Math.PI / 2 + .55 + k / 8 * (2.35 - .12 * i), q = .041 + .003 * Math.sin(k * 1.6); pts.push(V(q * Math.cos(a), y - .004 * k / 8, q * Math.sin(a))); }
    add(hand, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 10), flesh); add(hand, new THREE.SphereGeometry(r, 12, 10), flesh, pts[8].x, pts[8].y, pts[8].z);
  }
  { const pts = []; for (let k = 0; k <= 6; k++) { const a = Math.PI / 2 - .3 - k / 6 * 1.35; pts.push(V(.043 * Math.cos(a), .0 + .036 * k / 6, .043 * Math.sin(a))); } add(hand, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .0098, 10), flesh); add(hand, new THREE.SphereGeometry(.0098, 12, 10), flesh, pts[6].x, pts[6].y, pts[6].z); }
  { // the other hand has one thing to say; you see the palm side, everyone else gets the back.
    // Points are written for a left hand and mirrored: it is your right, so the thumb is on the right.
    const bone = (points, r) => { points = points.map(([x, y, z]) => [-x, y, z]); add(hand2, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p))), 20, r, 12), flesh); for (const p of [points[0], points.at(-1)]) add(hand2, new THREE.SphereGeometry(r, 14, 10), flesh, ...p); };
    add(hand2, new THREE.SphereGeometry(.045, 22, 16), flesh, 0, -.005, 0).scale.set(.98, 1.08, .42);
    for (const [x, y, r] of [[-.032, .036, .0098], [.013, .041, .0104], [.033, .034, .0088]]) bone([[x, y - .006, -.004], [x, y + .018, .004], [x, y + .017, .024], [x, y - .004, .033], [x, y - .02, .024]], r);
    bone([[-.01, .034, -.004], [-.0105, .07, -.003], [-.011, .098, -.004], [-.011, .122, -.002]], .0106); // that one
    bone([[-.042, -.02, .008], [-.045, .004, .026], [-.024, .014, .041], [.002, .013, .043]], .0115);
  }
  for (const c of hand.children) if (c !== beer && c !== tin) grip.add(c.clone()); // a hand for the steering wheel
  // Your right hand round the beer from the cup holder: the same hand, mirrored, with a can that is not.
  const hand3 = new THREE.Group(), mirrored = new THREE.Group(), cold = add(hand3, canGeometry(0), canMaterial, 0, -.03, 0); mirrored.scale.x = -1; for (const c of grip.children) mirrored.add(c.clone()); hand3.add(mirrored); group.add(hand3); hand3.visible = false; cold.rotation.y = -.35 - HOLD;
  // Waking up in somebody's orange coveralls.
  let felt = null; const plain = [plaid.map, denim.map];
  function dress(odd) { felt ??= texture(128, [5, 5], true, () => { const v = .8 + .3 * grit(); return [196 * v, 112 * v, 40 * v]; }); plaid.map = odd ? felt : plain[0]; denim.map = odd ? felt : plain[1]; }
  const wrist = V(), elbow = V(), shoulder = V();
  const sleeve = { cos: [], sin: [], fold: [], r: [] }; for (let j = 0; j <= 24; j++) { const a = (j % 24) / 24 * 2 * Math.PI; sleeve.cos.push(Math.cos(a)); sleeve.sin.push(Math.sin(a)); }
  for (let i = 0; i < 44; i++) for (let j = 0; j <= 24; j++) { const v = i / 43, f = .004 * Math.sin(v * 46 + 1.5 * sleeve.sin[j] + 3 * noise(v * 5, 3)) * (v > .92 ? .2 : 1); sleeve.fold.push(f); sleeve.r.push((.062 - .024 * v + f + (v > .93 ? .004 : 0)) * Math.min(1, v * 9)); }
  for (const a of [arm, arm2]) { const col = a.geometry.attributes.color, uv = a.geometry.attributes.uv; for (let i = 0, k = 0; i < 44; i++) for (let j = 0; j <= 24; j++, k++) { const s = .85 + 45 * sleeve.fold[k]; col.setXYZ(k, s, s, s); uv.setXY(k, j / 24 * .5, i / 43 * .9); } }
  function poseArm(arm) {
    const pos = arm.geometry.attributes.position.array;
    for (let i = 0, k = 0; i < 44; i++) {
      const v = i / 43, q = 1 - v; P.set(0, 0, 0).addScaledVector(shoulder, q * q).addScaledVector(elbow, 2 * v * q).addScaledVector(wrist, v * v);
      T.copy(elbow).sub(shoulder).multiplyScalar(q).addScaledVector(d.copy(wrist).sub(elbow), v).normalize(); A.set(0, 1, 0).addScaledVector(T, -T.y).normalize(); B.crossVectors(T, A);
      for (let j = 0; j <= 24; j++, k++) { const x = sleeve.r[k] * sleeve.cos[j], y = sleeve.r[k] * sleeve.sin[j], o = 3 * k; pos[o] = P.x + A.x * x + B.x * y; pos[o + 1] = P.y + A.y * x + B.y * y; pos[o + 2] = P.z + A.z * x + B.z * y; }
    }
    arm.finish();
  }

  // The rest of you is only there to finish your shadow.
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const ghost = (g, x, y, z) => { const m = add(body, g, unseen, x, y, z); m.receiveShadow = false; return m; };
  ghost(new THREE.CapsuleGeometry(.15, .24, 6, 16), 0, .42, 0); ghost(new THREE.SphereGeometry(.11, 16, 12), 0, .81, 0);
  ghost(new THREE.CapsuleGeometry(.045, .5, 4, 10), 0, .35, .3).rotation.x = -.45;

  // --- the rest of you, for the camera behind: a back, shoulders, and a cap ---
  const trunk = skin(LITE ? 14 : 24, 28, plaid), noggin = new THREE.Group(), looks = headOn(new Merge(), { coat: '#8f1d20' }).done(); add(noggin, looks, physical({ vertexColors: true, roughness: .68 })); trunk.visible = noggin.visible = false; group.add(trunk, noggin);
  const build = [[0, .158, .118], [.2, .145, .108], [.5, .178, .122], [.74, .212, .122], [.87, .196, .1], [.95, .095, .07], [1, .055, .055]], neck = V(), hips = V(); let seen = false;
  function poseTrunk(yaw0, yaw1) {
    const p = trunk.geometry.attributes.position.array, col = trunk.geometry.attributes.color.array, rows = LITE ? 14 : 24;
    for (let i = 0, k = 0; i < rows; i++) { const v = i / (rows - 1), [w, d] = lerp(build, v), y = yaw0 + (yaw1 - yaw0) * THREE.MathUtils.smoothstep(v, .05, .8), c = Math.cos(y), s = Math.sin(y); P.lerpVectors(hips, neck, v); P.y += .012 * Math.sin(Math.PI * v);
      for (let j = 0; j <= 28; j++, k++) { const a = (j % 28) / 28 * 2 * Math.PI, f = .006 * Math.sin(v * 21 + 2.4 * Math.sin(a + 1) + 4 * noise(v * 4, Math.sin(a) + 3)) * (1 - v), x = (w + f) * Math.cos(a), z = (d + f) * Math.sin(a), o = 3 * k; p[o] = P.x + x * c - z * s; p[o + 1] = P.y; p[o + 2] = P.z - x * s - z * c; col[o] = col[o + 1] = col[o + 2] = .85 + 30 * f; } }
    trunk.finish();
  }
  /** Shoulders for a chest turned this way: side -1 is the left. */
  const joint = (side, yaw) => shoulder.set(neck.x + side * .185 * Math.cos(yaw), neck.y - .105, neck.z - side * .185 * Math.sin(yaw));
  const bent = (arm, down = .14, wide = 0) => { elbow.copy(shoulder).add(wrist).multiplyScalar(.5); elbow.y -= down; elbow.x += wide; poseArm(arm); };

  // Contact shadow: dark right under the tire, soft under the board.
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (const [r, k] of [[64, .5], [26, .75]]) { const f = g.createRadialGradient(64, 64, 0, 64, 64, r); f.addColorStop(0, `rgba(8,6,10,${k})`); f.addColorStop(1, 'rgba(8,6,10,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(.52, 1.05).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  under.position.y = .003; group.add(under);

  const hip = V(), knee = V(), ankle = V(), pole = V(), axis = V(), eye = V();
  /** Pose for this moment. Returns where your eyes are, in the rider's own space. */
  function update({ speed, lean, roll, jolt = 0, sip = 0, flip = 0, narrow = 1, beer: drinking = -1, cart: driving = false, aboard = null, walk = null, foot = null, chase = false, glance = 0 }, t, dt) {
    seen = chase; trunk.visible = noggin.visible = chase && !walk; if (chase) noggin.rotation.set(0, THREE.MathUtils.clamp(glance, -1.1, 1.1), 0); if (foot) return afoot(foot, { sip, flip, narrow }, t);
    driving ||= !!walk; seated = driving; for (const c of cart.group.children) if (!pedals.includes(c)) c.visible = !aboard && !walk;
    board.visible = beer.visible = under.visible = !driving; cart.group.visible = tin.visible = driving; hand3.visible = driving && drinking >= 0; grip.visible = driving && flip < .01 && !hand3.visible; pouch.visible = false;
    if (walk) return stroll(walk, t);
    if (driving) return drive({ aboard, speed, roll, jolt, sip, flip, narrow, drinking }, t, dt);
    arm.visible = hand.visible = true; front.set(1, 0, 0); body.scale.setScalar(1);
    const fast = Math.min(1, Math.abs(speed) / 8), buzz = .0012 * fast * Math.sin(t * 61);
    wheel.rotation.x -= speed / TIRE * dt;
    board.rotation.set(-.075 * lean + .012 * Math.sin(t * 1.7), 0, .13 * roll + .01 * Math.sin(t * 1.3)); board.position.y = TIRE + buzz + Math.max(0, jolt) * .02; board.rotation.z += jolt * .07;
    const crouch = .035 + .05 * fast + .04 * Math.abs(roll) + .02 * Math.max(0, -lean) + .006 * Math.sin(t * 2.1);
    body.position.set(-.1 - .1 * roll + .012 * Math.sin(t * .9), 1.045 - crouch, .2 - .07 * lean + .01 * Math.sin(t * .7));
    body.rotation.set(-.05 * lean, .22, .14 * roll - .06);
    group.updateMatrixWorld(true);
    legs.forEach((leg, i) => {
      hip.set(0, -.035, leg.s * .088).applyEuler(body.rotation).add(body.position);
      ankle.set(-.026, .1, 0); shoes[i].localToWorld(ankle); group.worldToLocal(ankle);
      axis.copy(ankle).sub(hip); const D = Math.min(axis.length(), THIGH + SHIN - .003); axis.normalize();
      const along = (THIGH ** 2 - SHIN ** 2 + D * D) / (2 * D), out = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2));
      pole.set(.5, 0, leg.s * .85); pole.addScaledVector(axis, -pole.dot(axis)).normalize();
      knee.copy(hip).addScaledVector(axis, along).addScaledVector(pole, out);
      ankle.y -= .018; poseLeg(leg, hip, knee, ankle);
    });
    eye.set(body.position.x + .2, body.position.y + .72, body.position.z + .1); if (chase) return posed({ roll, lean, sip, flip, jolt }, t);
    hand.position.set(eye.x - .27 - .03 * roll, eye.y - .44 + .012 * Math.sin(t * 2.3) + .03 * jolt, eye.z - .4 + .03 * lean).lerp(d.set(eye.x - .015, eye.y - .13, eye.z - .125), sip);
    hand.rotation.set(1.15 * sip + .12 * lean, -.95 + .3 * sip, .22 * roll + .1 * Math.sin(t * 1.1) * (1 - sip) + .15 * jolt);
    wrist.set(-.005, -.03, .075).applyEuler(hand.rotation).add(hand.position); shoulder.set(eye.x - .24, eye.y - .3, eye.z + .12); elbow.copy(shoulder).add(wrist).multiplyScalar(.5); elbow.y -= .16; elbow.x -= .1; poseArm(arm);
    arm2.visible = hand2.visible = flip > .01;
    if (flip > .01) {
      hand2.position.set(eye.x + .2 * narrow, eye.y - .62 + .46 * flip, eye.z - .3 - .12 * flip); hand2.rotation.set(-.12, -.18, -.08 + .07 * Math.sin(t * 9) * flip);
      wrist.set(0, -.05, .004).applyEuler(hand2.rotation).add(hand2.position); shoulder.set(eye.x + .24, eye.y - .42, eye.z + .14); elbow.copy(shoulder).add(wrist).multiplyScalar(.5); elbow.y -= .24; elbow.x += .08; poseArm(arm2);
    }
    return eye;
  }
  /** On the board, seen from behind: side on, one arm out in front with the beer in it, the other out behind for luck. */
  function posed({ roll, lean, sip, flip, jolt }, t) {
    const yaw = -.8 + .25 * roll; hips.copy(body.position); neck.set(hips.x + .05 - .1 * roll, hips.y + .47, hips.z - .07 - .05 * lean); poseTrunk(-1.45, yaw); noggin.position.set(neck.x + .01, neck.y + .2, neck.z - .025); noggin.rotation.x = -.08; noggin.rotation.z = -.1 * roll;
    const bal = .05 * Math.sin(t * 2.1) + .3 * jolt; hand.position.set(neck.x - .3 - .12 * roll, neck.y - .3 + .1 * roll + bal, neck.z - .46).lerp(d.set(noggin.position.x - .02, noggin.position.y - .07, noggin.position.z - .17), sip); hand.rotation.set(1.15 * sip, -.5, .2 * roll); wrist.set(-.005, -.03, .075).applyEuler(hand.rotation).add(hand.position); joint(-1, yaw); bent(arm);
    const up = flip > .01; arm2.visible = true; hand2.visible = up; grip.visible = !up; joint(1, yaw); if (up) { hand2.position.set(neck.x + .34, neck.y - .2 + .42 * flip, neck.z - .06); hand2.rotation.set(-.1, -.3, -.1 + .07 * Math.sin(t * 9)); wrist.set(0, -.05, .004).applyEuler(hand2.rotation).add(hand2.position); } else { grip.position.set(neck.x + .2 + .1 * roll, neck.y - .36 - .12 * roll - bal, neck.z + .48); grip.rotation.set(.2, 2.6, 0); wrist.set(-.005, -.03, .075).applyEuler(grip.rotation).add(grip.position); } bent(arm2, .1); return eye;
  }
  /** On your own two feet. foot: { far, pace }: how far you have gone, and how fast, in m/s. */
  function afoot({ far, pace }, { sip, flip, narrow }, t) {
    for (const m of [grip, hand2, hand3, arm2]) m.visible = false; cart.group.position.set(0, 0, 0); cart.group.rotation.set(0, 0, 0); cart.group.visible = true; for (const c of cart.group.children) c.visible = pedals.includes(c); tin.visible = board.visible = pouch.visible = false; arm.visible = hand.visible = beer.visible = under.visible = true;
    const go = Math.min(1, Math.abs(pace) / 1.4), run = THREE.MathUtils.smoothstep(Math.abs(pace), 2, 4.5), step = far * (4.1 - 1.5 * run), bob = go * (.02 + .03 * run) * Math.abs(Math.sin(step)), tip = .16 * run + .03 * go; front.set(0, .1, -1).normalize(); hips.set(.02 * Math.sin(step) * go, .95 + bob, .02); body.position.copy(hips); body.rotation.set(0, Math.PI / 2, 0); body.scale.setScalar(.95);
    legs.forEach((leg, i) => { const a = step + i * Math.PI, z = go * (.26 + .22 * run) * Math.sin(a), y = go * (.09 + .2 * run) * Math.max(0, Math.cos(a)), x = leg.s * .09; pedals[i].position.set(x, y + .005, z - .02); pedals[i].rotation.set(0, Math.PI / 2 - leg.s * .15, 0); hip.set(hips.x + leg.s * .09, hips.y - .03, hips.z); ankle.set(x, y + .1, z + .04); axis.copy(ankle).sub(hip); const D = Math.min(axis.length(), THIGH + SHIN - .003); axis.normalize(); ankle.copy(hip).addScaledVector(axis, D); const along = (THIGH ** 2 - SHIN ** 2 + D * D) / (2 * D), out = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2)); pole.set(0, 0, -1).addScaledVector(axis, axis.z).normalize(); knee.copy(hip).addScaledVector(axis, along).addScaledVector(pole, out); poseLeg(leg, hip, knee, ankle); });
    neck.set(hips.x * .4, hips.y + .5, hips.z - .02 - tip); eye.set(hips.x * .5, hips.y + .72, hips.z - .12 - tip); if (seen) { poseTrunk(.12 * Math.sin(step) * go, -.1 * Math.sin(step) * go); noggin.position.set(neck.x, neck.y + .2, neck.z - .03); noggin.rotation.x = -.06; }
    if (seen) hand.position.set(neck.x - .24, neck.y - .32 + bob, neck.z - .34); else hand.position.set(eye.x - .27, eye.y - .44 + .012 * Math.sin(t * 2.3) + bob, eye.z - .4); hand.position.lerp(d.set(eye.x - .015, eye.y - .13, eye.z - .125), sip); hand.rotation.set(1.15 * sip, -.95 + .3 * sip, .08 * Math.sin(t * 1.1)); wrist.set(-.005, -.03, .075).applyEuler(hand.rotation).add(hand.position); if (seen) joint(-1, 0); else shoulder.set(eye.x - .24, eye.y - .3, eye.z + .12); bent(arm, .15, -.08);
    const up = flip > .01; if (seen || up) { arm2.visible = true; if (seen) joint(1, 0); else shoulder.set(eye.x + .24, eye.y - .42, eye.z + .14); if (up) { hand2.visible = true; hand2.position.set(eye.x + .2 * (seen ? 1 : narrow), eye.y - .62 + .46 * flip, eye.z - .3 - .12 * flip); hand2.rotation.set(-.12, -.18, -.08 + .07 * Math.sin(t * 9) * flip); wrist.set(0, -.05, .004).applyEuler(hand2.rotation).add(hand2.position); } else { const s = Math.sin(step) * go * (.22 + .16 * run); grip.visible = true; grip.position.set(neck.x + .29, neck.y - .56 + run * .24 + .2 * Math.abs(s), neck.z - .02 - s); grip.rotation.set(-1.2 + run, .5, 0); wrist.set(-.005, -.03, .075).applyEuler(grip.rotation).add(grip.position); } bent(arm2, .08, .06); }
    group.updateMatrixWorld(true); return eye;
  }
  /** On foot, looking down at your own shoes. walk: { far, moving }. */
  function stroll({ far, moving }, t) {
    for (const m of [arm, arm2, hand, hand2, grip, hand3]) m.visible = false; cart.group.position.set(0, 0, 0); cart.group.rotation.set(0, 0, 0);
    const step = far * 4.4; front.set(0, .1, -1).normalize(); body.position.set(0, .98, .06); body.rotation.set(0, Math.PI / 2, 0); body.scale.setScalar(.95);
    legs.forEach((leg, i) => {
      const a = step + i * Math.PI, z = moving ? .3 * Math.sin(a) : 0, y = moving ? .1 * Math.max(0, Math.cos(a)) : 0, x = leg.s * .085; pedals[i].position.set(x, y + .005, z - .05); pedals[i].rotation.set(0, Math.PI / 2 - leg.s * .15, 0);
      hip.set(leg.s * .09, .93, .04); ankle.set(x, y + .1, z + .02); knee.copy(hip).add(ankle).multiplyScalar(.5); knee.z -= .06 + .5 * y; knee.y += .02; poseLeg(leg, hip, knee, ankle);
    });
    eye.set(.02 * Math.sin(step), 1.68 + (moving ? .025 * Math.abs(Math.sin(step)) : 0), -.16); group.updateMatrixWorld(true); return eye;
  }
  /** Behind the wheel, or on the back of somebody else's. */
  function drive({ aboard, speed, roll, jolt, sip, flip, narrow, drinking }, t, dt) {
    const shakeY = .004 * Math.min(1, Math.abs(speed) / 4) * Math.sin(t * 31) + .012 * jolt; cart.group.position.y = shakeY; cart.group.rotation.z = 0;
    cart.wheel.rotation.z = 1.5 * roll; cart.wheels.forEach((w, i) => { w.rotation.x -= (locked && i > 1 ? 0 : speed / .22) * dt; if (i < 2) w.rotation.y = .42 * roll; w.position.y = .22 - shakeY - springs.heave - springs.pitch * -w.position.z - springs.sway * w.position.x; });
    front.set(0, .5, -1).normalize(); body.position.set(-.27, .92 + shakeY, .3); body.rotation.set(0, Math.PI / 2, 0); body.scale.setScalar(.95);
    legs.forEach((leg, i) => {
      const x = -.27 + leg.s * .1; pedals[i].position.set(x + leg.s * .05, .405, -.62 - .03 * (i ? Math.max(0, speed / 10) : 0)); pedals[i].rotation.set(0, Math.PI / 2 - leg.s * .12, 0);
      hip.set(x, .88 + shakeY, .22); knee.set(x + leg.s * .07, .98 + shakeY, -.22); ankle.set(x + leg.s * .05, .5 + shakeY, -.55); poseLeg(leg, hip, knee, ankle);
    });
    eye.set(-.27 - .03 * roll, 1.58 + shakeY, .12);
    // Tin up, lid open, one out, lid shut.
    const open = THREE.MathUtils.smoothstep(sip, .35, .8); lid.rotation.x = -1.9 * open;
    hand.position.set(eye.x - .24, eye.y - .37 + .01 * Math.sin(t * 2.3), eye.z - .36).lerp(d.set(eye.x - .07, eye.y - .16, eye.z - .27), sip); hand.rotation.set(.35 + .35 * sip, -.95 + .25 * sip, .08 * Math.sin(t * 1.1) * (1 - sip));
    popped = sip > .97 ? popped + dt : 0; if (popped > 0) { const k = Math.min(1, popped / .75); pouch.visible = k < 1; d.set(0, .035, 0).applyEuler(hand.rotation).add(hand.position); pouch.position.copy(d).lerp(Q.set(eye.x, eye.y - .1, eye.z - .06), k * k); pouch.position.y += .05 * Math.sin(Math.PI * k); pouch.rotation.set(t * 7, t * 4, 0); }
    wrist.set(-.005, -.03, .075).applyEuler(hand.rotation).add(hand.position); shoulder.set(eye.x - .22, eye.y - .32, eye.z + .14); elbow.copy(shoulder).add(wrist).multiplyScalar(.5); elbow.y -= .15; elbow.x -= .1; poseArm(arm);
    arm.visible = hand.visible = true; hand2.visible = flip > .01; if (aboard) grip.visible = false; arm2.visible = !aboard || hand2.visible || hand3.visible; shoulder.set(eye.x + .22, eye.y - .32, eye.z + .14);
    if (flip > .01) { hand2.position.set(eye.x + .2 * narrow, eye.y - .5 + .36 * flip, eye.z - .3 - .12 * flip); hand2.rotation.set(-.12, -.18, -.08 + .07 * Math.sin(t * 9) * flip); wrist.set(0, -.05, .004).applyEuler(hand2.rotation).add(hand2.position); }
    else { const a = .35 + 1.5 * roll; grip.position.set(.17 * Math.cos(a), .17 * Math.sin(a), 0).applyEuler(cart.wheel.parent.rotation).add(cart.wheel.parent.position); grip.rotation.set(-.9, .9, -.5 + roll); grip.scale.setScalar(.95); wrist.set(-.005, -.03, .075).applyEuler(grip.rotation).add(grip.position); }
    const held = drinking > .5 && drinking < 3.3; cart.beer.visible = !held; cold.visible = held;
    if (drinking >= 0) { // off the wheel, round the can, up, three gulps, and back in its hole
      const s = THREE.MathUtils.smoothstep, reach = s(drinking, 0, .45) * (1 - s(drinking, 3.35, 3.8)), lift = s(drinking, .55, .75) * (1 - s(drinking, 3.05, 3.25)), up = s(drinking, .65, 1.25) * (1 - s(drinking, 2.6, 3.15));
      hand3.position.copy(cart.beer.position).add(cart.holder.position).applyEuler(cart.group.rotation).add(cart.group.position); hand3.position.y += .03 + .07 * lift;
      hand3.position.lerp(d.set(eye.x + .015, eye.y - .13, eye.z - .125), up).lerp(grip.position, 1 - reach);
      hand3.rotation.set(1.15 * up, HOLD * (1 - .5 * up), -.05 * roll * (1 - up)); wrist.set(.005, -.03, .075).applyEuler(hand3.rotation).add(hand3.position);
    }
    elbow.copy(shoulder).add(wrist).multiplyScalar(.5); elbow.y -= .16; elbow.x += .1; poseArm(arm2); if (seen) { hips.set(-.27, .9 + shakeY, .3); neck.set(-.27 - .06 * roll, 1.37 + shakeY, .27); poseTrunk(0, .12 * roll); noggin.position.set(neck.x - .01 * roll, neck.y + .2, neck.z - .03); noggin.rotation.x = .02; noggin.rotation.z = .1 * roll; } group.updateMatrixWorld(true);
    return eye;
  }
  let popped = 0, seated = false, springs = { pitch: 0, sway: 0, heave: 0 }, locked = false;
  /** Where things are, in the rider's own space, for the key hints. */
  function spot(name, out) {
    const driving = seated;
    if (name === 'held') return out.copy(hand.position).add(d.set(0, driving ? .14 : .165, 0));
    if (name === 'wheel') return out.copy(cart.wheel.parent.position).add(d.set(0, .06, 0));
    if (name === 'cup') return out.copy(cart.holder.position).add(d.set(.02, .28, 0));
    if (name === 'right') return hand2.visible ? out.copy(hand2.position).add(d.set(.13, 0, 0)) : driving ? out.copy(grip.position).add(d.set(.1, .08, 0)) : out.set(eye.x + .25, eye.y - .3, eye.z - .42);
    return driving ? out.set(.12, .75, -.6) : out.set(0, .25, name === 'board' ? -.55 : -.2);
  }
  const flesh1 = hand.children.filter(c => c !== beer && c !== tin), tinParts = []; tin.traverse(m => { if (m.isMesh && m.geometry.type !== 'CapsuleGeometry') tinParts.push(m); });
  const fingers = [...hand2.children], wheelHand = [...grip.children], holding = [...mirrored.children];
  /** What you can click, and what each one does. An empty hand says hello; a hand with something in it uses it, unless it is your only one. */
  function things() {
    const driving = seated, list = driving ? [{ name: 'zin', meshes: tinParts }, cold.visible && hand3.visible ? { name: 'sip', meshes: [cold] } : { name: 'sip', meshes: [cart.beer] }] : [{ name: 'sip', meshes: [beer] }, { name: 'hello', meshes: flesh1 }];
    if (hand2.visible) list.push({ name: 'hello', meshes: fingers }); else if (driving) list.push({ name: 'hello', meshes: hand3.visible ? holding : wheelHand });
    return list;
  }
  /** Nobody in the cart: you have left it. */
  let kept = null; function loose(on) { if (on && !kept) { kept = group.children.map(c => [c, c.visible]); for (const c of group.children) c.visible = c === cart.group; for (const p of pedals) p.visible = false; } else if (!on && kept) { for (const [c, v] of kept) c.visible = v; for (const p of pedals) p.visible = true; kept = null; } }
  return { group, update, spot, things, dress, loose, /** What the springs are doing, and whether the back wheels are. */ ride(s, brake) { springs = s; locked = brake; }, /** Only the board, sliding on without you. */ shed(on, keep) { if (on) { loose(true); board.visible = !!keep; cart.group.visible = false; } else loose(false); } };
}
