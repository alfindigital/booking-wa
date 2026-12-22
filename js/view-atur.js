// Pengaturan: usaha, jam buka, libur, tempat, layanan dan tarif, pekerja dan komisi.
import { h, button, link, hint, actions, pageHead, section, field, textInput, numInput, select, toast, formDialog, fold } from './ui.js';
import { app, aksi, ubah, hariIni, idPendek } from './ctx.js';
import { rupiah, nomorWa, bacaUtuh } from './uang.js';
import { rapikan } from './teks.js';
import { HARI, bacaJam, isiJam, tulisJam, tulisHari, tulisLama, namaZona, zonaHp, hariSah } from './waktu.js';
import { PANJANG, BATAS } from './skema.js';

const URUT_HARI = [1, 2, 3, 4, 5, 6, 0];
const SEBUTAN = { jasa: 'Teknisi', salon: 'Kapster', lapangan: 'Lapangan' };
const wajib = (input, label, max) => rapikan(input.value, max) || (() => { throw new Error(`${label} harus diisi.`); })();
const angka = (input, label, lo, hi) => {
  const n = bacaUtuh(input.value, lo, hi);
  if (n === null) throw new Error(`${label}: isi angka ${lo} sampai ${hi}.`);
  return n;
};
const kelipatan5 = (n, label) => { if (n % 5) throw new Error(`${label} harus kelipatan 5 menit.`); return n; };
const uang = (input, label) => {
  const s = input.value.trim().replace(/^rp\.?\s*/i, '').replace(/\./g, '');
  const n = bacaUtuh(s, 0, 999999999);
  if (n === null) throw new Error(`${label}: isi rupiah, mis. 50000.`);
  return n;
};
const centang = (label, checked) => {
  const el = h('input', { type: 'checkbox', checked });
  return [el, h('label', { class: 'centang' }, el, h('span', {}, label))];
};

export function formUsaha(jenisBaru, sesudah) {
  const u = app.store.data.usaha;
  const jenis = u?.jenis || jenisBaru;
  const fJenis = select(jenis, [['jasa', 'Jasa'], ['salon', 'Salon atau barbershop'], ['lapangan', 'Lapangan']]);
  const fNama = textInput(u?.nama, { maxlength: PANJANG.usaha });
  const fWa = textInput(u ? `+${u.wa}` : '', { inputmode: 'tel', maxlength: 24, placeholder: '0812-0000-0001' });
  const zona = u?.zona ?? zonaHp();
  const daftarZona = [[420, 'WIB'], [480, 'WITA'], [540, 'WIT']];
  for (const z of [zona, zonaHp()]) if (!daftarZona.some(([v]) => v === z)) daftarZona.push([z, namaZona(z)]);
  const fZona = select(zona, daftarZona);
  const fSebut = textInput(u?.sebutan || SEBUTAN[jenis], { maxlength: PANJANG.sebutan });
  const fKel = select(u?.kelipatan || (jenis === 'lapangan' ? 60 : 30), [[15, '15 menit'], [30, '30 menit'], [60, '60 menit']]);
  const fJeda = numInput(u?.jedaPesan ?? 60);
  const fDasar = select(u?.dasarKomisi || 'sesudah', [['sesudah', 'Harga sesudah diskon'], ['sebelum', 'Harga sebelum diskon']]);
  formDialog(u ? 'Usaha' : 'Usaha baru', [
    u ? field('Jenis usaha', fJenis) : null, field('Nama usaha', fNama), field('Nomor WhatsApp usaha', fWa, 'Nomor luar negeri awali dengan +.'),
    field('Zona waktu tempat usaha', fZona), field('Sebutan untuk tempat', fSebut, 'Mis. Kursi, Kapster, Teknisi, Lapangan.'),
    field('Jarak antar jam yang ditawarkan', fKel), field('Booking paling cepat berapa menit dari sekarang', fJeda),
    jenis === 'lapangan' ? null : field('Komisi persen dihitung dari', fDasar),
  ], 'Simpan', () => {
    const wa = nomorWa(fWa.value);
    if (!wa) throw new Error('Nomor WhatsApp belum benar. Contoh: 0812-0000-0001.');
    const j = u ? fJenis.value : jenis;
    const isi = {
      jenis: j, nama: wajib(fNama, 'Nama usaha', PANJANG.usaha), wa, zona: Number(fZona.value), sebutan: wajib(fSebut, 'Sebutan', PANJANG.sebutan),
      kelipatan: Number(fKel.value), jedaPesan: kelipatan5(angka(fJeda, 'Jeda pemesanan', 0, 10080), 'Jeda pemesanan'), dasarKomisi: fDasar.value,
    };
    if ((j === 'lapangan') !== (jenis === 'lapangan') && app.store.data.layanan.length) throw new Error('Hapus dulu semua layanan sebelum ganti dari atau ke Lapangan.');
    ubah((d) => { d.usaha = isi; });
    sesudah?.();
  });
}

