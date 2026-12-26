import { COMPANY, INSPECTION, TRIP_TYPES, ROUTES, COUNTRIES, LEGAL_DISCLAIMERS } from './config.js';
import { state, load, save, uid, nextNo, toast, replaceAll } from './store.js';
import { logoSvg } from './brand.js';
import { qrSvg } from './qr.js';
import { pickFiles, filesToImages, analyzeImages, mergeFields } from './scan.js';
import { buildPages, printContract, downloadPdf, verifyUrl, esc, fmtDate } from './contract.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// ---------- أيقونات ----------
const IC = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  kashaf: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 14l2 2 4-4"/>',
  drivers: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  passengers: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const TABS = [['home', 'الرئيسية'], ['kashaf', 'الكشف'], ['drivers', 'السائقون'], ['passengers', 'الركاب'], ['settings', 'الإعدادات']];
let tab = 'home';

// ---------- نوافذ ----------
function openModal({ title, body, wide = false, onMount, foot = '' }) {
  const el = document.createElement('div'); el.className = 'modal';
  el.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><header><h2>${esc(title)}</h2><button class="x" data-close aria-label="إغلاق">×</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  document.body.appendChild(el); document.body.classList.add('noscroll');
  const close = () => { el.remove(); if (!$('.modal')) document.body.classList.remove('noscroll'); };
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) close(); });
  onMount && onMount(el, close);
  return { el, close };
}
const confirmBox = msg => new Promise(res => {
  const m = openModal({ title: 'تأكيد', body: `<p>${esc(msg)}</p>`, foot: '<button class="btn" data-no>إلغاء</button><button class="btn danger" data-yes>نعم، متابعة</button>' });
  m.el.addEventListener('click', e => { if (e.target.closest('[data-yes]')) { m.close(); res(true); } else if (e.target.closest('[data-no],[data-close]') || e.target === m.el) res(false); });
});

