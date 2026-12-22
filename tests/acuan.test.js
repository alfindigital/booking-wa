// Contoh acuan dari brief, ditambah tepi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contohData, sewa, usaha, HARI_INI, layanan, tempat } from './helpers.js';
import { buatBooking, tawaranPemilik, selesaikan, bukaLagi, ubahStatus, pindah, tambahTutup, diLuarJam, jamTerdekat, catatRiwayat, periksaPesan, terimaPesan, buangLama, jamPindah, isianSelesai, ketentuanBeku } from '../js/buku.js';
import { susunPilihan, rentangTutup } from '../js/jadwal.js';
import { buatPesan, bacaPesan, buatKode } from '../js/pesan.js';
import { hargaSewa } from '../js/tarif.js';
import { hitungKomisi, slip } from '../js/komisi.js';
import { mutlak, kini, tulisJadwal } from '../js/waktu.js';
import { nomorWa, linkWa, bacaRupiah, wajibRupiah } from '../js/uang.js';
import { selCsv, rapikan } from '../js/teks.js';
import { bacaData } from '../js/skema.js';

const SEKARANG = mutlak(HARI_INI, 480);
const jamMulai = (d, extra = {}) => tawaranPemilik(d, { hari: HARI_INI, durasi: 45, jeda: 15, tempat: ['t1'], ...extra }).map((x) => x.mulai);
const booking = (d, x = {}, id = 'b1') => buatBooking(d, { layanan: 'l1', tempat: 't1', hari: HARI_INI, mulai: 600, nama: 'Andi', ...x }, id);

test('acuan: 45 menit jeda 15, booking 10.00 menutup 10.00 dan 10.30, membuka 11.00', () => {
  const d = contohData();
  booking(d);
  const m = jamMulai(d);
  assert.ok(!m.includes(600) && !m.includes(630) && m.includes(660));
  assert.ok(!m.includes(570), '09.30 + 45 + jeda 15 menabrak 10.00');
  assert.ok(m.includes(540));
  assert.ok(tawaranPemilik(d, { hari: HARI_INI, durasi: 45, jeda: 15, tempat: ['t1', 't2'] }).find((x) => x.mulai === 600).tempat.includes('t2'));
  assert.throws(() => booking(d, { mulai: 630 }, 'b2'), /Bentrok/);
});

test('selesai tepat jam tutup boleh, lewat satu kelipatan tidak; jeda boleh melewati tutup', () => {
  const d = contohData();
  d.jam = d.jam.map(() => [[540, 645]]);
  assert.deepEqual(jamMulai(d), [540, 570, 600]);
});

test('jeda minimal pemesanan dan jam yang sudah lewat', () => {
  const d = contohData();
  const m = jamMulai(d, { palingCepat: mutlak(HARI_INI, 600) + 60 });
  assert.equal(m[0], 660);
});

test('dua rentang, lewat tengah malam, hari libur', () => {
  const d = contohData();
  d.jam = d.jam.map(() => [[540, 660], [1320, 1560]]);
  assert.deepEqual(jamMulai(d), [540, 570, 600, 1320, 1350, 1380, 1410, 1440, 1470, 1500]);
  booking(d, { mulai: 1440 });
  assert.match(tulisJadwal(HARI_INI, 1440, 45), /00\.00 sampai 00\.45 \(dini hari Rabu, 23 Des 2026\)/);
  // booking lewat tengah malam menutup jam dini hari yang sama di hari buka berikutnya
  d.jam = d.jam.map(() => [[0, 120]]);
  assert.ok(!tawaranPemilik(d, { hari: '2026-12-23', durasi: 45, jeda: 15, tempat: ['t1'] }).some((x) => x.mulai === 0));
  d.libur = [HARI_INI];
  assert.deepEqual(jamMulai(d), []);
});

test('acuan: lapangan 17.00 sampai 19.00 dengan tarif malam = 250.000', () => {
  assert.equal(hargaSewa(sewa(), HARI_INI, 1020, 120).total, 250000);
});

