// Bentuk data. Isi penyimpanan dan berkas cadangan tidak dipercaya: tiap catatan diperiksa sendiri,
// yang rusak dipindah ke daftar "rusak" (isinya disimpan utuh), tidak dibuang dan tidak dihitung.
import { hariSah } from './waktu.js';
import { MAKS_RUPIAH, nomorSah } from './uang.js';
import { bersih } from './teks.js';

export const BATAS = { booking: 8000, tutup: 2000, tempat: 12, layanan: 30, pekerja: 30, libur: 400, riwayat: 400, tarif: 8, jejak: 10 };
export const PANJANG = { usaha: 40, sebutan: 15, tempat: 20, layanan: 30, orang: 40, catatan: 80, alasan: 80 };
export const STATUS = { jadwal: 'Dijadwalkan', selesai: 'Selesai', batal: 'Batal', absen: 'Tidak datang' };

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const gagal = (apa) => { throw new Error(apa); };
// Panjang dihitung per huruf penuh (emoji = 1), sama dengan cara pemotongannya.
const muat = (v, max) => v.length <= max * 2 && Array.from(v).length <= max;
export const teks = (max) => (v, l) => (typeof v === 'string' && muat(v, max) && bersih(v) ? v : gagal(`${l} paling panjang ${max} huruf.`));
export const nama = (max) => (v, l) => (typeof v === 'string' && v.trim() && muat(v, max) && bersih(v) ? v : gagal(`${l} harus diisi, paling panjang ${max} huruf.`));
export const int = (lo, hi) => (v, l) => (Number.isSafeInteger(v) && v >= lo && v <= hi ? v : gagal(`${l} harus angka ${lo} sampai ${hi}.`));
// Semua waktu dan lama adalah kelipatan 5 menit.
export const menit = (lo, hi) => (v, l) => (int(lo, hi)(v, l) % 5 === 0 ? v : gagal(`${l} harus kelipatan 5 menit.`));
export const pilih = (...a) => (v, l) => (a.includes(v) ? v : gagal(`${l} tidak sah.`));
const atauNull = (p) => (v, l) => (v === null || v === undefined ? null : p(v, l));
export const id = (v, l) => (typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) && !(v in Object.prototype) ? v : gagal(`${l}: kode tidak sah.`));
const idAtauKosong = (v, l) => (v === '' ? '' : id(v, l));
const tanggal = (v, l) => (hariSah(v) ? v : gagal(`${l} harus diisi dengan benar.`));
const bool = (v, l) => (typeof v === 'boolean' ? v : gagal(`${l} tidak sah.`));
export const bentuk = (spec) => (v, l) => {
  if (!isObj(v)) gagal(`${l || 'Catatan'} tidak dikenali.`);
  const out = {};
  for (const [k, [label, periksa]] of Object.entries(spec)) out[k] = periksa(v[k], label);
  return out;
};
export const daftar = (periksa, min, max) => (v, l) => (Array.isArray(v) && v.length >= min && v.length <= max ? v.map((x) => periksa(x, l)) : gagal(`${l} harus ${min} sampai ${max} baris.`));

// Jam buka satu hari: 0 sampai 2 rentang berurutan. Ujung boleh lewat tengah malam.
export function rentang(v, l) {
  const x = daftar((r) => daftar(menit(0, 2880), 2, 2)(r, l), 0, 2)(v, l);
  x.forEach(([a, b], i) => {
    if (a >= 1440 || b <= a || b - a > 1440) gagal(`${l}: jam tutup harus sesudah jam buka.`);
    if (i && a <= x[i - 1][1]) gagal(`${l}: rentang kedua harus sesudah rentang pertama selesai.`);
  });
  return x;
}
export const jamSeminggu = daftar(rentang, 7, 7);

export const TARIF = (v, l) => {
  const x = bentuk({ hari: ['Hari tarif', daftar(int(0, 6), 1, 7)], dari: ['Tarif dari jam', menit(0, 1439)], sampai: ['Tarif sampai jam', menit(5, 2880)], harga: ['Harga tarif', int(0, MAKS_RUPIAH)] })(v, l);
  return x.sampai > x.dari && x.sampai - x.dari <= 1440 ? x : gagal('Rentang jam tarif tidak sah.');
};

export const USAHA = bentuk({
  jenis: ['Jenis usaha', pilih('jasa', 'salon', 'lapangan')], nama: ['Nama usaha', nama(PANJANG.usaha)],
  wa: ['Nomor WhatsApp', (v) => (nomorSah(v) ? v : gagal('Nomor WhatsApp tidak sah.'))],
  zona: ['Zona waktu', int(-720, 840)], sebutan: ['Sebutan tempat', nama(PANJANG.sebutan)],
  kelipatan: ['Jarak antar jam', pilih(15, 30, 60)], jedaPesan: ['Jeda minimal pemesanan', menit(0, 10080)],
  dasarKomisi: ['Dasar komisi', pilih('sebelum', 'sesudah')],
});

