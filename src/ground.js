// Pavement you can believe: aggregate, tar lines, cracks, lane joints, oil and rubber, wet when it rains. The pictures are
// worked out once on the graphics card when the page loads, so there is nothing to download and they stay sharp at a slant.
import * as THREE from 'three';
import { LITE } from './quality.js';

const NOISE = `
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 71.7)); }
  float noise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec2 a = mod(i, n), b = mod(i + 1., n); return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y); }
  float fbm(vec2 p, float n) { float s = 0., k = .5; for (int i = 0; i < 5; i++) { s += k * noise(p, n); p = p * 2. + 17.; n *= 2.; k *= .5; } return s; }
  vec3 cells(vec2 p, float n) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = hash2(mod(i + g, n)), r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = o.x; } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), id); }`;
/** Two pictures. fine, 2.4 m across: height, tone, and slopes. broad, 48 m across: cracks, tar, stains, wear. */
export function bakeGround(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(quad);
  const bake = (size, body) => { const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: LITE ? 4 : 16 }); quad.material = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 p; ${NOISE} ${body}`, depthTest: false, toneMapped: false }); renderer.setRenderTarget(t); renderer.render(scene, cam); renderer.setRenderTarget(null); quad.material.dispose(); return t.texture; };
  const fine = bake(LITE ? 512 : 1024, `float high(vec2 p) { vec3 a = cells(p * 170., 170.), b = cells(p * 82. + 3., 82.); return max((1. - a.x * 1.35) * .55, (1. - b.x * 1.5) * (.55 + .55 * b.z)) + .12 * noise(p * 512., 512.); }
    void main() { float e = 1. / 1024., h = high(p); vec3 a = cells(p * 170., 170.), b = cells(p * 82. + 3., 82.); gl_FragColor = vec4(clamp(h, 0., 1.), .5 + .5 * (mix(a.z, b.z, step(.5, h)) - .5) * smoothstep(.1, .6, h), clamp(.5 + (high(p + vec2(e, 0.)) - h) * .8, 0., 1.), clamp(.5 + (high(p + vec2(0., e)) - h) * .8, 0., 1.)); }`);
  const broad = bake(LITE ? 1024 : 2048, `void main() { vec2 w = vec2(fbm(p * 8., 8.), fbm(p * 8. + 5.3, 8.)) - .5, w2 = vec2(noise(p * 130., 130.), noise(p * 130. + 9., 130.)) - .5;
      vec3 c = cells(p * 7. + w * .9 + w2 * .05, 7.), k = cells(p * 34. + w * 2. + w2 * .25, 34.); float edge = c.y - c.x, web = k.y - k.x, tired = smoothstep(.5, .72, fbm(p * 5. + 2., 5.));
      float crack = max(smoothstep(.02, .004, edge), smoothstep(.055, .015, web) * tired * .8), tar = smoothstep(.017, .009, abs(edge - .008 * w2.x)) * step(.42, c.z);
      vec3 o = cells(p * 19., 19.); float oil = smoothstep(.34, .05, o.x + .35 * w.x) * step(.72, o.z), tone = fbm(p * 6. + w, 6.) * .7 + .3 * fbm(p * 40., 40.);
      gl_FragColor = vec4(crack, tar, tone, oil); }`);
  return { fine, broad };
}

/** What each color of layer in main.js is made of: 0 dirt and grass, 1 asphalt, 2 concrete, 3 paint. */
export function pavement(tex, weather, stones) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  material.onBeforeCompile = s => {
    stones(s); Object.assign(s.uniforms, { fine: { value: tex.fine }, broad: { value: tex.broad }, wet: weather.wet, rain: weather.rain, clock: weather.clock });
    s.vertexShader = 'attribute float kind; varying float what;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwhat = kind;');
    s.fragmentShader = 'uniform sampler2D fine, broad; uniform float wet, rain, clock; varying float what; float shine, flood; vec2 tilt;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float w = max(length(dFdx(ground)), length(dFdy(ground))), close = 1. - smoothstep(.004, .03, w), hard = step(.5, what), concrete = step(1.5, what) * step(what, 2.5), paint = step(2.5, what);
          vec4 f = texture2D(fine, ground / 2.4), f2 = texture2D(fine, ground.yx / 6.7 + .3), b = texture2D(broad, ground / 48.), b2 = texture2D(broad, ground.yx / 131. + .37); shine = 1.; tilt = vec2(0.); flood = 0.;
          if (hard > .5) {
            vec3 asphalt = mix(vec3(.058, .062, .069), vec3(.112, .117, .126), clamp(b.b * .75 + b2.b * .6 - .12, 0., 1.)); vec2 lane = vec2(ground.y / 3.8, ground.x / 41.); float row = hash(floor(vec2(lane.x, 1.))), joint = smoothstep(w / 3.8 + .008, 0., abs(fract(lane.x) - .5) * -1. + .5) ; 
            vec3 c = mix(asphalt * (.9 + .2 * row), diffuseColor.rgb * (.85 + .3 * b.b), concrete); c *= 1. + (f.g - .5) * 1.5 * close + (f.r - .45) * .7 * close + (f2.g - .5) * .35;
            c = mix(c, c * 1.9 + .012, joint * .35 * (1. - concrete)); float slab = concrete * smoothstep(w / 4. + .006, 0., min(.5 - abs(fract(ground.x / 4.) - .5), .5 - abs(fract(ground.y / 4.) - .5))); c *= 1. - .6 * slab;
            float scar = b.r * (.55 + .45 * b2.b); c = mix(c, mix(c * .28, vec3(.17, .165, .16), step(.52, b2.b) * .55), scar * .85); float tar = b.g * step(.5, b2.g + b2.b) * (1. - concrete); c = mix(c, vec3(.012, .012, .014), tar * .85); c *= 1. - .62 * b.a * (1. - paint * .5);
            if (abs(ground.y) < 8. && abs(ground.x) < 405.) { float streak = value(vec2(ground.x / 26., ground.y * 1.7)) * value(vec2(ground.x / 90. + 7., ground.y / 1.4)), touch = smoothstep(130., 60., abs(abs(ground.x) - 270.)); c *= 1. - .6 * touch * smoothstep(.12, .5, streak) * smoothstep(5.5, 1., abs(ground.y)); } // rubber, where they touch down
            if (paint > .5) { float worn = smoothstep(.30, .62, b.b * .55 + b2.b * .3 + (f.r - .5) * .55 * close + .12); c = mix(diffuseColor.rgb * (.82 + .25 * f.r * close) * (.86 + .25 * b2.b), c, max(worn * .55, max(scar * .9, tar * .5))); }
            diffuseColor.rgb = c; shine = mix(.93 - .1 * f.r, .5, max(tar * .8, b.a * .25)); tilt = (f.ba - .5) * 1.7 * close * (1. - .6 * tar) * (1. - .5 * paint);
          } else { float dry = value(ground / 23.) * .6 + value(ground / 7.) * .4, tuft = value(ground / .5); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.11, .115, .035), vec3(.33, .25, .12), dry), .5) * (.78 + .44 * tuft); 
            float out2 = smoothstep(130., 260., -ground.y) + smoothstep(560., 700., abs(ground.x)); if (out2 > 0.) { vec2 q = ground / vec2(118., 86.), i = floor(q), e = min(fract(q), 1. - fract(q)); float id = hash(i + 3.), rows = id > .45 ? smoothstep(.2, .5, abs(fract(ground.x / 6.5) - .5) + abs(fract(ground.y / 6.5) - .5) * step(.62, id)) : value(ground / vec2(3., 60.)); vec3 crop = id > .45 ? mix(vec3(.17, .12, .07), vec3(.045, .075, .02), 1. - rows) : mix(vec3(.2, .15, .08), vec3(.16, .17, .05), id * 2.); crop = mix(vec3(.23, .2, .15), crop, smoothstep(0., .035, min(e.x, e.y * .75))); diffuseColor.rgb = mix(diffuseColor.rgb, crop, min(1., out2) * smoothstep(.02, .2, w + .1)); } } // groves and fields, for the view from up there
          float pool = hard * smoothstep(.5, .66, 1. - b2.b * .62 - b.b * .3 + b.r * .1); flood = wet * pool; diffuseColor.rgb *= 1. - wet * (hard > .5 ? .42 : .3); shine = mix(shine, hard > .5 ? .3 : .8, wet); shine = mix(shine, .04, flood); tilt *= 1. - flood;
          if (flood > .1 && w < .03) { vec2 q = ground / .55, i = floor(q), o = fract(q) - .5 - (hash(i) - .5) * .5; float r = length(o), age = fract(clock * 1.3 + hash(i + 5.)); tilt += rain * normalize(o + .0001) * sin((r - age * .5) * 60.) * smoothstep(.09, 0., abs(r - age * .5)) * (1. - age) * .16; } }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * shine;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(-tilt.x, 1., -tilt.y, 0.)).xyz);');
  };
  return material;
}
