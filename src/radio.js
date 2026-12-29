// The captions over the middle of the screen.
export function makeRadio() {
  const said = document.createElement('div'); said.id = 'said'; said.setAttribute('role', 'status'); document.body.append(said); let left = 0;
  return { say(text, long = 4, small = '') { said.replaceChildren(text); if (small) { const s = document.createElement('small'); s.textContent = small; said.append(s); } said.classList.add('on'); left = long; },
    update(dt) { if ((left -= dt) < 0) said.classList.remove('on'); } };
}