function formJam() {
  const d = app.store.data;
  const baris = d.jam.map((r) => {
    const [buka, f1] = centang('Buka', r.length > 0);
    const jam = [0, 1].flatMap((i) => [0, 1].map((k) => h('input', { type: 'time', step: 300, value: r[i] ? isiJam(r[i][k]) : i === 0 ? ['09:00', '21:00'][k] : '' })));
    return { buka, f1, jam };
  });
  const [salinSenin, fSalin] = centang('Samakan semua hari dengan Senin', false);
  formDialog('Jam buka', [
    hint('Jam tutup yang lebih kecil dari jam buka berarti lewat tengah malam, jam yang sama berarti 24 jam. Isi rentang kedua kalau ada istirahat.'),
    fSalin,
    URUT_HARI.map((i) => h('fieldset', {}, h('legend', {}, HARI[i]), baris[i].f1,
      h('div', { class: 'jam4' }, ...baris[i].jam.map((el, n) => field(['Buka', 'Tutup', 'Buka lagi', 'Tutup lagi'][n], el))))),
  ], 'Simpan', () => {
    const baca = (b, hari) => {
      if (!b.buka.checked) return [];
      const out = [];
      for (const i of [0, 2]) {
        const [x, y] = [b.jam[i].value, b.jam[i + 1].value];
        if (!x && !y && i) continue;
        const a = bacaJam(x);
        let z = bacaJam(y);
        if (a === null || z === null) throw new Error(`${hari}: isi jam buka dan tutup.`);
        kelipatan5(a, hari); kelipatan5(z, hari);
        if (z <= a) z += 1440;
        if (out.length && a <= out[0][1]) throw new Error(`${hari}: rentang kedua harus mulai sesudah rentang pertama tutup.`);
        out.push([a, z]);
      }
      return out;
    };
    const senin = baca(baris[1], HARI[1]);
    const jam = baris.map((b, i) => (salinSenin.checked ? structuredClone(senin) : baca(b, HARI[i])));
    ubah((x) => { x.jam = jam; });
    toast('Jam buka disimpan.');
  });
}

function formTempat(t) {
  const d = app.store.data;
  const fNama = textInput(t?.nama, { maxlength: PANJANG.tempat });
  const fOrang = select(t?.pekerja || '', [['', 'Tidak ada'], ...d.pekerja.map((p) => [p.id, p.nama])]);
  const [aktif, fAktif] = centang('Aktif (menerima booking)', t ? t.aktif : true);
  formDialog(t ? `Ubah ${d.usaha.sebutan}` : `Tambah ${d.usaha.sebutan}`, [
    field(`Nama ${d.usaha.sebutan}`, fNama),
    d.usaha.jenis === 'lapangan' || !d.pekerja.length ? null : field('Pekerja yang biasa di sini', fOrang, 'Dipakai untuk komisi.'),
    t ? fAktif : null,
  ], 'Simpan', () => {
    const isi = { id: t?.id || idPendek(), nama: wajib(fNama, 'Nama', PANJANG.tempat), aktif: aktif.checked, pekerja: fOrang.value };
    ubah((x) => {
      const i = x.tempat.findIndex((y) => y.id === isi.id);
      if (i >= 0) x.tempat[i] = isi;
      else if (x.tempat.length >= BATAS.tempat) throw new Error(`Paling banyak ${BATAS.tempat}. Ubah nama yang nonaktif untuk dipakai lagi.`);
      else x.tempat.push(isi);
    });
    toast('Disimpan.');
  });
}