// ---------- مكوّنات النماذج ----------
const F = (name, label, val = '', o = {}) => `<label class="f ${o.full ? 'full' : ''}"><span>${label}${o.req ? ' *' : ''}</span>${o.select
  ? `<select name="${name}">${o.select.map(x => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`
  : `<input name="${name}" type="${o.type || 'text'}" value="${esc(val)}" ${o.dir ? `dir="${o.dir}"` : ''} ${o.list ? `list="${o.list}"` : ''} ${o.inputmode ? `inputmode="${o.inputmode}"` : ''} autocomplete="off">`}</label>`;
const countriesList = `<datalist id="countries">${Object.values(COUNTRIES).map(c => `<option value="${c}">`).join('')}</datalist>`;
const formData = root => Object.fromEntries(new FormData($('form', root)).entries());

// ---------- ماسح المستندات (كاميرا / معرض / PDF) ----------
const DOC_KINDS = { passport: 'جواز سفر', visa: 'تأشيرة', id: 'هوية / إقامة', license: 'رخصة', other: 'أخرى' };
const thumbsHtml = imgs => imgs.length ? imgs.map(im => `<figure class="th"><img src="${im.url}" alt=""><select data-kind="${im.id}">${Object.entries(DOC_KINDS).map(([k, v]) => `<option value="${k}" ${k === im.kind ? 'selected' : ''}>${v}</option>`).join('')}</select><button type="button" class="rm" data-rm="${im.id}" aria-label="حذف">×</button></figure>`).join('') : '<p class="muted">لم تُضف مستندات بعد.</p>';
const docsHtml = (imgs, ocr = true) => `<div class="docs"><div class="docbar">
  <button type="button" class="btn sm" data-doc="camera">📷 كاميرا</button>
  <button type="button" class="btn sm" data-doc="gallery">🖼️ المعرض</button>
  <button type="button" class="btn sm" data-doc="pdf">📄 PDF</button>
  ${ocr ? '<button type="button" class="btn sm primary" data-doc="ocr">🔍 قراءة البيانات تلقائيًا</button>' : ''}</div>
  <div class="ocrmsg muted" aria-live="polite"></div><div class="thumbs">${thumbsHtml(imgs)}</div></div>`;

function bindDocs(root, imgs, { defaultKind = 'passport', onOcr, auto = false } = {}) {
  const refresh = () => { $('.thumbs', root).innerHTML = thumbsHtml(imgs); };
  const msg = t => { $('.ocrmsg', root).textContent = t; };
  const runOcr = async btn => {
    if (!imgs.length) return msg('أضف صورة أو ملف PDF أولًا.');
    if (btn) btn.disabled = true;
    msg('جارٍ قراءة المستندات…');
    try {
      const res = await analyzeImages(imgs, (s, p) => msg(`القراءة: ${Math.round(p * 100)}%`));
      refresh();
      const f = mergeFields(res);
      if (!Object.keys(f).length) msg('لم أتمكن من استخراج بيانات. صوّر المستند بوضوح أو أدخلها يدويًا.');
      else { onOcr && onOcr(f); msg(res.some(r => r.mrzValid === false) ? '⚠ قُرئت البيانات لكن أرقام التدقيق في الجواز لا تطابق — راجعها بدقة.' : '✓ تم استخراج البيانات وتعبئتها. راجعها قبل الحفظ.'); }
    } catch (err) { console.warn(err); msg('تعذّر تشغيل القراءة الآلية للصور (لا يوجد اتصال؟). ملفات PDF النصية تُقرأ بدون إنترنت. أدخل البيانات يدويًا.'); }
    if (btn) btn.disabled = false;
  };
  root.addEventListener('click', async e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { const i = imgs.findIndex(x => x.id === rm.dataset.rm); if (i >= 0) imgs.splice(i, 1); refresh(); return; }
    const b = e.target.closest('[data-doc]'); if (!b) return;
    const a = b.dataset.doc;
    if (a === 'ocr') return runOcr(b);
    const files = await pickFiles({ camera: a === 'camera', accept: a === 'pdf' ? 'application/pdf' : 'image/*' });
    if (!files.length) return;
    b.disabled = true; msg('جارٍ معالجة الملفات…');
    const added = await filesToImages(files, defaultKind); imgs.push(...added); refresh();
    msg(added.length ? `أُضيف ${added.length} مستند.` : 'تعذّرت قراءة الملف.'); b.disabled = false;
    if (auto && added.length) await runOcr(null);
  });
  root.addEventListener('change', e => {
    const s = e.target.closest('[data-kind]'); if (!s) return;
    const im = imgs.find(x => x.id === s.dataset.kind); if (im) im.kind = s.value;
  });
}

// ---------- الركاب ----------
const VISA_TYPES = ['', 'عمرة', 'زيارة', 'حج', 'سياحة', 'عبور', 'عمل', 'أخرى'];
const paxIncomplete = p => !p.name || !p.passportNo;

function editPassenger(id, onSaved) {
  const ex = state.passengers.find(p => p.id === id);
  const p = ex ? JSON.parse(JSON.stringify(ex)) : { id: uid(), name: '', passportNo: '', nationality: '', birth: '', passportExpiry: '', visaType: '', visaNo: '', visaExpiry: '', phone: '', images: [] };
  const m = openModal({
    title: ex ? 'تعديل راكب' : 'إضافة راكب', wide: true,
    body: `${docsHtml(p.images)}<form class="grid" onsubmit="return false">
      ${F('name', 'الاسم الكامل (كما في الجواز)', p.name, { req: true, full: true })}
      ${F('passportNo', 'رقم جواز السفر', p.passportNo, { req: true, dir: 'ltr' })}
      ${F('nationality', 'الجنسية', p.nationality, { list: 'countries' })}
      ${F('birth', 'تاريخ الميلاد', p.birth, { type: 'date' })}
      ${F('passportExpiry', 'انتهاء الجواز', p.passportExpiry, { type: 'date' })}
      ${F('visaType', 'نوع التأشيرة', p.visaType, { select: VISA_TYPES })}
      ${F('visaNo', 'رقم التأشيرة', p.visaNo, { dir: 'ltr' })}
      ${F('visaExpiry', 'انتهاء التأشيرة', p.visaExpiry, { type: 'date' })}
      ${F('phone', 'الجوال', p.phone, { dir: 'ltr', inputmode: 'tel' })}
    </form>${countriesList}`,
    foot: '<button class="btn" data-close>إلغاء</button><button class="btn primary" data-save>حفظ</button>',
    onMount(el, close) {
      bindDocs(el, p.images, {
        defaultKind: 'passport', auto: true, onOcr: f => {
          for (const [k, v] of Object.entries(f)) { const inp = $(`[name=${k}]`, el); if (inp && v && !inp.value) inp.value = v; }
        },
      });
      el.addEventListener('click', e => {
        if (!e.target.closest('[data-save]')) return;
        const d = formData(el);
        if (!d.name.trim() || !d.passportNo.trim()) return toast('الاسم ورقم الجواز مطلوبان');
        Object.assign(p, d, { passportNo: d.passportNo.trim().toUpperCase(), name: d.name.trim() });
        const i = state.passengers.findIndex(x => x.id === p.id);
        if (i >= 0) state.passengers[i] = p; else state.passengers.push(p);
        save(); close(); toast('تم حفظ الراكب'); onSaved && onSaved(p);
      });
    },
  });
}

function renderPassengers() {
  const list = [...state.passengers].reverse();
  $('#view').innerHTML = `<div class="bar"><h1>الركاب</h1><div><button class="btn" id="batch">⚡ مسح تلقائي</button> <button class="btn primary" id="add">+ راكب</button></div></div>
  <input class="search" id="q" placeholder="بحث بالاسم أو رقم الجواز…">
  <div id="plist" class="cards">${paxCards(list)}</div>`;
  $('#add').onclick = () => editPassenger(null, renderPassengers);
  $('#batch').onclick = () => batchScan(renderPassengers);
  $('#q').oninput = e => { const q = e.target.value.trim().toLowerCase(); $('#plist').innerHTML = paxCards(list.filter(p => (p.name + p.passportNo).toLowerCase().includes(q))); };
  $('#plist').onclick = async e => {
    const del = e.target.closest('[data-del]'), ed = e.target.closest('[data-edit]');
    if (del) { if (await confirmBox('حذف هذا الراكب؟')) { state.passengers = state.passengers.filter(p => p.id !== del.dataset.del); save(); renderPassengers(); } }
    else if (ed) editPassenger(ed.dataset.edit, renderPassengers);
  };
}
const paxCards = list => list.length ? list.map(p => `<article class="card" data-edit="${p.id}"><div><b>${esc(p.name || 'بدون اسم')}</b>${paxIncomplete(p) ? ' <span class="badge warn">بيانات ناقصة</span>' : ''}<div class="muted" dir="auto">${esc(p.passportNo)} · ${esc(p.nationality || '—')}${p.visaNo ? ' · تأشيرة ' + esc(p.visaNo) : ''}</div></div><div class="row"><span class="muted">${p.images.length} مستند</span><button class="icon" data-del="${p.id}" aria-label="حذف">🗑</button></div></article>`).join('') : '<p class="empty">لا يوجد ركاب بعد. اضغط «+ راكب» أو امسح الجوازات.</p>';

const PAX_FIELDS = ['name', 'passportNo', 'nationality', 'birth', 'passportExpiry', 'visaNo', 'visaType', 'visaExpiry'];
/** مسح تلقائي: اختر جوازات وتأشيرات (صور / PDF) فيُنشأ الركاب ويُدمج جواز كل راكب مع تأشيرته ويُضافون للكشف */
async function batchScan(done, addTo) {
  const m = openModal({ title: 'مسح تلقائي للركاب', body: `<p class="muted">اختر صور الجوازات والتأشيرات أو ملفات PDF (يمكن اختيار عدة ملفات). يستخرج التطبيق الاسم ورقم الجواز والجنسية ورقم التأشيرة، ويدمج جواز وتأشيرة كل راكب، ثم يضيفهم إلى الكشف. صوّر التأشيرة بعد جواز صاحبها مباشرة إن لم يكن رقم الجواز مكتوبًا عليها.</p>
    <div class="docbar"><button class="btn" data-b="camera">📷 كاميرا</button><button class="btn" data-b="gallery">🖼️ المعرض</button><button class="btn" data-b="pdf">📄 PDF</button></div><div class="ocrmsg" id="bmsg" aria-live="polite"></div>` });
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    const a = b.dataset.b, msg = t => { $('#bmsg', m.el).textContent = t; };
    const files = await pickFiles({ camera: a === 'camera', accept: a === 'pdf' ? 'application/pdf' : 'image/*' });
    if (!files.length) return;
    $$('[data-b]', m.el).forEach(x => (x.disabled = true));
    msg('جارٍ معالجة المستندات…');
    const imgs = await filesToImages(files, 'passport');
    let offline = false;
    try { await analyzeImages(imgs, (s, pr) => msg(`قراءة المستندات: ${Math.round(pr * 100)}%`)); } catch (err) { console.warn(err); offline = true; }
    let created = 0, merged = 0, last = null; const touched = new Set();
    for (const im of imgs) {
      const f = im.ocr || {};
      let p = f.passportNo ? state.passengers.find(x => x.passportNo && x.passportNo.toUpperCase() === f.passportNo.toUpperCase()) : null;
      if (!p && !f.passportNo && last && im.kind === 'visa' && !last.visaNo) p = last;
      if (p) { if (!touched.has(p.id)) merged++; } else {
        p = { id: uid(), name: '', passportNo: '', nationality: '', birth: '', passportExpiry: '', visaType: '', visaNo: '', visaExpiry: '', phone: '', images: [] };
        state.passengers.push(p); created++;
      }
      for (const k of PAX_FIELDS) if (!p[k] && f[k]) p[k] = k === 'passportNo' ? f[k].toUpperCase() : f[k];
      delete im.text; p.images.push(im); last = p; touched.add(p.id); addTo && addTo(p.id);
    }
    save(); m.close();
    const incomplete = [...touched].map(id => state.passengers.find(x => x.id === id)).filter(paxIncomplete).length;
    toast(`${created} راكب جديد${merged ? ` · ${merged} مدموج مع راكب موجود` : ''}${incomplete ? ` · ${incomplete} ببيانات ناقصة — أكملها` : ' · البيانات مكتملة'}${offline ? ' · (القراءة الآلية للصور تحتاج إنترنت)' : ''}`);
    done && done();
  });
}

