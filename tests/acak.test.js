// Tes acak. Pemeriksa di sini sengaja lugu (menit demi menit) dan tidak memakai hitungan aplikasi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { acak, contohData, tempat, layanan, sewa, pekerja, usaha, HARI_INI } from './helpers.js';
import { tawaranPemilik, buatBooking, tambahTutup, ubahStatus, selesaikan, catatRiwayat } from '../js/buku.js';
import { hargaSewa } from '../js/tarif.js';
import { hitungKomisi } from '../js/komisi.js';
import { laporanKosong } from '../js/kosong.js';
import { buatTautan, bukaTautan, MAKS_TAUTAN } from '../js/tautan.js';
import { tawaran } from '../js/jadwal.js';
import { mutlak, geserHari, hariMinggu } from '../js/waktu.js';

const jamAcak = (r) => {
  const n = r.int(0, 2);
  if (!n) return [];
  const a = r.int(0, 100) * 5;
  const b = a + r.int(6, 80) * 5;
  if (n === 1) return [[a, r() < 0.3 ? a + r.int(100, 288) * 5 : b]];
  const c = b + r.int(1, 40) * 5;
  return [[a, b], [c, c + r.int(6, 80) * 5]].filter(([x, y]) => x < 1440 && y - x <= 1440);
};

// Dunia acak yang sah: semua booking dibuat lewat buatBooking sehingga tidak saling bentrok.
function dunia(r) {
  const tps = Array.from({ length: r.int(1, 4) }, (_, i) => tempat(`t${i}`, { pekerja: 'p1' }));
  const lays = [layanan({ tempat: tps.length > 1 && r() < 0.5 ? [tps[0].id] : [], durasi: r.int(1, 24) * 5, jeda: r.int(0, 6) * 5 }), layanan({ id: 'l2', durasi: r.int(1, 36) * 5, jeda: r.int(0, 3) * 5 }), sewa({ jeda: r.int(0, 2) * 5, tarif: [{ hari: [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.5).concat(r.int(0, 6)).filter((v, i, x) => x.indexOf(v) === i).sort((p, q) => p - q), dari: r.int(0, 200) * 5, sampai: 1440, harga: r.int(1, 500000) }] })];
  const d = contohData({ usaha: usaha({ kelipatan: r.pilih([15, 30, 60]) }), tempat: tps, layanan: lays, riwayat: [] });
  d.jam = Array.from({ length: 7 }, () => jamAcak(r));
  d.libur = r() < 0.5 ? [geserHari(HARI_INI, r.int(-20, 5))] : [];
  d.riwayat = [];
  catatRiwayat(d, geserHari(HARI_INI, -r.int(10, 40)));
  let id = 0;
  for (let i = 0; i < 260; i++) {
    const hari = geserHari(HARI_INI, r.int(-32, 5));
    const lay = r.pilih(lays);
    const t = lay.tempat.length ? r.pilih(lay.tempat) : r.pilih(tps).id;
    try {
      if (r() < 0.08) {
        const a = r.int(0, 280) * 5;
        tambahTutup(d, { tempat: r() < 0.5 ? '' : t, hari, mulai: a, sampai: a + r.int(1, 40) * 5 }, `x${id++}`);
        continue;
      }
      const lama = lay.jenis === 'sewa' ? r.int(1, 4) * 60 : lay.durasi;
      const slot = tawaranPemilik(d, { hari, durasi: lama, jeda: lay.jeda, tempat: [t] });
      if (!slot.length) continue;
      const b = buatBooking(d, { layanan: lay.id, tempat: t, hari, mulai: r.pilih(slot).mulai, durasi: lama, nama: 'A' }, `b${id++}`);
      if (r() < 0.25) ubahStatus(d, b.id, r() < 0.5 && hari <= HARI_INI ? 'absen' : 'batal', HARI_INI);
    } catch (err) {
      if (!/Bentrok|buka|belum|Belum/i.test(err.message)) throw err;
    }
  }
  return d;
}

const aktif = (b) => b.status === 'jadwal' || b.status === 'selesai';
const diBooking = (b, t, m) => b.tempat === t && m >= mutlak(b.hari, b.mulai) && m < mutlak(b.hari, b.mulai) + b.durasi + b.jeda;
const diTutup = (x, t, m) => (!x.tempat || x.tempat === t) && m >= mutlak(x.hari, x.mulai) && m < mutlak(x.hari, x.sampai);

