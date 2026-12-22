// Buku booking harian per tempat, tambah, selesai, pindah, tutup rentang. Juga layar mulai.
import { h, button, link, hint, actions, pageHead, section, field, textInput, numInput, select, toast, formDialog, tombolWa, salin } from './ui.js';
import { app, aksi, ubah, sekarang, hariIni, tanggalAktif, pilihTanggal, idBaru, hooks, mulaiContoh } from './ctx.js';
import { tawaranPemilik, buatBooking, pindah, ubahStatus, selesaikan, bukaLagi, tambahTutup, diLuarJam, tempatAktif, tempatUntuk, namaTempat, ketentuanKini, ketentuanBeku, isianSelesai, jamPindah } from './buku.js';
import { pilihanLama, susunPilihan, rentangTutup } from './jadwal.js';
import { hargaLayanan } from './tarif.js';
import { hitungKomisi, tulisKetentuan } from './komisi.js';
import { teksKonfirmasi } from './pesan.js';
import { rupiah, bacaRupiah, nomorWa, wajibRupiah } from './uang.js';
import { tulisJam, tulisHari, tulisJadwal, tulisLama, geserHari, hariSah, bacaJam } from './waktu.js';
import { STATUS, PANJANG } from './skema.js';
import { formUsaha } from './view-atur.js';

export function viewMulai() {
  const pilih = (jenis) => formUsaha(jenis, () => { location.hash = '#/atur'; hooks.render(); toast('Usaha tersimpan. Lengkapi tempat dan layanan.'); });
  return [
    pageHead('Booking lewat WA'),
    h('p', {}, 'Buku jadwal di HP kamu. Pelanggan memilih jam dari tautan, lalu mengirim pesan WhatsApp. Kamu tempel pesannya di sini.'),
    h('h2', {}, 'Usahamu yang mana?'),
    h('div', { class: 'pilihan' },
      ...[['jasa', 'Jasa', 'Servis AC, pijat, cuci mobil'], ['salon', 'Salon atau barbershop', 'Kursi atau kapster, komisi, kartu potongan'], ['lapangan', 'Lapangan', 'Sewa per jam, tarif malam dan akhir pekan']]
        .map(([j, judul, ket]) => h('button', { type: 'button', class: 'karcis karcis--tombol', onclick: () => pilih(j) }, h('strong', {}, judul), h('span', {}, ket)))),
    actions(button('Coba dengan data contoh', () => aksi(() => { mulaiContoh(); location.hash = '#/'; hooks.render(); }))),
    hint('Sudah punya cadangan?'),
    actions(link('Pulihkan cadangan', '#/data')),
  ];
}

export const angkaRupiah = (input, label, bawaan) => wajibRupiah(input.value, label, bawaan);
export function isiNomor(input) {
  if (!input.value.trim()) return '';
  const n = nomorWa(input.value);
  if (!n) throw new Error('Nomor WhatsApp belum benar.');
  return n;
}

const isiSelect = (el, options, mau, ajakan) => {
  const { pilihan, nilai } = susunPilihan(options, mau, ajakan);
  el.replaceChildren(...pilihan.map(([v, l]) => h('option', { value: v }, l)));
  el.value = nilai;
};
// Nilai yang sedang tampil, atau nilai awal kalau daftarnya belum pernah diisi.
const nilaiKini = (el, awal) => (el.options.length ? el.value : awal);
const labelJam = (m) => tulisJam(m) + (m >= 1440 ? ' (dini hari)' : '');

