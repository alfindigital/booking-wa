// Perubahan pada buku booking. Semua fungsi mengubah salinan data dan melempar galat kalau tidak boleh. Murni.
// Booking menyimpan salinan sendiri: nama layanan, lama, jeda, harga, ketentuan komisi.
import { tawaran, bebas, bertumpuk, dalamJam, lamaSah } from './jadwal.js';
import { hargaLayanan } from './tarif.js';
import { ketentuan, hitungKomisi } from './komisi.js';
import { mutlak, geserHari, dariNomor, tulisJam, tulisHari } from './waktu.js';
import { rapikan, kunciNama, jumlahCek } from './teks.js';
import { PANJANG, BATAS } from './skema.js';

const gagal = (apa) => { throw new Error(apa); };
export const memakaiJam = (b) => b.status === 'jadwal' || b.status === 'selesai';
export const tempatAktif = (data) => data.tempat.filter((t) => t.aktif);
export const tempatUntuk = (data, lay) => tempatAktif(data).filter((t) => !lay.tempat.length || lay.tempat.includes(t.id)).map((t) => t.id);
export const namaTempat = (data, t) => data.tempat.find((x) => x.id === t)?.nama ?? 'Tempat lama';

// Rentang terisi per tempat, menit mutlak. kecuali = id booking yang sedang dipindah.
export function sibukDari(data, kecuali = '') {
  const sibuk = Object.create(null);
  const isi = (t, a, b) => (sibuk[t] ||= []).push([a, b]);
  for (const b of data.booking) {
    if (b.id === kecuali || !memakaiJam(b)) continue;
    const s = mutlak(b.hari, b.mulai);
    isi(b.tempat, s, s + b.durasi + b.jeda);
  }
  for (const x of data.tutup) {
    for (const t of x.tempat ? [x.tempat] : data.tempat.map((y) => y.id)) isi(t, mutlak(x.hari, x.mulai), mutlak(x.hari, x.sampai));
  }
  return sibuk;
}

export function tawaranPemilik(data, { hari, durasi, jeda, tempat, kecuali = '', palingCepat }) {
  return tawaran({ jam: data.jam, libur: data.libur, hari, kelipatan: data.usaha.kelipatan, durasi, jeda, tempat, sibuk: sibukDari(data, kecuali), palingCepat });
}

// Ketentuan komisi yang berlaku sekarang untuk pekerja pada layanan.
export function ketentuanKini(data, pekerjaId, layananId) {
  const p = data.pekerja.find((x) => x.id === pekerjaId);
  return p && data.usaha.jenis !== 'lapangan' ? ketentuan(p, layananId, data.usaha.dasarKomisi) : null;
}
const syaratUntuk = (data, tempatId, layananId) => ketentuanKini(data, data.tempat.find((t) => t.id === tempatId)?.pekerja, layananId);

function periksaSlot(data, { tempat, hari, mulai, durasi, jeda }, kecuali) {
  const ada = tawaranPemilik(data, { hari, durasi, jeda, tempat: [tempat], kecuali }).some((x) => x.mulai === mulai);
  if (ada) return;
  // Jam yang bukan kelipatan (mis. jarak antar jam sudah diganti) tetap boleh selama di dalam jam buka dan tidak bentrok.
  if (!dalamJam(data.jam, data.libur, hari, mulai, durasi)) gagal('Di luar jam buka atau hari libur.');
  const s = mutlak(hari, mulai);
  if (!bebas(sibukDari(data, kecuali), tempat, s, s + durasi + jeda)) gagal(`Bentrok: ${namaTempat(data, tempat)} sudah terisi di sekitar ${tulisJam(mulai)}, ${tulisHari(hari)}.`);
}

// Jam yang bisa dipilih saat memindah: tawaran biasa ditambah jam booking itu sendiri, walau tidak pas dengan
// jarak antar jam sekarang. Di tempat dan tanggal semula jamnya selalu ada, supaya membuka formulir tidak menggeser apa pun.
export function jamPindah(data, b, { tempat, hari }) {
  if (!tempat) return [];
  const jam = tawaranPemilik(data, { hari, durasi: b.durasi, jeda: b.jeda, tempat: [tempat], kecuali: b.id }).map((x) => x.mulai);
  if (jam.includes(b.mulai)) return jam;
  const s = mutlak(hari, b.mulai);
  const semula = tempat === b.tempat && hari === b.hari;
  if (semula || (dalamJam(data.jam, data.libur, hari, b.mulai, b.durasi) && bebas(sibukDari(data, b.id), tempat, s, s + b.durasi + b.jeda))) jam.push(b.mulai);
  return jam.sort((x, y) => x - y);
}

