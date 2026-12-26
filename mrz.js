// قارئ سطور MRZ لجوازات السفر (TD3: سطران × 44 حرفًا) و TD1 للهويات (3 × 30)
import { COUNTRIES } from './config.js';

const W = [7, 3, 1];
function val(c) {
  if (c >= '0' && c <= '9') return +c;
  if (c >= 'A' && c <= 'Z') return c.charCodeAt(0) - 55;
  return 0; // '<'
}
export function checkDigit(s) {
  let t = 0;
  for (let i = 0; i < s.length; i++) t += val(s[i]) * W[i % 3];
  return t % 10;
}
const ok = (field, d) => d === '<' ? field.replace(/</g, '') === '' : String(checkDigit(field)) === d;

function fixNumeric(s) { return s.replace(/O/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2'); }
function fixAlpha(s) { return s.replace(/0/g, 'O').replace(/1/g, 'I').replace(/5/g, 'S').replace(/8/g, 'B'); }

function toDate(yymmdd, kind) {
  if (!/^\d{6}$/.test(yymmdd)) return '';
  const yy = +yymmdd.slice(0, 2), mm = yymmdd.slice(2, 4), dd = yymmdd.slice(4, 6);
  const cur = new Date().getFullYear() % 100;
  let century;
  if (kind === 'birth') century = yy > cur ? 1900 : 2000;
  else century = 2000; // انتهاء الصلاحية
  return `${century + yy}-${mm}-${dd}`;
}

function names(field) {
  const [sur, giv = ''] = field.split('<<');
  const clean = s => s.replace(/</g, ' ').trim();
  return { surname: clean(sur), given: clean(giv) };
}

/** يحاول استخراج سطري MRZ من نص OCR خام */
export function findMrz(text) {
  const lines = text.toUpperCase().split(/\r?\n/).map(l => l.replace(/\s+/g, '').replace(/[«‹‚]/g, '<')).filter(l => l.length >= 28);
  // TD3
  for (let i = 0; i < lines.length - 1; i++) {
    const a = lines[i], b = lines[i + 1];
    if (a.startsWith('P') && a.length >= 40 && b.length >= 40) return [a.padEnd(44, '<').slice(0, 44), b.padEnd(44, '<').slice(0, 44)];
  }
  // TD1
  for (let i = 0; i < lines.length - 2; i++) {
    const a = lines[i];
    if (/^[IAC]/.test(a) && a.length >= 28 && lines[i + 1].length >= 28 && lines[i + 2].length >= 28)
      return [a, lines[i + 1], lines[i + 2]].map(l => l.padEnd(30, '<').slice(0, 30));
  }
  return null;
}

export function parseMrz(rows) {
  if (!rows) return null;
  if (rows.length === 2) {
    const [l1, l2] = rows;
    const nat = fixAlpha(l2.slice(10, 13));
    const num = l2.slice(0, 9);
    const dob = fixNumeric(l2.slice(13, 19));
    const exp = fixNumeric(l2.slice(21, 27));
    const n = names(l1.slice(5));
    return {
      type: 'passport',
      issuing: fixAlpha(l1.slice(2, 5)),
      passportNo: num.replace(/</g, ''),
      nationalityCode: nat,
      nationality: COUNTRIES[nat] || nat,
      surname: n.surname, given: n.given,
      fullName: `${n.given} ${n.surname}`.trim(),
      sex: l2[20] === 'M' || l2[20] === 'F' ? l2[20] : '',
      birth: toDate(dob, 'birth'),
      expiry: toDate(exp, 'exp'),
      valid: ok(l2.slice(0, 9), l2[9]) && ok(dob, l2[19]) && ok(exp, l2[27]),
    };
  }
  if (rows.length === 3) {
    const [l1, l2, l3] = rows;
    const nat = fixAlpha(l2.slice(15, 18));
    const dob = fixNumeric(l2.slice(0, 6));
    const exp = fixNumeric(l2.slice(8, 14));
    const n = names(l3);
    return {
      type: 'id',
      issuing: fixAlpha(l1.slice(2, 5)),
      passportNo: l1.slice(5, 14).replace(/</g, ''),
      nationalityCode: nat,
      nationality: COUNTRIES[nat] || nat,
      surname: n.surname, given: n.given,
      fullName: `${n.given} ${n.surname}`.trim(),
      sex: l2[7] === 'M' || l2[7] === 'F' ? l2[7] : '',
      birth: toDate(dob, 'birth'),
      expiry: toDate(exp, 'exp'),
      valid: ok(l1.slice(5, 14), l1[14]) && ok(dob, l2[6]) && ok(exp, l2[14]),
    };
  }
  return null;
}

export function readMrzFromText(text) { return parseMrz(findMrz(text)); }

// ---------- استخراج حقول من نص حر (تأشيرة / جواز رقمي / PDF) ----------
const EN_COUNTRY = { PAKISTAN: 'PAK', INDIA: 'IND', BANGLADESH: 'BGD', INDONESIA: 'IDN', MALAYSIA: 'MYS', EGYPT: 'EGY', TURKEY: 'TUR', TURKIYE: 'TUR', NIGERIA: 'NGA', SUDAN: 'SDN', YEMEN: 'YEM', JORDAN: 'JOR', SYRIA: 'SYR', IRAQ: 'IRQ', MOROCCO: 'MAR', ALGERIA: 'DZA', TUNISIA: 'TUN', LIBYA: 'LBY', AFGHANISTAN: 'AFG', IRAN: 'IRN', PHILIPPINES: 'PHL', 'SRI LANKA': 'LKA', NEPAL: 'NPL', SOMALIA: 'SOM', ETHIOPIA: 'ETH', KENYA: 'KEN', 'UNITED KINGDOM': 'GBR', 'UNITED STATES': 'USA', FRANCE: 'FRA', GERMANY: 'DEU', RUSSIA: 'RUS', CHINA: 'CHN', UZBEKISTAN: 'UZB', KAZAKHSTAN: 'KAZ', AZERBAIJAN: 'AZE', SENEGAL: 'SEN', GHANA: 'GHA', PALESTINE: 'PSE', LEBANON: 'LBN', KUWAIT: 'KWT', 'SAUDI ARABIA': 'SAU' };
const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
const p2 = n => String(n).padStart(2, '0');

export function normDate(str) {
  if (!str) return '';
  str = str.trim().toUpperCase();
  let m;
  if ((m = /^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/.exec(str))) return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(str))) return `${m[3]}-${p2(m[2])}-${p2(m[1])}`;
  if ((m = /^(\d{1,2})[\s\-\/]([A-Z]{3})[A-Z]*[\s\-\/,]+(\d{4})$/.exec(str)) && MONTHS[m[2]]) return `${m[3]}-${p2(MONTHS[m[2]])}-${p2(m[1])}`;
  return '';
}