// Tambah booking manual (datang langsung atau telepon).
export function formBooking(awal = {}) {
  const d = app.store.data;
  const layanan = d.layanan.filter((l) => tempatUntuk(d, l).length);
  if (!layanan.length) { aksi(() => { throw new Error('Tambahkan dulu tempat dan layanan di menu Atur.'); }); return; }
  const fLay = select(awal.layanan || layanan[0].id, layanan.map((l) => [l.id, l.nama]));
  const fLama = select('', []);
  const fTempat = select('', []);
  const fHari = h('input', { type: 'date', value: awal.hari || tanggalAktif() });
  const fJam = select('', []);
  const fNama = textInput(awal.nama || '', { maxlength: PANJANG.orang });
  const fWa = textInput('', { inputmode: 'tel', maxlength: 24 });
  const fCatatan = textInput('', { maxlength: PANJANG.catatan });
  const fDp = numInput('');
  const fCara = textInput('', { maxlength: 30, placeholder: 'tunai, transfer' });
  const harga = h('p', { class: 'total', 'aria-live': 'polite' });
  const bidangLama = field('Lama sewa', fLama);
  const lay = () => d.layanan.find((l) => l.id === fLay.value);
  const lama = () => (lay().jenis === 'sewa' ? Number(fLama.value) : lay().durasi);

  const segar = () => {
    const l = lay();
    bidangLama.hidden = l.jenis !== 'sewa';
    if (l.jenis === 'sewa') isiSelect(fLama, pilihanLama(l).map((m) => [m, tulisLama(m)]), nilaiKini(fLama, awal.durasi), 'Pilih lama sewa');
    isiSelect(fTempat, tempatUntuk(d, l).map((t) => [t, namaTempat(d, t)]), nilaiKini(fTempat, awal.tempat), `Pilih ${d.usaha.sebutan}`);
    const slot = hariSah(fHari.value) && fTempat.value && lama() ? tawaranPemilik(d, { hari: fHari.value, durasi: lama(), jeda: l.jeda, tempat: [fTempat.value] }) : [];
    isiSelect(fJam, slot.map((x) => [x.mulai, labelJam(x.mulai)]), nilaiKini(fJam, awal.mulai ?? ''), slot.length ? 'Pilih jam' : 'Tidak ada jam kosong');
    harga.textContent = fJam.value === '' ? '' : `Harga: ${rupiah(hargaLayanan(l, fHari.value, Number(fJam.value), lama()))}`;
  };
  for (const el of [fLay, fLama, fTempat, fHari, fJam]) el.addEventListener('change', segar);
  segar();

  formDialog('Tambah booking', [
    field('Layanan', fLay), bidangLama, field(d.usaha.sebutan, fTempat), field('Tanggal', fHari), field('Jam mulai', fJam), harga,
    field('Nama pelanggan', fNama), field('Nomor WhatsApp pelanggan (boleh kosong)', fWa), field('Catatan (boleh kosong)', fCatatan),
    field('DP diterima (boleh kosong)', fDp, 'Hanya dicatat. Aplikasi tidak menerima uang.'), field('Cara DP', fCara),
  ], 'Simpan', () => {
    if (fJam.value === '') throw new Error('Pilih jam yang masih kosong.');
    const dp = angkaRupiah(fDp, 'DP', 0);
    ubah((x) => {
      buatBooking(x, {
        layanan: fLay.value, tempat: fTempat.value, hari: fHari.value, mulai: Number(fJam.value), durasi: lama(),
        nama: fNama.value, wa: isiNomor(fWa), catatan: fCatatan.value, dp: dp ? { jumlah: dp, cara: fCara.value.trim() } : null,
      }, idBaru());
      pilihTanggal(fHari.value);
    });
    hooks.render();
    toast('Booking disimpan.');
  });
}

export const konfirmasiUntuk = (d, b) => teksKonfirmasi({
  usaha: d.usaha.nama, zona: d.usaha.zona, namaPelanggan: b.nama, namaLayanan: b.namaLayanan, namaTempat: namaTempat(d, b.tempat),
  sebutan: d.usaha.sebutan, hari: b.hari, mulai: b.mulai, durasi: b.durasi, harga: b.harga, dp: b.dp,
});

