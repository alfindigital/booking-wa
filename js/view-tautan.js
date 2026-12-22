// Buat dan bagikan tautan booking.
import { h, button, link, hint, actions, pageHead, textArea, tombolWa, salin } from './ui.js';
import { app, aksi, ubah } from './ctx.js';
import { buatTautan } from './tautan.js';
import { tulisHari, geserHari } from './waktu.js';

let terakhir = null; // { url, n, hari, sidik }

export function viewTautan() {
  const d = app.store.data;
  const buat = () => aksi(() => {
    const x = buatTautan(app.store.data, new URL('pesan/', location.href.split('#')[0]).href, Date.now());
    terakhir = { ...x, contoh: app.contoh };
    ubah((y) => { y.tautan = { hari: x.hari, n: x.n, sidik: x.sidik, dibuat: x.dibuat }; });
  });
  const x = terakhir && d.tautan && terakhir.sidik === d.tautan.sidik && terakhir.contoh === app.contoh ? terakhir : null;
  const pesan = x && `Booking ${d.usaha.nama} bisa lewat tautan ini:\n${x.url}`;
  return [
    pageHead('Tautan booking'),
    h('p', {}, 'Tautan memuat nama usaha, nomor WhatsApp, layanan, harga, jam buka, dan jam yang sudah terisi. Nama dan nomor pelanggan tidak ikut.'),
    d.tautan ? h('p', { class: 'hint' }, `Tautan terakhir dibuat ${tulisHari(d.tautan.hari)}, untuk ${d.tautan.n} hari.`) : null,
    actions(button('Buat tautan booking', buat, 'btn--primary', { id: 'buat' })),
    x ? [
      x.n < 14 ? h('p', { class: 'note' }, `Jadwalmu padat, jadi tautan hanya memuat ${x.n} hari (sampai ${tulisHari(geserHari(x.hari, x.n - 1))}), bukan 14.`) : h('p', { class: 'ok-box' }, `Memuat 14 hari, sampai ${tulisHari(geserHari(x.hari, 13))}.`),
      textArea(x.url, { rows: 5, readonly: true, 'aria-label': 'Tautan booking', id: 'url' }),
      hint(`Panjang ${x.url.length} huruf.`),
      actions(button('Salin tautan', () => salin(x.url), 'btn--primary'), tombolWa('', pesan, 'Bagikan lewat WhatsApp'),
        h('a', { class: 'btn', href: x.url, target: '_blank', rel: 'noopener noreferrer' }, 'Lihat seperti pelanggan')),
    ] : null,
    hint('Tautan adalah potret saat dibuat. Sesudah ada booking baru, buat lagi dan bagikan yang baru. Tautan lama tetap bisa dibuka, karena itu setiap pesan diperiksa ulang saat kamu tempel.'),
    actions(link('Tempel pesan pelanggan', '#/tempel')),
  ];
}
