// Tautan booking: semua isi ada sesudah "#", jadi tidak dikirim ke server. Murni.
// Bentuk: 1.<JSON dalam base64url>.<pemeriksa jumlah>. Isinya TIDAK dipercaya saat dibuka.
// Yang ikut: profil, layanan, harga, tempat, jam buka, dan rentang terisi. Tidak ada nama atau catatan pelanggan.
import { jumlahCek } from './teks.js';
import { nomorHari, geserHari, mutlak, kini, hariSah } from './waktu.js';
import { bentuk, daftar, int, menit, nama, id, pilih, jamSeminggu, LAYANAN, BATAS, PANJANG } from './skema.js';
import { nomorSah } from './uang.js';
import { sibukDari, tempatAktif, tempatUntuk } from './buku.js';

export const MAKS_TAUTAN = 6000; // panjang alamat penuh yang masih kami bagikan
export const MAKS_BUKA = 12000; // lebih dari ini ditolak tanpa dibaca
export const HARI_TAUTAN = 14;
const VERSI = '1';

const b64 = (s) => {
  let bin = '';
  for (const c of new TextEncoder().encode(s)) bin += String.fromCharCode(c);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const dariB64 = (s) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
export const bungkus = (obj) => {
  const isi = b64(JSON.stringify(obj));
  return `${VERSI}.${isi}.${jumlahCek(isi)}`;
};

// Rentang terisi satu tempat: digabung, lalu ditulis "jarak-lama" berurutan (satuan 5 menit, basis 36).
export function gabung(rentang) {
  const out = [];
  for (const [a, b] of [...rentang].sort((x, y) => x[0] - y[0])) {
    const akhir = out[out.length - 1];
    if (akhir && a <= akhir[1]) akhir[1] = Math.max(akhir[1], b);
    else out.push([a, b]);
  }
  return out;
}
function tulisSibuk(rentang, awal, akhir) {
  let lalu = awal;
  return gabung(rentang.map(([a, b]) => [Math.max(a, awal), Math.min(b, akhir)]).filter(([a, b]) => b > a)).map(([a, b]) => {
    const x = `${((a - lalu) / 5).toString(36)}-${((b - a) / 5).toString(36)}`;
    lalu = b;
    return x;
  }).join(',');
}
function bacaSibuk(s, awal, akhir) {
  if (typeof s !== 'string') throw new Error('rentang');
  let lalu = awal;
  return s === '' ? [] : s.split(',').map((x) => {
    const m = /^([0-9a-z]{1,4})-([0-9a-z]{1,4})$/.exec(x);
    if (!m) throw new Error('rentang');
    const a = lalu + parseInt(m[1], 36) * 5;
    lalu = a + parseInt(m[2], 36) * 5;
    if (lalu <= a || lalu > akhir) throw new Error('rentang');
    return [a, lalu];
  });
}
// Jendela rentang terisi: dari sehari sebelum dibuat (jam buka lewat tengah malam) sampai habis hari terakhir.
const jendela = (hari, n) => [mutlak(geserHari(hari, -1), 0), mutlak(geserHari(hari, n - 1), 2880 + 1440)];

// Layanan ditulis ringkas sebagai daftar; tempat dan hari sebagai deretan bit supaya tautan pendek.
const bit = (nomor) => nomor.reduce((m, i) => m | (1 << i), 0);
const dariBit = (m, banyak) => {
  if (!Number.isSafeInteger(m) || m < 0 || m >= 1 << banyak) throw new Error('bit');
  return [...Array(banyak).keys()].filter((i) => m & (1 << i));
};
function ringkas(l, boleh, semua) {
  const awal = [l.id, l.nama, l.harga, l.jeda, bit(boleh.map((t) => semua.indexOf(t)))];
  return l.jenis === 'sewa' ? [...awal, l.step, l.min, l.max, l.tarif.map((r) => [bit(r.hari), r.dari, r.sampai, r.harga])] : [...awal, l.durasi];
}
function urai(v, ids) {
  if (!Array.isArray(v) || (v.length !== 6 && v.length !== 9)) throw new Error('layanan');
  const [kode, namanya, harga, jeda, mask] = v;
  const awal = { id: kode, nama: namanya, harga, jeda, tempat: dariBit(mask, ids.length).map((i) => ids[i]) };
  if (v.length === 6) return LAYANAN({ ...awal, jenis: 'layanan', durasi: v[5] });
  const tarif = daftar((r) => {
    const [hari, dari, sampai, h] = daftar((x) => x, 4, 4)(r, 'tarif');
    return { hari: dariBit(hari, 7), dari, sampai, harga: h };
  }, 0, BATAS.tarif)(v[8], 'tarif');
  return LAYANAN({ ...awal, jenis: 'sewa', step: v[5], min: v[6], max: v[7], tarif });
}

export function buatIsi(data, hari, n, dibuat) {
  const u = data.usaha;
  const tempat = tempatAktif(data);
  const sibuk = sibukDari(data);
  const [awal, akhir] = jendela(hari, n);
  const libur = [];
  for (let i = -1; i < n; i++) if (data.libur.includes(geserHari(hari, i))) libur.push(i);
  return {
    u: u.nama, w: u.wa, z: u.zona, p: u.jenis, s: u.sebutan, k: u.kelipatan, j: u.jedaPesan, d: hari, m: dibuat, n, h: data.jam, x: libur,
    t: tempat.map((t) => [t.id, t.nama]),
    l: data.layanan.filter((l) => tempatUntuk(data, l).length).map((l) => ringkas(l, tempatUntuk(data, l), tempat.map((t) => t.id))),
    b: tempat.map((t) => tulisSibuk(sibuk[t.id] || [], awal, akhir)),
  };
}
// Tanda jadwal untuk mengingatkan pemilik kalau isinya sudah berbeda dari tautan terakhir.
export const sidikJadwal = (data, hari, n) => jumlahCek(JSON.stringify(buatIsi(data, hari, n, 0)));

// Buat tautan. Kalau terlalu panjang, hari dikurangi dan jumlah yang ikut dilaporkan.
export function buatTautan(data, dasar, ms) {
  if (!data.usaha) throw new Error('Isi dulu data usaha.');
  if (!data.layanan.some((l) => tempatUntuk(data, l).length)) throw new Error('Tambahkan minimal satu tempat dan satu layanan dulu.');
  const { hari, menit: dibuat } = kini(ms, data.usaha.zona);
  for (let n = HARI_TAUTAN; n >= 1; n--) {
    const url = `${dasar}#${bungkus(buatIsi(data, hari, n, dibuat))}`;
    if (url.length <= MAKS_TAUTAN) return { url, n, hari, dibuat, sidik: sidikJadwal(data, hari, n) };
  }
  throw new Error('Tautan terlalu panjang walau hanya satu hari. Kurangi jumlah layanan, tempat, atau tarif khusus.');
}

const ISI = bentuk({
  u: ['usaha', nama(PANJANG.usaha)], w: ['nomor', (v) => { if (!nomorSah(v)) throw new Error('nomor'); return v; }], z: ['zona', int(-720, 840)],
  p: ['jenis', pilih('jasa', 'salon', 'lapangan')], s: ['sebutan', nama(PANJANG.sebutan)], k: ['jarak', pilih(15, 30, 60)], j: ['jeda', menit(0, 10080)],
  d: ['tanggal', (v) => { if (!hariSah(v)) throw new Error('tanggal'); return v; }], m: ['dibuat', int(0, 1e9)], n: ['hari', int(1, HARI_TAUTAN)],
  h: ['jam', jamSeminggu], x: ['libur', daftar(int(-1, HARI_TAUTAN - 1), 0, HARI_TAUTAN + 1)],
  t: ['tempat', daftar((v) => { const [a, b] = daftar((x) => x, 2, 2)(v, 'tempat'); return { id: id(a, 'tempat'), nama: nama(PANJANG.tempat)(b, 'tempat') }; }, 1, BATAS.tempat)],
  l: ['layanan', daftar((v) => v, 1, BATAS.layanan)], b: ['terisi', daftar((v) => v, 1, BATAS.tempat)],
});

const PESAN_RUSAK = 'Tautan ini rusak atau kepotong. Minta tautan baru ke pemilik usaha.';
// { data } atau { galat }.
export function bukaTautan(hash) {
  const s = String(hash ?? '').replace(/^#/, '').trim();
  if (!s) return { galat: 'Alamat ini belum berisi data booking. Minta tautan booking ke pemilik usaha.' };
  if (s.length > MAKS_BUKA) return { galat: 'Tautan ini terlalu besar dan tidak dibuka.' };
  const bag = s.split('.');
  if (/^\d+$/.test(bag[0]) && bag[0] !== VERSI) return { galat: 'Versi tautan ini belum dikenali. Muat ulang halaman, atau minta tautan baru.' };
  if (bag.length !== 3 || bag[0] !== VERSI || !/^[A-Za-z0-9_-]+$/.test(bag[1]) || jumlahCek(bag[1]) !== bag[2]) return { galat: PESAN_RUSAK };
  try {
    const x = ISI(JSON.parse(dariB64(bag[1])));
    const ids = x.t.map((t) => t.id);
    x.l = x.l.map((v) => urai(v, ids));
    if (new Set(ids).size !== ids.length || new Set(x.l.map((l) => l.id)).size !== x.l.length) throw new Error('ganda');
    if (x.b.length !== ids.length || x.l.some((l) => !l.tempat.length)) throw new Error('tempat');
    const [awal, akhir] = jendela(x.d, x.n);
    const sibuk = Object.create(null);
    ids.forEach((t, i) => { sibuk[t] = bacaSibuk(x.b[i], awal, akhir); });
    return {
      data: {
        usaha: x.u, wa: x.w, zona: x.z, jenis: x.p, sebutan: x.s, kelipatan: x.k, jedaPesan: x.j, hari: x.d, dibuat: x.m, n: x.n, jam: x.h,
        libur: x.x.map((i) => geserHari(x.d, i)), tempat: x.t, layanan: x.l, sibuk,
      },
    };
  } catch {
    return { galat: PESAN_RUSAK };
  }
}
// Hari buka yang masih ditawarkan tautan ini pada saat sekarang.
export function hariDitawarkan(t, hariIni) {
  const out = [];
  for (let i = -1; i < t.n; i++) {
    const h = geserHari(t.hari, i);
    if (nomorHari(h) >= nomorHari(hariIni) - 1) out.push(h);
  }
  return out;
}