// ---------- السائقون ----------
function editDriver(id, onSaved) {
  const ex = state.drivers.find(d => d.id === id);
  const d0 = ex ? JSON.parse(JSON.stringify(ex)) : { id: uid(), name: '', idNo: '', nationality: '', licenseNo: '', licenseExpiry: '', phone: '', plate: '', vehicleModel: '', vehicleYear: '', images: [] };
  openModal({
    title: ex ? 'تعديل سائق' : 'إضافة سائق', wide: true,
    body: `${docsHtml(d0.images, true)}<form class="grid" onsubmit="return false">
      ${F('name', 'اسم السائق', d0.name, { req: true, full: true })}
      ${F('idNo', 'رقم الهوية / الإقامة', d0.idNo, { dir: 'ltr', inputmode: 'numeric' })}
      ${F('nationality', 'الجنسية', d0.nationality, { list: 'countries' })}
      ${F('licenseNo', 'رقم رخصة القيادة', d0.licenseNo, { dir: 'ltr' })}
      ${F('licenseExpiry', 'انتهاء الرخصة', d0.licenseExpiry, { type: 'date' })}
      ${F('phone', 'الجوال', d0.phone, { dir: 'ltr', inputmode: 'tel' })}
      ${F('plate', 'رقم لوحة المركبة', d0.plate)}
      ${F('vehicleModel', 'طراز المركبة', d0.vehicleModel)}
      ${F('vehicleYear', 'سنة الصنع', d0.vehicleYear, { inputmode: 'numeric' })}
    </form>${countriesList}`,
    foot: '<button class="btn" data-close>إلغاء</button><button class="btn primary" data-save>حفظ</button>',
    onMount(el, close) {
      bindDocs(el, d0.images, { defaultKind: 'license', onOcr: f => { const set = (n, v) => { const i = $(`[name=${n}]`, el); if (v && !i.value) i.value = v; }; set('name', f.name); set('nationality', f.nationality); } });
      el.addEventListener('click', e => {
        if (!e.target.closest('[data-save]')) return;
        const f = formData(el); if (!f.name.trim()) return toast('اسم السائق مطلوب');
        Object.assign(d0, f, { name: f.name.trim() });
        const i = state.drivers.findIndex(x => x.id === d0.id);
        if (i >= 0) state.drivers[i] = d0; else state.drivers.push(d0);
        save(); close(); toast('تم حفظ السائق'); onSaved && onSaved(d0);
      });
    },
  });
}

