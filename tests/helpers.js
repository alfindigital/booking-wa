import { dataKosong } from '../js/skema.js';
import { catatRiwayat } from '../js/buku.js';

export function acak(benih) {
  let s = benih >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pilih = (a) => a[r.int(0, a.length - 1)];
  return r;
}

export const HARI_INI = '2026-12-22'; // Selasa
export const usaha = (x = {}) => ({ jenis: 'salon', nama: 'Pangkas Uji', wa: '6281200000001', zona: 420, sebutan: 'Kursi', kelipatan: 30, jedaPesan: 0, dasarKomisi: 'sesudah', ...x });
export const tempat = (id, x = {}) => ({ id, nama: `Tempat ${id}`, aktif: true, pekerja: '', ...x });
export const layanan = (x = {}) => ({ id: 'l1', nama: 'Potong', jenis: 'layanan', durasi: 45, jeda: 15, harga: 50000, tempat: [], ...x });
export const sewa = (x = {}) => ({ id: 'f1', nama: 'Futsal', jenis: 'sewa', step: 60, min: 60, max: 240, jeda: 0, harga: 100000, tempat: [], tarif: [{ hari: [0, 1, 2, 3, 4, 5, 6], dari: 1080, sampai: 1440, harga: 150000 }], ...x });
export const pekerja = (id, x = {}) => ({ id, nama: `Pekerja ${id}`, aktif: true, bawaan: { jenis: 'persen', nilai: 40 }, persenProduk: 10, khusus: {}, ...x });

export function contohData(isi = {}) {
  const d = { ...dataKosong(), usaha: usaha(), tempat: [tempat('t1', { pekerja: 'p1' }), tempat('t2')], layanan: [layanan()], pekerja: [pekerja('p1'), pekerja('p2', { bawaan: { jenis: 'rupiah', nilai: 7000 } })], ...isi };
  catatRiwayat(d, '2026-11-01');
  return d;
}

export function kotakMemori(awal = {}) {
  const m = new Map(Object.entries(awal));
  const kotak = {
    penuh: false,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (kotak.penuh) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    m,
  };
  return kotak;
}