export const TEMPAT = bentuk({ id: ['Tempat', id], nama: ['Nama tempat', nama(PANJANG.tempat)], aktif: ['Aktif', bool], pekerja: ['Pekerja', idAtauKosong] });

export function LAYANAN(v) {
  const x = bentuk({
    id: ['Layanan', id], nama: ['Nama layanan', nama(PANJANG.layanan)], jenis: ['Jenis', pilih('layanan', 'sewa')],
    harga: ['Harga', int(0, MAKS_RUPIAH)], jeda: ['Jeda sesudahnya', menit(0, 240)], tempat: ['Tempat layanan', daftar(id, 0, BATAS.tempat)],
  })(v);
  if (x.jenis === 'layanan') return { ...x, durasi: menit(5, 1440)(v.durasi, 'Lama layanan') };
  const s = bentuk({ step: ['Kelipatan sewa', pilih(30, 60)], min: ['Lama minimal', menit(30, 1440)], max: ['Lama maksimal', menit(30, 1440)], tarif: ['Tarif khusus', daftar(TARIF, 0, BATAS.tarif)] })(v);
  if (s.min % s.step || s.max % s.step || s.max < s.min) gagal('Lama minimal dan maksimal harus kelipatan sewa, maksimal tidak di bawah minimal.');
  return { ...x, ...s };
}

const KOMISI = (v, l) => {
  const x = bentuk({ jenis: ['Jenis komisi', pilih('persen', 'rupiah')], nilai: ['Nilai komisi', int(0, MAKS_RUPIAH)] })(v, l);
  return x.jenis === 'persen' && x.nilai > 100 ? gagal('Komisi persen paling besar 100.') : x;
};
export function PEKERJA(v) {
  const x = bentuk({ id: ['Pekerja', id], nama: ['Nama pekerja', nama(PANJANG.tempat)], aktif: ['Aktif', bool], bawaan: ['Komisi', KOMISI], persenProduk: ['Komisi produk', int(0, 100)] })(v);
  if (!isObj(v.khusus) || Object.keys(v.khusus).length > 200) gagal('Komisi per layanan tidak dikenali.');
  x.khusus = Object.fromEntries(Object.entries(v.khusus).map(([k, k2]) => [id(k, 'Layanan'), KOMISI(k2, 'Komisi per layanan')]));
  return x;
}

const SYARAT = (v, l) => {
  const x = bentuk({ pekerja: ['Pekerja', id], persenProduk: ['Komisi produk', int(0, 100)], dasar: ['Dasar komisi', pilih('sebelum', 'sesudah')] })(v, l);
  return { ...x, ...KOMISI(v, l) };
};
// Angka yang dibekukan saat selesai.
function AKHIR(v) {
  const x = bentuk({
    harga: ['Harga', int(0, MAKS_RUPIAH)], diskon: ['Diskon', int(0, MAKS_RUPIAH)], tip: ['Tip', int(0, MAKS_RUPIAH)], produk: ['Penjualan produk', int(0, MAKS_RUPIAH)],
    k: ['Ketentuan komisi', atauNull(SYARAT)], pekerjaNama: ['Nama pekerja', teks(PANJANG.tempat)],
    jasa: ['Komisi jasa', int(0, MAKS_RUPIAH)], prod: ['Komisi produk', int(0, MAKS_RUPIAH)], kapan: ['Waktu selesai', int(0, 1e9)],
  })(v);
  return x.diskon <= x.harga ? x : gagal('Diskon melebihi harga.');
}

// Angka selesai terakhir sebelum "Buka lagi", dipakai mengisi ulang formulir.
const DULU = bentuk({
  harga: ['Harga', int(0, MAKS_RUPIAH)], diskon: ['Diskon', int(0, MAKS_RUPIAH)], tip: ['Tip', int(0, MAKS_RUPIAH)], produk: ['Penjualan produk', int(0, MAKS_RUPIAH)],
  pekerja: ['Pekerja', idAtauKosong],
});