function renderDrivers() {
  $('#view').innerHTML = `<div class="bar"><h1>السائقون</h1><button class="btn primary" id="add">+ سائق</button></div>
  <div class="cards">${state.drivers.length ? state.drivers.map(d => {
    const exp = d.licenseExpiry && d.licenseExpiry < today();
    return `<article class="card" data-edit="${d.id}"><div><b>${esc(d.name)}</b>${exp ? ' <span class="badge bad">رخصة منتهية</span>' : ''}<div class="muted">${esc(d.plate || 'بدون لوحة')} · ${esc(d.vehicleModel || '—')} · <span dir="ltr">${esc(d.phone || '')}</span></div></div><button class="icon" data-del="${d.id}" aria-label="حذف">🗑</button></article>`;
  }).join('') : '<p class="empty">لا يوجد سائقون. أضف سائقًا يدويًا أو بمسح الهوية والرخصة.</p>'}</div>`;
  $('#add').onclick = () => editDriver(null, renderDrivers);
  $('.cards').onclick = async e => {
    const del = e.target.closest('[data-del]'), ed = e.target.closest('[data-edit]');
    if (del) { if (await confirmBox('حذف هذا السائق؟ (الكشوف المعتمدة تحتفظ بنسخة من بياناته)')) { state.drivers = state.drivers.filter(d => d.id !== del.dataset.del); save(); renderDrivers(); } }
    else if (ed) editDriver(ed.dataset.edit, renderDrivers);
  };
}

// ---------- الكشف ----------
const emptyInspection = () => Object.fromEntries(Object.entries(INSPECTION).map(([k, s]) => [k, s.items.map(() => 'pass')])); // كل البنود ✓ سليم افتراضيًا
const emptyNotes = () => Object.fromEntries(Object.entries(INSPECTION).map(([k, s]) => [k, s.items.map(() => '')]));

function newManifest(type) {
  return { id: uid(), type, status: 'draft', date: today(), time: nowTime(), driverId: '', plate: '', vehicleModel: '', from: '', to: '', passengerIds: [], inspection: emptyInspection(), notes: emptyNotes(), remarks: '' };
}

