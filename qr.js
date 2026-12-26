import { QRCode, QRErrorCorrectLevel } from './vendor/qrcode.js';

/** يعيد مصفوفة وحدات QR (true = داكن) */
export function qrMatrix(text) {
  for (const lvl of ['M', 'L']) {
    try {
      const q = new QRCode(-1, QRErrorCorrectLevel[lvl]);
      q.addData(text);
      q.make();
      const n = q.getModuleCount();
      const rows = [];
      for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); rows.push(row); }
      return rows;
    } catch (e) { /* جرّب مستوى تصحيح أقل */ }
  }
  throw new Error('QR data too long');
}

/** SVG نصي لرمز QR مع هامش هادئ */
export function qrSvg(text, { size = 200, color = '#000', bg = '#fff' } = {}) {
  const m = qrMatrix(text), n = m.length, quiet = 4, t = n + quiet * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (m[r][c]) { let s = c; while (c < n && m[r][c]) c++; d += `M${s + quiet} ${r + quiet}h${c - s}v1h-${c - s}z`; } else c++;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${t}" height="${t}" fill="${bg}"/><path d="${d}" fill="${color}"/></svg>`;
}

// ---- حمولة التحقق ----
const enc = new TextEncoder();
export async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function b64uEncode(str) {
  const bytes = enc.encode(str); let s = '';
  bytes.forEach(b => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64uDecode(b64) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)));
}
export function canonical(p) {
  return [p.n, p.c, p.t, p.k, p.d, p.p, p.r, p.pc, p.s, (p.ps || []).map(x => x.join(':')).join(',')].join('|');
}
export async function buildVerifyPayload(p) {
  const h = (await sha256Hex(canonical(p))).slice(0, 20);
  return b64uEncode(JSON.stringify({ ...p, h }));
}
export async function verifyPayload(b64) {
  const o = JSON.parse(b64uDecode(b64));
  const h = (await sha256Hex(canonical(o))).slice(0, 20);
  return { data: o, valid: h === o.h };
}