function formTarif(tarif) {
  const baris = h('div', {});
  const rows = [];
  const tambah = (r) => {
    if (rows.length >= BATAS.tarif) return;
    const hari = URUT_HARI.map((i) => [i, ...centang(HARI[i].slice(0, 3), r ? r.hari.includes(i) : true)]);
    const dari = h('input', { type: 'time', step: 300, value: r ? isiJam(r.dari) : '18:00' });
    const sampai = h('input', { type: 'time', step: 300, value: r ? isiJam(r.sampai) : '00:00' });
    const harga = numInput(r ? String(r.harga) : '');
    const row = { hari, dari, sampai, harga };
    const el = h('fieldset', {}, h('legend', {}, 'Tarif khusus'), h('div', { class: 'hari7' }, hari.map((x) => x[2])),
      h('div', { class: 'dua' }, field('Dari jam', dari), field('Sampai jam', sampai)), field('Harga per jam', harga),
      button('Buang tarif ini', () => { rows.splice(rows.indexOf(row), 1); el.remove(); }, 'btn--small'));
    rows.push(row);
    baris.append(el);
  };
  tarif.forEach(tambah);
  return {
    el: h('div', {}, baris, actions(button('Tambah tarif khusus', () => tambah())), hint('Aturan paling atas yang cocok dipakai. Hari mengikuti hari buka, jadi Jumat jam 01.00 dini hari masih dihitung Jumat. Jam sama berarti 24 jam.')),
    baca: () => rows.map((r) => {
      const hari = r.hari.filter((x) => x[1].checked).map((x) => x[0]);
      if (!hari.length) throw new Error('Tarif khusus: centang minimal satu hari.');
      const a = bacaJam(r.dari.value);
      let z = bacaJam(r.sampai.value);
      if (a === null || z === null) throw new Error('Tarif khusus: isi kedua jam.');
      kelipatan5(a, 'Jam tarif'); kelipatan5(z, 'Jam tarif');
      if (z <= a) z += 1440;
      return { hari, dari: a, sampai: z, harga: uang(r.harga, 'Harga tarif') };
    }),
  };
}

function formLayanan(l) {
  const d = app.store.data;
  const sewa = d.usaha.jenis === 'lapangan';
  const fNama = textInput(l?.nama, { maxlength: PANJANG.layanan });
  const fHarga = numInput(l ? String(l.harga) : '');
  const fLama = numInput(l?.durasi ?? '');
  const fJeda = numInput(l?.jeda ?? 0);
  const fStep = select(l?.step || 60, [[30, '30 menit'], [60, '60 menit']]);
  const fMin = numInput(l?.min ?? 60);
  const fMax = numInput(l?.max ?? 180);
  const tarif = sewa ? formTarif(l?.tarif || []) : null;
  const pilih = d.tempat.filter((t) => t.aktif).map((t) => [t.id, ...centang(t.nama, !l || !l.tempat.length || l.tempat.includes(t.id))]);
  formDialog(l ? 'Ubah layanan' : 'Tambah layanan', [
    field(sewa ? 'Nama sewa' : 'Nama layanan', fNama), field(sewa ? 'Harga per jam' : 'Harga', fHarga),
    sewa ? [field('Kelipatan lama sewa', fStep), field('Lama minimal (menit)', fMin), field('Lama maksimal (menit)', fMax)] : field('Lama (menit)', fLama),
    field('Jeda sesudahnya (menit)', fJeda, 'Waktu bersih-bersih sebelum booking berikutnya.'),
    pilih.length ? h('fieldset', {}, h('legend', {}, `${d.usaha.sebutan} yang bisa mengerjakan`), pilih.map((x) => x[2])) : hint(`Belum ada ${d.usaha.sebutan}. Tambahkan juga.`),
    tarif?.el,
    l ? hint('Booking yang sudah ada tidak berubah lama dan harganya.') : null,
  ], 'Simpan', () => {
    const terpilih = pilih.filter((x) => x[1].checked).map((x) => x[0]);
    if (pilih.length && !terpilih.length) throw new Error('Pilih minimal satu yang bisa mengerjakan.');
    const isi = {
      id: l?.id || idPendek(), nama: wajib(fNama, 'Nama', PANJANG.layanan), jenis: sewa ? 'sewa' : 'layanan', harga: uang(fHarga, 'Harga'),
      jeda: kelipatan5(angka(fJeda, 'Jeda', 0, 240), 'Jeda'), tempat: terpilih.length === pilih.length ? [] : terpilih,
    };
    if (sewa) Object.assign(isi, { step: Number(fStep.value), min: angka(fMin, 'Lama minimal', 30, 1440), max: angka(fMax, 'Lama maksimal', 30, 1440), tarif: tarif.baca() });
    else isi.durasi = kelipatan5(angka(fLama, 'Lama', 5, 1440), 'Lama');
    ubah((x) => {
      const i = x.layanan.findIndex((y) => y.id === isi.id);
      if (i >= 0) x.layanan[i] = isi;
      else if (x.layanan.length >= BATAS.layanan) throw new Error(`Paling banyak ${BATAS.layanan} layanan.`);
      else x.layanan.push(isi);
    });
    toast('Layanan disimpan.');
  });
}

