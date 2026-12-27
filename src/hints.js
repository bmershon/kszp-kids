// A ghosted key beside the thing it works, one at a time: press it and the next one turns up somewhere else.
import * as THREE from 'three';

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
const STEPS = [ // cart: only in the cart (true) or only on the Onewheel (false); at: a place from rider.spot()
  { codes: ARROWS, keys: ['▲', '◀', '▼', '▶'], cart: true, label: 'drive', at: 'wheel' },
  { codes: ARROWS, keys: ['▲', '◀', '▼', '▶'], cart: false, label: 'ride', at: 'board' },
  { codes: ['KeyZ'], keys: ['Z'], cart: true, label: 'pop a zin', at: 'held' },
  { codes: ['KeyB'], keys: ['B'], cart: true, label: 'drink the beer', at: 'cup' },
  { codes: ['KeyB'], keys: ['B'], cart: false, label: 'sip the beer', at: 'held' },
  { codes: ['Enter', 'NumpadEnter'], keys: ['Enter'], label: 'say hello', at: 'right' },
  { codes: ['KeyC'], keys: ['C'], cart: true, label: 'hop on the Onewheel', at: 'feet' },
  { codes: ['KeyT'], keys: ['T'], label: 'get drunk', at: 'held' },
  { codes: ['Space'], keys: ['Space'], label: 'black out', at: 'feet' },
];

export function makeHints(rider, camera) {
  const box = document.createElement('div'); box.id = 'hint'; box.setAttribute('aria-hidden', 'true'); document.body.append(box); // #help says it all in words
  const done = new Set(), p = new THREE.Vector3(); let shown = null, wait = 1.5, cart = true, bw = 0, bh = 0; const touch = matchMedia('(pointer: coarse)');
  const fits = s => !done.has(s) && (s.cart === undefined || s.cart === cart);
  const press = code => {
    for (const s of STEPS) if (fits(s) && s.codes.includes(code)) { done.add(s); if (s === shown) { box.classList.add('pressed'); wait = .7; } }
  };
  addEventListener('keydown', e => { if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) press(e.code); });
  function show(s) {
    shown = s; box.className = ''; box.replaceChildren(); if (!s) return;
    const caps = document.createElement('span'), label = document.createElement('span'); caps.className = s.keys.length > 1 ? 'keys arrows' : 'keys'; label.textContent = s.label;
    for (const k of s.keys) { const cap = document.createElement('kbd'); cap.textContent = k; caps.append(cap); }
    box.append(caps, label); bw = box.offsetWidth / 2 + 14; bh = box.offsetHeight / 2;
  }
  /** quiet: no hints right now, such as flat on your back or with your eyes shut. */
  function update(inCart, quiet, dt) {
    if (touch.matches) return; cart = inCart; wait -= dt;
    if (wait <= 0 && (!shown || !fits(shown))) show(STEPS.find(fits) ?? null);
    box.classList.toggle('on', !!shown && !quiet && (fits(shown) || wait > .35));
    if (!shown) return;
    rider.group.localToWorld(rider.spot(shown.at, p)); camera.updateMatrixWorld(); p.applyMatrix4(camera.matrixWorldInverse);
    const behind = p.z > -.01; p.applyMatrix4(camera.projectionMatrix);
    // Look away and it waits at the edge of the screen.
    const w = innerWidth, h = innerHeight;
    const x = behind ? w / 2 : (p.x + 1) / 2 * w, y = behind ? h : (1 - p.y) / 2 * h;
    box.style.transform = `translate(${Math.max(bw, Math.min(w - bw, x))}px, ${Math.max(bh + 50, Math.min(h - bh - 54, y))}px) translate(-50%, -50%)`;
  }
  return { update, press }; // press: the same thing, done with the mouse
}