function formSelesai(b) {
  const d = app.store.data;
  const isian = isianSelesai(d, b);
  const awalPekerja = isian.pekerja;
  const orang = d.usaha.jenis === 'lapangan' ? [] : d.pekerja.filter((p) => p.aktif || p.id === awalPekerja || ketentuanBeku(b, p.id));
  const isiAwal = (n) => (n ? String(n) : '');
  const fHarga = numInput(String(isian.harga));
  const fDiskon = numInput(isiAwal(isian.diskon));
  const fTip = numInput(orang.length ? isiAwal(isian.tip) : '');
  const fProduk = numInput(isiAwal(isian.produk));
  const fOrang = select(orang.some((p) => p.id === awalPekerja) ? awalPekerja : '', [['', 'Tanpa komisi'], ...orang.map((p) => [p.id, p.nama])]);
  const fBaru = h('input', { type: 'checkbox' });
  const pilihBaru = h('label', { class: 'centang' }, fBaru, h('span', {}));
  const info = h('p', { class: 'note', 'aria-live': 'polite' });
  const segar = () => {
    const pid = fOrang.value;
    const beku = ketentuanBeku(b, pid);
    const kiniK = pid ? ketentuanKini(d, pid, b.layanan) : null;
    const beda = beku && kiniK && JSON.stringify([beku.jenis, beku.nilai, beku.persenProduk, beku.dasar]) !== JSON.stringify([kiniK.jenis, kiniK.nilai, kiniK.persenProduk, kiniK.dasar]);
    pilihBaru.hidden = !beda;
    if (beda) pilihBaru.lastChild.textContent = `Pakai komisi terbaru (${tulisKetentuan(kiniK, rupiah)}), bukan yang dibekukan (${tulisKetentuan(beku, rupiah)})`;
    else fBaru.checked = false;
    const k = !fBaru.checked && beku ? beku : kiniK;
    const [harga, diskon, produk] = [fHarga, fDiskon, fProduk].map((f) => (f.value.trim() === '' ? 0 : bacaRupiah(f.value)));
    if (!k) { info.textContent = 'Tidak ada komisi untuk pekerjaan ini.'; return; }
    if (harga === null || diskon === null || produk === null || diskon > harga) { info.textContent = 'Periksa angkanya.'; return; }
    const x = hitungKomisi({ harga, diskon, produk }, k);
    info.textContent = `Komisi jasa ${rupiah(x.jasa)}, produk ${rupiah(x.prod)} (${tulisKetentuan(k, rupiah)}). Persen dibulatkan ke bawah.`;
  };
  for (const el of [fHarga, fDiskon, fProduk, fOrang, fBaru]) el.addEventListener('input', segar);
  segar();
  formDialog('Selesai', [
    h('p', {}, `${b.nama}, ${b.namaLayanan}`),
    b.dulu ? hint('Terisi dari angka selesai yang terakhir. Ubah yang salah saja.') : null,
    field('Harga sebelum diskon', fHarga), field('Diskon (boleh kosong)', fDiskon),
    b.dp ? hint(`DP tercatat ${rupiah(b.dp.jumlah)}. Harga di atas adalah harga penuh, termasuk DP.`) : null,
    orang.length ? [field('Dikerjakan oleh', fOrang), pilihBaru, field('Tip untuk pekerja (boleh kosong)', fTip), field('Penjualan produk (boleh kosong)', fProduk), info]
      : [field('Penjualan produk (boleh kosong)', fProduk)],
    hint('Angka ini dibekukan. Kalau salah, pakai "Buka lagi".'),
  ], 'Tandai selesai', () => {
    const isi = {
      harga: angkaRupiah(fHarga, 'Harga'), diskon: angkaRupiah(fDiskon, 'Diskon', 0), tip: angkaRupiah(fTip, 'Tip', 0),
      produk: angkaRupiah(fProduk, 'Penjualan produk', 0), pekerja: orang.length ? fOrang.value : '', terbaru: fBaru.checked,
    };
    ubah((x) => selesaikan(x, b.id, isi, sekarang().menit));
    toast('Ditandai selesai.');
  });
}

