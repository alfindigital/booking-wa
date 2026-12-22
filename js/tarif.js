// Harga sewa per jam dengan tarif khusus. Murni.
// Aturan: tarif mengikuti jam dinding; hari mengikuti hari buka. Aturan paling atas yang cocok dipakai.
// Dihitung per bagian dalam "rupiah x menit", dibagi 60 dan dibulatkan SEKALI di akhir (setengah ke atas).
import { hariMinggu } from './waktu.js';

const sisa = (n) => ((n % 1440) + 1440) % 1440;

export function hargaSewa({ harga, tarif }, hari, mulai, durasi) {
  const dow = hariMinggu(hari);
  const selesai = mulai + durasi;
  const tarifDi = (m) => tarif.find((r) => r.hari.includes(dow) && sisa(m - r.dari) < r.sampai - r.dari)?.harga ?? harga;
  const batas = new Set([mulai, selesai]);
  for (const r of tarif) {
    for (const v of [r.dari, r.sampai]) {
      for (const k of [0, 1440, 2880, 4320]) {
        const x = sisa(v) + k;
        if (x > mulai && x < selesai) batas.add(x);
      }
    }
  }
  const titik = [...batas].sort((a, b) => a - b);
  const bagian = [];
  let jumlah = 0;
  for (let i = 0; i + 1 < titik.length; i++) {
    const [dari, sampai] = [titik[i], titik[i + 1]];
    const h = tarifDi(dari);
    jumlah += h * (sampai - dari);
    const akhir = bagian[bagian.length - 1];
    if (akhir && akhir.harga === h) akhir.sampai = sampai;
    else bagian.push({ dari, sampai, harga: h });
  }
  return { total: Math.floor((jumlah + 30) / 60), bagian };
}
export const hargaLayanan = (lay, hari, mulai, durasi) => (lay.jenis === 'sewa' ? hargaSewa(lay, hari, mulai, durasi).total : lay.harga);
