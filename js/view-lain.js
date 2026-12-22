// Data dan cadangan, laporan kursi kosong, kartu potongan rambut.
import { h, button, link, hint, actions, pageHead, section, field, fileInput, textInput, select, toast, formDialog, download, table, printSheet } from './ui.js';
import { app, aksi, hooks, tema, mulaiContoh, hariIni, ubah } from './ctx.js';
import { bacaCadangan, MAKS_CADANGAN } from './store.js';
import { dataKosong, BATAS, STATUS } from './skema.js';
import { bolehDibuang, buangLama, namaTempat } from './buku.js';
import { laporanKosong, CUKUP } from './kosong.js';
import { csv, namaBerkas } from './teks.js';
import { tulisHari, tulisJam, geserHari, hariSah, HARI } from './waktu.js';

const unduhCadangan = () => download(namaBerkas(app.contoh ? 'cadangan-contoh' : 'cadangan', hariIni(), 'json'), app.store.cadangan(), 'application/json');
const unduhMentah = () => download(namaBerkas('isi-mentah', hariIni(), 'txt'), app.store.raw, 'text/plain;charset=utf-8');
const ringkas = (d) => `${d.usaha ? d.usaha.nama : 'belum ada usaha'}, ${d.booking.length} booking, ${d.layanan.length} layanan`;

export const csvBooking = (d) => csv([
  ['Tanggal', 'Jam mulai', 'Lama menit', d.usaha?.sebutan || 'Tempat', 'Layanan', 'Harga', 'Nama', 'Nomor', 'Status', 'DP', 'Catatan'],
  ...[...d.booking].sort((a, b) => (a.hari === b.hari ? a.mulai - b.mulai : a.hari < b.hari ? -1 : 1))
    .map((b) => [b.hari, tulisJam(b.mulai), b.durasi, namaTempat(d, b.tempat), b.namaLayanan, b.harga, b.nama, b.wa, STATUS[b.status], b.dp ? b.dp.jumlah : '', b.catatan]),
]);

async function pulihkan(file) {
  let hasil;
  try {
    hasil = file.size > MAKS_CADANGAN ? { galat: 'Berkas terlalu besar untuk cadangan Booking WA.' } : bacaCadangan(await file.text());
  } catch { hasil = { galat: 'Berkas tidak bisa dibaca.' }; }
  if (hasil.galat) { aksi(() => { throw new Error(`${hasil.galat} Datamu tidak diubah.`); }); return; }
  formDialog('Ganti semua data?', [
    h('p', {}, `Cadangan ${tulisHari(hasil.dibuat) || 'tanpa tanggal'} berisi ${ringkas(hasil.data)}.`),
    h('p', { class: 'problems-box' }, `Semua data${app.contoh ? ' contoh' : ''} yang sekarang ada akan diganti, bukan digabung.`),
    hasil.rusak ? h('p', { class: 'note' }, `${hasil.rusak} catatan di berkas ini rusak. Sisanya dipulihkan, yang rusak disimpan terpisah dan tidak dihitung.`) : null,
    app.store.rusakTotal ? null : actions(button('Unduh dulu data sekarang', unduhCadangan)),
  ], 'Ganti semua', () => {
    app.store.pulihkan(hasil.data);
    toast('Data dipulihkan.');
    hooks.render();
  }, 'btn--danger');
}

function formBuang() {
  const fTgl = h('input', { type: 'date', value: geserHari(hariIni(), -90), max: geserHari(hariIni(), -28) });
  const info = h('p', { class: 'note', 'aria-live': 'polite' });
  const segar = () => {
    const x = hariSah(fTgl.value) ? bolehDibuang(app.store.data, fTgl.value) : { booking: 0, tutup: 0 };
    info.textContent = `Yang dibuang: ${x.booking} booking dan ${x.tutup} jam ditutup.`;
  };
  fTgl.addEventListener('change', segar);
  segar();
  const [sudah, fSudah] = (() => { const el = h('input', { type: 'checkbox' }); return [el, h('label', { class: 'centang' }, el, h('span', {}, 'Cadangan sudah aku unduh dan tersimpan'))]; })();
  formDialog('Buang booking lama', [
    h('p', {}, 'Unduh cadangan dulu. Sesudah dibuang, catatan lama hanya ada di berkas cadangan itu, dan tidak ikut slip atau laporan.'),
    actions(button('Unduh cadangan', unduhCadangan)),
    field('Buang yang sebelum tanggal', fTgl), info, fSudah,
  ], 'Buang', () => {
    if (!sudah.checked) throw new Error('Unduh cadangan, lalu centang tanda di atas.');
    if (!hariSah(fTgl.value)) throw new Error('Pilih tanggal.');
    ubah((d) => buangLama(d, fTgl.value, hariIni()));
    toast('Booking lama dibuang.');
  }, 'btn--danger');
}