function formPindah(b) {
  const d = app.store.data;
  const lay = d.layanan.find((l) => l.id === b.layanan);
  const tempat = lay ? tempatUntuk(d, lay) : tempatAktif(d).map((t) => t.id);
  const fTempat = select('', []);
  isiSelect(fTempat, tempat.map((t) => [t, namaTempat(d, t)]), b.tempat, `Pilih ${d.usaha.sebutan}`);
  const fHari = h('input', { type: 'date', value: b.hari });
  const fJam = select('', []);
  const fHarga = h('input', { type: 'checkbox' });
  const ganti = h('label', { class: 'centang' }, fHarga, h('span', {}));
  const segar = () => {
    const jam = hariSah(fHari.value) ? jamPindah(d, b, { tempat: fTempat.value, hari: fHari.value }) : [];
    const semula = fTempat.value === b.tempat && fHari.value === b.hari;
    isiSelect(fJam, jam.map((m) => [m, labelJam(m) + (semula && m === b.mulai ? ', jam sekarang' : '')]), nilaiKini(fJam, b.mulai), jam.length ? 'Pilih jam' : 'Tidak ada jam kosong');
    const h2 = lay && b.jenis === 'sewa' && fJam.value !== '' ? hargaLayanan(lay, fHari.value, Number(fJam.value), b.durasi) : b.harga;
    ganti.hidden = h2 === b.harga;
    if (ganti.hidden) fHarga.checked = false;
    ganti.lastChild.textContent = `Pakai tarif jam baru ${rupiah(h2)} (sekarang tercatat ${rupiah(b.harga)})`;
  };
  for (const el of [fTempat, fHari, fJam]) el.addEventListener('change', segar);
  segar();
  formDialog('Pindah jam', [h('p', {}, `${b.nama}, ${b.namaLayanan}, ${tulisLama(b.durasi)}`), field(d.usaha.sebutan, fTempat), field('Tanggal', fHari), field('Jam mulai', fJam), ganti], 'Pindahkan', () => {
    if (fJam.value === '') throw new Error('Pilih jam yang masih kosong.');
    ubah((x) => pindah(x, b.id, { tempat: fTempat.value, hari: fHari.value, mulai: Number(fJam.value), hargaBaru: fHarga.checked }));
    pilihTanggal(fHari.value);
    hooks.render();
    toast('Jam dipindah.');
  });
}

function batalkan(b, status, judul) {
  formDialog(judul, [
    h('p', {}, `${b.nama}, ${tulisJadwal(b.hari, b.mulai, b.durasi)}. Jamnya jadi kosong, catatannya tetap ada.`),
    b.dp ? h('p', { class: 'note' }, `DP tercatat ${rupiah(b.dp.jumlah)}${b.dp.cara ? ` (${b.dp.cara})` : ''}. Aplikasi tidak memutuskan DP hangus atau dikembalikan.`) : null,
  ], judul, () => { ubah((x) => ubahStatus(x, b.id, status, hariIni())); toast('Status diubah.'); });
}

function formDp(b) {
  const fDp = numInput(b.dp ? String(b.dp.jumlah) : '');
  const fCara = textInput(b.dp?.cara || '', { maxlength: 30 });
  formDialog('Catat DP', [field('Jumlah DP (kosongkan untuk menghapus catatan)', fDp), field('Cara', fCara), hint('Hanya catatan. Aplikasi tidak menerima uang.')], 'Simpan', () => {
    const n = angkaRupiah(fDp, 'DP', 0);
    ubah((x) => { x.booking.find((y) => y.id === b.id).dp = n ? { jumlah: n, cara: fCara.value.trim() } : null; });
    toast('DP dicatat.');
  });
}