function inspectionHtml(m) {
  return Object.entries(INSPECTION).map(([k, sec]) => {
    const done = m.inspection[k].filter(Boolean).length;
    return `<section class="insp"><div class="insp-h"><h3>${sec.title} <span class="muted">(${done}/${sec.items.length})</span></h3><button type="button" class="btn sm" data-allpass="${k}">تحديد الكل سليم</button></div>
    ${sec.items.map((it, i) => { const v = m.inspection[k][i]; return `<div class="chk ${v || ''}"><span class="lbl">${esc(it)}</span>
      <div class="pf"><button type="button" class="pass ${v === 'pass' ? 'on' : ''}" data-pf="${k}:${i}:pass" aria-pressed="${v === 'pass'}">✓ سليم</button><button type="button" class="fail ${v === 'fail' ? 'on' : ''}" data-pf="${k}:${i}:fail" aria-pressed="${v === 'fail'}">✗ عطل</button></div>
      ${v === 'fail' ? `<input class="note" data-note="${k}:${i}" placeholder="اذكر العطل أو الملاحظة (مطلوب)" value="${esc(m.notes[k][i])}">` : ''}</div>`; }).join('')}</section>`;
  }).join('');
}

function paxChosenHtml(m) {
  const list = m.passengerIds.map(id => state.passengers.find(p => p.id === id)).filter(Boolean);
  return list.length ? list.map((p, i) => `<div class="card sm"><div><b>${i + 1}. ${esc(p.name || 'بدون اسم')}</b>${paxIncomplete(p) ? ' <span class="badge warn">ناقص</span>' : ''}<div class="muted" dir="auto">${esc(p.passportNo)} · ${esc(p.nationality || '—')} · ${p.visaNo ? 'تأشيرة ' + esc(p.visaNo) : 'بدون تأشيرة'}</div></div><div class="row"><button type="button" class="icon" data-pedit="${p.id}" aria-label="تعديل">✎</button><button type="button" class="icon" data-prm="${p.id}" aria-label="إزالة">×</button></div></div>`).join('') : '<p class="muted">لم يُضف ركاب بعد.</p>';
}

function ensureSections(m) {
  m.inspection ||= {}; m.notes ||= {};
  for (const [k, sec] of Object.entries(INSPECTION)) { if (!m.inspection[k]) m.inspection[k] = sec.items.map(() => 'pass'); if (!m.notes[k]) m.notes[k] = sec.items.map(() => ''); }
}

