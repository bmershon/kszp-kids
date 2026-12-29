// Jobs, cans in the bank, and everything written on the glass: what to do next, how long is left, where you are, and how much trouble you are in.
import * as THREE from 'three';
import { paved } from './airport.js';
import { CAFE } from './airport.js';
import { edge } from './river.js';
import { ALL_DONE, JOBS, ZONES } from './script.js';

const store = { get(k, or) { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* fine */ } } };
export const zone = (x, z, y = 0) => y > 6 ? -1 : z > edge(x) + 2 ? 0 : Math.abs(z) < 9 && Math.abs(x) < 413 ? 1 : Math.hypot(x - 53, z - 51) < 16 ? 7 : z > -40 && z < -20 ? 2 : Math.hypot(x - CAFE.x, z - CAFE.z) < 26 ? 4 : z < -40 ? 3 : !paved(x, z) ? 6 : z > 30 ? 5 : -1;

/** near(x, z): the closest open pavement, as [x, z]. hooks: start(id) when a job begins. */
export function makeJobs(scene, near, hooks) {
  const el = (id, tag = 'div') => { const e = document.createElement(tag); e.id = id; document.body.append(e); return e; }, bank = el('bank'), goal = el('goal'), banner = el('banner'), place = el('zone'), dash = el('dash'); goal.setAttribute('role', 'status'); banner.setAttribute('role', 'status');
  const done = new Set(store.get('kszp-jobs', []).filter?.(id => JOBS.some(j => j.id === id)) ?? []); let cans = Number(store.get('kszp-cans', 0)) || 0, job = null, step = 0, base = 0, held = 0, left = 0, gate = 0, bannerFor = 0, zoneFor = 0, was = -2, next = -2, dwell = 0, rest = 3, said = '', heat = -1;
  for (const j of JOBS) j.spot = near(...j.at);
  // A column of light you drive into, and rings you fly through.
  const beam = color => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 36, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float t; varying vec2 q; void main() { float a = pow(max(0., 1. - q.y), 2.6) * (.75 + .25 * sin(q.y * 26. - t * 5.)) + smoothstep(.04, 0., q.y); gl_FragColor = vec4(c * a * .75, 1.); }' })); m.renderOrder = 6; m.frustumCulled = false; scene.add(m); return m; };
  const offers = JOBS.map(j => { const m = beam(done.has(j.id) ? '#4a7a50' : '#ffb024'); m.scale.set(1.5, done.has(j.id) ? .7 : 2.6, 1.5); m.position.set(j.spot[0], .02, j.spot[1]); return m; }), target = beam('#38d6ff'), ring = new THREE.Mesh(new THREE.TorusGeometry(15, .8, 10, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, .15), fog: false })), after = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({ color: '#5a4a30', fog: false })); target.visible = ring.visible = after.visible = false; scene.add(ring, after);
  const show = (big, small, kind = '', long = 4.5) => { banner.className = 'on ' + kind; banner.replaceChildren(big); const s = document.createElement('small'); s.textContent = small; banner.append(s); bannerFor = long; }, money = () => { bank.firstChild.textContent = `🥫 ${cans.toLocaleString()}`; };
  bank.append(document.createElement('b'), document.createElement('span')); money();
  const begin = (stats, from = 0) => { step = from; held = gate = 0; const s = job.steps[step]; base = s.count ? stats[s.count] : 0; if (s.go) s.spot = Math.abs(s.go[1]) < 9 ? s.go : near(...s.go); };
  function start(j, stats) { job = j; left = j.time ?? 0; begin(stats); hooks.start(j.id); show(j.title, `${j.who}: “${j.says}”`, 'job', 6); }
  function stop(won, why = '') {
    const j = job; job = null; target.visible = ring.visible = after.visible = false; rest = 5; if (!won) { show('JOB FAILED', why, 'bad'); return; }
    const first = !done.has(j.id); done.add(j.id); cans += first ? j.pay : Math.round(j.pay / 4); store.set('kszp-jobs', [...done]); store.set('kszp-cans', cans); money(); const m = offers[JOBS.indexOf(j)]; m.material.uniforms.c.value.set('#4a7a50'); m.scale.y = .7; show('JOB DONE', `${j.win}  +${first ? j.pay : Math.round(j.pay / 4)} cans`, 'good', 6);
    if (first && done.size === JOBS.length) setTimeout(() => show(...ALL_DONE, 'good', 10), 6500);
  }
  const has = (s, k) => k === 'plane' ? s.flying && !s.heli : k === 'heli' ? s.flying && s.heli : k === 'fire' ? s.flying && s.fire : k === 'cart' ? s.cart && !s.flying : s.board && !s.flying;
  /** One step of a job: true when it is finished. Also says what the goal line should read. */
  function work(s, dt) {
    const k = job.steps[step]; let text = k.say, spot = null; if (k.count === 'doused') { const b = hooks.blaze(); if (b) { spot = b; target.position.set(b[0], .02, b[1]); target.scale.set(4, 45, 4); text += ` · ${Math.round(Math.hypot(b[0] - s.x, b[1] - s.z))} m`; } } if (k.go) { spot = k.spot; const d = Math.hypot(spot[0] - s.x, spot[1] - s.z); text += ` · ${Math.round(d)} m`; if (d < 4.2 && s.y < 3) return [true, text]; target.position.set(spot[0], .02, spot[1]); target.scale.set(2.6, 5 + d * .05, 2.6); }
    target.visible = !!spot; ring.visible = after.visible = false; if (k.count) { const n = s[k.count] - base; text += ` · ${Math.min(n, k.n)} / ${k.n}`; if (n >= k.n) return [true, text]; }
    if (k.hold) { if (s[k.hold]) held += dt; text += ` · ${held.toFixed(1)} / ${k.s} s`; if (held >= k.s) return [true, text]; } if (k.ride && has(s, k.ride)) return [true, text]; if (k.land && s.landed === k.land) return [true, text];
    if (k.gates) { if (!s.flying) { text = 'Get back in an airplane'; } const [x, y, z] = k.gates[gate], n = k.gates[gate + 1], from = k.gates[gate - 1] ?? [300, 5, 0]; ring.visible = true; ring.position.set(x, y, z); ring.lookAt(...(n ?? from)); if (n) { after.visible = true; after.position.set(...n); after.lookAt(x, y, z); } const d = Math.hypot(s.x - x, s.y - y, s.z - z); text += ` · ${gate + 1} / ${k.gates.length} · ${Math.round(d)} m`; if (d < 19 && ++gate >= k.gates.length) return [true, text]; } return [false, text];
  }
  return {
    get job() { return job; }, get cans() { return cans; }, done, show,
    pay(n) { cans = Math.max(0, cans + n); store.set('kszp-cans', cans); money(); },
    /** Where things are, for the map. */
    blips() { const all = job ? [] : JOBS.map(j => ({ x: j.spot[0], z: j.spot[1], name: done.has(j.id) ? '' : j.title, done: done.has(j.id) })); if (job) { const s = job.steps[step], g = s.gates?.[gate], p = s.count === 'doused' && hooks.blaze() || s.spot && s.go ? hooks.blaze() ?? s.spot : g ? [g[0], g[2]] : null; if (p) all.push({ x: p[0], z: p[1], name: 'Next', target: true }); } return all; },
    quit(why) { if (job) stop(false, why); },
    /** s: how things stand. level: 0 to 5, how badly management wants you. line: what the instruments say. */
    update(s, level, line, t, dt) {
      if ((bannerFor -= dt) < 0) banner.classList.remove('on'); rest -= dt; for (const m of offers) { m.visible = !job; m.material.uniforms.t.value = t; } target.material.uniforms.t.value = t;
      if (!job && rest < 0 && s.free && s.y < 1 && !s.flying) { const j = JOBS.find(j => Math.hypot(j.spot[0] - s.x, j.spot[1] - s.z) < 2.3); if (j) start(j, s); }
      let text = ''; if (job) { if (job.time && !s.out) left -= dt; const [ok, words] = work(s, dt); text = words + (job.time ? ` · ${Math.floor(Math.max(0, left) / 60)}:${String(Math.floor(Math.max(0, left) % 60)).padStart(2, '0')}` : ''); if (ok) { if (step + 1 < job.steps.length) begin(s, step + 1); else { stop(true); text = ''; } } else if (job.time && left <= 0) { stop(false, 'Out of time. Everybody saw.'); text = ''; } }
      if (text !== said) { said = text; goal.textContent = text; goal.classList.toggle('on', !!text); } if (dash.textContent !== line) dash.textContent = line; level = Math.round(level); if (level !== heat) { heat = level; bank.lastChild.replaceChildren(...Array.from({ length: level ? 5 : 0 }, (_, i) => { const e = document.createElement('i'); e.textContent = '📋'; e.className = i < level ? 'on' : ''; return e; })); }
      const n = zone(s.x, s.z, s.y); if (n !== next) { next = n; dwell = 0; } else if ((dwell += dt) > .7 && n !== was && n >= 0) { was = n; const [a, b] = ZONES[n]; place.replaceChildren(a); const q = document.createElement('small'); q.textContent = b; place.append(q); place.classList.add('on'); zoneFor = 3.4; } if ((zoneFor -= dt) < 0) place.classList.remove('on');
    },
  };
}
