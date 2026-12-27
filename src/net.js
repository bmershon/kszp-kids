// Phones talking straight to each other, with nobody in the middle. The introductions travel by text message: a link holds everything one
// phone needs to find the other, and the reply holds the way back. They sit after the # in the address, which browsers never send to a website.
// STUN is the one thing asked of the internet: "what is my address?" It never hears about the game.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
export const code = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

// An introduction is a whole page of text. Only the secret words, the fingerprint and the addresses matter, so those are all that is sent.
const url64 = s => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), plain64 = s => s.replace(/-/g, '+').replace(/_/g, '/');
function pack(sdp) {
  const find = r => sdp.match(r)?.[1] ?? '', print = find(/a=fingerprint:sha-256 ([0-9A-F:]+)/i).split(':').map(h => String.fromCharCode(parseInt(h, 16))).join(''), seen = new Set();
  for (const [, address, port, kind] of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gi)) seen.add(`${kind[0]}!${address}!${port}`);
  return [url64(find(/a=ice-ufrag:(\S+)/)), url64(find(/a=ice-pwd:(\S+)/)), url64(btoa(print)), ...[...seen].slice(0, 8)].join('~');
}
function unpack(s, setup) {
  const [name, word, print, ...at] = String(s).split('~'); if (!/^[\w-]{4,256}$/.test(name) || !/^[\w-]{22,256}$/.test(word ?? '') || !/^[\w-]{43}$/.test(print ?? '')) throw new Error('not an introduction');
  const hex = [...atob(plain64(print))].map(c => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');
  const lines = at.slice(0, 8).map((a, i) => { const [kind, address, port] = a.split('!'); if (!/^[hs]$/.test(kind) || !/^[\w.:-]{2,64}$/.test(address) || !/^\d{1,5}$/.test(port)) throw new Error('not an address'); return `a=candidate:${i + 1} 1 udp ${(kind === 'h' ? 2122260223 : 1686052607) - 256 * i} ${address} ${port} typ ${kind === 'h' ? 'host' : 'srflx raddr 0.0.0.0 rport 0'}`; });
  return ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', `a=ice-ufrag:${plain64(name)}`, `a=ice-pwd:${plain64(word)}`, `a=fingerprint:sha-256 ${hex}`, `a=setup:${setup}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ...lines, ''].join('\r\n');
}

/** One connection. Two channels: fast (where everybody is; losing one does not matter) and sure (things that happened). on: { up, down, data }. */
export function makeTie(on) {
  const pc = new RTCPeerConnection({ iceServers: ICE }), channel = (label, id, more) => pc.createDataChannel(label, { negotiated: true, id, ...more }), quick = channel('fast', 0, { ordered: false, maxRetransmits: 0 }), slow = channel('sure', 1);
  const tie = { up: false, heard: 0, made: Date.now(), pc }; let shut = false;
  for (const ch of [quick, slow]) {
    ch.onopen = () => { if (!tie.up && quick.readyState === 'open' && slow.readyState === 'open') { tie.up = true; tie.heard = performance.now(); on.up(tie); } }; ch.onclose = () => tie.close();
    ch.onmessage = e => { tie.heard = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') on.data(tie, m); };
  }
  pc.onconnectionstatechange = () => { if (tie.up && pc.connectionState === 'failed') tie.close(); }; // before that, somebody may still be typing
  const addresses = () => new Promise(go => { if (pc.iceGatheringState === 'complete') return go(); const late = setTimeout(go, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(late); go(); } }); });
  return Object.assign(tie, {
    /** The first text. */
    async offer() { await pc.setLocalDescription(await pc.createOffer()); await addresses(); return pack(pc.localDescription.sdp); },
    /** The reply to it. */
    async answer(s) { await pc.setRemoteDescription({ type: 'offer', sdp: unpack(s, 'actpass') }); await pc.setLocalDescription(await pc.createAnswer()); await addresses(); return pack(pc.localDescription.sdp); },
    /** The reply, come home. */
    async accept(s) { await pc.setRemoteDescription({ type: 'answer', sdp: unpack(s, 'active') }); },
    fast(m) { if (quick.readyState === 'open' && quick.bufferedAmount < 60000) quick.send(JSON.stringify(m)); }, sure(m) { if (slow.readyState === 'open') slow.send(JSON.stringify(m)); },
    close() { if (shut) return; shut = true; const was = tie.up; tie.up = false; pc.close(); on.down(tie, was); } });
}