function formPekerja(p) {
  const d = app.store.data;
  const fNama = textInput(p?.nama, { maxlength: PANJANG.tempat });
  const jenisKomisi = [['persen', 'Persen'], ['rupiah', 'Rupiah per pekerjaan']];
  const fJenis = select(p?.bawaan.jenis || 'persen', jenisKomisi);
  const fNilai = numInput(p ? String(p.bawaan.nilai) : '');
  const fProduk = numInput(p ? String(p.persenProduk) : '0');
  const [aktif, fAktif] = centang('Masih bekerja', p ? p.aktif : true);
  const khusus = d.layanan.map((l) => {
    const k = p?.khusus[l.id];
    const jenis = select(k?.jenis || '', [['', 'Ikut komisi umum'], ...jenisKomisi]);
    const nilai = numInput(k ? String(k.nilai) : '');
    return { id: l.id, jenis, nilai, el: h('fieldset', {}, h('legend', {}, l.nama), field('Jenis', jenis), field('Nilai', nilai)) };
  });
  const komisi = (jenis, nilai, label) => (jenis === 'persen' ? { jenis, nilai: angka(nilai, label, 0, 100) } : { jenis, nilai: uang(nilai, label) });
  formDialog(p ? 'Ubah pekerja' : 'Tambah pekerja', [
    field('Nama', fNama), field('Komisi umum', fJenis), field('Nilai komisi umum', fNilai, 'Persen 0 sampai 100, atau rupiah.'), field('Komisi penjualan produk (persen)', fProduk),
    khusus.length ? h('details', { class: 'fold' }, h('summary', {}, 'Komisi beda per layanan'), khusus.map((x) => x.el)) : null,
    p ? fAktif : null,
    hint('Pekerjaan yang sudah selesai tidak berubah. Booking yang sudah ada memakai komisi saat dibuat, kecuali kamu pilih yang terbaru waktu menandai selesai.'),
  ], 'Simpan', () => {
    const isi = {
      id: p?.id || idPendek(), nama: wajib(fNama, 'Nama', PANJANG.tempat), aktif: aktif.checked, bawaan: komisi(fJenis.value, fNilai, 'Komisi'),
      persenProduk: angka(fProduk, 'Komisi produk', 0, 100),
      khusus: Object.fromEntries(khusus.filter((x) => x.jenis.value).map((x) => [x.id, komisi(x.jenis.value, x.nilai, 'Komisi per layanan')])),
    };
    ubah((x) => {
      const i = x.pekerja.findIndex((y) => y.id === isi.id);
      if (i >= 0) x.pekerja[i] = isi;
      else if (x.pekerja.length >= BATAS.pekerja) throw new Error(`Paling banyak ${BATAS.pekerja} pekerja.`);
      else {
        x.pekerja.push(isi);
        // Tempat bernama sama langsung disambungkan.
        for (const t of x.tempat) if (!t.pekerja && t.nama.toLocaleLowerCase('id') === isi.nama.toLocaleLowerCase('id')) t.pekerja = isi.id;
      }
    });
    toast('Pekerja disimpan.');
  });
}

const baris = (judul, ket, ubahIni, ...extra) => h('li', { class: 'baris' }, h('span', {}, h('strong', {}, judul), h('br'), h('span', { class: 'hint' }, ket)), h('span', { class: 'actions' }, button('Ubah', ubahIni, 'btn--small', { 'aria-label': `Ubah ${judul}` }), ...extra));

