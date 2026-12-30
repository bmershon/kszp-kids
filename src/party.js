// Other people's golf carts. One player hosts; everybody else tells the host where they are and hears about everyone back.
// The host drives the white carts. Crashes and people going over are told to everybody the moment they happen, and each phone plays them out itself.
import * as THREE from 'three';
import { playerCart } from './carts.js';
import { code, makeTie } from './net.js';
import { stand } from './people.js';

export const COLORS = ['#19c37d', '#ff3b30', '#2f7bff', '#ffb300', '#c04bff', '#ff5fa8', '#00c8d7', '#ff7a1a']; // never white: white is nobody
const NAMES = ['Captain Tailwind', 'Hot Start', 'Two Zins', 'Ground Loop', 'Crosswind', 'Beer Can Bob', 'Prop Strike', 'Cousin Randy', 'Low Oil', 'Left Traffic'], MAX = COLORS.length;
const num = (v, lo, hi) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0, tidy = s => String(s ?? '').replace(/[^\p{L}\p{N} .!?'_-]/gu, '').trim().slice(0, 14) || 'Somebody';
const keep = (store, k, make) => { try { let v = store.getItem(k); if (!v) store.setItem(k, v = make()); return v; } catch { return make(); } };

/** game: { scene, environment, cloth, ride, carts, people, rc, calm, status(): { angle, bird, out, falling }, arrive(x, z, heading), paint(color), say(text, small), rammed({ vx, vz, force, by }) } */
export function makeParty(game) {
  const { scene, ride, carts, people } = game, others = new Map(), tags = new Map(), shell = new THREE.SphereGeometry(1, 28, 18), ring = new THREE.RingGeometry(.72, 1, 48).rotateX(-Math.PI / 2);
  let net = null, mode = '', slot = 0, slots = new Map(), invite = '', reply = '', sent = 0, clock = 0, state = '', name = keep(localStorage, 'kszp-name', () => NAMES[Math.floor(Math.random() * NAMES.length)]);

  // --- what another player looks like ---
  function glow(color) {
    const c = new THREE.Color(color), group = new THREE.Group(), pulse = { value: 0 };
    const aura = new THREE.Mesh(shell, new THREE.ShaderMaterial({ uniforms: { c: { value: c }, pulse }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 c; uniform float pulse; varying vec3 n, v; void main() { float f = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c * (.1 + 1.5 * f * f * f * smoothstep(1., .82, f)) * (1. + .25 * pulse), 1.); }' }));
    aura.scale.set(1.25, 1.5, 1.85); aura.position.y = 1.05; aura.renderOrder = 4; const halo = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.position.y = .04; halo.scale.set(1.7, 1, 2.1); group.add(aura, halo); return { group, pulse, aura, halo };
  }
  function tag(text, color) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 96; g.font = '800 54px system-ui, sans-serif'; const w = Math.min(480, g.measureText(text).width + 56); g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(256 - w / 2, 8, w, 80, 40); g.fill(); g.lineWidth = 5; g.strokeStyle = color; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50, 440);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(.42, .079, 1); s.position.y = 3; s.renderOrder = 20; return s;
  }
  function meet(id, called) {
    const o = others.get(id); if (o) { if (o.name !== called) { o.name = called; o.group.remove(o.tag); o.tag.material.map.dispose(); o.tag.material.dispose(); o.group.add(o.tag = tag(called, COLORS[id])); } return o; }
    const group = new THREE.Group(), lean = new THREE.Group(), cart = playerCart(game.environment, COLORS[id]), foot = stand(game.cloth, { coat: COLORS[id], legs: '#2d3b57' }), board = new THREE.Mesh(new THREE.BoxGeometry(.24, .07, .74), new THREE.MeshStandardMaterial({ color: '#17181b', roughness: .6 })), light = glow(COLORS[id]), sign = tag(called, COLORS[id]);
    board.position.y = .16; foot.group.position.y = .2; foot.group.rotation.y = -Math.PI / 2; lean.add(cart.group, foot.group, board); group.add(lean, light.group, sign); group.rotation.order = 'YXZ'; group.visible = false; scene.add(group);
    const n = { id, name: called, group, lean, cart, foot, board, light, tag: sign, x: 0, y: 0, z: 0, heading: 0, angle: 0, s: null, age: 0, cool: 0 }; others.set(id, n); return n;
  }
  function leave(id) { const o = others.get(id); if (!o) return; others.delete(id); scene.remove(o.group); o.tag.material.map.dispose(); o.tag.material.dispose(); o.light.aura.material.dispose(); o.light.halo.material.dispose(); o.cart.dispose(); }
  function hear(id, s) { // where somebody is: [x, y, z, heading, speed, angle, flags]
    const o = others.get(id); if (!o || !Array.isArray(s)) return; const first = !o.s; o.s = { x: num(s[0], -4500, 4500), y: num(s[1], -20, 2000), z: num(s[2], -4500, 4500), heading: num(s[3], -1e4, 1e4), speed: num(s[4], -30, 120), angle: num(s[5], -3, 3), flags: num(s[6], 0, 255) | 0 }; o.age = 0;
    if (first || Math.hypot(o.s.x - o.x, o.s.z - o.z) > 14) Object.assign(o, { x: o.s.x, y: o.s.y, z: o.s.z, heading: o.s.heading }); // woke up somewhere else
  }
  const mine = () => { const s = game.status(), r = v => Math.round(v * 100) / 100; return [r(ride.x), r(ride.y), r(ride.z), r(ride.heading), r(s.fast ?? ride.speed), r(s.angle), (ride.cart ? 1 : 0) | (s.bird ? 2 : 0) | (s.out ? 4 : 0) | (ride.aboard || ride.walk ? 8 : 0) | (s.falling ? 16 : 0) | (s.wings ? 32 : 0) | (s.rotor ? 64 : 0) | (s.basket ? 128 : 0)]; };

  // --- things that happen ---
  const tell = e => { if (mode === 'host') net.sure({ t: 'e', e }); else if (mode === 'join') net.sure({ t: 'e', e }); };
  function happen(e) { if (!e || typeof e !== 'object') return; if (e.k === 'crash') carts.play(e); else if (e.k === 'pete') game.pete.glare(); else people.play(e); }
  function ram(m, by) { game.rammed({ vx: num(m.vx, -25, 25), vz: num(m.vz, -25, 25), force: num(m.force, 0, 40), by: others.get(by)?.name ?? 'Somebody' }); const o = others.get(by); if (o) o.cool = 1.5; }
  const roster = () => [[0, name], ...[...slots].map(([, p]) => [p.slot, p.name])];
  function gather(list) { const here = new Set(); for (const [id, n] of Array.isArray(list) ? list.slice(0, MAX) : []) { const i = num(id, 0, MAX - 1) | 0; if (i === slot) continue; here.add(i); if (!others.has(i)) game.say(`${tidy(n)} is here.`); meet(i, tidy(n)); } for (const [id, o] of others) if (!here.has(id)) { game.say(`${o.name} left.`); leave(id); } show(); }
  function begin() { carts.tell = people.tell = tell; }
  function end() { carts.tell = people.tell = null; carts.follow(null); game.truck.follow(null); game.pete.follow(null); for (const id of [...others.keys()]) leave(id); slots.clear(); }

  // Everybody has one connection, to the host. ties: the host's, by call sign; the reply to an invitation says which one it answers.
  const ties = new Map(), all = (how, m, not) => { for (const [who, t] of ties) if (t.up && who !== not) t[how](m); };
  const hosting = { fast: (m, not) => all('fast', m, not), sure: (m, not) => all('sure', m, not), to: (who, m) => ties.get(who)?.sure(m), close() { all('sure', { t: 'bye' }); setTimeout(() => { for (const t of [...ties.values()]) t.close(); ties.clear(); }, 200); } };
  function startHost() {
    if (net) return; mode = 'host'; slot = 0; carts.trim(5); game.paint(COLORS[0]); begin(); state = 'open'; net = hosting; fresh(); show();
  }
  async function makeInvite() { // the host makes them all, whoever is going to send them
    const waiting = [...ties].filter(([, t]) => !t.up); for (const [who, t] of waiting.slice(0, Math.max(0, waiting.length - 11))) { t.close(); ties.delete(who); } // nobody ever answered
    const who = code(5), tie = makeTie({ up() { /* they say hello first */ }, down() { ties.delete(who); if (slots.delete(who)) { gather(roster()); net?.sure({ t: 'who', all: roster() }); } }, data: (_, m) => heard(who, m) }); ties.set(who, tie); return `${who}~${await tie.offer()}`;
  }
  function heard(who, m) {
    const p = slots.get(who); if (mode !== 'host') return;
    if (m.t === 'me') { if (!p) { const used = new Set([...slots.values()].map(q => q.slot)), free = COLORS.findIndex((_, i) => i && !used.has(i)); if (free < 0) { net.to(who, { t: 'full' }); return; } slots.set(who, { slot: free, name: tidy(m.name) }); } else p.name = tidy(m.name);
      if (!m.again) net.to(who, { t: 'hi', slot: slots.get(who).slot, at: [ride.x, ride.z, ride.heading], cast: people.cast() }); gather(roster()); net.sure({ t: 'who', all: roster() }); }
    else if (!p) return; else if (m.t === 'p') hear(p.slot, m.s); else if (m.t === 'e') { happen(m.e); net.sure({ t: 'e', e: m.e }, who); }
    else if (m.t === 'invite') makeInvite().then(s => net?.to(who, { t: 'invite', s })).catch(() => {}); else if (m.t === 'reply') accept(m.s);
    else if (m.t === 'ram') { if (m.to === 0) ram(m, p.slot); else { const to = [...slots].find(([, q]) => q.slot === m.to); if (to) net.to(to[0], { t: 'ram', vx: m.vx, vz: m.vz, force: m.force, from: p.slot }); } }
  }
  const took = new Set();
  /** A reply came back: from a tapped text, or pasted. */
  function accept(said) {
    const s = String(said).trim().replace(/^[\s\S]*#reply=/, '').split(/\s/)[0], cut = s.indexOf('~'), who = s.slice(0, cut); if (cut < 1 || took.has(s) || !net) return false;
    if (mode === 'join') { took.add(s); net.sure({ t: 'reply', s }); return true; }
    const tie = ties.get(who); if (!tie || tie.up) return false; took.add(s); tie.accept(s.slice(cut + 1)).then(() => { game.say('Connecting…'); }).catch(() => game.say('That reply did not work.', 'Send them a new link.')); return true;
  }
  async function startJoin(said) {
    if (net) return; mode = 'join'; slot = -1; reply = ''; state = 'Writing your reply…'; panel.hidden = false; const cut = said.indexOf('~'); let ended = false;
    const tie = makeTie({ up() { tie.sure({ t: 'me', name }); }, down(_, was) { if (ended || net !== tie) return; net = null; mode = ''; slot = -1; end(); state = ''; if (was) game.say('Lost the host.', 'Ask for a new link to get back in.'); show(); },
      data(_, m) {
        if (m.t === 'hi') { slot = num(m.slot, 1, MAX - 1) | 0; state = 'open'; reply = ''; panel.hidden = true; carts.trim(5); carts.follow([]); if (Array.isArray(m.cast)) people.recast(m.cast.slice(0, 160)); game.rc.adopt(people.list.filter(p => p.rc)); game.paint(COLORS[slot]); begin(); if (Array.isArray(m.at)) game.arrive(num(m.at[0], -900, 900), num(m.at[1], -600, 900), num(m.at[2], -1e4, 1e4)); try { history.replaceState(null, '', location.pathname + location.search); } catch { /* fine */ } fresh(); show(); }
        else if (m.t === 'full' || m.t === 'bye') { ended = true; net = null; mode = ''; end(); tie.close(); state = ''; game.say(m.t === 'full' ? 'That game is full.' : 'The host went home.', 'You have the airport to yourself.'); show(); }
        else if (slot < 0) return; else if (m.t === 'who') gather(m.all); else if (m.t === 'e') happen(m.e); else if (m.t === 'ram') ram(m, num(m.from, 0, MAX - 1) | 0); else if (m.t === 'invite') { invite = String(m.s); show(); }
        else if (m.t === 'w') { if (Array.isArray(m.p)) for (const p of m.p) if (Array.isArray(p) && p[0] !== slot) hear(p[0], p[1]); if (Array.isArray(m.c)) carts.follow(m.c); game.truck.follow(m.r ?? []); game.pete.follow(m.m ?? NaN); }
      } }); net = tie; show();
    try { reply = `${said.slice(0, cut)}~${await tie.answer(said.slice(cut + 1))}`; state = 'Text your reply back'; } catch { ended = true; net = null; mode = ''; tie.close(); state = ''; game.say('That link did not work.', 'Ask for a new one.'); panel.hidden = true; } show();
  }
  function stop() { if (!net) return; const n = net; net = null; mode = ''; state = ''; invite = reply = ''; end(); n.close(); show(); }
  /** Every buddy needs their own link, so there is always a new one ready. */
  function fresh() { invite = ''; show(); if (mode === 'host') makeInvite().then(s => { invite = s; show(); }).catch(() => { state = 'This browser cannot do multiplayer.'; show(); }); else if (mode === 'join' && slot > 0) net.sure({ t: 'invite' }); }
  function look() { // a reply tapped in Messages opens another tab, which leaves it here
    if (!net) return; let note = null; try { note = JSON.parse(localStorage.getItem('kszp-reply')); } catch { return; } if (note && Date.now() - note.at < 6e5 && accept(note.said)) { try { localStorage.removeItem('kszp-reply'); } catch { /* fine */ } }
  }
  addEventListener('storage', look); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); }); setInterval(look, 1500); try { new BroadcastChannel('kszp').onmessage = look; } catch { /* the note is enough */ }

  // --- buttons ---
  const el = (tagName, props = {}, ...kids) => { const e = Object.assign(document.createElement(tagName), props); e.append(...kids); return e; };
  const chip = el('button', { id: 'party', type: 'button' }), link = el('output', { id: 'party-link' }), note = el('p', { id: 'party-note' }), who = el('ul', { id: 'party-who' }), field = el('input', { id: 'party-name', maxLength: 14, value: name, autocomplete: 'off', spellcheck: false });
  const text = el('a', { id: 'party-text', className: 'go' }), copy = el('button', { id: 'party-copy', type: 'button', className: 'go', textContent: 'COPY IT' }), quit = el('button', { id: 'party-quit', type: 'button', textContent: 'Leave the game' }), close = el('button', { type: 'button', textContent: 'Back to driving' }), paste = el('input', { id: 'party-paste', placeholder: 'Paste a reply here', autocomplete: 'off', spellcheck: false }), title = el('h2');
  const panel = el('div', { id: 'party-panel', hidden: true }, title, note, el('label', {}, 'Your name', field), el('div', { className: 'row' }, text, copy), paste, who, el('div', { className: 'row small' }, quit, close)); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Multiplayer');
  document.body.append(chip, panel); for (const e of ['keydown', 'keyup']) panel.addEventListener(e, x => { if (x.key === 'Escape') panel.hidden = true; x.stopPropagation(); }); // typing is not driving
  const url = () => `${location.origin}${location.pathname}#${reply ? 'reply' : 'join'}=${reply || invite}`, body = () => (reply ? 'Tap this to let me in: ' : 'Golf carts at Santa Paula. Get in: ') + url(), used = () => { if (!reply) setTimeout(fresh, 900); };
  chip.onclick = () => { if (!net) startHost(); panel.hidden = !panel.hidden; chip.blur(); show(); }; close.onclick = () => { panel.hidden = true; }; quit.onclick = () => { stop(); panel.hidden = true; }; text.onclick = e => { if (!reply && !invite) e.preventDefault(); else used(); };
  copy.onclick = async () => { if (!reply && !invite) return; const s = url(); try { await navigator.clipboard.writeText(s); copy.textContent = 'COPIED'; used(); } catch { paste.hidden = false; paste.value = s; paste.select(); copy.textContent = 'COPY IT BELOW'; } setTimeout(() => { copy.textContent = 'COPY IT'; }, 1800); };
  paste.oninput = () => { if (accept(paste.value)) paste.value = ''; };
  field.onchange = () => { name = field.value = tidy(field.value); try { localStorage.setItem('kszp-name', name); } catch { /* fine */ } if (mode === 'join') net.sure({ t: 'me', name, again: true }); else if (mode === 'host') net.sure({ t: 'who', all: roster() }); show(); };
  function show() {
    const n = others.size + 1, ok = state === 'open', wait = !reply && !invite; chip.textContent = !net ? 'HOST' : ok ? `${n} HERE · INVITE` : state; chip.classList.toggle('live', !!net && ok);
    title.textContent = reply || (mode === 'join' && !ok) ? 'Almost in' : 'Bring your buddies'; text.textContent = reply ? 'TEXT YOUR REPLY' : wait ? 'ONE MOMENT…' : 'TEXT A BUDDY'; text.classList.toggle('wait', wait); paste.hidden = !!reply || !ok;
    note.textContent = reply ? 'Text this reply to whoever sent you the link. When they tap it, you are in. Come straight back here and keep this page open.' : mode === 'join' && !ok ? 'Working out how to reach them…' : 'Each link lets in one buddy. They text you a reply; tap it, then come back to this tab. Everybody who is in can invite more. Keep this page open.';
    if (!wait) text.href = `sms:?&body=${encodeURIComponent(body())}`; else text.removeAttribute('href'); who.replaceChildren(...[[slot, name + ' (you)'], ...[...others.values()].map(o => [o.id, o.name])].map(([i, t]) => { const li = el('li', { textContent: t }); li.style.setProperty('--c', COLORS[Math.max(0, i)]); return li; }));
  }

  /** Once a frame. */
  function update(dt, t) {
    if (!net) return; clock += dt; const ease = 1 - Math.exp(-11 * dt);
    if (clock - sent > 1 / 15) { sent = clock; if (mode === 'host') { if (others.size) net.fast({ t: 'w', p: [[0, mine()], ...[...others.values()].filter(o => o.s).map(o => [o.id, [o.s.x, o.s.y, o.s.z, o.s.heading, o.s.speed, o.s.angle, o.s.flags]])], c: carts.states(), r: game.truck.state(), m: game.pete.state() }); } else if (slot > 0) net.fast({ t: 'p', s: mine() }); }
    const vx = -Math.sin(ride.heading) * ride.speed, vz = -Math.cos(ride.heading) * ride.speed, st = game.status();
    for (const o of others.values()) {
      const s = o.s; o.group.visible = !!s; if (!s) continue; o.age += dt; o.cool -= dt; const go = s.speed * Math.min(.3, o.age), cart = !!(s.flags & 1) && !(s.flags & 8), turn = Math.atan2(Math.sin(s.heading - o.heading), Math.cos(s.heading - o.heading));
      o.heading += turn * ease; o.x += (s.x - Math.sin(s.heading) * go - o.x) * ease; o.z += (s.z - Math.cos(s.heading) * go - o.z) * ease; o.y += (s.y - o.y) * ease; o.angle += (s.angle - o.angle) * ease; o.group.position.set(o.x, o.y, o.z); o.group.rotation.y = o.heading; o.lean.rotation.z = o.angle; o.lean.position.y = .58 * Math.sin(Math.abs(o.angle));
      o.cart.group.visible = cart; o.foot.group.visible = !cart; o.board.visible = !cart && !(s.flags & 8); const up = s.flags & 224; if (up && o.kind !== up) { o.kind = up; o.plane?.removeFromParent(); o.plane = game.plane(up === 64, up === 128); o.lean.add(o.plane); } if (o.plane) o.plane.visible = !!up; if (up) o.cart.group.visible = o.foot.group.visible = o.board.visible = false; o.cart.pose(s.speed, turn, !!(s.flags & 2), Math.atan2(-((ride.x - o.x) * Math.cos(o.heading) - (ride.z - o.z) * Math.sin(o.heading)), -((ride.x - o.x) * Math.sin(o.heading) + (ride.z - o.z) * Math.cos(o.heading))), dt); o.foot.arm.rotation.x = s.flags & 2 ? 2.7 : .1;
      o.light.pulse.value = game.calm() ? 0 : Math.sin(t * 2.4 + o.id); o.light.aura.scale.set(cart ? 1.25 : .7, cart ? 1.5 : 1.3, cart ? 1.85 : .7); o.light.halo.scale.set(cart ? 1.7 : .9, 1, cart ? 2.1 : .9); o.tag.material.opacity = s.flags & 4 ? .45 : 1;
      // Ramming each other.
      const dx = o.x - ride.x, dz = o.z - ride.z, d = Math.hypot(dx, dz); if (o.cool > 0 || d > 1.75 || Math.abs(o.y - ride.y) > 1 || s.flags & 252 || st.wings || st.out || st.falling || ride.aboard || ride.walk) continue;
      const px = vx + Math.sin(s.heading) * s.speed, pz = vz + Math.cos(s.heading) * s.speed, force = Math.hypot(px, pz); if (force < 2 || px * dx + pz * dz < 0) continue; o.cool = 1.5;
      const m = { t: 'ram', to: o.id, vx: .75 * px, vz: .75 * pz, force }; if (mode === 'host') { const to = [...slots].find(([, q]) => q.slot === o.id); if (to) net.to(to[0], { ...m, from: 0 }); } else net.sure(m); game.rammed({ vx: -.45 * px, vz: -.45 * pz, force: force * .6, by: '' });
    }
  }
  const answer = () => { if (location.hash.startsWith('#join=')) startJoin(decodeURIComponent(location.hash.slice(6))); else if (location.hash.startsWith('#reply=')) accept(decodeURIComponent(location.hash.slice(7))); }; addEventListener('hashchange', answer); answer(); show();
  setInterval(() => { const now = performance.now(); if (mode === 'join' && net?.up && now - net.heard > 45000) net.close(); }, 5000);
  return { update, others, ties, get mode() { return mode; }, get state() { return state; }, get slot() { return slot; }, get invite() { return invite; }, get reply() { return reply; }, accept };
}
