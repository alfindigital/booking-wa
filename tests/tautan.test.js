import test from 'node:test';
import assert from 'node:assert/strict';
import { acak, contohData, tempat, layanan, HARI_INI } from './helpers.js';
import { buatBooking } from '../js/buku.js';
import { buatTautan, bukaTautan, bungkus, buatIsi, sidikJadwal, hariDitawarkan, gabung, MAKS_TAUTAN } from '../js/tautan.js';
import { jumlahCek } from '../js/teks.js';

const MS = Date.parse(`${HARI_INI}T01:00:00Z`);
const DASAR = 'https://booking-wa.pages.dev/pesan/';
const isi = () => {
  const d = contohData();
  buatBooking(d, { layanan: 'l1', tempat: 't1', hari: HARI_INI, mulai: 600, nama: 'Rahasia Pelanggan', wa: '6281200000002', catatan: 'alergi' }, 'b1');
  return d;
};
const hashDari = (d) => buatTautan(d, DASAR, MS).url.split('#')[1];
const bongkar = (h) => JSON.parse(Buffer.from(h.split('.')[1], 'base64url').toString());

test('tautan tidak memuat nama, nomor, atau catatan pelanggan', () => {
  const teks = JSON.stringify(bongkar(hashDari(isi())));
  for (const x of ['Rahasia', '6281200000002', 'alergi', 'b1"', 'Pekerja']) assert.ok(!teks.includes(x), x);
});

test('rusak, kepotong, asing, terlalu besar: ditolak dengan pesan', () => {
  const h = hashDari(isi());
  assert.ok(bukaTautan(h).data);
  assert.ok(bukaTautan(`#${h}\n`).data);
  for (let n = 0; n < h.length; n += 7) assert.ok(bukaTautan(h.slice(0, n)).galat, `potong ${n}`);
  assert.match(bukaTautan(h.replace(/^1\./, '2.')).galat, /Versi/);
  assert.match(bukaTautan('1.' + 'a'.repeat(20000) + '.00000000').galat, /besar/);
  assert.match(bukaTautan('').galat, /belum berisi/);
  for (const x of ['abc', '1..', '1.%%%.00000000', '<script>', `1.!.${jumlahCek('!')}`]) assert.ok(bukaTautan(x).galat, x);
  for (const b of ['bukan json', '[]', 'null', '{}']) {
    const s = Buffer.from(b).toString('base64url');
    assert.ok(bukaTautan(`1.${s}.${jumlahCek(s)}`).galat, b);
  }
});

test('isi jahat ditolak walau pemeriksa jumlahnya benar', () => {
  const asli = bongkar(hashDari(isi()));
  const coba = (ubah) => { const x = structuredClone(asli); ubah(x); return bukaTautan(bungkus(x)); };
  assert.ok(coba(() => {}).data);
  const jahat = {
    'nama kepanjangan': (x) => { x.u = 'a'.repeat(41); },
    'pembalik arah tulisan': (x) => { x.u = 'a\u202Eb'; },
    'nomor berisi alamat': (x) => { x.w = 'evil.com/62'; },
    'nomor berawalan 0': (x) => { x.w = '081200000001'; },
    'tempat kebanyakan': (x) => { x.t = Array.from({ length: 13 }, (_, i) => [`t${i}`, 'x']); },
    'id prototipe': (x) => { x.t[0][0] = 'constructor'; },
    'id ganda': (x) => { x.t[1][0] = x.t[0][0]; },
    'layanan merujuk tempat asing': (x) => { x.l[0][4] = 4; },
    'layanan tanpa tempat': (x) => { x.l[0][4] = 0; },
    'lama nol': (x) => { x.l[0][5] = 0; },
    'harga pecahan': (x) => { x.l[0][2] = 1.5; },
    'harga teks': (x) => { x.l[0][2] = '1'; },
    'layanan bukan daftar': (x) => { x.l[0] = { id: 'l1' }; },
    'jam rusak': (x) => { x.h[0] = [[600, 500]]; },
    'jam 6 hari': (x) => { x.h.pop(); },
    'rentang terisi aneh': (x) => { x.b[0] = '1-0'; },
    'rentang terisi raksasa': (x) => { x.b[0] = 'zzzz-zzzz'; },
    'jarak nol': (x) => { x.k = 0; },
    'sewa langkah nol': (x) => { x.l[0] = ['f1', 'Futsal', 1, 0, 1, 0, 60, 120, []]; },
    'tarif hari ngawur': (x) => { x.l[0] = ['f1', 'Futsal', 1, 0, 1, 60, 60, 120, [[999, 0, 60, 1]]]; },
    'hari ribuan': (x) => { x.n = 9999; },
    'tanggal ngawur': (x) => { x.d = '2026-02-30'; },
    'zona ngawur': (x) => { x.z = 1e9; },
  };
  for (const [apa, f] of Object.entries(jahat)) assert.ok(coba(f).galat, apa);
  // isi tambahan yang tidak dikenal dibuang, tidak ikut ke halaman
  assert.equal(coba((x) => { x.gambar = 'https://evil.example/a.png'; }).data.gambar, undefined);
});

