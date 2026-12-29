// After a blackout: a police report nobody asked for, to send to your friends. Drawn here; nothing is uploaded.
const W = 1080, H = 1350, HOME = 'https://bmershon.github.io/kszp-kids/', pick = a => a[Math.floor(Math.random() * a.length)];
const link = () => /^(localhost|127\.|\[::1\])/.test(location.hostname) ? HOME : location.origin + location.pathname;
export function makeReport() {
  const el = (tag, id, parent, text = '') => { const e = document.createElement(tag); if (id) e.id = id; e.textContent = text; parent.append(e); return e; };
  const chip = el('button', 'chip', document.body, '🚨 Police report'), sheet = el('div', 'report', document.body), card = el('div', '', sheet), img = el('img', '', card), row = el('div', '', card), send = el('button', '', row, 'Send to friends'), shut = el('button', '', row, 'Back to it'); chip.hidden = sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Police report'); img.alt = 'Your police report';
  const photo = document.createElement('canvas'); photo.width = 860; photo.height = 430; let blob = null, text = '', timer = 0;
  /** The last thing you saw. Call straight after drawing the frame. */
  function snap(view) { const g = photo.getContext('2d'), k = Math.max(860 / view.width, 430 / view.height), w = view.width * k, h = view.height * k; g.drawImage(view, (860 - w) / 2, (430 - h) / 2, w, h); }
  function write({ number, charge, lines, found }) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), put = (s, x, y, font, color = '#1c1a18', align = 'left', most) => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y, most); };
    const mono = '"Courier New", Courier, monospace', sans = 'Arial, sans-serif'; g.fillStyle = '#efe6cf'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(90,60,20,${.05 * Math.random()})`; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); }
    g.strokeStyle = '#1c1a18'; g.lineWidth = 5; g.strokeRect(36, 36, W - 72, H - 72); g.lineWidth = 2; g.strokeRect(48, 48, W - 96, H - 96);
    put('KSZP RAMP PATROL', W / 2, 122, `900 58px ${sans}`, '#1c1a18', 'center'); put('INCIDENT REPORT · SANTA PAULA AIRPORT', W / 2, 166, `700 28px ${sans}`, '#5a4a38', 'center');
    g.save(); g.translate(W / 2, 410); g.rotate(-.012); g.fillStyle = '#fff'; g.fillRect(-446, -218, 892, 482); g.drawImage(photo, -430, -202); put('LAST THING SUSPECT SAW', 0, 252, `700 22px ${mono}`, '#444', 'center'); g.restore();
    let y = 740; put(`CASE No. ${number}`, 90, y, `700 30px ${mono}`); put(new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase(), W - 90, y, `700 30px ${mono}`, '#1c1a18', 'right'); y += 52; put('CHARGE', 90, y, `700 24px ${sans}`, '#8a2018'); y += 44; put(charge, 90, y, `900 40px ${sans}`, '#1c1a18', 'left', W - 180); y += 30; g.fillStyle = '#1c1a18'; g.fillRect(90, y, W - 180, 3); y += 50;
    for (const [a, b] of lines.slice(0, 7)) { put(a, 90, y, `30px ${mono}`); put(String(b), W - 90, y, `700 32px ${mono}`, '#1c1a18', 'right'); g.strokeStyle = '#0003'; g.setLineDash([3, 7]); g.beginPath(); g.moveTo(90, y + 12); g.lineTo(W - 90, y + 12); g.stroke(); g.setLineDash([]); y += 46; }
    put('FOUND: ' + found, 90, H - 118, `700 28px ${mono}`, '#1c1a18', 'left', W - 180); put('Not a real report. Not a real patrol. Real good time.', W / 2, H - 72, `22px ${sans}`, '#6b5a44', 'center');
    g.save(); g.translate(800, 1120); g.rotate(-.24); g.globalAlpha = .72; g.strokeStyle = '#b3161a'; g.lineWidth = 8; g.strokeRect(-190, -52, 380, 90); put(pick(['HAVE A NICE DAY', 'RELEASED', 'NO REGRETS', 'REPEAT OFFENDER']), 0, 14, `900 42px ${sans}`, '#b3161a', 'center', 350); g.restore();
    text = `I got written up at Santa Paula Airport: ${charge.toLowerCase()}. Your turn:`; blob = null; c.toBlob(b => { if (!b) return; blob = b; URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(b); }, 'image/jpeg', .88); chip.hidden = false; clearTimeout(timer); timer = setTimeout(() => { chip.hidden = true; }, 20000);
  }
  const close = () => { sheet.hidden = true; }; chip.addEventListener('click', () => { chip.hidden = true; sheet.hidden = false; send.textContent = 'Send to friends'; }); shut.addEventListener('click', close); sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
  send.addEventListener('click', async () => {
    if (!blob) return; const file = new File([blob], 'police-report.jpg', { type: 'image/jpeg' }), url = link();
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: `${text} ${url}` }); } catch { /* changed your mind */ } return; }
    const a = document.createElement('a'); a.href = img.src; a.download = file.name; a.click(); try { await navigator.clipboard.writeText(`${text} ${url}`); send.textContent = 'Saved. Message copied.'; } catch { send.textContent = 'Saved'; }
  });
  return { snap, write, close, get open() { return !sheet.hidden; } };
}