function openEditor(m, isNew) {
  ensureSections(m);
  const trip = m.type !== 'daily';
  const body = () => `<form class="grid" onsubmit="return false">
    ${F('date', 'التاريخ', m.date, { type: 'date' })}${F('time', 'الوقت', m.time, { type: 'time' })}
    <label class="f full"><span>السائق *</span><div class="row grow"><select name="driverId"><option value="">— اختر السائق —</option>${state.drivers.map(d => `<option value="${d.id}" ${d.id === m.driverId ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select><button type="button" class="btn sm" data-newdriver>+ سائق</button></div></label>
    ${F('plate', 'رقم اللوحة *', m.plate)}${F('vehicleModel', 'طراز المركبة', m.vehicleModel)}
    ${trip ? `${F('from', 'من *', m.from, { list: 'routes' })}${F('to', 'إلى *', m.to, { list: 'routes' })}` : ''}
  </form><datalist id="routes">${ROUTES.map(r => `<option value="${r}">`).join('')}</datalist>
  ${trip ? `<section class="insp"><div class="insp-h"><h3>الركاب (<span id="pcount">${m.passengerIds.length}</span>)</h3></div>
    <div class="docbar"><select id="pickpax"><option value="">+ إضافة من سجل الركاب…</option>${state.passengers.filter(p => !m.passengerIds.includes(p.id)).map(p => `<option value="${p.id}">${esc(p.name || 'بدون اسم')} — ${esc(p.passportNo)}</option>`).join('')}</select>
    <button type="button" class="btn sm primary" data-batchpax>⚡ مسح تلقائي (جواز + تأشيرة)</button><button type="button" class="btn sm" data-newpax>✍️ إضافة راكب يدويًا</button></div>
    <div id="paxlist">${paxChosenHtml(m)}</div></section>` : ''}
  <div id="insp">${inspectionHtml(m)}</div>
  <label class="f full"><span>ملاحظات عامة</span><textarea name="remarks" rows="2">${esc(m.remarks)}</textarea></label>`;

  const modal = openModal({
    title: `${TRIP_TYPES[m.type]}${isNew ? '' : ' (مسودة)'}`, wide: true, body: body(),
    foot: '<button class="btn" data-close>إغلاق</button><button class="btn" data-draft>حفظ كمسودة</button><button class="btn primary" data-final>اعتماد وإصدار</button>',
    onMount(el, close) {
      const sync = () => { const f = formData(el); ['date', 'time', 'driverId', 'plate', 'vehicleModel', 'from', 'to', 'remarks'].forEach(k => { if (k in f) m[k] = f[k]; }); };
      const redraw = () => { sync(); $('.body', el).innerHTML = body(); };
      const redrawPax = () => { if (!trip) return; $('#paxlist', el).innerHTML = paxChosenHtml(m); $('#pcount', el).textContent = m.passengerIds.length; };
      const redrawInsp = () => { $('#insp', el).innerHTML = inspectionHtml(m); };
      const addPax = id => { if (!m.passengerIds.includes(id)) m.passengerIds.push(id); };

      el.addEventListener('change', e => {
        if (e.target.name === 'driverId') {
          sync(); const d = state.drivers.find(x => x.id === m.driverId);
          if (d) { if (!m.plate) m.plate = d.plate || ''; if (!m.vehicleModel) m.vehicleModel = d.vehicleModel || ''; $('[name=plate]', el).value = m.plate; $('[name=vehicleModel]', el).value = m.vehicleModel; }
        } else if (e.target.id === 'pickpax' && e.target.value) { sync(); addPax(e.target.value); redraw(); }
      });
      el.addEventListener('input', e => { const n = e.target.dataset.note; if (n) { const [k, i] = n.split(':'); m.notes[k][+i] = e.target.value; } });
      el.addEventListener('click', e => {
        const t = e.target;
        const pf = t.closest('[data-pf]');
        if (pf) { const [k, i, v] = pf.dataset.pf.split(':'); m.inspection[k][+i] = m.inspection[k][+i] === v ? null : v; redrawInsp(); return; }
        const ap = t.closest('[data-allpass]'); if (ap) { m.inspection[ap.dataset.allpass] = m.inspection[ap.dataset.allpass].map(() => 'pass'); redrawInsp(); return; }
        if (t.closest('[data-newdriver]')) { sync(); editDriver(null, d => { m.driverId = d.id; m.plate = m.plate || d.plate; m.vehicleModel = m.vehicleModel || d.vehicleModel; redraw(); }); return; }
        if (t.closest('[data-newpax]')) { sync(); editPassenger(null, p => { addPax(p.id); redraw(); }); return; }
        if (t.closest('[data-batchpax]')) { sync(); batchScan(redraw, addPax); return; }
        const pe = t.closest('[data-pedit]'); if (pe) { editPassenger(pe.dataset.pedit, redrawPax); return; }
        const pr = t.closest('[data-prm]'); if (pr) { m.passengerIds = m.passengerIds.filter(x => x !== pr.dataset.prm); redraw(); return; }
        if (t.closest('[data-draft]')) { sync(); persist(m); close(); toast('حُفظت المسودة'); if (tab === 'kashaf') renderKashaf(); return; }
        if (t.closest('[data-final]')) { sync(); finalize(m, close); }
      });
    },
  });
  return modal;
}

function persist(m) { const i = state.manifests.findIndex(x => x.id === m.id); if (i >= 0) state.manifests[i] = m; else state.manifests.push(m); save(); }

function problems(m) {
  const out = [], trip = m.type !== 'daily';
  if (!m.driverId) out.push('اختر السائق');
  if (!m.plate.trim()) out.push('أدخل رقم اللوحة');
  if (trip) {
    if (!m.from.trim() || !m.to.trim()) out.push('أدخل نقطتي الانطلاق والوصول');
    const ps = m.passengerIds.map(id => state.passengers.find(p => p.id === id)).filter(Boolean);
    if (!ps.length) out.push('أضف راكبًا واحدًا على الأقل');
    if (ps.some(paxIncomplete)) out.push('أكمل اسم ورقم جواز كل راكب');
  }
  Object.entries(INSPECTION).forEach(([k, s]) => s.items.forEach((it, i) => {
    if (!m.inspection[k][i]) out.push(`لم يُحدَّد: ${it}`);
    else if (m.inspection[k][i] === 'fail' && !m.notes[k][i].trim()) out.push(`اكتب ملاحظة العطل: ${it}`);
  }));
  return out;
}

async function finalize(m, close) {
  const p = problems(m);
  if (p.length) return toast(p[0] + (p.length > 1 ? ` (+${p.length - 1} أخرى)` : ''));
  const fails = Object.values(m.inspection).flat().includes('fail');
  if (fails && !(await confirmBox('يوجد بند «عطل». ستُعتمد النتيجة «غير مطابقة» ولن يصدر عقد نقل. متابعة؟'))) return;
  m.result = fails ? 'fail' : 'pass';
  m.no = nextNo('KSH');
  if (m.type !== 'daily' && m.result === 'pass') m.contractNo = nextNo('CTR');
  const d = state.drivers.find(x => x.id === m.driverId);
  m.snap = { driver: JSON.parse(JSON.stringify({ ...d, images: [] })), passengers: m.passengerIds.map(id => state.passengers.find(x => x.id === id)).filter(Boolean).map(x => ({ ...x, images: [] })) };
  m.status = 'final'; m.finalizedAt = new Date().toISOString();
  persist(m); close(); toast('تم اعتماد الكشف ' + m.no);
  if (tab === 'kashaf') renderKashaf(); else renderHome();
  openViewer(m);
}

async function openViewer(m) {
  const url = await verifyUrl(m), s = m.snap, canContract = m.type !== 'daily' && m.result === 'pass';
  const fails = Object.entries(INSPECTION).flatMap(([k, sec]) => sec.items.map((it, i) => m.inspection[k]?.[i] === 'fail' ? `${sec.title}: ${it} — ${m.notes[k]?.[i] || ''}` : null).filter(Boolean));
  const modal = openModal({
    title: `الكشف ${m.no}`, wide: true,
    body: `<div class="viewer"><div class="qrbox">${qrSvg(url, { size: 220 })}<small>رمز التحقق من الكشف</small><button class="btn sm" data-copy>نسخ رابط التحقق</button></div>
    <div class="vinfo"><p><span class="badge ${m.result === 'pass' ? 'ok' : 'bad'}">${m.result === 'pass' ? 'مطابق' : 'غير مطابق'}</span> <span class="badge">${TRIP_TYPES[m.type]}</span></p>
    <dl><dt>التاريخ</dt><dd>${fmtDate(m.date)} ${esc(m.time)}</dd><dt>السائق</dt><dd>${esc(s.driver.name)}</dd><dt>المركبة</dt><dd>${esc(m.plate)} ${esc(m.vehicleModel)}</dd>
    ${m.type !== 'daily' ? `<dt>المسار</dt><dd>${esc(m.from)} ← ${esc(m.to)}</dd><dt>الركاب</dt><dd>${s.passengers.map(p => esc(p.name)).join('، ')}</dd>` : ''}
    ${m.contractNo ? `<dt>رقم العقد</dt><dd>${esc(m.contractNo)}</dd>` : ''}</dl>
    ${fails.length ? `<div class="alert bad"><b>بنود غير مطابقة:</b><ul>${fails.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
    ${m.type !== 'daily' && m.result !== 'pass' ? '<div class="alert warn">لا يصدر عقد نقل لمركبة غير مطابقة. عالج الأعطال ثم أنشئ كشفًا جديدًا.</div>' : ''}</div></div>`,
    foot: `<button class="btn danger" data-del>حذف</button>${canContract ? '<button class="btn" data-print>🖨️ طباعة / حفظ PDF</button><button class="btn primary" data-pdf>⬇️ تنزيل عقد PDF</button>' : ''}`,
    onMount(el, close) {
      el.addEventListener('click', async e => {
        const t = e.target;
        if (t.closest('[data-copy]')) { try { await navigator.clipboard.writeText(url); toast('تم نسخ الرابط'); } catch (_) { prompt('انسخ الرابط', url); } }
        else if (t.closest('[data-print]')) printContract(await buildPages(m));
        else if (t.closest('[data-pdf]')) {
          const b = t.closest('[data-pdf]'); b.disabled = true; b.textContent = 'جارٍ إنشاء PDF…';
          try { await downloadPdf(m, await buildPages(m)); } catch (err) { console.error(err); toast('تعذّر إنشاء PDF مباشرة — استخدم «طباعة / حفظ PDF»'); }
          b.disabled = false; b.textContent = '⬇️ تنزيل عقد PDF';
        } else if (t.closest('[data-del]') && await confirmBox('حذف هذا الكشف نهائيًا؟')) { state.manifests = state.manifests.filter(x => x.id !== m.id); save(); close(); render(); }
      });
    },
  });
}