test('tarif: dibulatkan sekali, akhir pekan, lewat tengah malam', () => {
  const l = sewa({ harga: 1001, tarif: [] });
  assert.equal(hargaSewa(l, HARI_INI, 600, 30).total, 501);
  const dua = sewa({ harga: 1001, tarif: [{ hari: [2], dari: 630, sampai: 1440, harga: 1003 }] });
  assert.equal(hargaSewa(dua, HARI_INI, 600, 60).total, 1002); // (1001*30 + 1003*30)/60
  const malam = sewa({ tarif: [{ hari: [5], dari: 1320, sampai: 1800, harga: 200000 }] });
  assert.equal(hargaSewa(malam, '2026-12-25', 1380, 180).total, 600000); // Jumat 23.00 sampai 02.00
  assert.equal(hargaSewa(malam, '2026-12-26', 1380, 180).total, 300000);
});

test('acuan: komisi 40% dari 50.000 diskon 10.000, tip penuh', () => {
  const k = { jenis: 'persen', nilai: 40, persenProduk: 10, dasar: 'sesudah' };
  assert.equal(hitungKomisi({ harga: 50000, diskon: 10000, produk: 0 }, k).jasa, 16000);
  assert.equal(hitungKomisi({ harga: 50000, diskon: 10000, produk: 0 }, { ...k, dasar: 'sebelum' }).jasa, 20000);
  const d = contohData();
  booking(d);
  selesaikan(d, 'b1', { harga: 50000, diskon: 10000, tip: 5000, produk: 15555, pekerja: 'p1' }, SEKARANG);
  assert.deepEqual(slip(d.booking, 'p1', HARI_INI, HARI_INI).total, { jasa: 16000, tip: 5000, prod: 1555, semua: 22555 });
});

test('angka dibekukan: ubah persen, layanan, dan jam tidak mengubah catatan lama', () => {
  const d = contohData();
  booking(d);
  booking(d, { mulai: 720 }, 'b2');
  selesaikan(d, 'b1', { harga: 50000, pekerja: 'p1' }, SEKARANG);
  const beku = structuredClone(d.booking[0]);
  d.pekerja[0].bawaan.nilai = 10;
  d.layanan[0] = layanan({ durasi: 120, harga: 999, nama: 'Lain' });
  d.jam = d.jam.map(() => [[900, 960]]);
  assert.deepEqual(d.booking[0], beku);
  assert.equal(d.booking[1].durasi, 45);
  assert.equal(d.booking[1].harga, 50000);
  assert.ok(diLuarJam(d, d.booking[1]));
  // booking yang belum selesai memakai ketentuan yang disalin saat dibuat, kecuali diminta yang terbaru
  selesaikan(d, 'b2', { harga: 50000, pekerja: 'p1' }, SEKARANG);
  assert.equal(d.booking[1].akhir.jasa, 20000);
  bukaLagi(d, 'b2', 'salah isi', SEKARANG);
  selesaikan(d, 'b2', { harga: 50000, pekerja: 'p1', terbaru: true }, SEKARANG);
  assert.equal(d.booking[1].akhir.jasa, 5000);
});

test('tidak bisa dihitung dua kali; buka lagi meninggalkan jejak dan wajib alasan', () => {
  const d = contohData();
  booking(d);
  selesaikan(d, 'b1', { harga: 50000, pekerja: 'p1' }, SEKARANG);
  assert.throws(() => selesaikan(d, 'b1', { harga: 50000, pekerja: 'p1' }, SEKARANG), /sudah ditandai selesai/);
  assert.throws(() => ubahStatus(d, 'b1', 'batal', HARI_INI), /Buka lagi/);
  assert.throws(() => bukaLagi(d, 'b1', '  ', SEKARANG), /alasan/);
  bukaLagi(d, 'b1', 'harga salah', SEKARANG);
  assert.equal(slip(d.booking, 'p1', HARI_INI, HARI_INI).total.semua, 0);
  assert.match(d.booking[0].jejak[0].lama, /komisi 20000/);
});