const DATE_RE = '(\\d{1,4}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{1,4}|\\d{1,2}[\\s\\-\\/][A-Za-z]{3,9}[\\s\\-\\/,]+\\d{4})';
const after = (text, labels, valueRe) => {
  const re = new RegExp(`(?:${labels})\\s*[:.\\-]?\\s*${valueRe}`, 'i');
  const m = re.exec(text); return m ? m[1].trim() : '';
};

/** يحلّل نصًا مقروءًا (OCR أو نص PDF) ويعيد الحقول المكتشفة */
export function parseDocText(raw) {
  const out = {};
  const text = (raw || '').replace(/\u00A0/g, ' ');
  const mrz = readMrzFromText(text);
  if (mrz) Object.assign(out, fieldsFromMrz(mrz));
  const up = text.toUpperCase();

  const visaNo = after(up, 'VISA\\s*(?:NO|NUMBER|NUM|N0|#)\\.?', '([A-Z0-9]{7,14})');
  if (visaNo && /\d/.test(visaNo) && !out.visaNo) out.visaNo = visaNo;
  const pno = after(up, 'PASSPORT\\s*(?:NO|NUMBER|NUM|#)\\.?', '([A-Z0-9]{6,10})');
  if (pno && /\d/.test(pno) && !out.passportNo) out.passportNo = pno;
  if (!out.name) {
    const nm = after(up, '(?:FULL\\s*NAME|SURNAME\\s*&?\\s*GIVEN\\s*NAMES?|NAME)', '([A-Z][A-Z \\-\']{4,60})');
    if (nm) out.name = nm.replace(/\s+(?:PASSPORT|NATIONALITY|VISA|DATE|SEX|GENDER|NO).*$/, '').trim();
  }
  if (!out.nationality) {
    const nat = after(up, 'NATIONALITY', '([A-Z][A-Z ]{2,25})').replace(/\s+(?:PASSPORT|VISA|DATE|SEX|GENDER|NAME|NO|PLACE).*$/, '').trim();
    if (nat) { const code = EN_COUNTRY[nat] || (COUNTRIES[nat] ? nat : ''); out.nationality = code ? COUNTRIES[code] : nat; }
  }
  const vexp = after(up, '(?:EXPIRY\\s*DATE|DATE\\s*OF\\s*EXPIRY|EXPIRES?|VALID\\s*(?:UNTIL|TO|UP\\s*TO)|END\\s*DATE)', DATE_RE);
  if (vexp && out.visaNo) out.visaExpiry = normDate(vexp);
  if (/UMRAH|عمرة/.test(up + text)) out.visaType = 'عمرة';
  else if (/HAJJ/.test(up + text)) out.visaType = 'حج';
  else if (/TOURIST|TOURISM|سياحة/.test(up + text)) out.visaType = 'سياحة';
  else if (/TRANSIT|عبور/.test(up + text)) out.visaType = 'عبور';
  else if (/VISIT|زيارة/.test(up + text)) out.visaType = 'زيارة';
  else if (/WORK|EMPLOYMENT/.test(up) && out.visaNo) out.visaType = 'عمل';
  if (out.visaNo) out.kind = 'visa'; else if (out.passportNo) out.kind = 'passport';
  return out;
}

export function fieldsFromMrz(r) {
  return { name: r.fullName, passportNo: r.passportNo, nationality: r.nationality, birth: r.birth, passportExpiry: r.expiry, mrzValid: r.valid, kind: 'passport' };
}
