// Teks bersama: pembersihan isian, CSV, pemeriksa jumlah. Murni.

// Emoji yang terpotong separuh membuat encodeURIComponent gagal, jadi separuhnya dibuang.
export const utuh = (s) => String(s).replace(/[\uD800-\uDFFF]/gu, '');
// Karakter kendali dan pembalik arah tulisan bisa menipu tampilan (mis. nomor terbaca terbalik).
const KENDALI = /[\u0000-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u2028-\u202E\u2060\u2066-\u2069\uFEFF]/g;
// Potong per huruf penuh, tidak pernah membelah emoji.
export const potong = (s, n) => Array.from(String(s)).slice(0, n).join('');
export const rapikan = (s, n = 200) => potong(utuh(s).replace(KENDALI, ' ').replace(/\s+/g, ' ').trim(), n).trim();
export const bersih = (s) => utuh(s) === s && !new RegExp(KENDALI.source).test(s);
export const kunciNama = (s) => rapikan(s).toLocaleLowerCase('id');

// FNV-1a 32 bit: hanya untuk tahu teks kepotong atau berubah tidak sengaja. BUKAN tanda tangan.
export function jumlahCek(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// Teks yang bisa dibaca Excel sebagai rumus diberi kutip tunggal. Angka asli dibiarkan.
export function selCsv(v) {
  if (typeof v === 'number') return String(v);
  let s = String(v ?? '');
  if (/^\s*[=+\-@]|^[\t\r\n]/.test(s)) s = "'" + s;
  // Excel berbahasa Indonesia memisah kolom di titik koma, jadi awal potongannya ikut dijaga.
  s = s.replace(/[;\t\r\n](?=[\s"]*[=+\-@])/g, "$&'");
  return /[",;\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const csv = (rows) => '\uFEFF' + rows.map((r) => r.map(selCsv).join(',')).join('\r\n') + '\r\n';
export const namaBerkas = (awal, hari, akhiran) => `booking-wa-${awal}-${hari}.${akhiran}`;