function tawaranLugu(d, hari, durasi, jeda, t, palingCepat) {
  const out = [];
  if (d.libur.includes(hari)) return out;
  for (const [a, b] of d.jam[hariMinggu(hari)]) {
    for (let m = a; m < b; m++) {
      if ((m - a) % d.usaha.kelipatan !== 0 || m + durasi > b) continue;
      const s = mutlak(hari, m);
      if (s < palingCepat) continue;
      let kosong = true;
      for (let x = s; x < s + durasi + jeda && kosong; x += 5) {
        if (d.booking.some((k) => aktif(k) && diBooking(k, t, x)) || d.tutup.some((k) => diTutup(k, t, x))) kosong = false;
      }
      if (kosong) out.push(m);
    }
  }
  return [...new Set(out)].sort((p, q) => p - q);
}

test('acak: tawaran jam tidak ada yang bentrok dan tidak ada yang terlewat', () => {
  let diperiksa = 0;
  for (let benih = 1; benih <= 60; benih++) {
    const r = acak(benih);
    const d = dunia(r);
    for (let i = 0; i < 25; i++) {
      const hari = geserHari(HARI_INI, r.int(-10, 5));
      const durasi = r.int(1, 48) * 5;
      const jeda = r.int(0, 8) * 5;
      const palingCepat = r() < 0.5 ? -Infinity : mutlak(hari, r.int(0, 1800));
      const hasil = tawaranPemilik(d, { hari, durasi, jeda, tempat: d.tempat.map((t) => t.id), palingCepat });
      for (const t of d.tempat) {
        const app = hasil.filter((x) => x.tempat.includes(t.id)).map((x) => x.mulai);
        assert.deepEqual(app, tawaranLugu(d, hari, durasi, jeda, t.id, palingCepat), `benih ${benih} hari ${hari} ${t.id}`);
        diperiksa += app.length;
      }
    }
  }
  assert.ok(diperiksa > 3000, `terlalu sedikit slot diperiksa: ${diperiksa}`);
});

test('acak: booking yang tersimpan tidak pernah saling bertumpuk', () => {
  for (let benih = 1; benih <= 60; benih++) {
    const d = dunia(acak(benih + 500));
    const a = d.booking.filter(aktif);
    for (const x of a) {
      for (const y of a) {
        if (x === y || x.tempat !== y.tempat) continue;
        const [s, u] = [mutlak(x.hari, x.mulai), mutlak(y.hari, y.mulai)];
        assert.ok(s + x.durasi + x.jeda <= u || u + y.durasi + y.jeda <= s);
      }
    }
  }
});

test('acak: tarif lintas batas sama dengan hitungan per menit', () => {
  const r = acak(7);
  for (let i = 0; i < 6000; i++) {
    const tarif = Array.from({ length: r.int(0, 5) }, () => {
      const dari = r.int(0, 287) * 5;
      return { hari: [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.6).concat(r.int(0, 6)), dari, sampai: dari + r.int(1, 288) * 5, harga: r.int(0, 999999) };
    });
    const l = sewa({ harga: r.int(0, 999999), tarif });
    const hari = geserHari(HARI_INI, r.int(0, 13));
    const mulai = r.int(0, 575) * 5;
    const lama = r.int(1, 288) * 5;
    let jumlah = 0;
    for (let m = mulai; m < mulai + lama; m++) {
      let h = l.harga;
      for (const a of tarif) {
        const jam = m % 1440;
        const kena = a.sampai <= 1440 ? jam >= a.dari && jam < a.sampai : jam >= a.dari || jam < a.sampai - 1440;
        if (a.hari.includes(hariMinggu(hari)) && kena) { h = a.harga; break; }
      }
      jumlah += h;
    }
    const app = hargaSewa(l, hari, mulai, lama);
    assert.equal(app.total, Math.round(jumlah / 60), JSON.stringify({ tarif, mulai, lama }));
    assert.equal(app.bagian.reduce((n, b) => n + b.sampai - b.dari, 0), lama);
  }
});

test('acak: komisi', () => {
  const r = acak(11);
  for (let i = 0; i < 20000; i++) {
    const harga = r.int(0, 999999999);
    const diskon = r.int(0, harga);
    const produk = r.int(0, 999999999);
    const k = { jenis: r.pilih(['persen', 'rupiah']), nilai: r.int(0, 100), persenProduk: r.int(0, 100), dasar: r.pilih(['sebelum', 'sesudah']) };
    const dasar = BigInt(k.dasar === 'sebelum' ? harga : harga - diskon);
    const out = hitungKomisi({ harga, diskon, produk }, k);
    assert.equal(BigInt(out.jasa), k.jenis === 'persen' ? (dasar * BigInt(k.nilai)) / 100n : BigInt(k.nilai));
    assert.equal(BigInt(out.prod), (BigInt(produk) * BigInt(k.persenProduk)) / 100n);
  }
});

