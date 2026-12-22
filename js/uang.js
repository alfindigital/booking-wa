// Rupiah bulat dan nomor WhatsApp. Isian yang tidak sah selalu jadi null, tidak pernah jadi 0.
import { utuh } from './teks.js';

export const MAKS_RUPIAH = 999999999;
const kelompok = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const rupiah = (n) => (n < 0 ? '-Rp ' : 'Rp ') + kelompok(Math.abs(n));

// Bilangan bulat tanpa titik atau koma.
export function bacaUtuh(teks, lo, hi) {
  const s = String(teks ?? '').trim();
  if (!/^\d{1,9}$/.test(s)) return null;
  const n = Number(s);
  return n >= lo && n <= hi ? n : null;
}
// "15.000", "Rp 15000", "15000" -> 15000. Kosong atau tidak jelas -> null.
export function bacaRupiah(teks) {
  let s = String(teks ?? '').trim().replace(/^rp\.?\s*/i, '').replace(/,(00?|-)$/, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= MAKS_RUPIAH ? n : null;
}
// Isian rupiah di formulir: kosong = bawaan (kalau ada), isian tidak jelas ditolak, tidak ditebak.
export function wajibRupiah(teks, label, bawaan) {
  if (String(teks ?? '').trim() === '' && bawaan !== undefined) return bawaan;
  const n = bacaRupiah(teks);
  if (n === null) throw new Error(`${label} harus angka rupiah, mis. 50000 atau 50.000.`);
  return n;
}

// "0812-0000-0001" -> "6281200000001". Nomor berawalan + sudah punya kode negara, jangan ditambah 62.
export function nomorWa(teks) {
  const s = String(teks ?? '').replace(/[\s\-.()]/g, '');
  if (!/^\+?\d+$/.test(s)) return '';
  const luar = s.startsWith('+');
  let d = s.replace(/^\+/, '');
  if (!luar) {
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.startsWith('0')) d = '62' + d.slice(1);
    else if (d.startsWith('8')) d = '62' + d;
  }
  if (d.startsWith('620')) d = '62' + d.slice(3);
  return d.length >= 9 && d.length <= 15 && d[0] !== '0' ? d : '';
}
export const nomorSah = (d) => typeof d === 'string' && /^[1-9]\d{8,14}$/.test(d);
// Panggil hanya dengan nomor hasil nomorWa, atau '' untuk memilih penerima sendiri.
export const linkWa = (nomor, teks) => `https://wa.me/${nomorSah(nomor) ? nomor : ''}?text=${encodeURIComponent(utuh(teks))}`;
