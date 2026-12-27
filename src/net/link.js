// Direct connection between two phones in the same Wi-Fi or hotspot (WebRTC). No server: the two codes travel as QR codes.
// Two channels: "sure" delivers everything in order, "fast" may lose old positions.
import { pack, unpack } from './code.js';

// null = fine, else the text that says why not. Previews that show the game in a frame block connection and camera.
export const linkProblem = () => (window.self !== window.top ? 'link.frame' : typeof RTCPeerConnection === 'undefined' ? 'link.none' : null);

export function createLink({ onOpen, onClose, onMessage }) {
  const pc = new RTCPeerConnection({ iceServers: [] });
  const sure = pc.createDataChannel('sure', { negotiated: true, id: 0 });
  const fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
  let open = false, closed = false, lost = 0;
  const ready = () => { if (!open && !closed && sure.readyState === 'open' && fast.readyState === 'open') { open = true; onOpen(); } };
  const end = () => { if (closed) return; closed = true; clearTimeout(lost); try { pc.close(); } catch { /* already closed */ } onClose(open); };
  for (const c of [sure, fast]) {
    c.onopen = ready;
    c.onclose = end;
    c.onmessage = (e) => {
      if (typeof e.data !== 'string' || e.data.length > 20000) return;
      let data; try { data = JSON.parse(e.data); } catch { return; }
      if (data && typeof data === 'object') onMessage(data);
    };
  }
  pc.onconnectionstatechange = () => {
    clearTimeout(lost);
    if (pc.connectionState === 'failed') end();
    if (pc.connectionState === 'disconnected') lost = setTimeout(end, 5000); // short gaps in the Wi-Fi are normal
  };
  // all addresses are in the code, so wait until the browser has found them
  const gathered = () => new Promise((done) => {
    if (pc.iceGatheringState === 'complete') { done(); return; }
    const t = setTimeout(done, 2500);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
  });
  const own = async (type) => { await gathered(); return pack(type, pc.localDescription.sdp); };
  return {
    async invite() { await pc.setLocalDescription(await pc.createOffer()); return own('offer'); },
    // false = not a valid code
    async join(text) {
      const sdp = unpack('offer', text);
      if (!sdp) return false;
      await pc.setRemoteDescription({ type: 'offer', sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      return own('answer');
    },
    async accept(text) {
      const sdp = unpack('answer', text);
      if (!sdp || pc.signalingState !== 'have-local-offer') return false;
      await pc.setRemoteDescription({ type: 'answer', sdp });
      return true;
    },
    send(data) { if (sure.readyState === 'open') sure.send(JSON.stringify(data)); },
    // drops data when the network is behind: the next position is better than an old one
    sendFast(data) { if (fast.readyState === 'open' && fast.bufferedAmount < 8000) fast.send(JSON.stringify(data)); },
    close: end,
    get open() { return open && !closed; },
  };
}