test('acak: mengutak-atik tautan tidak pernah melempar galat', () => {
  const h = hashDari(isi());
  const asli = Buffer.from(h.split('.')[1], 'base64url').toString();
  const r = acak(3);
  for (let i = 0; i < 4000; i++) {
    const c = Array.from(asli);
    for (let n = r.int(1, 4); n > 0; n--) c[r.int(0, c.length - 1)] = r.pilih(['0', '9', '"', ',', ']', '[', '-', 'a', '}', '']);
    const s = Buffer.from(c.join('')).toString('base64url');
    const x = bukaTautan(`1.${s}.${jumlahCek(s)}`);
    assert.ok(x.data || x.galat);
  }
});

test('terlalu panjang: hari dikurangi dan jumlahnya dilaporkan, tidak dipotong diam-diam', () => {
  const tps = Array.from({ length: 12 }, (_, i) => tempat(`t${i}`, { nama: `Lapangan ${i}` }));
  const d = contohData({ tempat: tps, layanan: [layanan({ durasi: 30, jeda: 0 })] });
  d.jam = d.jam.map(() => [[360, 1440]]);
  let id = 0;
  for (let i = 0; i < 14; i++) {
    const hari = new Date(Date.parse(HARI_INI) + i * 86400000).toISOString().slice(0, 10);
    for (const t of tps) for (let m = 360; m < 1380; m += 90) buatBooking(d, { layanan: 'l1', tempat: t.id, hari, mulai: m, nama: 'A' }, `b${id++}`);
  }
  const x = buatTautan(d, DASAR, MS);
  assert.ok(x.n < 14 && x.n >= 1, `n=${x.n}`);
  assert.ok(x.url.length <= MAKS_TAUTAN);
  const t = bukaTautan(x.url.split('#')[1]).data;
  assert.equal(t.n, x.n);
  assert.equal(hariDitawarkan(t, HARI_INI).at(-1), new Date(Date.parse(HARI_INI) + (x.n - 1) * 86400000).toISOString().slice(0, 10));
});

test('tautan lama: tanggal lewat tidak ditawarkan', () => {
  const t = bukaTautan(hashDari(isi())).data;
  assert.equal(hariDitawarkan(t, HARI_INI).length, 15); // termasuk kemarin, untuk jam lewat tengah malam
  assert.deepEqual(hariDitawarkan(t, '2027-01-04'), ['2027-01-03', '2027-01-04']);
  assert.deepEqual(hariDitawarkan(t, '2027-01-06'), []);
});

test('tanda jadwal berubah kalau booking, harga, atau jam berubah, bukan kalau catatan berubah', () => {
  const d = isi();
  const a = sidikJadwal(d, HARI_INI, 14);
  d.booking[0].catatan = 'lain';
  d.booking[0].nama = 'Lain';
  assert.equal(sidikJadwal(d, HARI_INI, 14), a);
  d.layanan[0].harga += 1;
  assert.notEqual(sidikJadwal(d, HARI_INI, 14), a);
  d.layanan[0].harga -= 1;
  buatBooking(d, { layanan: 'l1', tempat: 't2', hari: HARI_INI, mulai: 600, nama: 'B' }, 'b2');
  assert.notEqual(sidikJadwal(d, HARI_INI, 14), a);
  assert.deepEqual(gabung([[5, 10], [10, 15], [20, 30], [0, 2]]), [[0, 2], [5, 15], [20, 30]]);
});