export function viewData() {
  const s = app.store;
  const temaPilih = select(tema.get(), [['', 'Ikut HP'], ['terang', 'Terang'], ['gelap', 'Gelap']]);
  temaPilih.addEventListener('change', () => tema.set(temaPilih.value));
  const pulih = fileInput('Pulihkan dari cadangan (berkas .json)', '.json,application/json', (f) => pulihkan(f[0]));
  if (s.rusakTotal) {
    return [
      pageHead('Data'),
      h('div', { class: 'problems-box', role: 'alert' }, h('h2', {}, 'Data tersimpan rusak'), h('p', {}, 'Isinya tidak diubah. Unduh dulu, baru pilih pulihkan cadangan atau mulai baru.')),
      actions(button('Unduh isi mentah', unduhMentah, 'btn--primary'),
        button('Mulai data baru', () => formDialog('Mulai data baru?', h('p', {}, 'Isi yang rusak disalin ke tempat terpisah di browser ini, lalu aplikasi mulai kosong.'), 'Mulai baru', () => { s.mulaiBaru(); hooks.render(); }, 'btn--danger'), 'btn--danger')),
      pulih,
    ];
  }
  const n = s.data.booking.length;
  return [
    pageHead('Data'),
    field('Tema', temaPilih),
    section('Cadangan',
      h('p', {}, `Sekarang tersimpan: ${ringkas(s.data)}. Batas ${BATAS.booking} booking.`),
      n >= BATAS.booking * 0.75 ? h('p', { class: 'note' }, 'Buku hampir penuh. Unduh cadangan, lalu buang booking lama.') : null,
      hint('Cadangan berisi semua catatan, termasuk nama dan nomor pelanggan. Tidak dikunci kata sandi. Simpan di tempat aman.'),
      actions(button('Unduh cadangan', () => { unduhCadangan(); toast('Cadangan diunduh.'); }, 'btn--primary'),
        button('Unduh CSV booking', () => download(namaBerkas('booking', hariIni(), 'csv'), csvBooking(s.data), 'text/csv;charset=utf-8'))),
      pulih,
      n ? actions(button('Buang booking lama', formBuang)) : null),
    section('Penyimpanan', hint('Data ada di browser HP ini saja. Menghapus data situs atau mengganti HP menghilangkannya, jadi buat cadangan.')),
    section('Lainnya',
      app.contoh ? null : actions(button('Coba data contoh', () => aksi(() => { mulaiContoh(); location.hash = '#/'; }))),
      actions(button(app.contoh ? 'Hapus isi contoh' : 'Hapus semua data', () => {
        const ketik = textInput('', { autocapitalize: 'characters' });
        formDialog('Hapus semua data?', [
          h('p', { class: 'problems-box' }, 'Semua catatan hilang dan tidak bisa dikembalikan tanpa berkas cadangan.'),
          actions(button('Unduh cadangan dulu', unduhCadangan)),
          field('Ketik HAPUS untuk melanjutkan', ketik),
        ], 'Hapus semua', () => {
          if (ketik.value.trim() !== 'HAPUS') throw new Error('Ketik HAPUS (huruf besar).');
          s.tulis(dataKosong());
          toast('Semua data dihapus.');
          hooks.render();
        }, 'btn--danger');
      }, 'btn--danger'))),
  ];
}

const jamAngka = (menit) => String(Math.round(menit / 6) / 10).replace('.', ',');

