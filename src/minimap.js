// The field from above, in the corner. Tap it for the whole airport, with who is where and what they think they are doing.
import { APRONS, BUILDINGS, CORE, GRASS, HANGARS, ROADS, TAXI_LINES } from './map.js';
import { paved, roof } from './airport.js';
import { edge } from './river.js';
import { LITE } from './quality.js';
import { LADDER } from './slide.js';
import { PUMP } from './taxi.js';
const X0 = -520, X1 = 450, Z0 = -275, Z1 = 135, W = X1 - X0, H = Z1 - Z0, S = LITE ? 1.5 : 2;
const DRIVERS = ['Gary', 'Linda', 'Duane', 'Barb', 'Chuck', 'Rhonda', 'Merle', 'Dale'], mph = v => `${Math.round(Math.abs(v) * 2.237)} mph`;

/** The part that never moves, drawn once. */
function paper() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W * S; c.height = H * S; g.scale(S, S); g.translate(-X0, -Z0);
  const poly = (p, close = true) => { g.beginPath(); p.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); if (close) g.closePath(); }, box = ([x, z, a, l, w]) => { g.save(); g.translate(x, z); g.rotate(a); g.fillRect(-l / 2, -w / 2, l, w); g.strokeRect(-l / 2, -w / 2, l, w); g.restore(); };
  g.fillStyle = '#5b5a3a'; g.fillRect(X0, Z0, W, H); g.fillStyle = '#a08a63'; g.beginPath(); g.moveTo(X0, Z1); for (let x = X0; x <= X1; x += 6) g.lineTo(x, edge(x) + 2.5); g.lineTo(X1, Z1); g.fill(); // the riverbed
  g.fillStyle = '#6d6b4a'; poly(CORE); g.fill(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#4a4b50'; for (const [w, p] of ROADS) { g.lineWidth = w; poly(p, false); g.stroke(); } g.fillStyle = '#4a4b50'; for (const p of APRONS) { poly(p); g.fill(); }
  g.fillStyle = '#6d6b4a'; for (const [x, z, a, b] of GRASS) g.fillRect(x, z, a - x, b - z); g.fillStyle = '#2f3136'; g.fillRect(-406, -9.1, 812, 18.2); g.strokeStyle = '#f2efe6'; g.lineWidth = 1.6; g.setLineDash([14, 11]); poly([[-370, 0], [370, 0]], false); g.stroke(); g.setLineDash([]); g.fillStyle = '#f2efe6'; g.font = '800 17px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('22', 391, 0); g.fillText('4', -391, 0);
  g.strokeStyle = '#e8b820'; g.lineWidth = 1.2; for (const p of TAXI_LINES) { poly(p, false); g.stroke(); } g.strokeStyle = '#2a2017'; g.lineWidth = .8; g.fillStyle = '#7d766c'; BUILDINGS.forEach(box); g.fillStyle = '#b9a58c'; HANGARS.forEach(box); return c;
}
function where(x, z, y = 0) {
  if (y > 2) return roof(x, z) ? 'on a roof' : 'in the air'; if (Math.abs(z) < 10 && Math.abs(x) < 410) return 'on the runway'; if (z > edge(x) + 2) return 'in the riverbed'; if (!paved(x, z)) return 'in the grass'; return z > -46 && z < -12 ? 'on the taxiway' : z < -46 ? 'in the hangar rows' : 'on the ramp';
}