export function buatBooking(data, isi, id) {
  if (data.booking.length >= BATAS.booking) gagal(`Buku penuh (${BATAS.booking} booking). Unduh cadangan, lalu buang yang lama di menu Data.`);
  const lay = data.layanan.find((x) => x.id === isi.layanan) || gagal('Pilih layanan dulu.');
  const durasi = lay.jenis === 'sewa' ? isi.durasi : lay.durasi;
  if (!lamaSah(lay, durasi)) gagal('Lama sewa tidak sesuai pengaturan layanan.');
  if (!tempatUntuk(data, lay).includes(isi.tempat)) gagal(`${data.usaha.sebutan} itu tidak bisa mengerjakan layanan ini.`);
  const nama = rapikan(isi.nama, PANJANG.orang) || gagal('Isi nama pelanggan.');
  periksaSlot(data, { tempat: isi.tempat, hari: isi.hari, mulai: isi.mulai, durasi, jeda: lay.jeda });
  const b = {
    id, tempat: isi.tempat, layanan: lay.id, namaLayanan: lay.nama, jenis: lay.jenis, hari: isi.hari, mulai: isi.mulai, durasi, jeda: lay.jeda,
    harga: hargaLayanan(lay, isi.hari, isi.mulai, durasi), nama, wa: isi.wa || '', catatan: rapikan(isi.catatan || '', PANJANG.catatan), kode: isi.kode || '',
    status: 'jadwal', dp: isi.dp || null, syarat: syaratUntuk(data, isi.tempat, lay.id), akhir: null, dulu: null, beku: [], jejak: [],
  };
  data.booking.push(b);
  return b;
}

const cari = (data, id) => data.booking.find((b) => b.id === id) || gagal('Booking tidak ditemukan.');

export function pindah(data, id, { tempat, hari, mulai, hargaBaru = false }) {
  const b = cari(data, id);
  if (b.status !== 'jadwal') gagal('Hanya booking yang dijadwalkan yang bisa dipindah.');
  const lay = data.layanan.find((x) => x.id === b.layanan);
  if (tempat === b.tempat && hari === b.hari && mulai === b.mulai && !hargaBaru) gagal('Belum ada yang diubah.');
  if (!tempatAktif(data).some((t) => t.id === tempat) || (lay && !tempatUntuk(data, lay).includes(tempat))) gagal(`${data.usaha.sebutan} itu tidak bisa mengerjakan layanan ini.`);
  periksaSlot(data, { tempat, hari, mulai, durasi: b.durasi, jeda: b.jeda }, id);
  if (tempat !== b.tempat) {
    // Pekerja yang sama tetap memakai komisi yang sudah disalin saat booking dibuat.
    // Pekerja di angka selesai terakhir (dulu) tidak disentuh: dia yang tercatat mengerjakan.
    const s = syaratUntuk(data, tempat, b.layanan);
    if (s?.pekerja !== b.syarat?.pekerja) b.syarat = s;
  }
  Object.assign(b, { tempat, hari, mulai });
  if (hargaBaru && lay && b.jenis === 'sewa') {
    b.harga = hargaLayanan(lay, hari, mulai, b.durasi);
    if (b.dulu) b.dulu.harga = b.harga;
  }
}

// Batal, tidak datang, atau dihidupkan lagi. Catatan tidak pernah dihapus.
export function ubahStatus(data, id, status, hariIni) {
  const b = cari(data, id);
  if (b.status === 'selesai') gagal('Sudah selesai. Pakai "Buka lagi" dulu.');
  if (status === 'absen' && b.hari > hariIni) gagal('Belum waktunya: tanggal booking belum tiba.');
  if (status === 'jadwal') {
    const s = mutlak(b.hari, b.mulai);
    if (!bebas(sibukDari(data, id), b.tempat, s, s + b.durasi + b.jeda)) gagal('Jamnya sudah dipakai booking lain, jadi tidak bisa dihidupkan lagi.');
  } else if (status !== 'batal' && status !== 'absen') gagal('Status tidak dikenal.');
  b.status = status;
}