export function detail(b) {
  const d = app.store.data;
  const dlg = document.getElementById('dlg');
  const lanjut = (fn) => () => { dlg.close(); fn(); };
  const tombol = [];
  if (b.status === 'jadwal') {
    tombol.push(button('Selesai', lanjut(() => formSelesai(b)), 'btn--primary'), button('Pindah jam', lanjut(() => formPindah(b))),
      button('Batalkan', lanjut(() => batalkan(b, 'batal', 'Batalkan booking'))), button('Tidak datang', lanjut(() => batalkan(b, 'absen', 'Tandai tidak datang'))),
      button('Catat DP', lanjut(() => formDp(b))));
  } else if (b.status === 'selesai') {
    tombol.push(button('Buka lagi', lanjut(() => {
      const fAlasan = textInput('', { maxlength: PANJANG.alasan });
      formDialog('Buka lagi', [h('p', {}, 'Angka selesai dikeluarkan dari slip. Perbaiki yang salah, lalu tandai selesai lagi. Angka lama dicatat di jejak.'), field('Alasan', fAlasan)], 'Buka lagi', () => {
        ubah((x) => bukaLagi(x, b.id, fAlasan.value, sekarang().menit));
        toast('Dibuka lagi.');
      });
    }), 'btn--primary'));
  } else {
    tombol.push(button('Jadwalkan lagi', lanjut(() => aksi(() => { ubah((x) => ubahStatus(x, b.id, 'jadwal', hariIni())); toast('Dijadwalkan lagi.'); })), 'btn--primary'));
  }
  const teks = konfirmasiUntuk(d, b);
  const a = b.akhir;
  formDialog(b.nama, [
    h('p', { class: 'jadwal-besar' }, tulisJadwal(b.hari, b.mulai, b.durasi)),
    h('p', {}, `${b.namaLayanan}, ${namaTempat(d, b.tempat)}, ${rupiah(b.harga)}. Status: ${STATUS[b.status]}.`),
    diLuarJam(d, b) ? h('p', { class: 'problems-box' }, 'Booking ini sekarang di luar jam buka, hari libur, atau tempatnya nonaktif. Lama dan harganya tidak berubah.') : null,
    b.wa ? h('p', {}, `WhatsApp: +${b.wa}`) : null,
    b.catatan ? h('p', {}, `Catatan: ${b.catatan}`) : null,
    b.dp ? h('p', {}, `DP tercatat: ${rupiah(b.dp.jumlah)}${b.dp.cara ? ` (${b.dp.cara})` : ''}`) : null,
    a ? h('p', {}, `Selesai: harga ${rupiah(a.harga)}, diskon ${rupiah(a.diskon)}, tip ${rupiah(a.tip)}, produk ${rupiah(a.produk)}${a.k ? `, komisi ${a.pekerjaNama} ${rupiah(a.jasa + a.prod)}` : ''}.`) : null,
    b.jejak.length ? h('div', { class: 'note' }, h('strong', {}, 'Jejak dibuka lagi'), h('ul', {}, b.jejak.map((j) => h('li', {}, `${tulisHari(geserHari('1970-01-01', Math.floor(j.kapan / 1440)))} ${tulisJam(j.kapan)}: ${j.alasan}. Sebelumnya ${j.lama}.`)))) : null,
    actions(tombol),
    b.status === 'jadwal' ? actions(tombolWa(b.wa, teks, 'Kirim konfirmasi'), button('Salin konfirmasi', () => { dlg.close(); salin(teks); })) : null,
  ], null);
}

function formTutup(hari) {
  const d = app.store.data;
  const fTempat = select('', [['', `Semua ${d.usaha.sebutan}`], ...tempatAktif(d).map((t) => [t.id, t.nama])]);
  const fHari = h('input', { type: 'date', value: hari });
  const fDari = h('input', { type: 'time', step: 300 });
  const fSampai = h('input', { type: 'time', step: 300 });
  const fCat = textInput('', { maxlength: PANJANG.catatan, placeholder: 'istirahat' });
  const info = h('p', { class: 'note', 'aria-live': 'polite', hidden: true });
  // Jam sesudah tengah malam dari hari buka ini disimpan sebagai lanjutan hari itu. Tanggal kalendernya selalu ditampilkan.
  const rentang = () => {
    const a = bacaJam(fDari.value);
    let z = bacaJam(fSampai.value);
    if (a === null || z === null || !hariSah(fHari.value)) return null;
    if (z <= a) z += 1440;
    return rentangTutup(d.jam, d.libur, fHari.value, a, z);
  };
  const segar = () => {
    const r = rentang();
    info.hidden = !r;
    info.textContent = r ? `Yang ditutup: ${tulisJadwal(fHari.value, r.mulai, r.sampai - r.mulai)}.${r.sampai - r.mulai === 1440 ? ' Untuk libur sehari penuh sampai dini harinya, pakai Hari libur di menu Atur.' : ''}` : '';
  };
  for (const el of [fHari, fDari, fSampai]) el.addEventListener('input', segar);
  formDialog('Tutup jam', [field(d.usaha.sebutan, fTempat), field('Tanggal', fHari), field('Dari jam', fDari), field('Sampai jam', fSampai, 'Kalau lebih kecil dari jam mulai, dianggap lewat tengah malam.'), info, field('Keterangan', fCat)], 'Tutup jam ini', () => {
    const r = rentang();
    if (!r) throw new Error('Isi tanggal dan kedua jam.');
    if (r.mulai % 5 || r.sampai % 5) throw new Error('Pakai kelipatan 5 menit.');
    ubah((x) => tambahTutup(x, { tempat: fTempat.value, hari: fHari.value, mulai: r.mulai, sampai: r.sampai, catatan: fCat.value }, idBaru()));
    toast('Jam ditutup.');
  });
}

