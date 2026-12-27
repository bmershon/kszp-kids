// Somebody tapped the reply they were texted. The game is in another tab: leave the reply where it will find it, and say so.
const said = decodeURIComponent(location.hash.slice(7)); let kept = true;
try { localStorage.setItem('kszp-reply', JSON.stringify({ said, at: Date.now() })); } catch { kept = false; }
try { new BroadcastChannel('kszp').postMessage(said); } catch { /* the note is enough */ }
document.getElementById('help').remove(); document.getElementById('pad').remove(); document.getElementById('mute').remove(); const box = document.getElementById('loading'); box.className = 'reply'; box.textContent = '';
const big = document.createElement('b'), small = document.createElement('span'); big.textContent = kept ? 'Got it. They are nearly in.' : 'Copy this page’s address.'; small.textContent = kept ? 'Close this and go back to the tab with your game.' : 'Then paste it into your game, under “Paste a reply”.'; box.append(big, small);
