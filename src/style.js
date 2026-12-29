// How it is drawn. The finished picture is flattened into shapes, put on a short list of tones, and inked along its edges, which
// come from its depth. poster: an old air show print. comic: heavy ink and dots. painted: brush strokes. real: none of this.
// It is the poster, by Brooks's choice; ?style= shows the others.
import * as THREE from 'three';
import { LITE } from './quality.js';

export const STYLES = ['poster', 'comic', 'painted', 'real'];
const KIND = { poster: 0, comic: 1, painted: 2 }, VERT = 'varying vec2 p; void main() { p = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export function makeStyle(renderer, target, lookout) {
  const half = { type: THREE.HalfFloatType, depthBuffer: false }, flat = new THREE.WebGLRenderTarget(4, 4, half), brushed = new THREE.WebGLRenderTarget(4, 4, half), done = new THREE.WebGLRenderTarget(4, 4, half), V = v => ({ value: v });
  if (!target.depthTexture) { target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type); target.depthTexture.format = THREE.DepthStencilFormat; }
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 p;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }), run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, camera); };
  const gather = pass({ view: V(target.texture), ao: V(lookout.ao), glow: V(lookout.glow), shafts: V(lookout.shafts) }, `uniform sampler2D view, ao, glow, shafts;
    void main() { vec3 c = min(texture2D(view, p).rgb, vec3(6.)) ${LITE ? '' : '* texture2D(ao, p).r'} + texture2D(glow, p).rgb * .04 ${LITE ? '' : '+ texture2D(shafts, p).rgb * .22'}; gl_FragColor = vec4(max(c, 0.), 1.); }`);
  // Four corners round each spot: keep the plainest one. Small texture goes, edges stay.
  const R = LITE ? 2 : 3, brush = pass({ from: V(flat.texture), px: V(new THREE.Vector2()), wide: V(1) }, `uniform sampler2D from; uniform vec2 px; uniform float wide;
    void main() { vec3 best = vec3(0.); float least = 1e9; for (int k = 0; k < 4; k++) { vec2 s = vec2(k < 2 ? -1. : 1., k == 0 || k == 2 ? -1. : 1.); vec3 m = vec3(0.), q = vec3(0.); for (int x = 0; x <= ${R}; x++) for (int y = 0; y <= ${R}; y++) { vec3 c = sqrt(texture2D(from, p + s * vec2(x, y) * px * wide).rgb); m += c; q += c * c; } m /= ${(R + 1) ** 2}.; q = abs(q / ${(R + 1) ** 2}. - m * m); float v = q.r + q.g + q.b; if (v < least) { least = v; best = m; } } gl_FragColor = vec4(best * best, 1.); }`);
  const ink = pass({ from: V(brushed.texture), sharp: V(target.texture), depth: V(target.depthTexture), px: V(new THREE.Vector2()), dot1: V(1), kind: V(0), near: V(.05) }, `uniform sampler2D from, depth, sharp; uniform vec2 px; uniform float dot1, near; uniform int kind;
    float z(vec2 o) { return max(1. - texture2D(depth, p + o * px).r, 1e-7); } // goes as one over the distance, so it is straight across anything flat
    float line(float w) { float c = z(vec2(0.)), far = near / c, a = z(vec2(w, 0.)), b = z(vec2(-w, 0.)), d = z(vec2(0., w)), e = z(vec2(0., -w)); float bend = max(abs(a + b - 2. * c), abs(d + e - 2. * c)) / max(c, max(max(a, b), max(d, e))); return smoothstep(.035, .13, bend) * mix(1., .0, smoothstep(50., 700., far) * (1. - smoothstep(.5, .9, bend))) * (1. - .55 * smoothstep(40., 260., far)); }
    float steps(float x, float s) { float f = fract(x); return floor(x) + smoothstep(.5 - s, .5 + s, f); }
    void main() {
      vec3 c = texture2D(from, p).rgb, s = min(texture2D(sharp, p).rgb, vec3(3.)); { float a = dot(c, vec3(.3, .59, .11)) + .02, b = dot(s, vec3(.3, .59, .11)) + .02; c = mix(c, s, smoothstep(1.35, 2., b / a)); } /* small bright things, which is to say cans, are not to be smoothed away */ float l = dot(c, vec3(.3, .59, .11)) + 1e-4, far = near / z(vec2(0.)), e = log2(l);
      if (kind == 2) { vec2 g = floor(gl_FragCoord.xy / dot1); float weave = sin(g.x * 1.6) * sin(g.y * 1.6); c = mix(vec3(l), c, 1.3) * (1. + .05 * weave); c *= mix(vec3(.92, .95, 1.12), vec3(1.06, 1., .92), smoothstep(.03, .5, l)); gl_FragColor = vec4(max(c, 0.), 1.); return; }
      float size = kind == 0 ? .85 : 1.15, q = exp2((steps(e / size + .5, kind == 0 ? .1 : .05) - .5) * size); // a few flat tones
      c *= mix(1., q / l, kind == 0 ? .85 : .9); l = q;
      vec3 grey = vec3(l); c = max(mix(grey, c, kind == 0 ? 1.32 : 1.5), 0.); if (kind == 1) c = pow(c, vec3(.86)) * 1.12;
      if (kind == 0) { c = c * mix(vec3(.8, .92, 1.25), vec3(1.08, 1., .86), smoothstep(.04, .45, l)) + vec3(.012, .016, .034) * (1. - smoothstep(.0, .12, l)); } // blue shadows, warm light, like two plates of ink
      else { vec2 g = mat2(.8, -.6, .6, .8) * gl_FragCoord.xy / (5. * dot1); vec2 f = fract(g) - .5; float shade = 1. - smoothstep(.03, .26, l), r = .56 * sqrt(shade); c *= mix(1.35, .72, smoothstep(r + .06, r - .06, length(f)) * step(.02, shade)); }
      float k = line((kind == 0 ? 1. : 1.7) * dot1); c = mix(c, kind == 0 ? vec3(.016, .02, .05) : vec3(.004, .004, .008), k * (kind == 0 ? .82 : 1.));
      gl_FragColor = vec4(c, 1.);
    }`);
  let ratio = 1; const wanted = new URLSearchParams(location.search).get('style'), name = STYLES.includes(wanted) ? wanted : 'poster';
  return { out: done.texture, get name() { return name; }, get on() { return name !== 'real'; },
    size(w, h, dpr) { ratio = Math.max(1, dpr); const k = !LITE && ratio >= 1.5 ? 2 : 1; for (const t of [flat, brushed]) t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); done.setSize(w, h); brush.uniforms.px.value.set(1 / flat.width, 1 / flat.height); ink.uniforms.px.value.set(1 / w, 1 / h); ink.uniforms.dot1.value = ratio; },
    /** After lookout.render. */
    render(eye) { const kind = KIND[name]; ink.uniforms.kind.value = kind; ink.uniforms.near.value = eye.near; brush.uniforms.wide.value = kind === 2 ? 1.9 : .8; run(gather, flat); run(brush, brushed); if (kind === 2) { brush.uniforms.from.value = brushed.texture; brush.uniforms.wide.value = 1; run(brush, flat); brush.uniforms.from.value = flat.texture; ink.uniforms.from.value = flat.texture; } else ink.uniforms.from.value = brushed.texture; run(ink, done); } };
}