const karcis = (d, b) => h('li', {}, h('button', { type: 'button', class: `karcis karcis--tombol karcis--${b.status}`, onclick: () => detail(b) },
  h('span', { class: 'karcis__jam' }, tulisJam(b.mulai), h('small', {}, tulisJam(b.mulai + b.durasi))),
  h('span', { class: 'karcis__isi' }, h('strong', {}, b.nama), h('span', {}, b.namaLayanan),
    h('span', { class: 'karcis__status' }, STATUS[b.status] + (b.mulai >= 1440 ? ', dini hari' : '') + (b.dp ? ', ada DP' : '') + (diLuarJam(d, b) ? ', DI LUAR JAM BUKA' : '')))));

export function viewBuku() {
  const d = app.store.data;
  const hari = tanggalAktif();
  const geser = (h2) => { if (hariSah(h2)) { pilihTanggal(h2); hooks.render(); } };
  const fHari = h('input', { type: 'date', id: 'tgl', value: hari, 'aria-label': 'Tanggal', onchange: (e) => geser(e.target.value) });
  const diHari = d.booking.filter((b) => b.hari === hari).sort((a, b) => a.mulai - b.mulai);
  const tutup = d.tutup.filter((x) => x.hari === hari);
  const tampil = d.tempat.filter((t) => t.aktif || diHari.some((b) => b.tempat === t.id));
  const luar = d.booking.filter((b) => b.hari >= hariIni() && diLuarJam(d, b));
  const siap = tampil.length && d.layanan.length;
  return [
    pageHead('Buku', h('p', { class: 'sub' }, d.usaha.nama)),
    h('div', { class: 'tglbar' },
      button('‹', () => geser(geserHari(hari, -1)), '', { id: 'mundur', 'aria-label': 'Hari sebelumnya' }), fHari,
      button('›', () => geser(geserHari(hari, 1)), '', { id: 'maju', 'aria-label': 'Hari berikutnya' })),
    h('p', { class: 'hari-judul' }, tulisHari(hari) + (hari === hariIni() ? ' (hari ini)' : ''), d.libur.includes(hari) ? ' · LIBUR' : ''),
    siap ? actions(button('Tambah booking', () => formBooking({ hari }), 'btn--primary'), button('Tutup jam', () => formTutup(hari)), hari !== hariIni() ? button('Ke hari ini', () => geser(hariIni())) : null)
      : h('div', { class: 'note' }, h('p', {}, `Belum lengkap: tambahkan ${d.usaha.sebutan} dan layanan supaya bisa menerima booking.`), link('Buka menu Atur', '#/atur', 'btn--primary')),
    luar.length ? h('div', { class: 'problems-box' }, h('h2', {}, `${luar.length} booking di luar jam buka`), h('ul', { class: 'daftar' }, luar.slice(0, 20).map((b) => h('li', {}, button(`${tulisHari(b.hari)} ${tulisJam(b.mulai)} ${b.nama}`, () => detail(b)))))) : null,
    tampil.map((t) => {
      const isi = [
        ...diHari.filter((b) => b.tempat === t.id).map((b) => [b.mulai, karcis(d, b)]),
        ...tutup.filter((x) => !x.tempat || x.tempat === t.id).map((x) => [x.mulai, h('li', { class: 'karcis karcis--tutup' },
          h('span', { class: 'karcis__jam' }, tulisJam(x.mulai), h('small', {}, tulisJam(x.sampai))),
          h('span', { class: 'karcis__isi' }, h('strong', {}, x.mulai >= 1440 ? 'Ditutup, dini hari' : 'Ditutup'), h('span', {}, x.catatan || (x.tempat ? '' : 'semua tempat'))),
          button('Buka', () => aksi(() => { ubah((y) => { y.tutup = y.tutup.filter((z) => z.id !== x.id); }); toast('Jam dibuka.'); }), 'btn--small', { 'aria-label': `Buka lagi jam ${tulisJam(x.mulai)}` }))]),
      ].sort((a, b) => a[0] - b[0]);
      return section(t.nama, isi.length ? h('ol', { class: 'daftar' }, isi.map((x) => x[1])) : hint('Belum ada booking.'));
    }),
  ];
}