let kFilter = 'all';
function renderKashaf() {
  const list = [...state.manifests].filter(m => kFilter === 'all' || m.type === kFilter).sort((a, b) => (b.finalizedAt || b.date).localeCompare(a.finalizedAt || a.date));
  $('#view').innerHTML = `<div class="bar"><h1>الكشف</h1></div>
  <div class="actions3">${Object.entries(TRIP_TYPES).map(([k, v]) => `<button class="btn big ${k === 'new' ? 'primary' : ''}" data-new="${k}"><b>+ ${v}</b><small>${k === 'new' ? 'كشف ركاب وفحص المركبة' : k === 'random' ? 'رحلة غير مجدولة' : 'فحص المركبة قبل التشغيل'}</small></button>`).join('')}</div>
  <div class="chips">${[['all', 'الكل'], ...Object.entries(TRIP_TYPES)].map(([k, v]) => `<button class="chip ${kFilter === k ? 'on' : ''}" data-f="${k}">${v}</button>`).join('')}</div>
  <div class="cards">${manifestCards(list)}</div>`;
  $('#view').onclick = e => {
    const n = e.target.closest('[data-new]'), f = e.target.closest('[data-f]'), o = e.target.closest('[data-open]');
    if (n) { if (!state.drivers.length) { toast('أضف سائقًا أولًا'); setTab('drivers'); return; } openEditor(newManifest(n.dataset.new), true); }
    else if (f) { kFilter = f.dataset.f; renderKashaf(); }
    else if (o) { const m = state.manifests.find(x => x.id === o.dataset.open); m.status === 'final' ? openViewer(m) : openEditor(m, false); }
  };
}
const manifestCards = list => list.length ? list.map(m => `<article class="card" data-open="${m.id}"><div><b>${esc(m.no || 'مسودة')}</b> <span class="badge">${TRIP_TYPES[m.type]}</span> ${m.status === 'draft' ? '<span class="badge warn">مسودة</span>' : `<span class="badge ${m.result === 'pass' ? 'ok' : 'bad'}">${m.result === 'pass' ? 'مطابق' : 'غير مطابق'}</span>`}
  <div class="muted">${esc(m.date)} · ${esc((m.snap?.driver || state.drivers.find(d => d.id === m.driverId))?.name || '—')}${m.type !== 'daily' ? ` · ${esc(m.from || '…')} ← ${esc(m.to || '…')} · ${(m.snap?.passengers || m.passengerIds).length} راكب` : ''}</div></div></article>`).join('') : '<p class="empty">لا توجد كشوف بعد.</p>';

