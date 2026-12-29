// The real weather at Santa Paula, right now, on the field: clouds, rain, fog and wind. It is always golden hour, but what
// kind of golden hour is up to the sky. No answer, and it stays a nice one. Asks about the airport; says nothing about you.
import * as THREE from 'three';
import { LITE } from './quality.js';

const ASK = 'https://api.open-meteo.com/v1/forecast?latitude=34.347&longitude=-119.061&current=temperature_2m,weather_code,cloud_cover,precipitation,visibility,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=America%2FLos_Angeles';
const RUNWAY = 237; // where -x points, in degrees true
/** What it looks like: cloud, rain and fog from 0 to 1, and wind { from (degrees true), speed (m/s) }. */
export const KINDS = {
  golden: { cloud: .34, rain: 0, fog: 0, from: 240, speed: 3, name: 'Golden hour' }, sunny: { cloud: .12, rain: 0, fog: 0, from: 250, speed: 4, name: 'Clear' },
  cloudy: { cloud: .97, rain: 0, fog: .08, from: 230, speed: 5, name: 'Overcast' }, rainy: { cloud: 1, rain: .8, fog: .22, from: 140, speed: 8, name: 'Rain' }, foggy: { cloud: .8, rain: 0, fog: 1, from: 200, speed: 1, name: 'Fog' },
};
/** WMO weather codes, to what we can draw. */
export function read(c) {
  const n = (v, lo, hi, or) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or, code = n(c.weather_code, 0, 99, -1); if (code < 0) return null;
  const wet = code >= 51 && code !== 71 && code !== 73 && code !== 75 && code !== 77, falling = n(c.precipitation, 0, 50, 0);
  const cloud = Math.max(n(c.cloud_cover, 0, 100, 34) / 100, wet ? .92 : 0, .06), rain = wet ? Math.min(1, Math.max(.3, [55, 65, 82, 95, 96, 99].includes(code) ? .95 : .35 + falling * .3)) : 0;
  const fog = code === 45 || code === 48 ? 1 : Math.max(rain * .25, n(1 - (c.visibility ?? 2e4) / 9000, 0, 1, 0) * .8);
  const name = code >= 95 ? 'Thunderstorms' : wet ? (code < 60 ? 'Drizzle' : 'Rain') : fog > .9 ? 'Fog' : cloud > .87 ? 'Overcast' : cloud > .5 ? 'Broken clouds' : cloud > .25 ? 'Scattered clouds' : 'Clear';
  return { cloud, rain, fog, from: n(c.wind_direction_10m, 0, 360, 240), speed: n(c.wind_speed_10m, 0, 30, 3), temp: c.temperature_2m, time: String(c.time ?? '').slice(11, 16), name, live: true };
}
const get = async () => { const stop = new AbortController(), late = setTimeout(() => stop.abort(), 6000); try { const r = await fetch(ASK, { signal: stop.signal }); return r.ok ? read((await r.json()).current ?? {}) : null; } catch { return null; } finally { clearTimeout(late); } };

/** changed(now): the sky is about to be different. now eases toward whatever was last heard. */
export function makeWeather(scene, changed) {
  const asked = new URLSearchParams(location.search).get('weather'), first = KINDS[asked] ?? KINDS.golden; // ?weather=sunny, cloudy, rainy, foggy or golden
  const now = { ...first, wind: new THREE.Vector3(), gloom: 0, wet: first.rain ? 1 : 0, live: false }, uniforms = { cloud: { value: 0 }, gloom: { value: 0 }, rain: { value: 0 }, wet: { value: 0 }, clock: { value: 0 } }; let want = first, moving = true;
  const settle = () => { now.gloom = THREE.MathUtils.smoothstep(now.cloud, .5, .98); const a = (now.from - RUNWAY) * Math.PI / 180; now.wind.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(now.speed); for (const k of ['cloud', 'gloom', 'rain', 'wet']) uniforms[k].value = now[k]; };
  settle();
  async function ask() { const w = await get(); if (w) { want = w; Object.assign(now, { name: w.name, live: true, temp: w.temp, time: w.time }); moving = true; api.heard?.(now); } }
  if (!KINDS[asked]) { ask(); setInterval(() => { if (!document.hidden) ask(); }, 15 * 60000); }

  // Rain: short streaks in a box that comes along with you. Each drop wraps round, so there is always the same number.
  const N = LITE ? 700 : 2600, BOX = 26, pos = new Float32Array(N * 6), end = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const p = [Math.random() * BOX, Math.random() * BOX, Math.random() * BOX]; pos.set([...p, ...p], 6 * i); end[2 * i + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1)); const drops = { at: { value: new THREE.Vector3() }, blow: { value: now.wind }, ...uniforms };
  const rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: drops, transparent: true, depthWrite: false, vertexShader: `attribute float end; uniform vec3 at, blow; uniform float clock; varying float a;
    void main() { vec3 fall = vec3(blow.x * .8, -15., blow.z * .8), p = position + fall * clock * (.85 + .3 * fract(position.x * 7.7)); p = mod(p - at, ${BOX}.) - ${BOX / 2}.; a = (1. - end) * smoothstep(${BOX / 2}., ${(BOX / 4).toFixed(2)}, length(p)); p += at - fall * end * .035; gl_Position = p.y < 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'uniform float rain; varying float a; void main() { gl_FragColor = vec4(vec3(.72, .76, .84), .5 * a * min(1., rain * 1.5)); }' })); rain.frustumCulled = false; rain.renderOrder = 8; scene.add(rain);
  const api = { now, uniforms, heard: null, update(dt, eye) {
    uniforms.clock.value += dt; drops.at.value.copy(eye); rain.visible = now.rain > .02;
    if (!moving) return; const k = 1 - Math.exp(-dt / 1.6); let off = 0; for (const n of ['cloud', 'rain', 'fog', 'speed']) { const d = want[n] - now[n]; now[n] += d * k; off = Math.max(off, Math.abs(d) / (n === 'speed' ? 10 : 1)); }
    now.from += (((want.from - now.from) % 360 + 540) % 360 - 180) * k; now.wet += ((now.rain > .05 ? 1 : 0) - now.wet) * k * .6; if (off < .004) { moving = false; Object.assign(now, { cloud: want.cloud, rain: want.rain, fog: want.fog, speed: want.speed, from: want.from, wet: want.rain > .05 ? 1 : 0 }); } settle(); changed(now, !moving);
  } };
  return api;
}