export function viewAtur() {
  const d = app.store.data;
  const u = d.usaha;
  const kini = hariIni();
  const fLibur = h('input', { type: 'date', min: kini });
  const tulisRentang = (r) => (r.length ? r.map(([a, b]) => `${tulisJam(a)} sampai ${tulisJam(b)}`).join(', ') : 'Tutup');
  const liburDepan = d.libur.filter((x) => x >= kini).sort();
  return [
    pageHead('Atur'),
    section('Usaha', h('ul', { class: 'daftar' }, baris(u.nama, `+${u.wa}, ${namaZona(u.zona)}`, () => formUsaha(u.jenis)))),
    section(u.sebutan,
      d.tempat.length ? h('ul', { class: 'daftar' }, d.tempat.map((t) => baris(t.nama, t.aktif ? (d.pekerja.find((p) => p.id === t.pekerja)?.nama ?? 'Aktif') : 'Nonaktif', () => formTempat(t)))) : hint(`Belum ada. Tambahkan minimal satu ${u.sebutan}.`),
      actions(button(`Tambah ${u.sebutan}`, () => formTempat(), d.tempat.length ? '' : 'btn--primary', { id: 'tambah-tempat' }))),
    section('Layanan',
      d.layanan.length ? h('ul', { class: 'daftar' }, d.layanan.map((l) => baris(l.nama, l.jenis === 'sewa' ? `${rupiah(l.harga)} per jam, ${tulisLama(l.min)} sampai ${tulisLama(l.max)}${l.tarif.length ? `, ${l.tarif.length} tarif khusus` : ''}` : `${rupiah(l.harga)}, ${tulisLama(l.durasi)}${l.jeda ? `, jeda ${l.jeda} menit` : ''}`, () => formLayanan(l),
        button('Hapus', () => formDialog('Hapus layanan?', h('p', {}, `${l.nama} tidak ditawarkan lagi. Booking yang sudah ada tetap.`), 'Hapus', () => ubah((x) => { x.layanan = x.layanan.filter((y) => y.id !== l.id); }), 'btn--danger'), 'btn--small', { 'aria-label': `Hapus ${l.nama}` })))) : hint('Belum ada layanan.'),
      actions(button('Tambah layanan', () => formLayanan(), d.layanan.length ? '' : 'btn--primary', { id: 'tambah-layanan' }))),
    u.jenis === 'lapangan' ? null : section('Pekerja dan komisi',
      d.pekerja.length ? h('ul', { class: 'daftar' }, d.pekerja.map((p) => baris(p.nama, `${p.bawaan.jenis === 'persen' ? `${p.bawaan.nilai}%` : rupiah(p.bawaan.nilai)}, produk ${p.persenProduk}%${p.aktif ? '' : ', nonaktif'}`, () => formPekerja(p)))) : hint('Boleh dilewati kalau tidak ada komisi.'),
      actions(button('Tambah pekerja', () => formPekerja(), '', { id: 'tambah-pekerja' }))),
    section('Jam buka',
      fold('jam', 'Lihat jam buka', false, h('dl', { class: 'jumlah' }, URUT_HARI.map((i) => h('div', {}, h('dt', {}, HARI[i]), h('dd', {}, tulisRentang(d.jam[i])))))),
      actions(button('Ubah jam buka', formJam, '', { id: 'ubah-jam' }))),
    section('Hari libur',
      liburDepan.length ? h('ul', { class: 'daftar' }, liburDepan.map((x) => h('li', { class: 'baris' }, h('span', {}, tulisHari(x)), button('Buang', () => aksi(() => ubah((y) => { y.libur = y.libur.filter((z) => z !== x); })), 'btn--small', { 'aria-label': `Buang libur ${tulisHari(x)}` })))) : hint('Belum ada.'),
      field('Tanggal libur', fLibur),
      actions(button('Tambah libur', () => aksi(() => {
        const x = fLibur.value;
        if (!hariSah(x) || x < kini) throw new Error('Pilih tanggal hari ini atau sesudahnya.');
        ubah((y) => { if (!y.libur.includes(x)) y.libur.push(x); });
        toast('Libur ditambahkan.');
      })))),
    section('Lainnya', actions(
      link('Kursi kosong', '#/kosong'), u.jenis === 'salon' ? link('Kartu potongan rambut', '#/kartu') : null, link('Data dan cadangan', '#/data'))),
  ];
}