// ---------- الرئيسية / الإعدادات ----------
function renderHome() {
  const fin = state.manifests.filter(m => m.status === 'final'), td = fin.filter(m => m.date === today());
  $('#view').innerHTML = `<div class="hero">${logoSvg(64)}<div><h1>${COMPANY.nameLatin}</h1><p>${COMPANY.nameArabic} · السجل التجاري ${COMPANY.cr}</p></div></div>
  ${LEGAL_DISCLAIMERS.length ? '' : '<div class="alert warn">لم تُضف الإخلاءات القانونية بعد. ضع نصوصها الحرفية في الملف <code>js/config.js</code> (LEGAL_DISCLAIMERS) لتظهر في العقد.</div>'}
  <div class="stats"><div><b>${td.length}</b><span>كشوف اليوم</span></div><div><b>${fin.filter(m => m.result === 'fail').length}</b><span>مركبات غير مطابقة</span></div><div><b>${state.drivers.length}</b><span>سائقون</span></div><div><b>${state.passengers.length}</b><span>ركاب</span></div></div>
  <div class="actions3">${Object.entries(TRIP_TYPES).map(([k, v]) => `<button class="btn big ${k === 'new' ? 'primary' : ''}" data-new="${k}"><b>+ ${v}</b></button>`).join('')}</div>
  <h2 class="h2">آخر الكشوف</h2><div class="cards">${manifestCards([...state.manifests].sort((a, b) => (b.finalizedAt || b.date).localeCompare(a.finalizedAt || a.date)).slice(0, 5))}</div>`;
  $('#view').onclick = e => {
    const n = e.target.closest('[data-new]'), o = e.target.closest('[data-open]');
    if (n) { if (!state.drivers.length) { toast('أضف سائقًا أولًا'); setTab('drivers'); return; } openEditor(newManifest(n.dataset.new), true); }
    else if (o) { const m = state.manifests.find(x => x.id === o.dataset.open); m.status === 'final' ? openViewer(m) : openEditor(m, false); }
  };
}

function renderSettings() {
  $('#view').innerHTML = `<div class="bar"><h1>الإعدادات</h1></div>
  <section class="panel"><h3>رابط الموقع (لرمز QR)</h3><p class="muted">ضع رابط موقعك على Netlify ليفتح رمز QR صفحة التحقق عند أي هاتف. اتركه فارغًا لاستخدام عنوان الصفحة الحالي.</p>
  <input id="site" dir="ltr" placeholder="https://your-site.netlify.app" value="${esc(state.settings.siteUrl)}"><button class="btn primary" id="savesite">حفظ</button></section>
  <section class="panel"><h3>نسخة احتياطية</h3><p class="muted">تُحفظ البيانات داخل هذا المتصفح فقط. صدّر نسخة بانتظام.</p>
  <button class="btn" id="exp">⬇️ تصدير JSON</button> <button class="btn" id="imp">⬆️ استيراد JSON</button></section>
  <section class="panel"><h3>الإخلاءات القانونية</h3><p class="muted">${LEGAL_DISCLAIMERS.length ? `محمّل ${LEGAL_DISCLAIMERS.length} بند (تُطبع حرفيًا في العقد).` : 'لا توجد إخلاءات محمّلة. عدّل js/config.js.'}</p></section>`;
  $('#savesite').onclick = () => { state.settings.siteUrl = $('#site').value.trim(); save(); toast('تم الحفظ'); };
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })); a.download = `taxi-roz-backup-${today()}.json`; a.click(); };
  $('#imp').onclick = async () => { const [f] = await pickFiles({ accept: 'application/json', multiple: false }); if (!f) return; try { replaceAll(JSON.parse(await f.text())); toast('تم الاستيراد'); render(); } catch (e) { toast('ملف غير صالح'); } };
}

// ---------- التوجيه ----------
function setTab(t) { tab = t; render(); }
function render() {
  $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  ({ home: renderHome, kashaf: renderKashaf, drivers: renderDrivers, passengers: renderPassengers, settings: renderSettings })[tab]();
  window.scrollTo(0, 0);
}

(async function init() {
  await load();
  $('#brandlogo').innerHTML = logoSvg(40);
  $('.nav').innerHTML = TABS.map(([k, v]) => `<button data-tab="${k}">${icon(k)}<span>${v}</span></button>`).join('');
  $('.nav').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); };
  render();
})();