export function viewKosong() {
  const d = app.store.data;
  const r = laporanKosong(d, hariIni());
  const sejak = d.riwayat[0]?.sejak;
  return [
    pageHead('Kursi kosong'),
    h('p', {}, `28 hari sampai kemarin. Dihitung dari ${r.hariData} hari buka dan ${r.jumlah} booking.`),
    sejak && sejak > geserHari(hariIni(), -28) ? h('p', { class: 'note' }, `Jam buka baru tercatat sejak ${tulisHari(sejak)}. Hari sebelumnya tidak dihitung, karena jam bukanya tidak diketahui.`) : null,
    r.cukup ? null : h('p', { class: 'note' }, `Datanya belum cukup untuk disimpulkan. Perlu paling sedikit ${CUKUP.hari} hari buka dan ${CUKUP.booking} booking.`),
    r.belumDitandai ? h('p', { class: 'note' }, `${r.belumDitandai} booking lewat belum ditandai selesai, batal, atau tidak datang. Sementara dihitung terpakai.`) : null,
    r.sel.length ? [
      h('dl', { class: 'jumlah' }, ...[['Jam tersedia', r.total.sedia], ['Terpakai', r.total.pakai], ['Kosong', r.total.kosong], ['di antaranya karena batal atau tidak datang', r.total.batal]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, `${jamAngka(v)} jam`)))),
      [1, 2, 3, 4, 5, 6, 0].map((hari) => {
        const sel = r.sel.filter((x) => x.hari === hari);
        return sel.length ? section(HARI[hari], table(`${HARI[hari]}, dalam jam`, ['Jam', 'Ada', 'Terpakai', 'Kosong', 'Batal'],
          sel.map((x) => [`${tulisJam(x.jam * 60)}`, jamAngka(x.sedia), jamAngka(x.pakai), jamAngka(x.kosong), jamAngka(x.batal)]))) : null;
      }),
    ] : hint('Belum ada hari yang bisa dihitung. Laporan muncul mulai besok.'),
    hint('Angka adalah jumlah jam dari semua tempat. Terpakai termasuk jeda sesudah layanan. Libur dan jam yang kamu tutup tidak dihitung tersedia. Tanpa nama pelanggan.'),
    actions(link('Kembali ke Atur', '#/atur')),
  ];
}

export const MODEL = ['Buzz cut', 'Crew cut', 'French crop', 'Side part', 'Slick back', 'Undercut', 'Pompadour', 'Taper fade', 'Mullet', 'Pixie', 'Bob', 'Layer panjang'];
const BELAH = ['Kiri', 'Tengah', 'Kanan', 'Tanpa'];
const kotakIsi = (label) => h('span', { class: 'kotak' }, label);
const garis = (label) => h('p', { class: 'garis' }, h('span', {}, label));

const kartu = (nama, i) => h('article', { class: 'kartu' }, h('h3', {}, `${i + 1}. ${nama}`),
  garis('Atas (cm)'), garis('Samping (mm/cm)'), garis('Belakang (mm/cm)'),
  h('p', { class: 'pilih' }, 'Belahan:', BELAH.map(kotakIsi)), garis('Catatan'), garis(''));
const lembar = (usaha) => h('article', { class: 'lembar' }, h('h2', {}, 'Kesepakatan sebelum potong'), usaha ? h('p', {}, usaha) : null,
  garis('Nama pelanggan'), garis('Tanggal'), garis('Model yang dipilih (nomor kartu)'), garis('Panjang atas'), garis('Panjang samping'), garis('Panjang belakang'),
  h('p', { class: 'pilih' }, 'Belahan:', BELAH.map(kotakIsi)),
  h('p', { class: 'pilih' }, 'Sudah dibicarakan:', ['Poni', 'Cambang', 'Garis tengkuk', 'Produk penata'].map(kotakIsi)),
  garis('Yang TIDAK boleh dipotong'), garis('Harga yang disepakati'), garis('Catatan'), garis(''), garis(''),
  h('div', { class: 'ttd' }, garis('Paraf pelanggan'), garis('Paraf kapster')));

export function viewKartu() {
  const usaha = app.store.data.usaha?.nama;
  // Enam kartu per halaman A4.
  const halaman = () => [0, 6].map((a) => h('div', { class: 'kartu-grid' }, MODEL.slice(a, a + 6).map((m, i) => kartu(m, a + i))));
  const isi = () => [halaman(), lembar(usaha)];
  return [
    pageHead('Kartu potongan'),
    h('p', {}, '12 kartu untuk disepakati bersama pelanggan, dan satu lembar kesepakatan. Tanpa gambar. Isi dengan pulpen sesudah dicetak.'),
    actions(button('Cetak A4', () => printSheet(...isi()), 'btn--primary')),
    h('div', { class: 'pratinjau' }, isi()),
  ];
}
