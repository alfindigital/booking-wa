// Halaman pelanggan. Hanya membaca isi sesudah "#" di alamat. Tidak membaca atau menulis penyimpanan browser.
import { h, button, hint, actions, section, field, textInput, textArea, select, fill, salin } from './ui.js';
import { bukaTautan, hariDitawarkan, HARI_TAUTAN } from './tautan.js';
import { tawaran, pilihanLama } from './jadwal.js';
import { hargaLayanan, hargaSewa } from './tarif.js';
import { buatPesan } from './pesan.js';
import { rupiah, linkWa } from './uang.js';
import { rapikan } from './teks.js';
import { kini, zonaHp, namaZona, tulisHari, tulisHariPendek, tulisJam, tulisJadwal, tulisLama, geserHari, mutlak } from './waktu.js';

const main = document.getElementById('main');
let link = null; // hasil bukaTautan
let pilih = {};
let nama = '';
let pesanTerbuka = false;

const nomorTampil = (w) => `+${w.startsWith('62') ? `62 ${w.slice(2).replace(/(\d{3})(\d{4})(\d+)/, '$1-$2-$3')}` : w}`;
const tombolPilih = (label, aktif, onclick, id) => button(label, onclick, `chip${aktif ? ' chip--on' : ''}`, { 'aria-pressed': String(aktif), id });

function slotHari(t, lay, lama, hari) {
  const boleh = pilih.tempat ? [pilih.tempat] : lay.tempat;
  const paling = kini(Date.now(), t.zona).menit + t.jedaPesan;
  return tawaran({ jam: t.jam, libur: t.libur, hari, kelipatan: t.kelipatan, durasi: lama, jeda: lay.jeda, tempat: boleh, sibuk: t.sibuk, palingCepat: paling });
}

