// Tawaran jam dan benturan. Dipakai halaman pelanggan dan buku pemilik supaya hitungannya sama. Murni.
import { hariMinggu, mutlak } from './waktu.js';

// Dua rentang [a,b) bertabrakan. Ujung yang hanya menempel tidak dihitung.
export const bertumpuk = (a, b, c, d) => a < d && c < b;

export const rentangHari = (jam, libur, hari) => (libur.includes(hari) ? [] : jam[hariMinggu(hari)]);
export const dalamJam = (jam, libur, hari, mulai, durasi) => rentangHari(jam, libur, hari).some(([a, b]) => a <= mulai && mulai + durasi <= b);
export const bebas = (sibuk, t, a, b) => !(sibuk[t] || []).some(([x, y]) => bertumpuk(a, b, x, y));

// Semua jam yang bisa dipesan pada satu hari buka: [{ mulai, tempat: [id yang kosong] }].
// Selesai (tanpa jeda) paling lambat jam tutup; jeda ikut diperiksa terhadap booking lain.
export function tawaran({ jam, libur, hari, kelipatan, durasi, jeda, tempat, sibuk, palingCepat = -Infinity }) {
  const hasil = new Map();
  for (const [a, b] of rentangHari(jam, libur, hari)) {
    for (let m = a; m + durasi <= b; m += kelipatan) {
      const s = mutlak(hari, m);
      if (s < palingCepat) continue;
      const kosong = tempat.filter((t) => bebas(sibuk, t, s, s + durasi + jeda));
      if (kosong.length) hasil.set(m, kosong);
    }
  }
  return [...hasil].sort((x, y) => x[0] - y[0]).map(([mulai, t]) => ({ mulai, tempat: t }));
}

// Lama sewa yang boleh dipilih.
export function pilihanLama({ min, max, step }) {
  const out = [];
  for (let d = min; d <= max; d += step) out.push(d);
  return out;
}
export const lamaSah = (lay, d) => (lay.jenis === 'sewa' ? pilihanLama(lay).includes(d) : d === lay.durasi);
