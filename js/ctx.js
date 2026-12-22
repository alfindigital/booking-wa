// Keadaan aplikasi pemilik: penyimpanan aktif (asli atau contoh), tanggal terpilih, tema.
import { buatStore } from './store.js';
import { isiContoh } from './contoh.js';
import { catatRiwayat } from './buku.js';
import { alertDialog } from './ui.js';
import { kini, zonaHp, hariSah } from './waktu.js';

export const KUNCI = 'booking-wa:v1';
export const KUNCI_CONTOH = 'booking-wa:contoh:v1';
export const MODE = 'booking-wa:mode';
export const TEMA = 'booking-wa:tema';
const TANGGAL = 'booking-wa:tanggal';

const kotak = () => window.localStorage;
const ambil = (box, k) => { try { return box().getItem(k); } catch { return null; } };
const taruh = (box, k, v) => { try { if (v) box().setItem(k, v); else box().removeItem(k); } catch { /* bukan data penting */ } };

export const hooks = { render() {} };
export const app = { store: null, contoh: false };

export function buka() {
  app.contoh = ambil(kotak, MODE) === 'contoh';
  app.store = buatStore(kotak, app.contoh ? KUNCI_CONTOH : KUNCI);
  app.store.muat();
}

export const sekarang = () => kini(Date.now(), app.store.data.usaha?.zona ?? zonaHp());
export const hariIni = () => sekarang().hari;

export function mulaiContoh() {
  const s = buatStore(kotak, KUNCI_CONTOH);
  s.muat();
  s.rusakTotal = false;
  s.tulis(isiContoh(kini(Date.now(), zonaHp()).hari, zonaHp()));
  try { kotak().setItem(MODE, 'contoh'); } catch { throw new Error('Mode contoh tidak bisa dinyalakan: penyimpanan penuh atau diblokir.'); }
  taruh(() => sessionStorage, TANGGAL, '');
  buka();
}
export function tutupContoh() {
  taruh(kotak, MODE, '');
  taruh(kotak, KUNCI_CONTOH, '');
  taruh(() => sessionStorage, TANGGAL, '');
  buka();
}

export function tanggalAktif() {
  const v = ambil(() => sessionStorage, TANGGAL);
  return hariSah(v) ? v : hariIni();
}
export const pilihTanggal = (v) => taruh(() => sessionStorage, TANGGAL, v);

// Jalankan satu aksi. Gagal selalu diberitahukan, tidak pernah diam.
export function aksi(fn) {
  try {
    fn();
    return true;
  } catch (err) {
    console.warn(err);
    alertDialog('Belum bisa', err.message);
    return false;
  }
}
// Simpan (sekalian membekukan jam buka hari ini untuk laporan), lalu gambar ulang.
export function ubah(fn) {
  let hasil;
  app.store.ubah((d) => {
    hasil = fn(d);
    if (d.usaha) catatRiwayat(d, kini(Date.now(), d.usaha.zona).hari);
  });
  hooks.render();
  return hasil;
}
export const idBaru = () => (Date.now().toString(36).slice(-7) + Math.floor(Math.random() * 46656).toString(36).padStart(3, '0'));

// Tempat, layanan, dan pekerja ikut ditulis di tautan atau pesan, jadi kodenya dibuat pendek.
export const idPendek = () => Math.floor(Math.random() * 36 ** 5).toString(36).padStart(5, '0');

export const tema = {
  get: () => ambil(kotak, TEMA) || '',
  set(v) { taruh(kotak, TEMA, v); this.apply(); },
  apply() {
    const v = this.get();
    if (v === 'terang' || v === 'gelap') document.documentElement.dataset.theme = v;
    else delete document.documentElement.dataset.theme;
  },
};
