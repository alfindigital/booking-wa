import test from 'node:test';
import assert from 'node:assert/strict';
import { contohData, kotakMemori, HARI_INI } from './helpers.js';
import { buatStore, bacaCadangan, PESAN_GAGAL, PESAN_BASI } from '../js/store.js';
import { bacaData, BATAS } from '../js/skema.js';
import { buatBooking, selesaikan } from '../js/buku.js';
import { isiContoh } from '../js/contoh.js';
import { mutlak } from '../js/waktu.js';

const baru = (kotak) => { const s = buatStore(() => kotak, 'k'); s.muat(); return s; };
const pesan = (d, id, mulai = 600) => buatBooking(d, { layanan: 'l1', tempat: 't1', hari: HARI_INI, mulai, nama: 'A' }, id);

test('gagal simpan: diberitahu dan data lama tetap', () => {
  const k = kotakMemori();
  const s = baru(k);
  s.tulis(contohData());
  k.penuh = true;
  assert.throws(() => s.ubah((d) => pesan(d, 'b1')), { message: PESAN_GAGAL });
  assert.equal(s.data.booking.length, 0);
});

test('dua tab: tab basi tidak menimpa, dan bentrok dicek pada data terbaru', () => {
  const k = kotakMemori();
  baru(k).tulis(contohData());
  const a = baru(k);
  const b = baru(k);
  a.ubah((d) => pesan(d, 'b1'));
  assert.throws(() => b.ubah((d) => pesan(d, 'b2')), { message: PESAN_BASI });
  b.muat();
  assert.throws(() => b.ubah((d) => pesan(d, 'b2')), /Bentrok/);
  assert.equal(baru(k).data.booking.length, 1);
});

test('cadangan buatan sendiri selalu bisa dipulihkan walau satu catatan rusak', () => {
  const k = kotakMemori();
  const s = baru(k);
  const d = contohData();
  pesan(d, 'b1');
  pesan(d, 'b2', 720);
  s.tulis(d);
  const raw = JSON.parse(k.getItem('k'));
  raw.data.booking[0].harga = 'seratus';
  raw.data.pekerja.push(null);
  raw.data.libur = ['kapan-kapan'];
  k.setItem('k', JSON.stringify(raw));
  const t = baru(k);
  assert.equal(t.data.booking.length, 1);
  assert.equal(t.data.rusak.length, 3);
  const c = bacaCadangan(t.cadangan());
  assert.equal(c.data.booking.length, 1);
  assert.equal(c.data.rusak.length, 3);
  assert.deepEqual(bacaData(c.data).data, c.data);
  // yang rusak tidak membuat perubahan berikutnya gagal
  t.ubah((x) => pesan(x, 'b3', 840));
});

test('cadangan asing ditolak', () => {
  for (const x of ['', 'x', '{}', '[]', '{"app":"lain","versi":1,"data":{}}', '{"app":"booking-wa","versi":2,"data":{}}', '{"app":"booking-wa","versi":1,"data":[]}']) assert.ok(bacaCadangan(x).galat, x);
});

test('isi tersimpan tidak terbaca: tidak ditimpa', () => {
  const k = kotakMemori({ k: '{kepotong' });
  const s = baru(k);
  assert.ok(s.rusakTotal);
  assert.throws(() => s.ubah(() => {}), /rusak/);
  assert.equal(k.getItem('k'), '{kepotong');
  s.mulaiBaru();
  assert.ok([...k.m.values()].includes('{kepotong'));
});

test('data contoh sah seluruhnya', () => {
  const d = isiContoh(HARI_INI);
  const { data, baru: rusak } = bacaData(d);
  assert.deepEqual(rusak, []);
  assert.deepEqual(data, d);
});

test(`${BATAS.booking} booking: muat, ubah, dan ukuran`, () => {
  const k = kotakMemori();
  const d = contohData();
  pesan(d, 'b0');
  selesaikan(d, 'b0', { harga: 50000, pekerja: 'p1' }, mutlak(HARI_INI, 700));
  const x = d.booking[0];
  d.booking = Array.from({ length: BATAS.booking }, (_, i) => ({ ...x, id: `b${i}`, hari: new Date(Date.parse('2024-01-01') + Math.floor(i / 8) * 86400000).toISOString().slice(0, 10), mulai: 540 + (i % 8) * 60 }));
  const s = baru(k);
  s.tulis(d);
  const t0 = performance.now();
  s.ubah((y) => { y.booking[0].catatan = 'a'; });
  const lama = performance.now() - t0;
  const ukuran = k.getItem('k').length;
  console.log(`# ${BATAS.booking} booking selesai: ${ukuran} huruf tersimpan, satu perubahan ${Math.round(lama)} ms`);
  assert.ok(ukuran < 4_500_000 && lama < 2000);
  assert.throws(() => s.ubah((y) => pesan(y, 'baru')), /penuh/);
});
