// The common traffic frequency, as subtitles, and the captions over the middle of the screen. Your own calls go downhill.
const pick = a => a[Math.floor(Math.random() * a.length)];
/** What a sentence sounds like after a few. */
export function slur(text, k) {
  if (k < .12) return text;
  const words = text.split(' ').map(w => { if (Math.random() < k * .75) w = w.replace(/s(?!h)/g, 'sh').replace(/S(?!h)/g, 'Sh').replace(/th/g, 'f'); if (Math.random() < k * .45) w = w.replace(/([aeiou])/i, (m, v) => v + v.toLowerCase().repeat(1 + Math.floor(2 * k))); if (Math.random() < k * .14) w += pick(['… uh,', '… *hic*', '… whoa,']); return w; });
  if (Math.random() < k * .4) words.push(pick(['Over. Over and over.', 'Love you guys.', 'Is this on?', 'Merry Chrishmash.', 'Tell no one.'])); return words.join(' ');
}
const S = 'Santa Paula traffic, ', LINES = {
  idle: [['cart', 'golf cart, uh, taxiing. To somewhere. Santa Paula.'], ['cart', 'golf cart, remaining in the parking lot. I think. Santa Paula.'], ['cart', 'any traffic in the area please bring ice, Santa Paula.'], ['cart', 'golf cart, inbound for the cafe with information Eggnog, Santa Paula.'], ['pitts', 'Pitts, still upside down, Santa Paula.'], ['pitts', 'Pitts, does anyone else see all the cans, Santa Paula.'], ['santa', 'heavy sleigh, right traffic runway two-two. Yes, I know. Santa Paula.'], ['other', 'Cessna one-two-three, uh, diverting to Camarillo.'], ['other', 'Cherokee on the 45, is there a man on the runway? Santa Paula.']],
  wheels: [['cart', 'golf cart, two wheels, runway two-two, Santa Paula.'], ['cart', 'golf cart is a motorcycle now, Santa Paula.']],
  flip: [['cart', 'golf cart, upside down, runway unknown, Santa Paula.'], ['other', 'someone check on golf cart. Santa Paula.']],
  roof: [['cart', 'golf cart, three thousand five hundred, uh, no. On a roof. Santa Paula.']], river: [['cart', 'golf cart, off-field landing in the river. No injuries. No water. Santa Paula.']],
  runway: [['cart', 'golf cart, back-taxi two-two, do not land on me, Santa Paula.'], ['other', 'Citabria going around for the golf cart. Again. Santa Paula.']],
  bird: [['pitts', 'Pitts. I saw that. Santa Paula.'], ['pitts', 'Pitts, breaking off the routine. This one is personal. Santa Paula.']], buzzed: [['cart', 'golf cart, that was VERY close, and I apologize, Santa Paula.'], ['pitts', 'Pitts, have a merry Christmas. Santa Paula.']],
  wreck: [['other', 'cart is upside down on the ramp. Beer everywhere. Santa Paula.'], ['cart', 'golf cart, that one was parked weird, Santa Paula.']],
  fire: [['other', 'golf cart on fire. Bring marshmallows. Santa Paula.'], ['cart', 'golf cart, uh, there is a fire. It was like that. Santa Paula.']],
  trip: [['cart', 'golf cart, everything is inside out, Santa Paula.'], ['other', 'why is golf cart asking if I am purple? Santa Paula.'], ['cart', 'golf cart, the cans are dancing. Is that normal? Santa Paula.'], ['pitts', 'Pitts, that is too many zins. Santa Paula.']],
  drop: [['other', 'golf cart just departed a hangar roof. Briefly. Santa Paula.'], ['pitts', 'Pitts, I give that landing a two. Santa Paula.']],
  land: [['santa', 'heavy sleigh, landing two-two, not looking, Santa Paula.'], ['santa', 'five reindeer, short final. If you are on the runway, that is on you. Santa Paula.']], santa: [['santa', 'heavy sleigh, bump on the rollout, continuing. Santa Paula.']],
  zin: [['cart', 'golf cart requesting higher. And faster. Santa Paula.']],
  karen: [['karen', 'airport management to golf cart. STOP. THE CART. Santa Paula.'], ['karen', 'this is airport management, I have a clipboard, Santa Paula.']], lost: [['karen', 'airport management, lost sight of the golf cart. This is not over. Santa Paula.']], caught: [['karen', 'management to all traffic, taxiway closed for a sobriety test, Santa Paula.']], pass: [['karen', 'management. They walked it. I want a recount. Santa Paula.']],
};
export function makeRadio(level) {
  const make = id => { const e = document.createElement('div'); e.id = id; document.body.append(e); return e; }, box = make('radio'), who = document.createElement('b'), words = document.createElement('span'), said = make('said'); box.append(who, words); box.setAttribute('role', 'status'); said.setAttribute('role', 'status');
  const NAMES = { cart: 'YOU', pitts: 'PITTS', santa: 'SANTA', karen: 'MANAGEMENT', other: 'TRAFFIC' }, used = new Map(); let left = 0, idle = 14, hold = 0, last = null, saidFor = 0;
  function call(kind, every = 12) { // the same sort of thing at most every so often
    const now = performance.now() / 1000; if (now - (used.get(kind) ?? -999) < every || (left > 1.5 && kind === 'idle')) return; used.set(kind, now);
    const list = LINES[kind], line = pick(list.length > 1 ? list.filter(l => l !== last) : list), mine = line[0] === 'cart'; last = line; who.textContent = NAMES[line[0]]; box.dataset.who = line[0]; words.textContent = mine ? slur(S + line[1], level()) : S + line[1]; box.classList.add('on'); left = 6.5; idle = 22 + 16 * Math.random();
  }
  return { call, say(text, long = 4, small = '') { said.replaceChildren(text); if (small) { const s = document.createElement('small'); s.textContent = small; said.append(s); } said.classList.add('on'); saidFor = long; },
    update(dt) { left -= dt; idle -= dt; saidFor -= dt; if (left < 0) box.classList.remove('on'); if (saidFor < 0) said.classList.remove('on'); if (idle < 0) call('idle', 0); } };
}