// Ketentuan komisi yang sudah dibekukan untuk pekerja ini di booking ini: dari penyelesaian terakhir, lalu dari saat booking.
export function ketentuanBeku(b, pekerjaId) {
  if (!pekerjaId) return null;
  return b.beku.find((k) => k.pekerja === pekerjaId) ?? (b.syarat?.pekerja === pekerjaId ? b.syarat : null);
}
// Isi awal formulir selesai. Sesudah "Buka lagi" memakai angka terakhir, bukan mulai dari awal.
export function isianSelesai(data, b) {
  if (b.dulu) return { harga: b.dulu.harga, diskon: b.dulu.diskon, tip: b.dulu.tip, produk: b.dulu.produk, pekerja: b.dulu.pekerja };
  return { harga: b.harga, diskon: 0, tip: 0, produk: 0, pekerja: b.syarat?.pekerja || data.tempat.find((t) => t.id === b.tempat)?.pekerja || '' };
}

export function selesaikan(data, id, { harga, diskon = 0, tip = 0, produk = 0, pekerja = '', terbaru = false }, kiniMenit) {
  const b = cari(data, id);
  if (b.status === 'selesai') gagal('Booking ini sudah ditandai selesai.');
  if (b.status !== 'jadwal') gagal('Hidupkan dulu booking yang batal atau tidak datang.');
  if (mutlak(b.hari, 0) > kiniMenit) gagal('Belum waktunya: tanggal booking belum tiba.');
  for (const [n, l] of [[harga, 'Harga'], [diskon, 'Diskon'], [tip, 'Tip'], [produk, 'Penjualan produk']]) {
    if (!Number.isSafeInteger(n) || n < 0) gagal(`${l} belum diisi dengan benar.`);
  }
  if (diskon > harga) gagal('Diskon tidak boleh melebihi harga.');
  if (tip && !pekerja) gagal('Pilih pekerja yang menerima tip. Tanpa pekerja, tip tidak masuk slip siapa pun.');
  let k = null;
  if (pekerja) {
    // Ketentuan yang sudah dibekukan untuk pekerja ini tidak berubah kecuali pemilik meminta yang terbaru.
    const beku = terbaru ? null : ketentuanBeku(b, pekerja);
    k = beku ? { ...beku } : ketentuanKini(data, pekerja, b.layanan) || gagal('Pekerja tidak ditemukan.');
  }
  const { jasa, prod } = k ? hitungKomisi({ harga, diskon, produk }, k) : { jasa: 0, prod: 0 };
  b.akhir = { harga, diskon, tip, produk, k, pekerjaNama: data.pekerja.find((p) => p.id === pekerja)?.nama ?? '', jasa, prod, kapan: kiniMenit };
  b.dulu = null;
  b.status = 'selesai';
}

export function bukaLagi(data, id, alasan, kiniMenit) {
  const b = cari(data, id);
  if (b.status !== 'selesai') gagal('Booking ini belum ditandai selesai.');
  const a = rapikan(alasan, PANJANG.alasan) || gagal('Tulis alasannya.');
  const x = b.akhir;
  const lama = `harga ${x.harga}, diskon ${x.diskon}, tip ${x.tip}, produk ${x.produk}, komisi ${x.jasa}+${x.prod}, ${x.pekerjaNama || 'tanpa pekerja'}`;
  if (b.jejak.length >= BATAS.jejak) b.jejak.splice(1, 1); // jejak pertama selalu disimpan
  b.jejak.push({ kapan: kiniMenit, alasan: a, lama: lama.slice(0, 200) });
  b.dulu = { harga: x.harga, diskon: x.diskon, tip: x.tip, produk: x.produk, pekerja: x.k?.pekerja ?? '' };
  if (x.k) b.beku = [...b.beku.filter((k) => k.pekerja !== x.k.pekerja), x.k];
  b.akhir = null;
  b.status = 'jadwal';
}