test('isian salah tidak jadi nol; belum waktunya tidak bisa selesai', () => {
  const d = contohData();
  booking(d, { hari: '2026-12-23' });
  assert.throws(() => selesaikan(d, 'b1', { harga: 1 }, SEKARANG), /Belum waktunya/);
  booking(d, {}, 'b2');
  assert.throws(() => selesaikan(d, 'b2', { harga: null }, SEKARANG), /Harga/);
  assert.throws(() => selesaikan(d, 'b2', { harga: 1000, diskon: 2000 }, SEKARANG), /Diskon/);
  assert.equal(bacaRupiah(''), null);
  assert.equal(bacaRupiah('12a'), null);
  assert.equal(bacaRupiah('Rp 15.000'), 15000);
});

test('batal mengosongkan jam, catatan tetap; hidupkan lagi ditolak kalau sudah terisi', () => {
  const d = contohData();
  booking(d);
  ubahStatus(d, 'b1', 'batal', HARI_INI);
  booking(d, { nama: 'Budi' }, 'b2');
  assert.equal(d.booking.length, 2);
  assert.throws(() => ubahStatus(d, 'b1', 'jadwal', HARI_INI), /sudah dipakai/);
});

test('pindah jam dan tutup rentang menolak benturan', () => {
  const d = contohData();
  booking(d);
  booking(d, { mulai: 720 }, 'b2');
  assert.throws(() => pindah(d, 'b2', { tempat: 't1', hari: HARI_INI, mulai: 630 }), /Bentrok/);
  pindah(d, 'b2', { tempat: 't1', hari: HARI_INI, mulai: 735 }); // geser menimpa dirinya sendiri boleh
  assert.throws(() => tambahTutup(d, { tempat: '', hari: HARI_INI, mulai: 600, sampai: 660 }, 'x1'), /Bentrok/);
  tambahTutup(d, { tempat: '', hari: HARI_INI, mulai: 840, sampai: 900 }, 'x1');
  assert.ok(!jamMulai(d).includes(840));
});

const pesanDari = (d, x = {}) => buatPesan({ usaha: d.usaha.nama, zona: 420, namaLayanan: 'Potong', namaTempat: '', sebutan: 'Kursi', hari: HARI_INI, mulai: 600, durasi: 45, harga: 50000, nama: 'Andi 😀', layanan: 'l1', tempat: 't1', ...x });

test('acuan: dua pelanggan memilih jam sama, yang kedua ditolak dan ditawari jam lain', () => {
  const d = contohData({ tempat: [tempat('t1', { pekerja: 'p1' })] });
  const a = bacaPesan(pesanDari(d));
  const b = bacaPesan(pesanDari(d, { nama: 'Budi' }));
  assert.equal(a.nama, 'Andi 😀');
  terimaPesan(d, a, { nama: a.nama }, SEKARANG, 'b1');
  const c = periksaPesan(d, b, SEKARANG);
  assert.equal(c.bisa, false);
  assert.match(c.masalah[0], /Bentrok/);
  assert.deepEqual(c.saran[0], { hari: HARI_INI, mulai: 540, tempat: 't1' });
  assert.ok(c.saran.some((s) => s.mulai === 660));
  assert.throws(() => terimaPesan(d, b, { nama: 'Budi' }, SEKARANG, 'b2'), /Bentrok/);
  assert.equal(d.booking.length, 1);
});

test('siapa saja: pesan kedua dapat tempat lain, pesan yang sama tidak diterima dua kali', () => {
  const d = contohData();
  const a = bacaPesan(pesanDari(d, { tempat: '' }));
  assert.equal(terimaPesan(d, a, { nama: 'Andi diperbaiki' }, SEKARANG, 'b1').tempat, 't1');
  assert.match(periksaPesan(d, a, SEKARANG).masalah[0], /sudah pernah diterima/);
  const b = bacaPesan(pesanDari(d, { tempat: '', nama: 'Budi' }));
  assert.equal(periksaPesan(d, b, SEKARANG).tempat, 't2');
});

