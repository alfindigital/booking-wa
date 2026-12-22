// Slip komisi per pekerja untuk rentang tanggal.
import { h, button, hint, actions, pageHead, section, field, table, download, salin, printSheet, link } from './ui.js';
import { app, hariIni, hooks } from './ctx.js';
import { slip } from './komisi.js';
import { rupiah } from './uang.js';
import { csv, namaBerkas } from './teks.js';
import { geserHari, hariSah, tulisHari, tulisHariPendek, tulisJam } from './waktu.js';

let rentang = null;

export function teksSlip(usaha, nama, dari, sampai, s) {
  return [
    `SLIP KOMISI ${usaha}`, `${nama}, ${tulisHari(dari)} sampai ${tulisHari(sampai)}`, '',
    ...s.baris.map((b) => `${tulisHariPendek(b.hari)} ${tulisJam(b.mulai)} ${b.namaLayanan}: harga ${rupiah(b.akhir.harga)}${b.akhir.diskon ? ` diskon ${rupiah(b.akhir.diskon)}` : ''}, komisi ${rupiah(b.akhir.jasa)}${b.akhir.tip ? `, tip ${rupiah(b.akhir.tip)}` : ''}${b.akhir.produk ? `, produk ${rupiah(b.akhir.produk)} komisi ${rupiah(b.akhir.prod)}` : ''}`),
    '', `Komisi jasa: ${rupiah(s.total.jasa)}`, `Komisi produk: ${rupiah(s.total.prod)}`, `Tip: ${rupiah(s.total.tip)}`, `TOTAL: ${rupiah(s.total.semua)}`,
    '', 'Komisi persen dibulatkan ke bawah per pekerjaan. Ini catatan komisi, bukan slip gaji resmi.',
  ].join('\n');
}

export function viewKomisi() {
  const d = app.store.data;
  const kini = hariIni();
  const { dari, sampai } = rentang || { dari: geserHari(kini, -6), sampai: kini };
  const fDari = h('input', { type: 'date', id: 'dari', value: dari });
  const fSampai = h('input', { type: 'date', id: 'sampai', value: sampai });
  for (const f of [fDari, fSampai]) {
    f.addEventListener('change', () => {
      if (hariSah(fDari.value) && hariSah(fSampai.value)) { rentang = { dari: fDari.value, sampai: fSampai.value }; hooks.render(); }
    });
  }
  const semua = d.pekerja.map((p) => ({ p, s: slip(d.booking, p.id, dari, sampai) })).filter((x) => x.p.aktif || x.s.baris.length);
  const unduhCsv = () => download(namaBerkas('komisi', sampai, 'csv'), csv([
    ['Pekerja', 'Tanggal', 'Jam', 'Layanan', 'Harga', 'Diskon', 'Komisi jasa', 'Tip', 'Penjualan produk', 'Komisi produk', 'Total'],
    ...semua.flatMap(({ p, s }) => s.baris.map((b) => [p.nama, b.hari, tulisJam(b.mulai), b.namaLayanan, b.akhir.harga, b.akhir.diskon, b.akhir.jasa, b.akhir.tip, b.akhir.produk, b.akhir.prod, b.akhir.jasa + b.akhir.tip + b.akhir.prod])),
  ]), 'text/csv;charset=utf-8');
  return [
    pageHead('Komisi'),
    h('div', { class: 'dua' }, field('Dari', fDari), field('Sampai', fSampai)),
    !d.pekerja.length ? h('div', { class: 'note' }, h('p', {}, 'Belum ada pekerja. Tambahkan di menu Atur.'), link('Buka menu Atur', '#/atur', 'btn--primary')) : null,
    dari > sampai ? h('p', { class: 'problems-box' }, 'Tanggal "Dari" sesudah "Sampai".') : null,
    semua.map(({ p, s }) => section(p.nama,
      s.baris.length ? [
        table(`Rincian ${p.nama}`, ['Pekerjaan', 'Komisi', 'Tip', 'Produk'], s.baris.map((b) => [
          h('span', {}, `${tulisHariPendek(b.hari)} ${tulisJam(b.mulai)}`, h('br'), `${b.namaLayanan} ${rupiah(b.akhir.harga - b.akhir.diskon)}`), rupiah(b.akhir.jasa), rupiah(b.akhir.tip), rupiah(b.akhir.prod)])),
        h('dl', { class: 'jumlah' }, ...[['Komisi jasa', s.total.jasa], ['Komisi produk', s.total.prod], ['Tip', s.total.tip], ['Total', s.total.semua]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, rupiah(v))))),
        actions(button('Cetak slip', () => printSheet(h('pre', { class: 'slip' }, teksSlip(d.usaha.nama, p.nama, dari, sampai, s)))), button('Salin teks', () => salin(teksSlip(d.usaha.nama, p.nama, dari, sampai, s)))),
      ] : hint('Belum ada pekerjaan selesai di rentang ini.'))),
    semua.some((x) => x.s.baris.length) ? actions(button('Unduh CSV komisi', unduhCsv)) : null,
    hint('Komisi persen dibulatkan ke bawah per pekerjaan. Tip seluruhnya untuk pekerja. Ini bukan slip gaji resmi.'),
  ];
}
