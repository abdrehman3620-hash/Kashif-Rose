// عقد النقل (PDF) + كشف الرحلة — صفحات A4 تُطبع أو تُحوَّل إلى PDF
import { COMPANY, CONTRACT_TERMS, LEGAL_DISCLAIMERS, INSPECTION, TRIP_TYPES } from './config.js';
import { logoSvg, stampSvg } from './brand.js';
import { qrSvg, buildVerifyPayload } from './qr.js';
import { state } from './store.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const B = COMPANY.blue;
const FONT_STACK = "Cairo, Tahoma, 'Segoe UI', 'Noto Naskh Arabic', Arial, sans-serif";

export const fmtDate = iso => {
  if (!iso) return '—';
  const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso);
  if (isNaN(d)) return esc(iso);
  const g = d.toLocaleDateString('ar-SA-u-nu-latn-ca-gregory', { year: 'numeric', month: 'long', day: 'numeric' });
  let h = '';
  try { h = d.toLocaleDateString('ar-SA-u-nu-latn-ca-islamic-umalqura', { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { /* ignore */ }
  return h ? `${g} م — ${h}` : g;
};

export function siteBase() {
  const s = (state.settings.siteUrl || '').trim().replace(/\/+$/, '');
  return s || location.origin;
}

/** حمولة التحقق المصغّرة التي يحملها رمز QR */
export function verifyData(m) {
  const s = m.snap || {};
  const full = { n: m.no, c: COMPANY.cr, t: m.date, k: m.type, d: s.driver?.name || '', p: m.plate || '', r: m.type === 'daily' ? '-' : `${m.from} > ${m.to}`, pc: (s.passengers || []).length, s: m.result };
  return { ...full, ps: (s.passengers || []).map(p => [p.name, p.passportNo]) };
}
export async function verifyUrl(m) {
  let p = verifyData(m), b = await buildVerifyPayload(p);
  const url = () => `${siteBase()}/verify.html#${b}`;
  if (url().length > 1800) { p = { ...p, ps: [] }; b = await buildVerifyPayload(p); } // قائمة الركاب طويلة: نكتفي بالعدد
  return url();
}

export const CSS = `
.k-page{width:794px;height:1123px;box-sizing:border-box;padding:34px 40px 30px;background:#fff;color:#14213d;direction:rtl;font-family:${FONT_STACK};font-size:13px;line-height:1.55;position:relative;overflow:hidden;display:flex;flex-direction:column}
.k-page *{box-sizing:border-box}
.k-head{display:flex;align-items:center;gap:14px;border-bottom:3px solid ${B};padding-bottom:12px}
.k-head .k-co{flex:1}
.k-co .l{font-weight:800;font-size:22px;color:${B};letter-spacing:.5px;direction:ltr;text-align:right;font-family:Arial,Helvetica,sans-serif}
.k-co .a{font-weight:700;font-size:15px}
.k-co .cr{font-size:12.5px;margin-top:2px}.k-co .cr b{color:${B};font-size:14px;letter-spacing:.5px}
.k-meta{text-align:left;font-size:12px;min-width:190px}
.k-meta b{color:${B}}
.k-title{margin:14px 0 10px;text-align:center;font-weight:800;font-size:21px;color:#fff;background:${B};padding:6px 10px;border-radius:6px}
.k-sec{margin:10px 0 4px;font-weight:800;color:${B};font-size:14px;border-right:4px solid ${B};padding-right:8px}
.k-grid{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1px solid #c5d0e6;border-radius:6px;overflow:hidden}
.k-grid div{padding:5px 9px;border-bottom:1px solid #e1e8f5}
.k-grid div:nth-child(odd){border-left:1px solid #e1e8f5}
.k-grid span{color:#5b6b8c;font-size:11.5px;display:block}
.k-grid b{font-weight:700}
.k-tbl{width:100%;border-collapse:collapse;font-size:12px}
.k-tbl th{background:#e8eefb;color:${B};font-weight:800;padding:5px 6px;border:1px solid #c5d0e6;text-align:right}
.k-tbl td{padding:5px 6px;border:1px solid #d6dff0;vertical-align:top}
.k-chips{display:flex;gap:8px;flex-wrap:wrap}
.k-chip{border:1px solid #c5d0e6;border-radius:20px;padding:3px 12px;font-size:12px}
.k-chip.ok{background:#e9f7ef;border-color:#9bd3b0;color:#14663a}.k-chip.bad{background:#fdecea;border-color:#f2b1aa;color:#9b2318}
.k-terms{margin:0;padding:0 18px 0 0}.k-terms li{margin-bottom:5px}
.k-disc{border:1.5px solid ${B};border-radius:6px;padding:8px 12px;margin-top:6px;background:#f5f8ff}
.k-disc p{margin:0 0 6px;white-space:pre-wrap}.k-disc p:last-child{margin:0}
.k-sign{display:flex;gap:18px;margin-top:auto;align-items:flex-end}
.k-sign .box{flex:1;border:1px dashed #9db0d8;border-radius:8px;min-height:170px;padding:8px 10px;text-align:center;position:relative}
.k-sign .box h4{margin:0 0 4px;font-size:13px;color:${B}}
.k-sign .box .ln{position:absolute;bottom:26px;right:14px;left:14px;border-top:1px solid #7f93bd}
.k-sign .box .cap{position:absolute;bottom:6px;right:0;left:0;font-size:11px;color:#5b6b8c}
.k-sign .stamp{display:flex;justify-content:center;margin-top:-2px}
.k-qr{width:150px;text-align:center;font-size:11px}
.k-qr svg{display:block;margin:0 auto 3px;border:1px solid #c5d0e6;border-radius:4px}
.k-foot{margin-top:10px;border-top:1px solid #c5d0e6;padding-top:6px;display:flex;justify-content:space-between;font-size:11px;color:#5b6b8c}
.k-foot b{color:${B}}
`;

const PRINT_CSS = `@page{size:A4;margin:0}@media print{body>*:not(#printRoot){display:none!important}#printRoot{display:block!important}.k-page{page-break-after:always;break-after:page}.k-page:last-child{page-break-after:auto}}
#printRoot{display:none}`;

function header(m, pageNo, total) {
  return `<div class="k-head">
    <div>${logoSvg(74)}</div>
    <div class="k-co"><div class="l">${COMPANY.nameLatin}</div><div class="a">${COMPANY.nameArabic}</div><div class="cr">السجل التجاري: <b>${COMPANY.cr}</b></div></div>
    <div class="k-meta">رقم الكشف: <b>${esc(m.no)}</b><br/>رقم العقد: <b>${esc(m.contractNo || '—')}</b><br/>التاريخ: ${esc(m.date)} ${esc(m.time || '')}<br/>صفحة ${pageNo} / ${total}</div>
  </div>`;
}
const footer = m => `<div class="k-foot"><span><b>${COMPANY.nameLatin}</b> — س.ت ${COMPANY.cr}</span><span>رقم الكشف ${esc(m.no)}</span></div>`;

function inspectionChips(m) {
  return Object.entries(INSPECTION).filter(([k]) => m.inspection?.[k]).map(([k, sec]) => {
    const vals = sec.items.map((_, i) => m.inspection?.[k]?.[i]);
    const fails = vals.filter(v => v === 'fail').length, pass = vals.filter(v => v === 'pass').length;
    return `<span class="k-chip ${fails ? 'bad' : 'ok'}">${sec.title}: ${pass}/${sec.items.length} سليم${fails ? ` — ${fails} غير مطابق` : ''}</span>`;
  }).join('');
}

function paxRows(list, offset) {
  return list.map((p, i) => `<tr><td>${offset + i + 1}</td><td>${esc(p.name)}</td><td dir="ltr" style="text-align:right">${esc(p.passportNo)}</td><td>${esc(p.nationality)}</td><td>${esc([p.visaType, p.visaNo].filter(Boolean).join(' / ') || '—')}</td><td>${esc(p.visaExpiry || '—')}</td></tr>`).join('');
}
const paxTable = (list, offset) => `<table class="k-tbl"><thead><tr><th style="width:28px">م</th><th>الاسم</th><th>رقم الجواز</th><th>الجنسية</th><th>التأشيرة</th><th>انتهاء التأشيرة</th></tr></thead><tbody>${paxRows(list, offset)}</tbody></table>`;

/** يبني صفحات العقد (مصفوفة نصوص HTML) */
export async function buildPages(m) {
  const s = m.snap, pax = s.passengers || [], d = s.driver || {};
  const qr = qrSvg(await verifyUrl(m), { size: 132, color: '#000' });
  const first = pax.slice(0, 6), rest = pax.slice(6);
  const chunks = []; for (let i = 0; i < rest.length; i += 20) chunks.push(rest.slice(i, i + 20));
  const total = 1 + chunks.length + 1;
  const rep = pax[0];
  const pages = [];

  pages.push(`<div class="k-page">${header(m, 1, total)}
    <div class="k-title">عقد نقل ركاب</div>
    <div class="k-sec">أطراف العقد</div>
    <div class="k-grid">
      <div><span>الطرف الأول (الناقل)</span><b>${COMPANY.nameLatin} — ${COMPANY.nameArabic}</b></div>
      <div><span>السجل التجاري</span><b>${COMPANY.cr}</b></div>
      <div><span>الطرف الثاني (الراكب / ممثل المجموعة)</span><b>${esc(rep?.name || '—')}</b></div>
      <div><span>رقم الجواز / الجنسية</span><b>${esc(rep?.passportNo || '—')} / ${esc(rep?.nationality || '—')}</b></div>
    </div>
    <div class="k-sec">بيانات الرحلة</div>
    <div class="k-grid">
      <div><span>نوع الرحلة</span><b>${esc(TRIP_TYPES[m.type])}</b></div>
      <div><span>تاريخ ووقت الانطلاق</span><b>${esc(m.date)} ${esc(m.time || '')}</b></div>
      <div><span>من</span><b>${esc(m.from)}</b></div>
      <div><span>إلى</span><b>${esc(m.to)}</b></div>
      <div><span>عدد الركاب</span><b>${pax.length}</b></div>
      <div><span>نتيجة فحص المركبة</span><b>${m.result === 'pass' ? 'مطابقة — صالحة للتشغيل' : 'غير مطابقة'}</b></div>
    </div>
    <div class="k-sec">السائق والمركبة</div>
    <div class="k-grid">
      <div><span>اسم السائق</span><b>${esc(d.name)}</b></div>
      <div><span>رقم الهوية / الإقامة</span><b>${esc(d.idNo || '—')}</b></div>
      <div><span>رقم الرخصة</span><b>${esc(d.licenseNo || '—')}</b></div>
      <div><span>جوال السائق</span><b dir="ltr">${esc(d.phone || '—')}</b></div>
      <div><span>رقم اللوحة</span><b>${esc(m.plate || '—')}</b></div>
      <div><span>الطراز</span><b>${esc(m.vehicleModel || '—')}</b></div>
    </div>
    <div class="k-sec">نتيجة الفحص</div>
    <div class="k-chips">${inspectionChips(m)}</div>
    <div class="k-sec">الركاب</div>
    ${paxTable(first, 0)}
    ${rest.length ? `<p style="margin:6px 0 0;color:#5b6b8c">يُتبع باقي الركاب في الصفحة التالية.</p>` : ''}
    <div style="flex:1"></div>${footer(m)}
  </div>`);

  chunks.forEach((c, i) => pages.push(`<div class="k-page">${header(m, 2 + i, total)}<div class="k-sec">الركاب (تابع)</div>${paxTable(c, 6 + i * 20)}<div style="flex:1"></div>${footer(m)}</div>`));

  pages.push(`<div class="k-page">${header(m, total, total)}
    <div class="k-sec">بنود العقد</div>
    <ol class="k-terms">${CONTRACT_TERMS.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    ${LEGAL_DISCLAIMERS.length ? `<div class="k-sec">إخلاء مسؤولية وأحكام قانونية</div><div class="k-disc">${LEGAL_DISCLAIMERS.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : ''}
    <div class="k-sign">
      <div class="box"><h4>الطرف الأول — ${COMPANY.nameArabic}</h4><div class="stamp">${stampSvg(140)}</div></div>
      <div class="box"><h4>الطرف الثاني</h4><div style="font-size:12px;margin-top:8px">${esc(rep?.name || '')}</div><div class="ln"></div><div class="cap">التوقيع</div></div>
      <div class="k-qr">${qr}<div>امسح للتحقق من الكشف</div><div style="color:#5b6b8c">${esc(m.no)}</div></div>
    </div>
    ${footer(m)}
  </div>`);
  return pages;
}

export function printContract(pages) {
  let root = document.getElementById('printRoot');
  if (!root) { root = document.createElement('div'); root.id = 'printRoot'; document.body.appendChild(root); }
  let st = document.getElementById('printStyle');
  if (!st) { st = document.createElement('style'); st.id = 'printStyle'; st.textContent = CSS + PRINT_CSS; document.head.appendChild(st); }
  root.innerHTML = pages.join('');
  setTimeout(() => { window.print(); }, 250);
}

// ---- تنزيل PDF مباشر ----
let fontCssCache;
async function embeddedFontCss() {
  if (fontCssCache !== undefined) return fontCssCache;
  try {
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Cairo:wght@400..800&display=swap')).text();
    const blocks = css.split('/*').slice(1).map(b => ({ name: b.slice(0, b.indexOf('*/')).trim(), body: b.slice(b.indexOf('*/') + 2) }))
      .filter(b => b.name === 'arabic' || b.name === 'latin');
    let out = '';
    for (const b of blocks) {
      const url = /url\((https:[^)]+)\)/.exec(b.body)?.[1]; if (!url) continue;
      const buf = await (await fetch(url)).arrayBuffer();
      let bin = ''; new Uint8Array(buf).forEach(x => (bin += String.fromCharCode(x)));
      out += b.body.replace(/\/\*.*?\*\//g, '').replace(/src:[^;]+;/, `src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2');`);
    }
    fontCssCache = out;
  } catch (e) { fontCssCache = ''; }
  return fontCssCache;
}

async function pageToCanvas(html, fontCss) {
  const host = document.createElement('div'); host.innerHTML = html;
  const xhtml = new XMLSerializer().serializeToString(host);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123"><foreignObject x="0" y="0" width="794" height="1123"><style xmlns="http://www.w3.org/1999/xhtml">${fontCss}${CSS}</style>${xhtml}</foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas'); c.width = 1588; c.height = 2246;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export async function downloadPdf(m, pages) {
  const fontCss = await embeddedFontCss();
  const { PDFDocument } = window.PDFLib;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`عقد نقل ركاب ${m.no}`); pdf.setAuthor(`${COMPANY.nameLatin} CR ${COMPANY.cr}`); pdf.setProducer(COMPANY.nameLatin);
  for (const html of pages) {
    const canvas = await pageToCanvas(html, fontCss);
    const jpg = await pdf.embedJpg(canvas.toDataURL('image/jpeg', 0.92));
    const page = pdf.addPage([595.28, 841.89]);
    page.drawImage(jpg, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  const bytes = await pdf.save();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = `contract-${m.no}.pdf`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
