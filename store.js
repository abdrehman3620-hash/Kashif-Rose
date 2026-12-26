// تخزين محلي في المتصفح (IndexedDB) — لا يحتاج خادمًا
const DB = 'shirkat-taxi-roz', STORE = 'kv', KEY = 'state';

const blank = () => ({ drivers: [], passengers: [], manifests: [], settings: { siteUrl: '' }, seq: {} });
export const state = blank();

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function load() {
  try {
    const db = await idb();
    const data = await new Promise((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(KEY);
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    });
    if (data) Object.assign(state, blank(), data);
  } catch (e) {
    try { const s = localStorage.getItem(KEY); if (s) Object.assign(state, blank(), JSON.parse(s)); } catch (_) { /* ignore */ }
  }
}

let timer;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const snapshot = JSON.parse(JSON.stringify(state));
    try {
      const db = await idb();
      await new Promise((res, rej) => {
        const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(snapshot, KEY);
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
    } catch (e) {
      try { localStorage.setItem(KEY, JSON.stringify(snapshot)); } catch (_) { toast('تعذّر الحفظ: مساحة التخزين ممتلئة'); }
    }
  }, 150);
}

export function replaceAll(data) { Object.keys(state).forEach(k => delete state[k]); Object.assign(state, blank(), data); save(); }
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** رقم تسلسلي يومي: KSH-20261214-001 */
export function nextNo(prefix) {
  const d = new Date(); const ymd = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const k = prefix + ymd; state.seq[k] = (state.seq[k] || 0) + 1; save();
  return `${prefix}-${ymd}-${String(state.seq[k]).padStart(3, '0')}`;
}

export function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
}
