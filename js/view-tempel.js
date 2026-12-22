// Tempel pesan pelanggan, periksa terhadap jadwal terkini, lalu terima.
import { h, button, hint, actions, pageHead, section, field, textInput, textArea, numInput, select, toast, tombolWa, salin, fill } from './ui.js';
import { app, aksi, ubah, sekarang, pilihTanggal, idBaru } from './ctx.js';
import { periksaPesan, terimaPesan, tempatUntuk, namaTempat } from './buku.js';
import { bacaPesan } from './pesan.js';
import { rupiah } from './uang.js';
import { tulisJadwal } from './waktu.js';
import { PANJANG } from './skema.js';
import { angkaRupiah, isiNomor, formBooking, konfirmasiUntuk } from './view-buku.js';

let teksTempel = '';
let hasilTerakhir = null; // id booking yang baru diterima

export function viewTempel() {
  const d = app.store.data;
  const kotak = textArea(teksTempel, { rows: 7, id: 'tempel', maxlength: 4000 });
  const hasil = h('div', { 'aria-live': 'polite' });
  kotak.addEventListener('input', () => { teksTempel = kotak.value; hasilTerakhir = null; fill(hasil); });

  const periksa = () => {
    const p = bacaPesan(kotak.value);
    if (p.galat) { fill(hasil, h('p', { class: 'problems-box' }, p.galat)); return; }
    const c = periksaPesan(app.store.data, p, sekarang().menit);
    if (!c.lay) { fill(hasil, h('p', { class: 'problems-box' }, c.masalah[0])); return; }
    const data = app.store.data;
    const boleh = tempatUntuk(data, c.lay);
    const fNama = textInput(p.nama, { maxlength: PANJANG.orang });
    const fTempat = select(c.tempat, boleh.map((t) => [t, namaTempat(data, t) + (c.kosong && !c.kosong.includes(t) ? ' (terisi)' : '')]));
    const fWa = textInput('', { inputmode: 'tel', maxlength: 24 });
    const fDp = numInput('');
    const fCara = textInput('', { maxlength: 30 });
    // Tempat lain yang kosong bisa dipilih kalau yang diminta bentrok.
    const bisaPindah = !c.bisa && !c.sudah && c.kosong?.length && periksaPesan(data, { ...p, tempat: c.kosong[0] }, sekarang().menit).bisa;
    const terima = () => aksi(() => {
      const dp = angkaRupiah(fDp, 'DP', 0);
      const wa = isiNomor(fWa);
      const id = idBaru();
      // terimaPesan memeriksa ulang di dalam ubah(), terhadap data yang tersimpan sekarang.
      hasilTerakhir = id;
      try {
        pilihTanggal(p.hari);
        ubah((x) => terimaPesan(x, p, { tempat: fTempat.value, nama: fNama.value, wa, dp: dp ? { jumlah: dp, cara: fCara.value.trim() } : null }, sekarang().menit, id));
      } catch (err) {
        hasilTerakhir = null;
        throw err;
      }
      toast('Booking diterima.');
    });
    const tawarkan = (s) => `Halo ${p.nama || 'Kak'}, maaf jam yang dipilih tidak bisa. Yang masih kosong: ${tulisJadwal(s.hari, s.mulai, c.durasi)}. Mau?`;
    fill(hasil,
      h('div', { class: 'karcis karcis--hasil' }, h('div', { class: 'karcis__isi' },
        h('strong', {}, p.nama || '(tanpa nama)'), h('span', {}, c.lay.nama), h('span', {}, tulisJadwal(p.hari, p.mulai, c.durasi)),
        h('span', {}, p.tempat ? `Minta: ${namaTempat(data, p.tempat)}` : 'Siapa saja'),
        c.harga === undefined ? null : h('span', { class: 'total' }, `${rupiah(c.harga)} (dari daftarmu)`))),
      c.masalah.map((m) => h('p', { class: 'problems-box' }, m)),
      c.catatan.map((m) => h('p', { class: 'note' }, m)),
      bisaPindah ? h('p', { class: 'note' }, `Masih ada ${data.usaha.sebutan} lain yang kosong di jam itu. Tanyakan pelanggan dulu, lalu pilih di bawah.`) : null,
      c.bisa || bisaPindah ? [
        field('Nama pelanggan', fNama), field(data.usaha.sebutan, fTempat),
        field('Nomor WhatsApp pelanggan (boleh kosong)', fWa), field('DP diterima (boleh kosong)', fDp, 'Hanya dicatat.'), field('Cara DP', fCara),
        actions(button(bisaPindah ? `Terima dengan ${data.usaha.sebutan} pilihan` : 'Terima booking', terima, 'btn--primary', { id: 'terima' })),
      ] : null,
      c.saran.length ? section('Jam kosong terdekat', h('ul', { class: 'daftar' }, c.saran.map((s) => h('li', { class: 'saran' },
        h('span', {}, `${tulisJadwal(s.hari, s.mulai, c.durasi)}, ${namaTempat(data, s.tempat)}`),
        actions(tombolWa('', tawarkan(s), 'Tawarkan', 'btn--small'), button('Salin', () => salin(tawarkan(s)), 'btn--small'),
          button('Catat di jam ini', () => formBooking({ layanan: c.lay.id, durasi: c.durasi, nama: p.nama, ...s }), 'btn--small')))))) : null);
  };

  const baru = hasilTerakhir && d.booking.find((b) => b.id === hasilTerakhir);
  if (baru) {
    const teks = konfirmasiUntuk(d, baru);
    fill(hasil, h('div', { class: 'ok-box' }, h('h2', {}, 'Diterima dan tercatat'), h('p', {}, 'Pelanggan belum tahu sampai kamu mengirim konfirmasi ini.')),
      textArea(teks, { rows: 9, readonly: true, 'aria-label': 'Teks konfirmasi' }),
      actions(tombolWa(baru.wa, teks, 'Kirim konfirmasi', 'btn--primary'), button('Salin konfirmasi', () => salin(teks))));
  }
  return [
    pageHead('Tempel pesan'),
    field('Pesan WhatsApp dari pelanggan', kotak),
    actions(button('Periksa pesan', () => { hasilTerakhir = null; periksa(); }, 'btn--primary', { id: 'periksa' })),
    hint('Harga dan lama selalu diambil dari daftarmu, bukan dari pesan.'),
    hasil,
  ];
}