export function BOOKING(v) {
  const x = bentuk({
    id: ['Booking', id], tempat: ['Tempat', id], layanan: ['Layanan', id], namaLayanan: ['Nama layanan', nama(PANJANG.layanan)],
    jenis: ['Jenis', pilih('layanan', 'sewa')], hari: ['Tanggal', tanggal], mulai: ['Jam', menit(0, 2875)], durasi: ['Lama', menit(5, 1440)], jeda: ['Jeda', menit(0, 240)],
    harga: ['Harga', int(0, MAKS_RUPIAH)], nama: ['Nama pelanggan', nama(PANJANG.orang)], wa: ['Nomor pelanggan', (w) => (w === '' || nomorSah(w) ? w : gagal('Nomor pelanggan tidak sah.'))],
    catatan: ['Catatan', teks(PANJANG.catatan)], kode: ['Kode pesan', teks(100)], status: ['Status', pilih(...Object.keys(STATUS))],
    dp: ['DP', atauNull(bentuk({ jumlah: ['Jumlah DP', int(1, MAKS_RUPIAH)], cara: ['Cara DP', teks(30)] }))],
    syarat: ['Ketentuan komisi', atauNull(SYARAT)], akhir: ['Hasil', atauNull(AKHIR)], dulu: ['Angka sebelum dibuka lagi', atauNull(DULU)],
    // Komisi yang pernah dipakai di booking ini, satu per pekerja, terisi saat dibuka lagi.
    beku: ['Komisi yang dibekukan', (w, l) => (w === undefined ? [] : daftar(SYARAT, 0, BATAS.pekerja)(w, l))],
    jejak: ['Jejak', daftar(bentuk({ kapan: ['Waktu', int(0, 1e9)], alasan: ['Alasan', nama(PANJANG.alasan)], lama: ['Angka lama', teks(200)] }), 0, BATAS.jejak)],
  })(v);
  if ((x.status === 'selesai') !== (x.akhir !== null)) gagal('Status selesai dan angkanya tidak cocok.');
  return x;
}

export function TUTUP(v) {
  const x = bentuk({ id: ['Tutup', id], tempat: ['Tempat', idAtauKosong], hari: ['Tanggal', tanggal], mulai: ['Dari jam', menit(0, 2875)], sampai: ['Sampai jam', menit(5, 2880)], catatan: ['Catatan', teks(PANJANG.catatan)] })(v);
  return x.sampai > x.mulai ? x : gagal('Jam tutup rentang harus sesudah jam mulai.');
}
const RIWAYAT = bentuk({ sejak: ['Sejak', tanggal], jam: ['Jam buka', jamSeminggu], tempat: ['Tempat', daftar(id, 0, BATAS.tempat)] });
const TAUTAN = bentuk({ hari: ['Tanggal tautan', tanggal], n: ['Jumlah hari', int(1, 14)], sidik: ['Sidik', teks(8)], dibuat: ['Dibuat', int(0, 1e9)] });

const BAGIAN = {
  tempat: [TEMPAT, (x) => x.id], layanan: [LAYANAN, (x) => x.id], pekerja: [PEKERJA, (x) => x.id],
  booking: [BOOKING, (x) => x.id], tutup: [TUTUP, (x) => x.id],
  libur: [(v) => tanggal(v, 'Hari libur'), (x) => x], riwayat: [RIWAYAT, (x) => x.sejak],
};

export const dataKosong = () => ({
  usaha: null, jam: Array.from({ length: 7 }, () => [[540, 1260]]), libur: [], tempat: [], layanan: [], pekerja: [],
  booking: [], tutup: [], riwayat: [], tautan: null, rusak: [],
});
const TUNGGAL = { usaha: atauNull(USAHA), jam: jamSeminggu, tautan: atauNull(TAUTAN) };

// Mengembalikan { data, baru }: baru = alasan tiap catatan yang baru dipindah ke data.rusak.
export function bacaData(raw) {
  if (!isObj(raw)) throw new Error('Isi data tidak dikenali.');
  const data = dataKosong();
  const baru = [];
  if (Array.isArray(raw.rusak)) data.rusak = raw.rusak.slice();
  else if (raw.rusak !== undefined) data.rusak = [{ bagian: 'rusak', isi: raw.rusak }];
  const buang = (bagian, isi, err) => { data.rusak.push({ bagian, isi }); baru.push(err.message); };
  for (const [k, periksa] of Object.entries(TUNGGAL)) {
    if (raw[k] === undefined) continue;
    try { data[k] = periksa(raw[k], k === 'jam' ? 'Jam buka' : 'Pengaturan'); } catch (err) { buang(k, raw[k], err); }
  }
  for (const [bagian, [periksa, kunci]] of Object.entries(BAGIAN)) {
    if (raw[bagian] === undefined) continue;
    if (!Array.isArray(raw[bagian])) { buang(bagian, raw[bagian], new Error(`Bagian ${bagian} tidak dikenali.`)); continue; }
    const ada = new Set();
    for (const isi of raw[bagian]) {
      try {
        const x = periksa(isi);
        const k = kunci(x);
        if (ada.has(k)) gagal('Catatan ganda.');
        if (data[bagian].length >= BATAS[bagian]) gagal(`Paling banyak ${BATAS[bagian]} catatan di bagian ${bagian}.`);
        ada.add(k);
        data[bagian].push(x);
      } catch (err) { buang(bagian, isi, err); }
    }
  }
  data.riwayat.sort((a, b) => (a.sejak < b.sejak ? -1 : 1));
  return { data, baru };
}
