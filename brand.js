import { COMPANY } from './config.js';

const B = COMPANY.blue;

/** الشعار الأزرق المخصص: درع دائري + سيارة أجرة بإشارة سقف */
export function logoSvg(size = 64) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${COMPANY.nameLatin}">
  <defs><linearGradient id="lg${size}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1457C9"/><stop offset="1" stop-color="${B}"/></linearGradient></defs>
  <circle cx="60" cy="60" r="58" fill="url(#lg${size})"/>
  <circle cx="60" cy="60" r="52" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
  <rect x="48" y="22" width="24" height="11" rx="3" fill="#fff"/>
  <rect x="53" y="25" width="14" height="5" rx="1.5" fill="${B}"/>
  <path d="M30 70 L38 49 Q40 44 46 44 H74 Q80 44 82 49 L90 70 Z" fill="#fff"/>
  <path d="M42 50 H78 L83 65 H37 Z" fill="${B}"/>
  <path d="M60 50 V65" stroke="#fff" stroke-width="2.5"/>
  <rect x="24" y="66" width="72" height="22" rx="8" fill="#fff"/>
  <circle cx="40" cy="89" r="8" fill="${B}" stroke="#fff" stroke-width="3"/>
  <circle cx="80" cy="89" r="8" fill="${B}" stroke="#fff" stroke-width="3"/>
  <rect x="29" y="72" width="11" height="6" rx="3" fill="${B}" opacity=".85"/>
  <rect x="80" y="72" width="11" height="6" rx="3" fill="${B}" opacity=".85"/>
  <path d="M46 102 H74" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;
}

/** الختم الأزرق الدائري المطابق: اسم الشركة + السجل التجاري */
export function stampSvg(size = 150) {
  const id = 'stp' + size;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="ختم ${COMPANY.nameArabic}">
  <defs>
    <path id="${id}t" d="M 36 100 A 64 64 0 0 1 164 100"/>
    <path id="${id}b" d="M 23 100 A 77 77 0 0 0 177 100"/>
  </defs>
  <g transform="rotate(-8 100 100)" fill="none" stroke="${B}" opacity=".92">
    <circle cx="100" cy="100" r="95" stroke-width="4"/>
    <circle cx="100" cy="100" r="88" stroke-width="1.5"/>
    <circle cx="100" cy="100" r="52" stroke-width="1.5"/>
    <text font-family="Arial, Helvetica, sans-serif" font-size="17" font-weight="700" fill="${B}" stroke="none" letter-spacing="1.5" text-anchor="middle"><textPath href="#${id}t" startOffset="50%">${COMPANY.nameLatin}</textPath></text>
    <text font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" fill="${B}" stroke="none" letter-spacing="2" text-anchor="middle" dy="0"><textPath href="#${id}b" startOffset="50%">CR ${COMPANY.cr}</textPath></text>
    <text x="100" y="92" font-family="Cairo, Tahoma, Arial, sans-serif" font-size="13.5" font-weight="700" fill="${B}" stroke="none" text-anchor="middle" direction="rtl">${COMPANY.nameArabic}</text>
    <path d="M100 104 l4.2 8.6 9.4 1.3 -6.8 6.6 1.6 9.4 -8.4 -4.4 -8.4 4.4 1.6 -9.4 -6.8 -6.6 9.4 -1.3z" fill="${B}" stroke="none"/>
    <circle cx="26" cy="100" r="3" fill="${B}" stroke="none"/><circle cx="174" cy="100" r="3" fill="${B}" stroke="none"/>
  </g>
</svg>`;
}