test('acak: kursi kosong sama dengan hitungan per menit', () => {
  let total = 0;
  let batalTotal = 0;
  for (let benih = 1; benih <= 40; benih++) {
    const d = dunia(acak(benih + 900));
    // selesai sebagian, hasil laporan tidak boleh berubah karenanya
    for (const b of d.booking) if (b.status === 'jadwal' && b.hari < HARI_INI && b.id.length % 2) selesaikan(d, b.id, { harga: 1 }, mutlak(HARI_INI, 0));
    const lugu = new Map();
    const sejak = d.riwayat[0].sejak;
    for (let i = 1; i <= 28; i++) {
      const hari = geserHari(HARI_INI, -i);
      if (hari < sejak || d.libur.includes(hari)) continue;
      for (const [a, b] of d.riwayat[0].jam[hariMinggu(hari)]) {
        for (const t of d.riwayat[0].tempat) {
          for (let m = a; m < b; m += 5) {
            const x = mutlak(hari, m);
            if (d.tutup.some((k) => diTutup(k, t, x))) continue;
            const kunci = `${hariMinggu(hari)}-${Math.floor(m / 60) % 24}`;
            const s = lugu.get(kunci) || { sedia: 0, pakai: 0, kosong: 0, batal: 0 };
            lugu.set(kunci, s);
            s.sedia += 5;
            if (d.booking.some((k) => aktif(k) && diBooking(k, t, x))) s.pakai += 5;
            else {
              s.kosong += 5;
              if (d.booking.some((k) => !aktif(k) && diBooking(k, t, x))) s.batal += 5;
            }
          }
        }
      }
    }
    const app = laporanKosong(d, HARI_INI);
    assert.deepEqual(Object.fromEntries(app.sel.map((s) => [`${s.hari}-${s.jam}`, { sedia: s.sedia, pakai: s.pakai, kosong: s.kosong, batal: s.batal }])), Object.fromEntries(lugu), `benih ${benih}`);
    total += app.total.sedia;
    batalTotal += app.total.batal;
  }
  assert.ok(total > 100000 && batalTotal > 1000, `${total} ${batalTotal}`);
});

test('acak: bolak-balik tautan, pelanggan melihat tawaran yang sama dengan pemilik', () => {
  let penuh = 0;
  for (let benih = 1; benih <= 80; benih++) {
    const r = acak(benih + 40);
    const d = dunia(r);
    d.usaha.nama = `Barber 😀 "${benih}" <b>`;
    const ms = Date.parse(`${HARI_INI}T01:00:00Z`);
    const x = buatTautan(d, 'https://booking-wa.pages.dev/pesan/', ms);
    assert.ok(x.url.length <= MAKS_TAUTAN);
    const { data: t, galat } = bukaTautan(x.url.split('#')[1]);
    assert.equal(galat, undefined, `benih ${benih}`);
    assert.equal(t.usaha, d.usaha.nama);
    assert.equal(t.n, x.n);
    if (x.n === 14) penuh += 1;
    for (const l of t.layanan) {
      const asli = d.layanan.find((y) => y.id === l.id);
      assert.deepEqual({ ...l, tempat: undefined }, { ...asli, tempat: undefined }, `benih ${benih}`);
      assert.deepEqual(l.tempat, asli.tempat.length ? asli.tempat : d.tempat.map((y) => y.id));
    }
    for (let i = 0; i < t.n; i++) {
      const hari = geserHari(HARI_INI, i);
      for (const l of t.layanan) {
        const lama = l.jenis === 'sewa' ? l.min : l.durasi;
        const ids = t.tempat.map((y) => y.id);
        const boleh = ids.filter((y) => l.tempat.includes(y));
        const pelanggan = tawaran({ jam: t.jam, libur: t.libur, hari, kelipatan: t.kelipatan, durasi: lama, jeda: l.jeda, tempat: boleh, sibuk: t.sibuk });
        assert.deepEqual(pelanggan, tawaranPemilik(d, { hari, durasi: lama, jeda: l.jeda, tempat: boleh }), `benih ${benih} ${hari}`);
        if (l.jenis === 'sewa') assert.equal(hargaSewa(l, hari, 600, lama).total, hargaSewa(d.layanan.find((y) => y.id === l.id), hari, 600, lama).total);
      }
    }
  }
  assert.ok(penuh > 40);
});