export function tambahTutup(data, { tempat, hari, mulai, sampai, catatan = '' }, id) {
  if (!(sampai > mulai)) gagal('Jam selesai harus sesudah jam mulai.');
  if (data.tutup.length >= BATAS.tutup) gagal('Daftar tutup rentang penuh. Buang yang lama di menu Data.');
  const a = mutlak(hari, mulai);
  const z = mutlak(hari, sampai);
  const kena = data.booking.find((b) => memakaiJam(b) && (!tempat || b.tempat === tempat) && bertumpuk(a, z, mutlak(b.hari, b.mulai), mutlak(b.hari, b.mulai) + b.durasi + b.jeda));
  if (kena) gagal(`Bentrok dengan booking ${kena.nama} jam ${tulisJam(kena.mulai)}. Pindahkan atau batalkan dulu.`);
  data.tutup.push({ id, tempat, hari, mulai, sampai, catatan: rapikan(catatan, PANJANG.catatan) });
}

// Booking yang masih dijadwalkan tetapi tidak lagi cocok dengan jam buka atau tempat sekarang.
export const diLuarJam = (data, b) => b.status === 'jadwal' && (!dalamJam(data.jam, data.libur, b.hari, b.mulai, b.durasi) || !tempatAktif(data).some((t) => t.id === b.tempat));

// Jam kosong terdekat dari permintaan: hari yang sama dulu, lalu sampai 14 hari sesudahnya.
export function jamTerdekat(data, lay, durasi, { hari, mulai }, tempatMau, kiniMenit, banyak = 4) {
  const semua = tempatUntuk(data, lay);
  const urut = tempatMau && semua.includes(tempatMau) ? [tempatMau, ...semua.filter((t) => t !== tempatMau)] : semua;
  const out = [];
  // Permintaan yang sudah lama lewat: cari mulai hari ini.
  const hariKini = dariNomor(Math.floor(kiniMenit / 1440));
  const awal = hari >= geserHari(hariKini, -1) ? hari : hariKini;
  for (let i = 0; i < 15 && out.length < banyak; i++) {
    const h = geserHari(awal, i);
    const slot = tawaranPemilik(data, { hari: h, durasi, jeda: lay.jeda, tempat: urut, palingCepat: kiniMenit });
    slot.sort((a, b) => Math.abs(a.mulai - mulai) - Math.abs(b.mulai - mulai) || a.mulai - b.mulai);
    for (const x of slot.slice(0, banyak - out.length)) out.push({ hari: h, mulai: x.mulai, tempat: x.tempat[0] });
  }
  return out;
}

// Tanda satu pesan: kode ditambah sidik nama di pesan, supaya pesan yang sama tidak diterima dua kali
// walau pemilik memperbaiki ejaan namanya.
export const tandaPesan = (p) => `${p.kode}#${jumlahCek(kunciNama(p.nama)).slice(0, 4)}`;