function gambar() {
  const fokus = document.activeElement?.id;
  if (link.galat) {
    document.title = 'Tautan tidak bisa dibuka';
    fill(main, h('h1', {}, 'Tautan tidak bisa dibuka'), h('p', { class: 'problems-box' }, link.galat));
    return;
  }
  const t = link.data;
  const sekarang = kini(Date.now(), t.zona);
  document.title = `Booking ${t.usaha}`;
  const lay = t.layanan.find((l) => l.id === pilih.layanan) || (t.layanan.length === 1 ? t.layanan[0] : null);
  pilih.layanan = lay?.id;
  let lama = 0;
  if (lay) {
    lama = lay.jenis === 'sewa' ? (pilihanLama(lay).includes(pilih.lama) ? pilih.lama : lay.min) : lay.durasi;
    pilih.lama = lama;
    if (!lay.tempat.includes(pilih.tempat)) pilih.tempat = lay.tempat.length === 1 ? lay.tempat[0] : '';
  }
  const hari = lay ? hariDitawarkan(t, sekarang.hari).map((d) => ({ d, slot: slotHari(t, lay, lama, d) })).filter((x) => x.slot.length) : [];
  const dipilih = hari.find((x) => x.d === pilih.hari) || null;
  if (!dipilih) { pilih.hari = undefined; pilih.mulai = undefined; }
  const slot = dipilih?.slot.find((x) => x.mulai === pilih.mulai) || null;
  if (!slot) pilih.mulai = undefined;
  const habis = sekarang.hari > geserHari(t.hari, t.n - 1);
  const tua = mutlak(sekarang.hari, 0) - mutlak(t.hari, 0) >= HARI_TAUTAN * 1440;
  const set = (x) => () => { Object.assign(pilih, x); gambar(); };

  const fNama = textInput(nama, { id: 'nama', maxlength: 40, autocomplete: 'name' });
  const kirim = h('div', {});
  const gambarKirim = () => {
    if (!slot) { fill(kirim, hint('Pilih layanan, tanggal, dan jam dulu.')); return; }
    const harga = hargaLayanan(lay, pilih.hari, pilih.mulai, lama);
    const bagian = lay.jenis === 'sewa' ? hargaSewa(lay, pilih.hari, pilih.mulai, lama).bagian : [];
    const namaTempat = t.tempat.find((x) => x.id === pilih.tempat)?.nama;
    const bersih = rapikan(nama, 40);
    const teks = buatPesan({
      usaha: t.usaha, zona: t.zona, namaLayanan: lay.nama, namaTempat, sebutan: t.sebutan, hari: pilih.hari, mulai: pilih.mulai, durasi: lama,
      harga, nama: bersih, layanan: lay.id, tempat: pilih.tempat,
    });
    fill(kirim,
      h('div', { class: 'karcis karcis--hasil' }, h('div', { class: 'karcis__isi' },
        h('strong', {}, lay.nama), h('span', {}, `${tulisJadwal(pilih.hari, pilih.mulai, lama)} ${namaZona(t.zona)}`), h('span', {}, namaTempat || `${t.sebutan}: siapa saja`),
        h('span', { class: 'total' }, `Perkiraan ${rupiah(harga)}`),
        bagian.length > 1 ? h('span', { class: 'hint' }, `${bagian.map((b) => `${tulisJam(b.dari)} sampai ${tulisJam(b.sampai)} @ ${rupiah(b.harga)}/jam`).join('; ')}. Dibulatkan sekali di akhir.`) : null)),
      bersih ? actions(h('a', {
        class: 'btn btn--primary btn--lebar', id: 'kirim', href: linkWa(t.wa, teks), target: '_blank', rel: 'noopener noreferrer',
        // Jam bisa sudah lewat sejak halaman digambar.
        onclick: (e) => { if (!slotHari(t, lay, lama, pilih.hari).some((x) => x.mulai === pilih.mulai)) { e.preventDefault(); gambar(); } },
      }, 'Kirim pesan WhatsApp')) : h('p', { class: 'note' }, 'Isi namamu untuk memunculkan tombol kirim.'),
      hint(`Tombol membuka WhatsApp ke ${nomorTampil(t.wa)}. Pesan baru terkirim kalau kamu menekan kirim di WhatsApp. Booking BARU SAH sesudah dikonfirmasi pemilik.`),
      bersih ? h('details', { class: 'fold', open: pesanTerbuka, ontoggle: (e) => { pesanTerbuka = e.target.open; } }, h('summary', {}, 'Lihat atau salin pesannya'), textArea(teks, { rows: 10, readonly: true, 'aria-label': 'Isi pesan' }), actions(button('Salin pesan', () => salin(teks)))) : null);
  };
  fNama.addEventListener('input', () => { nama = fNama.value; gambarKirim(); });
  gambarKirim();

  const fLama = lay?.jenis === 'sewa' ? select(lama, pilihanLama(lay).map((m) => [m, tulisLama(m)]), { id: 'lama' }) : null;
  fLama?.addEventListener('change', () => { pilih.lama = Number(fLama.value); gambar(); });

  fill(main,
    h('header', { class: 'kepala' }, h('h1', {}, t.usaha), h('p', {}, 'Pesan lewat WhatsApp ', h('strong', { class: 'nomor' }, nomorTampil(t.wa)))),
    h('p', { class: 'note' }, 'Halaman ini diisi oleh pemilik usaha, bukan oleh pembuat aplikasi. Jangan transfer uang sebelum yakin nomor dan usahanya benar.'),
    h('p', {}, `Jadwal dibuat ${tulisHari(geserHari('1970-01-01', Math.floor(t.dibuat / 1440)))} ${tulisJam(t.dibuat)}. Jam bisa sudah terisi sejak itu. Booking BARU SAH sesudah dikonfirmasi pemilik.`),
    zonaHp() !== t.zona ? h('p', { class: 'note' }, `Semua jam memakai waktu tempat usaha (${namaZona(t.zona)}), bukan waktu HP kamu.`) : null,
    habis || tua ? h('p', { class: 'problems-box' }, habis ? 'Tautan ini sudah lewat masanya. Minta tautan baru ke pemilik usaha.' : 'Tautan ini sudah lebih dari 14 hari. Minta tautan baru.') : null,
    habis ? null : [
      section('1. Layanan', h('div', { class: 'daftar' }, t.layanan.map((l) => h('button', {
        type: 'button', id: `l-${l.id}`, class: `karcis karcis--tombol${l.id === pilih.layanan ? ' karcis--on' : ''}`, 'aria-pressed': String(l.id === pilih.layanan), onclick: set({ layanan: l.id }),
      }, h('strong', {}, l.nama), h('span', {}, l.jenis === 'sewa' ? `${rupiah(l.harga)} per jam${l.tarif.length ? ', ada tarif khusus' : ''}` : `${rupiah(l.harga)}, ${tulisLama(l.durasi)}`)))),
      fLama ? field('Lama sewa', fLama) : null),
      lay ? section(`2. ${t.sebutan}`, h('div', { class: 'chips' },
        lay.tempat.length > 1 ? tombolPilih('Siapa saja', !pilih.tempat, set({ tempat: '' }), 't-semua') : null,
        lay.tempat.map((id) => tombolPilih(t.tempat.find((x) => x.id === id).nama, pilih.tempat === id, set({ tempat: id }), `t-${id}`)))) : null,
      lay ? section('3. Tanggal', hari.length ? h('div', { class: 'chips' }, hari.map((x) => tombolPilih(x.d === sekarang.hari ? `Hari ini, ${tulisHariPendek(x.d)}` : tulisHariPendek(x.d), x.d === pilih.hari, set({ hari: x.d, mulai: undefined }), `d-${x.d}`)))
        : h('p', { class: 'note' }, 'Tidak ada jam kosong di tautan ini untuk pilihan itu. Coba pilihan lain atau minta tautan baru.'),
      t.n < HARI_TAUTAN ? hint(`Tautan ini hanya memuat ${t.n} hari.`) : null) : null,
      dipilih ? section(`4. Jam (${namaZona(t.zona)})`, h('div', { class: 'chips chips--jam' }, dipilih.slot.map((x) => tombolPilih(tulisJam(x.mulai) + (x.mulai >= 1440 ? ' dini hari' : ''), x.mulai === pilih.mulai, set({ mulai: x.mulai }), `j-${x.mulai}`)))) : null,
      section('5. Nama dan kirim', field('Nama kamu', fNama), kirim),
    ]);
  if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
}

function muat() {
  link = bukaTautan(location.hash);
  pilih = {};
  gambar();
}
window.addEventListener('hashchange', muat);
// Jam yang sudah lewat hilang sendiri.
const segarkan = () => { if (link.data && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) gambar(); };
document.addEventListener('visibilitychange', segarkan);
setInterval(segarkan, 60000);
muat();
