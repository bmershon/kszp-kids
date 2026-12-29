// The camera's side of things: soft shadow where things meet, light bleeding off anything bright, and shafts from the sun.
// Everything is worked out from the finished picture and its depth. Phones get the glow and skip the rest.
import * as THREE from 'three';
import { LITE } from './quality.js';

const half = { type: THREE.HalfFloatType, depthBuffer: false }, VERT = 'varying vec2 p; void main() { p = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function makeLook(renderer, target, sun) {
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
  const pass = (uniforms, fragmentShader, more) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 p;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...more });
  const run = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(stage, flat); }, V = v => ({ value: v }), blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  if (!LITE) { target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type); target.depthTexture.format = THREE.DepthStencilFormat; }
  const ao = LITE ? null : [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...half, format: THREE.RGBAFormat })), LEVELS = LITE ? 3 : 5, glow = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, half)), shafts = LITE ? null : new THREE.WebGLRenderTarget(4, 4, half);

  const eye = { invert: V(new THREE.Matrix4()), px: V(new THREE.Vector2()), tall: V(1) };
  const shade = ao && pass({ depth: V(target.depthTexture), ...eye }, `uniform sampler2D depth; uniform mat4 invert; uniform vec2 px; uniform float tall;
    vec3 at(vec2 q) { vec4 v = invert * vec4(vec3(q, texture2D(depth, q).r) * 2. - 1., 1.); return v.xyz / v.w; }
    void main() {
      vec3 o = at(p); float far = -o.z; if (far > 90.) { gl_FragColor = vec4(1., far, 0., 1.); return; }
      vec3 l = o - at(p - vec2(px.x, 0.)), r = at(p + vec2(px.x, 0.)) - o, d = o - at(p - vec2(0., px.y)), u = at(p + vec2(0., px.y)) - o;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
      float R = mix(.28, .9, smoothstep(1., 6., far)), size = min(.16, R * tall / far), spin = 6.2832 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))), sum = 0.;
      for (int i = 0; i < 12; i++) { float k = (float(i) + .5) / 12., a = spin + float(i) * 2.39996; vec3 v = at(p + vec2(cos(a) * px.x / px.y, sin(a)) * size * k) - o; float q = dot(v, v); sum += max(0., dot(v, n) - .012 * far * .25 - .004) / (q + .02 * R) * max(0., 1. - q / (R * R)); }
      gl_FragColor = vec4(mix(pow(max(0., 1. - sum * R * 3.1 / 12.), 1.35), 1., smoothstep(45., 90., far)), far, 0., 1.);
    }`);
  const smooth = ao && pass({ from: V(null), step1: V(new THREE.Vector2()) }, `uniform sampler2D from; uniform vec2 step1;
    void main() { vec2 c = texture2D(from, p).rg; float s = c.r, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 v = texture2D(from, p + step1 * float(i)).rg; float k = exp(-abs(v.g - c.g) / (.03 * c.g + .02)) * (1. - abs(float(i)) * .2); s += v.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }`);
  const bright = pass({ from: V(null), px: V(new THREE.Vector2()) }, `uniform sampler2D from; uniform vec2 px; vec3 one(vec2 q) { vec3 c = min(texture2D(from, q).rgb, vec3(14.)); float m = max(c.r, max(c.g, c.b)); return c * smoothstep(.95, 1.9, m) / (1. + .25 * m); }
    void main() { gl_FragColor = vec4((one(p + px * vec2(-1., -1.)) + one(p + px * vec2(1., -1.)) + one(p + px * vec2(-1., 1.)) + one(p + px * vec2(1., 1.))) * .25, 1.); }`);
  const down = pass({ from: V(null), px: V(new THREE.Vector2()) }, `uniform sampler2D from; uniform vec2 px; void main() { vec3 c = texture2D(from, p).rgb * 4.; for (int i = 0; i < 4; i++) c += texture2D(from, p + px * vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.)).rgb; gl_FragColor = vec4(c / 8., 1.); }`);
  const up = pass({ from: V(null), px: V(new THREE.Vector2()), k: V(1) }, `uniform sampler2D from; uniform vec2 px; uniform float k; void main() { vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(from, p + px * vec2(x, y)).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * k, 1.); }`, { blending: THREE.AdditiveBlending, transparent: true });
  const beams = shafts && pass({ from: V(glow[0].texture), sun: V(new THREE.Vector2()), k: V(0) }, `uniform sampler2D from; uniform vec2 sun; uniform float k; void main() { vec2 d = (sun - p) / 28. * .85, q = p + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 c = vec3(0.); float w = 1.; for (int i = 0; i < 28; i++) { c += texture2D(from, q).rgb * w * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); q += d; w *= .955; } gl_FragColor = vec4(c / 28. * k * smoothstep(1.3, .1, length(sun - p)), 1.); }`);
  const out = { ao: ao ? ao[0].texture : blank, glow: glow[0].texture, shafts: shafts ? shafts.texture : null }, s = new THREE.Vector3(), way = new THREE.Vector3();
  return { ...out,
    size(w, h) { const k = LITE ? 4 : 2; glow.forEach((t, i) => t.setSize(Math.max(2, w >> (i + (LITE ? 2 : 1))), Math.max(2, h >> (i + (LITE ? 2 : 1))))); if (ao) { for (const t of ao) t.setSize(w / k | 0, h / k | 0); shafts.setSize(w >> 2, h >> 2); } },
    /** Once the scene is in the target. sunny: 0 to 1, how much sun there is. */
    render(camera, sunny) {
      if (ao) { eye.invert.value.copy(camera.projectionMatrixInverse); eye.px.value.set(1 / ao[0].width, 1 / ao[0].height); eye.tall.value = camera.projectionMatrix.elements[5] / 2; run(shade, ao[0]); smooth.uniforms.from.value = ao[0].texture; smooth.uniforms.step1.value.set(1 / ao[0].width, 0); run(smooth, ao[1]); smooth.uniforms.from.value = ao[1].texture; smooth.uniforms.step1.value.set(0, 1 / ao[0].height); run(smooth, ao[0]); }
      bright.uniforms.from.value = target.texture; bright.uniforms.px.value.set(.5 / glow[0].width, .5 / glow[0].height); run(bright, glow[0]);
      for (let i = 1; i < LEVELS; i++) { down.uniforms.from.value = glow[i - 1].texture; down.uniforms.px.value.set(1 / glow[i - 1].width, 1 / glow[i - 1].height); run(down, glow[i]); }
      if (shafts) { s.copy(sun).multiplyScalar(1000).add(camera.position).project(camera); camera.getWorldDirection(way); beams.uniforms.k.value = sunny * Math.max(0, way.dot(sun)) ** 2; beams.uniforms.sun.value.set(s.x / 2 + .5, s.y / 2 + .5); run(beams, shafts); }
      const clear = renderer.autoClear; renderer.autoClear = false; for (let i = LEVELS - 1; i > 0; i--) { up.uniforms.from.value = glow[i].texture; up.uniforms.px.value.set(1 / glow[i].width, 1 / glow[i].height); up.uniforms.k.value = .85; run(up, glow[i - 1]); } renderer.autoClear = clear;
    } };
}