test('pesan yang diubah: kode rusak ditolak, harga selalu dari pemilik', () => {
  const d = contohData();
  const teks = pesanDari(d);
  const kode = /BK1\S+/.exec(teks)[0];
  const bag = kode.split('.');
  bag[6] = '1';
  assert.ok(bacaPesan(teks.replace(kode, bag.join('.'))).galat);
  assert.ok(bacaPesan(teks.replace(kode, kode.slice(0, -2))).galat);
  assert.ok(bacaPesan(`${teks}\n${buatKode({ layanan: 'l1', tempat: 't1', hari: HARI_INI, mulai: 660, durasi: 45, harga: 1 })}`).galat);
  assert.ok(bacaPesan('halo mau booking').galat);
  assert.ok(bacaPesan('x'.repeat(5000)).galat);
  // pemeriksa jumlah bukan tanda tangan: kode buatan sendiri dengan harga 1 tetap dihitung harga pemilik
  const palsu = bacaPesan(pesanDari(d, { harga: 1 }).replace(/Rp \S+/, 'Rp 1'));
  const c = periksaPesan(d, palsu, SEKARANG);
  assert.equal(c.harga, 50000);
  assert.match(c.catatan.join(' '), /harga lain/);
  assert.equal(terimaPesan(d, palsu, { nama: 'Andi' }, SEKARANG, 'b1').harga, 50000);
});

test('pesan: waktu lewat, layanan hilang, di luar jam, lama sewa salah', () => {
  const d = contohData();
  assert.match(periksaPesan(d, bacaPesan(pesanDari(d)), mutlak(HARI_INI, 700)).masalah[0], /lewat/);
  assert.equal(periksaPesan(d, bacaPesan(pesanDari(d, { layanan: 'zz' })), SEKARANG).bisa, false);
  assert.match(periksaPesan(d, bacaPesan(pesanDari(d, { mulai: 300 })), 0).masalah[0], /luar jam buka/);
  d.layanan = [sewa()];
  assert.equal(periksaPesan(d, bacaPesan(pesanDari(d, { layanan: 'f1', durasi: 45 })), SEKARANG).bisa, false);
  assert.ok(periksaPesan(d, bacaPesan(pesanDari(d, { layanan: 'f1', durasi: 120 })), SEKARANG).bisa);
});

test('saran dari permintaan lama mulai hari ini', () => {
  const d = contohData();
  assert.equal(jamTerdekat(d, d.layanan[0], 45, { hari: '2026-01-01', mulai: 600 }, '', SEKARANG)[0].hari, HARI_INI);
});

test('riwayat jam buka: satu versi per hari, perubahan tidak menulis ulang masa lalu', () => {
  const d = contohData();
  d.jam = d.jam.map(() => [[600, 700]]);
  catatRiwayat(d, HARI_INI);
  d.jam = d.jam.map(() => [[600, 800]]);
  catatRiwayat(d, HARI_INI);
  assert.equal(d.riwayat.length, 2);
  assert.deepEqual(d.riwayat[0].jam[0], [[540, 1260]]);
});

test('buang lama hanya sebelum hari ini', () => {
  const d = contohData();
  booking(d, { hari: '2026-11-01' });
  booking(d, {}, 'b2');
  assert.throws(() => buangLama(d, '2026-11-25', HARI_INI), /28 hari/);
  buangLama(d, '2026-11-24', HARI_INI);
  assert.deepEqual(d.booking.map((b) => b.id), ['b2']);
});

test('jam tempat usaha tidak mengikuti zona HP', () => {
  const ms = Date.parse('2026-12-21T17:30:00Z');
  assert.deepEqual([kini(ms, 420).hari, kini(ms, 420).jam], ['2026-12-22', 30]);
  assert.equal(kini(ms, 540).jam, 150);
});

