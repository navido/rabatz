// QR codes: draws one, and reads one with the camera. The pictures of the camera stay on the phone and are not stored.
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';

export function qrSvg(text) {
  const q = qrcode(0, 'L');
  q.addData(text); q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#000" d="${d}"/></svg>`;
}

// The camera is also the reason why the phones find each other more easily: after the permission the browser shows real addresses.
export async function openCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) return null;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); } catch { return null; }
  video.srcObject = stream; video.muted = true; video.setAttribute('playsinline', '');
  video.play().catch(() => {});
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true });
  let timer = 0, onText = null;
  const look = () => {
    if (!onText || video.readyState < 2 || !video.videoWidth) return;
    const k = Math.min(1, 800 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * k); canvas.height = Math.round(video.videoHeight * k);
    g.drawImage(video, 0, 0, canvas.width, canvas.height);
    const found = jsQR(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
    if (found?.data) onText(found.data);
  };
  timer = setInterval(look, 180);
  return {
    read(fn) { onText = fn; },
    close() { clearInterval(timer); onText = null; for (const t of stream.getTracks()) t.stop(); video.srcObject = null; },
  };
}