/** world: { ride, me(): what you are up to, party, carts, truck, people, rc, pitts, stray, karen }. */
export function makeMinimap(world, COLORS) {
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, small = el('canvas'), big = el('canvas'), list = el('ul'), shut = el('button', { type: 'button', textContent: '✕', ariaLabel: 'Close the map' });
  const corner = el('button', { id: 'map', type: 'button', ariaLabel: 'Open the map' }, small), sheet = el('div', { id: 'map-sheet', hidden: true }, el('h2', { textContent: 'Who is doing what' }), shut, big, list); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Airport map'); document.body.append(corner, sheet);
  let base = null, clock = 9, said = ''; const show = on => { sheet.hidden = !on; clock = 9; corner.blur(); }; corner.onclick = () => show(sheet.hidden); shut.onclick = () => { show(false); shut.blur(); }; addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });

  /** Everybody: { x, z, a (which way, if it shows), color, size, name, doing, kind }. */
  function roll() {
    const { ride, party, carts, truck, pete, people, rc, pitts, stray, karen } = world, all = [], add = (kind, name, x, z, color, size, doing, a) => all.push({ kind, name, x, z, color, size, doing, a }), crowd = { fine: 0, down: 0, scared: 0, rude: 0 };
    for (const p of people.list) { const k = p.fall ? 'down' : p.mood === 'rude' ? 'rude' : p.mood || p.leap >= 0 ? 'scared' : 'fine'; if (!p.rc) crowd[k]++; add('person', '', p.x, p.z, k === 'fine' ? '#ffe2b8' : k === 'down' ? '#ff4b3a' : '#ffb13a', 1.5); }
    carts.list.forEach((k, i) => { if (!k.off) add('cart', DRIVERS[i], k.x, k.z, k.crash?.fire ? '#ff6a1a' : '#ffffff', 3, k.crash ? k.crash.fire ? 'on fire' : 'upside down' : k === ride.aboard ? 'giving you a ride' : k.dazed > 0 ? 'seeing stars' : k.rude > 0 ? 'flipping you off' : `driving ${where(k.x, k.z)}`, k.heading); });
    add('truck', 'Blue pickup', truck.x, truck.z, '#3f74ff', 5, truck.speed < .2 ? 'waiting for somebody to move' : `crawling along at ${mph(truck.speed)} ${where(truck.x, truck.z)}`, truck.heading);
    add('pete', 'Pete', pete.x, pete.z, '#8fe04a', 4, pete.staring ? 'staring at you' : 'mowing the grass', pete.heading);
    rc.list.forEach((p, i) => { if (p.idle || !p.pilot) return; const g = p.group.position; add('plane', '', g.x, g.z, '#ff7ad9', 2); add('pilot', `RC pilot ${i + 1}`, p.pilot.x, p.pilot.z, '#ff7ad9', 2, p.pilot.fall ? 'flat on the pavement' : p.pilot.mood ? 'running from you' : 'flying an airplane over the runway'); });
    { const g = pitts.group.position; add('pitts', 'The Pitts', g.x, g.z, '#ff3b30', 4.5, pitts.busy ? 'coming for you' : `aerobatics at ${Math.max(0, Math.round(g.y * 3.28 / 10) * 10)} ft`); }
    { add('stray', 'Wrong Way', stray.x, stray.z, '#ffd23a', 4.5, stray.rolling ? 'landing without looking' : 'in the wrong pattern, dropping coolers', stray.heading); } if (karen.mode) add('karen', 'Airport management', karen.x, karen.z, '#ffa64d', 4, karen.mode === 'chase' ? 'looking for you' : 'giving a sobriety test');
    for (const o of party.others.values()) if (o.s) add('player', o.name, o.x, o.z, COLORS[o.id], 4.5, o.s.flags & 4 ? 'blacked out' : o.s.flags & 16 ? 'falling off a roof' : `${o.s.flags & 8 ? 'getting a ride' : Math.abs(o.s.speed) < .5 ? 'parked' : `${o.s.flags & 1 ? 'driving' : 'on the Onewheel'}, ${mph(o.s.speed)},`} ${where(o.x, o.z, o.y)}${o.s.flags & 2 ? ', finger up' : ''}`, o.heading);
    for (const a of world.fleet?.list ?? []) if (!a.gone) add('parked', a.spec.balloon ? 'Balloon' : '', a.x, a.z, a.spec.balloon ? '#ff5a3c' : a.spec.heli ? '#ffd23c' : '#9fd0ff', a.spec.balloon ? 4 : 2, '', a.heading);
    add('slide', 'Fuel pump: rides', PUMP.x, PUMP.z, '#ffb024', 4, '');
    add('slide', 'Water slide', LADDER.x, LADDER.z, '#2fd0c8', 4, '');
    for (const b of world.blips?.() ?? []) add('job', b.name, b.x, b.z, b.target ? '#38d6ff' : b.done ? '#5a8a60' : '#ffb024', b.target ? 6 : 4.5);
    add('you', 'You', ride.x, ride.z, COLORS[Math.max(0, party.slot)], 5, world.me() || `${ride.cart ? 'driving' : 'on the Onewheel'}, ${mph(ride.speed)}, ${where(ride.x, ride.z, ride.y)}`, ride.heading); return { all, crowd };
  }
  function draw(canvas, all, cx, cz, scale, names) { // scale: pixels to the metre
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height, dot = Math.min(devicePixelRatio, 2); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#5b5a3a'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.drawImage(base, w / 2 + (X0 - cx) * scale, h / 2 + (Z0 - cz) * scale, W * scale, H * scale); const labels = [];
    for (const p of all) {
      const x = w / 2 + (p.x - cx) * scale, y = h / 2 + (p.z - cz) * scale, r = p.size * dot * (names ? 1 : .85); if (!names && p.kind === 'you') { /* always in the middle */ } else if (x < -9 || y < -9 || x > w + 9 || y > h + 9) { if (!['player', 'truck'].includes(p.kind) && p.color !== '#38d6ff') continue; const k = Math.min((w / 2 - 6) / Math.abs(x - w / 2), (h / 2 - 6) / Math.abs(y - h / 2)); g.fillStyle = p.color; g.beginPath(); g.arc(w / 2 + (x - w / 2) * k, h / 2 + (y - h / 2) * k, 3 * dot, 0, 7); g.fill(); continue; } // which way to somebody off the edge
      g.save(); g.translate(x, y); g.fillStyle = p.color; g.strokeStyle = p.kind === 'you' ? '#fff' : '#000'; g.lineWidth = (p.kind === 'you' ? 1.8 : 1) * dot; if (p.kind === 'player' || p.kind === 'you') { g.shadowColor = p.color; g.shadowBlur = 8 * dot; }
      g.beginPath(); if (p.a !== undefined) { g.rotate(-p.a); g.moveTo(0, -1.5 * r); g.lineTo(r, r); g.lineTo(0, .5 * r); g.lineTo(-r, r); g.closePath(); } else g.arc(0, 0, r, 0, 7); g.fill(); g.shadowBlur = 0; if (p.size > 1.5) g.stroke(); g.restore(); if (names && p.name && !['cart', 'pilot'].includes(p.kind)) labels.push([p, x, y]);
    }
    g.font = `700 ${11 * dot}px system-ui, sans-serif`; g.textBaseline = 'middle'; g.lineWidth = 3 * dot; g.strokeStyle = '#000b'; for (const [p, x, y] of labels) { const wide = g.measureText(p.name).width, left = x + 9 * dot + wide > w ? x - 9 * dot - wide : x + 9 * dot, up = Math.max(8 * dot, Math.min(h - 8 * dot, y)); g.strokeText(p.name, left, up); g.fillStyle = '#fff'; g.fillText(p.name, left, up); }
  }
  const fit = (c, dot) => { const w = Math.round(c.clientWidth * dot), h = Math.round(c.clientHeight * dot); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };
  /** Once a frame; it only draws ten times a second. */
  function update(dt) {
    if ((clock += dt) < .1) return; clock = 0; base ??= paper(); const { all, crowd } = roll(), dot = Math.min(devicePixelRatio, 2), { ride } = world;
    if (sheet.hidden) { fit(small, dot); draw(small, all, ride.x, ride.z, small.width / 230, false); return; }
    fit(big, dot); draw(big, all, (X0 + X1) / 2, (Z0 + Z1) / 2, Math.min(big.width / W, big.height / H), true);
    const order = ['you', 'player', 'karen', 'truck', 'pete', 'pitts', 'stray', 'cart', 'pilot'], rows = all.filter(p => p.doing).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).map(p => [p.color, p.name, p.doing, p.kind]), odd = [[crowd.down, 'flat on their backs'], [crowd.scared, 'getting out of the way'], [crowd.rude, 'flipping you off']].filter(([n]) => n).map(([n, s]) => `, ${n} ${s}`).join(''); rows.push(['#ffe2b8', 'Everybody else', `${crowd.fine} standing around with a beer${odd}`, 'crowd']);
    const now = JSON.stringify(rows); if (now === said) return; said = now; list.replaceChildren(...rows.map(([color, name, doing, kind]) => { const li = el('li', { className: kind }, el('b', { textContent: name }), ' ' + doing); li.style.setProperty('--c', color); return li; }));
  }
  return { update, show, roll, get open() { return !sheet.hidden; } };
}