test('nomor WhatsApp, emoji, dan CSV', () => {
  assert.equal(nomorWa('0812-0000-0001'), '6281200000001');
  assert.equal(nomorWa('62 812 0000 0001'), '6281200000001');
  assert.equal(nomorWa('+62812 0000 0001'), '6281200000001');
  assert.equal(nomorWa('812-0000-0001'), '6281200000001');
  assert.equal(nomorWa('+1 202 555 0147'), '12025550147');
  assert.equal(nomorWa('+81 312345678'), '81312345678');
  assert.equal(nomorWa('abc'), '');
  assert.doesNotThrow(() => linkWa('6281200000001', 'a\uD83D'));
  assert.equal(rapikan('ab😀cd', 3), 'ab😀');
  assert.equal(rapikan('a\u202Eb\nc'), 'a b c');
  assert.equal(selCsv('=1+1'), "'=1+1");
  assert.match(selCsv('a;=1'), /;'=1/);
  assert.equal(selCsv('a; @x'), '"a;\' @x"');
});

test('tip tanpa pekerja ditolak, bukan hilang dari slip', () => {
  const d = contohData();
  booking(d, { tempat: 't2' });
  assert.throws(() => selesaikan(d, 'b1', { harga: 50000, tip: 5000 }, SEKARANG), /tip/);
  selesaikan(d, 'b1', { harga: 50000 }, SEKARANG);
});

test('nama penuh emoji dari pesan tetap bisa disimpan', () => {
  const d = contohData();
  const p = bacaPesan(pesanDari(d, { nama: '😀'.repeat(60) }));
  const b = terimaPesan(d, p, { nama: p.nama }, SEKARANG, 'b1');
  assert.equal(Array.from(b.nama).length, 40);
  assert.deepEqual(bacaData(d).baru, []);
});

test('pindah: jam booking sendiri selalu ada di pilihan walau tidak pas dengan jarak antar jam', () => {
  const d = contohData({ usaha: { ...contohData().usaha, kelipatan: 15 } });
  const b = booking(d, { mulai: 855 }); // 14.15
  d.usaha.kelipatan = 60;
  const asal = jamPindah(d, b, { tempat: 't1', hari: HARI_INI });
  assert.ok(asal.includes(855) && asal.includes(840) && asal.includes(900));
  assert.deepEqual(asal, [...asal].sort((x, y) => x - y));
  assert.equal(susunPilihan(asal.map((m) => [m, m]), b.mulai, 'Pilih jam').nilai, 855);
  assert.ok(jamPindah(d, b, { tempat: 't2', hari: HARI_INI }).includes(855), 'ganti tempat saja: jam tetap');
  booking(d, { tempat: 't2', mulai: 840, nama: 'Budi' }, 'b2');
  assert.ok(!jamPindah(d, b, { tempat: 't2', hari: HARI_INI }).includes(855), 'tempat lain terisi');
  assert.deepEqual(jamPindah(d, b, { tempat: '', hari: HARI_INI }), []);
  assert.throws(() => pindah(d, 'b1', { tempat: 't1', hari: HARI_INI, mulai: 855 }), /Belum ada yang diubah/);
  d.jam = d.jam.map(() => [[540, 600]]); // jam buka dipersempit: jam sekarang tetap tampil
  assert.ok(jamPindah(d, b, { tempat: 't1', hari: HARI_INI }).includes(855));
});

test('pilihan yang hilang tidak diganti diam-diam dengan yang pertama', () => {
  const jam = [[540, '09.00'], [600, '10.00']];
  assert.equal(susunPilihan(jam, undefined, 'Pilih').nilai, 540);
  assert.equal(susunPilihan(jam, '600', 'Pilih').nilai, '600');
  for (const mau of [570, '']) {
    const x = susunPilihan(jam, mau, 'Pilih jam');
    assert.equal(x.nilai, '');
    assert.deepEqual(x.pilihan[0], ['', 'Pilih jam']);
  }
  assert.deepEqual(susunPilihan([], undefined, 'Kosong'), { pilihan: [['', 'Kosong']], nilai: '' });
});

test('harga dengan titik yang salah tempat ditolak, bukan dibaca jadi angka lain', () => {
  for (const s of ['1.5', '15.00', '50.000.00', '5.0000', '.500', '1,5', '', '-1', '12a']) assert.throws(() => wajibRupiah(s, 'Harga'), /Harga/, s);
  assert.equal(wajibRupiah('50.000', 'Harga'), 50000);
  assert.equal(wajibRupiah('Rp 1.250.000', 'Harga'), 1250000);
  assert.equal(wajibRupiah('', 'DP', 0), 0);
  assert.throws(() => wajibRupiah('1.5', 'DP', 0), /DP/);
});

test('buka lagi: formulir terisi angka terakhir dan komisi beku tidak ikut tarif baru', () => {
  const d = contohData();
  const b = booking(d); // disalin untuk p1
  selesaikan(d, 'b1', { harga: 60000, diskon: 5000, tip: 3000, produk: 20000, pekerja: 'p2' }, SEKARANG);
  const awal = structuredClone(b.akhir);
  d.pekerja[1].bawaan.nilai = 9000;
  d.pekerja[0].bawaan.nilai = 10;
  bukaLagi(d, 'b1', 'salah tip', SEKARANG);
  assert.deepEqual(isianSelesai(d, b), { harga: 60000, diskon: 5000, tip: 3000, produk: 20000, pekerja: 'p2' });
  assert.equal(bacaData(structuredClone(d)).baru.length, 0, 'bentuk sah');
  assert.deepEqual(bacaData(structuredClone(d)).data.booking[0].dulu, b.dulu);
  assert.equal(ketentuanBeku(b, 'p1').nilai, 40);
  selesaikan(d, 'b1', isianSelesai(d, b), SEKARANG);
  assert.deepEqual(b.akhir, awal);
  assert.equal(b.dulu, null);
  bukaLagi(d, 'b1', 'pakai tarif baru', SEKARANG);
  selesaikan(d, 'b1', { ...isianSelesai(d, b), terbaru: true }, SEKARANG);
  assert.equal(b.akhir.jasa, 9000);
});

test('buka lagi lalu pindah tempat tidak mengganti siapa yang mengerjakan', () => {
  const d = contohData();
  const b = booking(d);
  selesaikan(d, 'b1', { harga: 50000 }, SEKARANG);
  bukaLagi(d, 'b1', 'salah harga', SEKARANG);
  assert.equal(isianSelesai(d, b).pekerja, '');
  d.tempat[1].pekerja = 'p2';
  pindah(d, 'b1', { tempat: 't2', hari: HARI_INI, mulai: 600 });
  assert.equal(isianSelesai(d, b).pekerja, '');
  // Tempat baru dipegang p1 atau tanpa pekerja, yang mengerjakan p2 dengan tip.
  for (const pemegang of ['p1', '']) {
    const e = contohData();
    const c = booking(e);
    e.tempat[1].pekerja = pemegang;
    selesaikan(e, 'b1', { harga: 50000, tip: 5000, pekerja: 'p2' }, SEKARANG);
    bukaLagi(e, 'b1', 'salah kursi', SEKARANG);
    pindah(e, 'b1', { tempat: 't2', hari: HARI_INI, mulai: 600 });
    selesaikan(e, 'b1', isianSelesai(e, c), SEKARANG);
    assert.equal(slip(e.booking, 'p2', HARI_INI, HARI_INI).total.semua, 12000);
    assert.equal(slip(e.booking, 'p1', HARI_INI, HARI_INI).total.semua, 0);
  }
});

test('komisi beku diingat per pekerja walau sempat diganti orang lain', () => {
  const d = contohData();
  const b = booking(d);
  const selesai = (x) => selesaikan(d, 'b1', { harga: 50000, ...x }, SEKARANG);
  selesai({ pekerja: 'p2' });
  d.pekerja[1].bawaan.nilai = 9000;
  bukaLagi(d, 'b1', 'ganti orang', SEKARANG);
  selesai({ pekerja: 'p1' });
  bukaLagi(d, 'b1', 'balik lagi', SEKARANG);
  assert.equal(bacaData(structuredClone(d)).data.booking[0].beku.length, 2);
  selesai({ pekerja: 'p2' });
  assert.equal(b.akhir.jasa, 7000);
  bukaLagi(d, 'b1', 'pakai terbaru', SEKARANG);
  selesai({ pekerja: 'p2', terbaru: true });
  bukaLagi(d, 'b1', 'cek', SEKARANG);
  assert.equal(ketentuanBeku(b, 'p2').nilai, 9000);
});

test('pindah tempat dengan pekerja yang sama tidak mengganti komisi yang sudah disalin', () => {
  const d = contohData();
  const b = booking(d);
  d.tempat[1].pekerja = 'p1';
  d.pekerja[0].bawaan.nilai = 10;
  pindah(d, 'b1', { tempat: 't2', hari: HARI_INI, mulai: 600 });
  assert.equal(b.syarat.nilai, 40);
});

test('cadangan lama tanpa angka terakhir tetap terbaca', () => {
  const d = contohData();
  booking(d);
  delete d.booking[0].dulu;
  delete d.booking[0].beku;
  const x = bacaData(d);
  assert.equal(x.baru.length, 0);
  assert.equal(x.data.booking[0].dulu, null);
  assert.deepEqual(x.data.booking[0].beku, []);
});

test('tutup jam dini hari dari halaman hari buka menutup malam itu, bukan pagi sebelumnya', () => {
  const jumat = '2026-12-25';
  const d = contohData();
  d.jam = d.jam.map(() => [[1080, 1560]]); // 18.00 sampai 02.00
  assert.deepEqual(rentangTutup(d.jam, [], jumat, 60, 120), { mulai: 1500, sampai: 1560 });
  assert.deepEqual(rentangTutup(d.jam, [], jumat, 1140, 1200), { mulai: 1140, sampai: 1200 });
  assert.deepEqual(rentangTutup(d.jam, [], jumat, 1380, 1500), { mulai: 1380, sampai: 1500 });
  assert.deepEqual(rentangTutup(d.jam, [jumat], jumat, 60, 120), { mulai: 60, sampai: 120 }, 'hari libur');
  const siang = d.jam.map(() => [[0, 1440]]);
  assert.deepEqual(rentangTutup(siang, [], jumat, 60, 120), { mulai: 60, sampai: 120 }, 'buka 24 jam: pagi hari itu');
  const slot = () => tawaranPemilik(d, { hari: jumat, durasi: 60, jeda: 0, tempat: ['t1'] }).map((x) => x.mulai);
  assert.ok(slot().includes(1500));
  tambahTutup(d, { tempat: '', hari: jumat, ...rentangTutup(d.jam, [], jumat, 60, 120) }, 'x1');
  assert.ok(!slot().includes(1500) && slot().includes(1440));
  assert.equal(bacaData(structuredClone(d)).baru.length, 0);
});

test('pesan dari booking yang dibatalkan boleh diterima lagi, dengan catatan', () => {
  const d = contohData();
  const p = { layanan: 'l1', tempat: 't1', hari: HARI_INI, mulai: 600, durasi: 45, harga: 50000, nama: 'Andi', kode: 'ABCD' };
  assert.deepEqual(periksaPesan(d, p, SEKARANG).catatan, []);
  terimaPesan(d, p, { nama: 'Andi' }, SEKARANG, 'b1');
  ubahStatus(d, 'b1', 'batal', HARI_INI);
  const c = periksaPesan(d, p, SEKARANG);
  assert.equal(c.bisa, true);
  assert.match(c.catatan.join(' '), /pernah diterima atas nama Andi, lalu dibatalkan/);
});
