// Data contoh: usaha karangan untuk mencoba. Nomor contoh, bukan nomor sungguhan.
import { dataKosong } from './skema.js';
import { buatBooking, selesaikan, ubahStatus, catatRiwayat } from './buku.js';
import { geserHari, mutlak } from './waktu.js';

export function isiContoh(hariIni, zona = 420) {
  const d = dataKosong();
  d.usaha = { jenis: 'salon', nama: 'Pangkas Contoh', wa: '6281200000001', zona, sebutan: 'Kapster', kelipatan: 30, jedaPesan: 60, dasarKomisi: 'sesudah' };
  d.pekerja = [['p1', 'Budi', 40], ['p2', 'Sari', 45]].map(([id, nama, nilai]) => ({ id, nama, aktif: true, bawaan: { jenis: 'persen', nilai }, persenProduk: 10, khusus: {} }));
  d.tempat = [['t1', 'Budi', 'p1'], ['t2', 'Sari', 'p2']].map(([id, nama, pekerja]) => ({ id, nama, aktif: true, pekerja }));
  d.layanan = [
    { id: 'l1', nama: 'Potong rambut', jenis: 'layanan', durasi: 45, jeda: 15, harga: 50000, tempat: [] },
    { id: 'l2', nama: 'Cukur jenggot', jenis: 'layanan', durasi: 20, jeda: 10, harga: 25000, tempat: [] },
  ];
  catatRiwayat(d, geserHari(hariIni, -35));
  let n = 0;
  for (let i = -30; i <= 3; i++) {
    const hari = geserHari(hariIni, i);
    for (const [j, mulai] of [600, 780, 960, 1140].entries()) {
      if ((i * 7 + j * 3 + 100) % 5 < 2) continue;
      n += 1;
      const b = buatBooking(d, { layanan: n % 4 ? 'l1' : 'l2', tempat: n % 3 ? 't1' : 't2', hari, mulai, nama: `Pelanggan ${n}` }, `b${n}`);
      if (i >= 0) continue;
      if (n % 7 === 0) ubahStatus(d, b.id, 'batal', hariIni);
      else if (n % 11 === 0) ubahStatus(d, b.id, 'absen', hariIni);
      else selesaikan(d, b.id, { harga: b.harga, tip: n % 5 ? 0 : 5000, pekerja: b.syarat.pekerja }, mutlak(hari, 1300));
    }
  }
  return d;
}
