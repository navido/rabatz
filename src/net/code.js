// The connection data of a phone as a short text for a QR code, and back. Pure functions, no browser needed.
//   R1O~ufrag~pwd~fingerprint~address:port,address:port     O = invitation, A = answer
// The text comes from a camera, so unpack() accepts only exactly what it knows. Nothing else gets into the SDP.
const FRAG = /^[A-Za-z0-9+/]{4,64}$/, PWD = /^[A-Za-z0-9+/]{22,128}$/, FP = /^[0-9A-F]{64}$/;
const ADDRESS = /^(\d{1,3}(\.\d{1,3}){3}|[0-9a-f-]{36}\.local|\[[0-9a-f:]{2,39}\])$/i;
const MAX = 5;

export function pack(type, sdp) {
  const get = (re) => (sdp.match(re) || [])[1] || '';
  const list = [];
  for (const [, proto, ip, port] of sdp.matchAll(/^a=candidate:\S+ 1 (\S+) \d+ (\S+) (\d+) typ host/gim)) {
    if (proto.toLowerCase() !== 'udp' || port === '9') continue;
    const at = `${ip.includes(':') ? `[${ip}]` : ip}:${port}`;
    if (!list.includes(at)) list.push(at);
  }
  list.sort((a, b) => a.startsWith('[') - b.startsWith('[')); // IPv4 and .local first
  return `R1${type === 'offer' ? 'O' : 'A'}~${get(/^a=ice-ufrag:(\S+)/m)}~${get(/^a=ice-pwd:(\S+)/m)}~${get(/^a=fingerprint:sha-256 (\S+)/im).replace(/:/g, '').toUpperCase()}~${list.slice(0, MAX).join()}`;
}

// null when the text is no valid code of this kind
export function unpack(type, text) {
  const code = String(text ?? '').trim().split('#').pop();
  const [head, frag, pwd, fp, places, more] = code.split('~');
  if (code.length > 700 || head !== `R1${type === 'offer' ? 'O' : 'A'}` || more !== undefined) return null;
  if (!FRAG.test(frag) || !PWD.test(pwd) || !FP.test(fp) || !places) return null;
  const list = places.split(',').map((p) => { const i = p.lastIndexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; });
  if (list.length > MAX || !list.every(([ip, port]) => ADDRESS.test(ip) && /^\d{1,5}$/.test(port) && +port > 0 && +port < 65536)) return null;
  return [
    'v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    ...list.map(([ip, port], i) => `a=candidate:${i + 1} 1 udp ${2113937151 - i * 256} ${ip.replace(/[[\]]/g, '')} ${port} typ host generation 0`),
    `a=ice-ufrag:${frag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fp.match(/../g).join(':')}`,
    `a=setup:${type === 'offer' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
  ].join('\r\n');
}
