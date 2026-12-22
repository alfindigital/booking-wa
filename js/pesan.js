// Pesan WhatsApp dari pelanggan dan satu baris kode di dalamnya. Murni.
// Kode: BK1.layanan.tempat.hari.mulai.lama.harga.cek (angka basis 36). Harga di kode hanya untuk memberi tahu
// pemilik kalau beda; yang dipakai selalu harga dari data pemilik.
import { rupiah, MAKS_RUPIAH } from './uang.js';
import { jumlahCek, rapikan } from './teks.js';
import { nomorHari, dariNomor, hariSah, tulisJadwal, namaZona } from './waktu.js';

const PANJANG_PESAN = 4000;
export function buatKode({ layanan, tempat, hari, mulai, durasi, harga }) {
  const isi = ['BK1', layanan, tempat || '-', ...[nomorHari(hari), mulai, durasi, harga].map((n) => n.toString(36))].join('.');
  return `${isi}.${jumlahCek(isi).slice(0, 4)}`;
}

export function buatPesan({ usaha, zona, namaLayanan, namaTempat, sebutan, hari, mulai, durasi, harga, nama, layanan, tempat }) {
  return [
    `Halo ${usaha}, saya mau booking.`,
    `Nama: ${rapikan(nama, 40)}`,
    `Layanan: ${namaLayanan}`,
    `${sebutan}: ${namaTempat || 'siapa saja'}`,
    `Jadwal: ${tulisJadwal(hari, mulai, durasi)} ${namaZona(zona)}`,
    `Harga di tautan: ${rupiah(harga)}`,
    `Kode: ${buatKode({ layanan, tempat, hari, mulai, durasi, harga })}`,
    'Mohon dikonfirmasi ya.',
  ].join('\n');
}

export function bacaPesan(teks) {
  const s = String(teks ?? '');
  if (!s.trim()) return { galat: 'Tempel dulu pesan dari pelanggan.' };
  if (s.length > PANJANG_PESAN) return { galat: 'Teks terlalu panjang. Tempel satu pesan booking saja.' };
  const semua = [...new Set(s.match(/\bBK1\.[A-Za-z0-9.-]{1,90}[A-Za-z0-9]/g) || [])];
  if (!semua.length) return { galat: 'Tidak ada kode booking di pesan ini. Minta pelanggan mengirim ulang, atau catat manual dari Buku.' };
  if (semua.length > 1) return { galat: 'Ada lebih dari satu kode. Tempel satu pesan booking saja.' };
  const kode = semua[0];
  const rusak = { galat: 'Kode booking rusak, kepotong, atau sudah diubah. Minta pelanggan mengirim ulang, atau catat manual dari Buku.' };
  const bag = kode.split('.');
  if (bag.length !== 8 || jumlahCek(bag.slice(0, 7).join('.')).slice(0, 4) !== bag[7]) return rusak;
  const [, layanan, tempat, h, m, d, g] = bag;
  if (!/^[a-z0-9]{1,12}$/.test(layanan) || !/^([a-z0-9]{1,12}|-)$/.test(tempat) || ![h, m, d, g].every((x) => /^[0-9a-z]{1,6}$/.test(x))) return rusak;
  const [nh, mulai, durasi, harga] = [h, m, d, g].map((x) => parseInt(x, 36));
  if (nh < 10000 || nh > 48000) return rusak;
  const hari = dariNomor(nh);
  if (!hariSah(hari) || mulai > 2875 || mulai % 5 || durasi < 5 || durasi > 1440 || durasi % 5 || harga > MAKS_RUPIAH) return rusak;
  const nama = /^(?:\[[^\]\n]*\][^:\n]*:)?[ \t*]*Nama[ \t*]*:(.*)$/m.exec(s)?.[1] ?? '';
  return { kode, layanan, tempat: tempat === '-' ? '' : tempat, hari, mulai, durasi, harga, nama: rapikan(nama.replace(/\*/g, ''), 40) };
}

export function teksKonfirmasi({ usaha, zona, namaPelanggan, namaLayanan, namaTempat, sebutan, hari, mulai, durasi, harga, dp }) {
  return [
    `Halo ${namaPelanggan}, booking kamu di ${usaha} sudah DIKONFIRMASI.`,
    `Layanan: ${namaLayanan}`,
    `${sebutan}: ${namaTempat}`,
    `Jadwal: ${tulisJadwal(hari, mulai, durasi)} ${namaZona(zona)}`,
    `Harga: ${rupiah(harga)}`,
    dp ? `DP tercatat: ${rupiah(dp.jumlah)}${dp.cara ? ` (${dp.cara})` : ''}` : null,
    'Kalau mau ganti jam atau batal, kabari ya.',
  ].filter(Boolean).join('\n');
}
