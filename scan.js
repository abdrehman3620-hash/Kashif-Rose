// مسح المستندات: كاميرا / معرض / PDF  +  قراءة اختيارية (OCR) لسطور MRZ
import { readMrzFromText, parseDocText, fieldsFromMrz } from './mrz.js';
import { uid } from './store.js';

const TESS_SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const MAX_SIDE = 1400;

export function pickFiles({ camera = false, accept = 'image/*', multiple = true } = {}) {
  return new Promise(resolve => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = multiple && !camera;
    if (camera) i.setAttribute('capture', 'environment');
    i.style.display = 'none'; document.body.appendChild(i);
    i.addEventListener('change', () => { resolve([...i.files]); i.remove(); });
    i.addEventListener('cancel', () => { resolve([]); i.remove(); });
    i.click();
  });
}

function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}

async function imageFileToDataUrl(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await loadImage(url);
    const k = Math.min(1, MAX_SIDE / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.78);
  } finally { URL.revokeObjectURL(url); }
}

let pdfjs;
async function pdfToDataUrls(file, maxPages = 4) {
  if (!pdfjs) {
    pdfjs = await import('./vendor/pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  }
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const out = [];
  for (let p = 1; p <= Math.min(doc.numPages, maxPages); p++) {
    const page = await doc.getPage(p);
    const vp0 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(2.5, MAX_SIDE / Math.max(vp0.width, vp0.height)) });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    let text = '';
    try { const tc = await page.getTextContent(); text = tc.items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join(''); } catch (e) { /* بدون نص مضمّن */ }
    out.push({ url: c.toDataURL('image/jpeg', 0.78), text });
  }
  return out;
}

/** يحوّل ملفات (صور / PDF) إلى قائمة صور {id, kind, url} */
export async function filesToImages(files, kind = 'passport') {
  const out = [];
  for (const f of files) {
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) (await pdfToDataUrls(f)).forEach(u => out.push({ id: uid(), kind, url: u.url, text: u.text }));
      else if (f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name)) out.push({ id: uid(), kind, url: await imageFileToDataUrl(f) });
    } catch (e) { console.warn('scan failed', f.name, e); }
  }
  return out;
}

let tessPromise;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  tessPromise ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = TESS_SRC; s.onload = () => res(window.Tesseract); s.onerror = () => { tessPromise = null; rej(new Error('offline')); };
    document.head.appendChild(s);
  });
  return tessPromise;
}

async function crop(url, fromY) {
  const im = await loadImage(url); const c = document.createElement('canvas');
  const sy = Math.floor(im.naturalHeight * fromY), h = im.naturalHeight - sy;
  c.width = im.naturalWidth * 1.5; c.height = h * 1.5;
  const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.4)'; g.drawImage(im, 0, sy, im.naturalWidth, h, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

const MRZ_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<';

/**
 * يحلّل كل مستند (صورة أو صفحة PDF) ويستخرج: الاسم، رقم الجواز، الجنسية، رقم التأشيرة...
 * - صفحات PDF التي تحمل نصًّا مضمّنًا تُقرأ مباشرة بدون إنترنت.
 * - الصور تمر بمحرك OCR (يُحمَّل من الإنترنت أول مرة).
 * يخزّن النتيجة في im.ocr ويحدّث im.kind تلقائيًا (جواز / تأشيرة).
 */
export async function analyzeImages(images, onProgress = () => {}) {
  const todo = images.filter(im => !im.ocr);
  const needOcr = todo.filter(im => !(im.text && im.text.trim().length > 40));
  for (const im of todo) {
    if (im.text && im.text.trim().length > 40) { im.ocr = parseDocText(im.text); if (im.ocr.kind) im.kind = im.ocr.kind; }
  }
  if (needOcr.length) {
    const T = await loadTesseract();
    const worker = await T.createWorker('eng', 1, { logger: m => m.progress != null && onProgress(m.status, m.progress) });
    try {
      for (const im of needOcr) {
        let f = null;
        await worker.setParameters({ tessedit_char_whitelist: MRZ_CHARS });
        for (const y of [0.62, 0.45]) {
          const { data } = await worker.recognize(await crop(im.url, y));
          const r = readMrzFromText(data.text);
          if (r && (r.valid || r.passportNo)) { f = fieldsFromMrz(r); break; }
        }
        if (!f) {
          await worker.setParameters({ tessedit_char_whitelist: '' });
          const { data } = await worker.recognize(im.url);
          f = parseDocText(data.text);
        }
        im.ocr = f; if (f.kind) im.kind = f.kind;
      }
    } finally { await worker.terminate(); }
  }
  return images.map(im => im.ocr || {});
}

const FIELDS = ['name', 'passportNo', 'nationality', 'birth', 'passportExpiry', 'visaNo', 'visaType', 'visaExpiry'];
/** يدمج حقول عدة مستندات لنفس الشخص (الأول غير الفارغ يفوز، وMRZ الصحيح له الأولوية) */
export function mergeFields(list) {
  const out = {};
  const sorted = [...list].sort((a, b) => (b.mrzValid ? 1 : 0) - (a.mrzValid ? 1 : 0));
  for (const f of sorted) for (const k of FIELDS) if (!out[k] && f[k]) out[k] = f[k];
  return out;
}
