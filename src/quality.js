// Phones get a lighter field: fewer cans, plainer materials, smaller shadows. ?lite=1 or ?lite=0 picks one by hand.
import * as THREE from 'three';
const asked = new URLSearchParams(location.search).get('lite');
export const LITE = asked !== null ? asked !== '0' : matchMedia('(pointer: coarse)').matches;
/** Paint, cloth and skin. Without their sheen and lacquer on phones, which cost a lot for what they show. */
export const physical = o => {
  if (!LITE) return new THREE.MeshPhysicalMaterial(o);
  const plain = {}; for (const k in o) if (!/^(sheen|clearcoat)/.test(k)) plain[k] = o[k]; return new THREE.MeshStandardMaterial(plain);
};

/** Drops the resolution a step at a time while frames are slow, and puts a step back if it did not help. */
export function makePacer(max, set) {
  let ratio = max, before = 0, was = 0, off = false; const times = [], least = Math.min(max, LITE ? .8 : 1);
  return ms => { // time of each frame
    const d = ms - before; before = ms; if (off || d > 200 || d <= 0) return; // hidden tab, or a one-off hitch
    if (times.push(d) < 75) return;
    const typical = times.sort((a, b) => a - b)[37]; times.length = 0;
    if (was && typical > was * .93) { set(ratio = Math.min(max, ratio / .82)); off = true; return; } // something else is the limit
    was = 0; if (typical > 21 && ratio > least) { was = typical; set(ratio = Math.max(least, ratio * .82)); }
  };
}