// Pesan yang ditempel diperiksa terhadap jadwal TERKINI. Harga dan lama selalu dari data pemilik.
export function periksaPesan(data, p, kiniMenit) {
  const lay = data.layanan.find((x) => x.id === p.layanan);
  if (!lay) return { bisa: false, masalah: ['Layanan di pesan ini sudah tidak ada di daftar layananmu.'], catatan: [], saran: [] };
  const masalah = [];
  const catatan = [];
  const durasi = lay.jenis === 'sewa' ? p.durasi : lay.durasi;
  if (lay.jenis === 'sewa' && !lamaSah(lay, durasi)) return { lay, bisa: false, masalah: ['Lama sewa di pesan tidak sesuai pengaturan layanan.'], catatan, saran: [] };
  if (lay.jenis !== 'sewa' && p.durasi !== durasi) catatan.push('Lama layanan sudah berubah sejak pesan dibuat. Yang dipakai lama sekarang.');
  const boleh = tempatUntuk(data, lay);
  const s = mutlak(p.hari, p.mulai);
  const sudah = data.booking.find((b) => memakaiJam(b) && b.kode === tandaPesan(p));
  if (sudah) return { lay, durasi, bisa: false, sudah, masalah: [`Pesan ini sudah pernah diterima atas nama ${sudah.nama}. Kalau ini orang lain dengan nama sama, catat lewat Buku.`], catatan, saran: [] };
  const pernah = data.booking.find((b) => !memakaiJam(b) && b.kode === tandaPesan(p));
  if (pernah) catatan.push(`Pesan ini pernah diterima atas nama ${pernah.nama}, lalu ${pernah.status === 'batal' ? 'dibatalkan' : 'ditandai tidak datang'}. Pastikan pelanggan memang mau booking lagi.`);
  const sibuk = sibukDari(data);
  const kosong = boleh.filter((t) => bebas(sibuk, t, s, s + durasi + lay.jeda));
  let tempat = p.tempat || kosong[0] || boleh[0] || '';
  if (p.tempat && !boleh.includes(p.tempat)) { masalah.push(`${data.usaha.sebutan} yang diminta sudah tidak bisa mengerjakan layanan ini.`); tempat = kosong[0] || ''; }
  if (!boleh.length) masalah.push(`Belum ada ${data.usaha.sebutan} untuk layanan ini.`);
  if (s < kiniMenit) masalah.push('Jam yang diminta sudah lewat.');
  if (!dalamJam(data.jam, data.libur, p.hari, p.mulai, durasi)) masalah.push('Jam yang diminta di luar jam buka atau hari libur.');
  else if (p.tempat && boleh.includes(p.tempat) && !kosong.includes(p.tempat)) masalah.push(`Bentrok: ${namaTempat(data, p.tempat)} sudah terisi pada jam itu.`);
  else if (!p.tempat && boleh.length && !kosong.length) masalah.push(`Bentrok: semua ${data.usaha.sebutan} sudah terisi pada jam itu.`);
  const harga = hargaLayanan(lay, p.hari, p.mulai, durasi);
  if (harga !== p.harga) catatan.push(`Pesan menyebut harga lain. Yang dipakai harga di daftarmu.`);
  if (!masalah.length && s < kiniMenit + data.usaha.jedaPesan) catatan.push('Kurang dari jeda minimal pemesanan.');
  const bisa = !masalah.length;
  return { lay, durasi, tempat, harga, bisa, masalah, catatan, kosong, saran: bisa ? [] : jamTerdekat(data, lay, durasi, p, p.tempat, kiniMenit) };
}

// Terima pesan: diperiksa ULANG saat menyimpan, bukan memakai hasil pemeriksaan yang tadi tampil.
export function terimaPesan(data, p, { tempat, nama, wa = '', dp = null }, kiniMenit, id) {
  const c = periksaPesan(data, { ...p, tempat: tempat || p.tempat }, kiniMenit);
  if (!c.bisa) gagal(c.masalah[0]);
  return buatBooking(data, { layanan: p.layanan, tempat: c.tempat, hari: p.hari, mulai: p.mulai, durasi: c.durasi, nama, wa, dp, kode: tandaPesan(p) }, id);
}

// Simpan salinan jam buka dan tempat sejak hari ini, supaya laporan masa lalu tidak ikut berubah.
export function catatRiwayat(data, hariIni) {
  const x = { sejak: hariIni, jam: structuredClone(data.jam), tempat: tempatAktif(data).map((t) => t.id) };
  const akhir = data.riwayat.at(-1);
  if (akhir && JSON.stringify([akhir.jam, akhir.tempat]) === JSON.stringify([x.jam, x.tempat])) return;
  if (!akhir && !x.tempat.length) return;
  if (akhir && akhir.sejak >= hariIni) data.riwayat.pop();
  if (data.riwayat.length >= BATAS.riwayat) data.riwayat.shift();
  data.riwayat.push(x);
}

export const bolehDibuang = (data, sebelum) => ({
  booking: data.booking.filter((b) => b.hari < sebelum).length,
  tutup: data.tutup.filter((b) => b.hari < sebelum).length,
});
// 28 hari terakhir ditahan: kalau dibuang, laporan kursi kosong menganggap jam itu kosong.
export function buangLama(data, sebelum, hariIni) {
  if (sebelum > geserHari(hariIni, -28)) gagal('Booking 28 hari terakhir tidak bisa dibuang karena masih dipakai laporan kursi kosong.');
  data.booking = data.booking.filter((b) => b.hari >= sebelum);
  data.tutup = data.tutup.filter((b) => b.hari >= sebelum);
}
