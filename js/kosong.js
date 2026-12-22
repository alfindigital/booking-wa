// Laporan kursi kosong 28 hari terakhir (tidak termasuk hari ini), menurut hari buka dan jam. Murni.
// Terpakai = waktu layanan dan jeda booking dijadwalkan/selesai. Kosong karena batal = bagian kosong yang tadinya
// dipesan lalu batal atau tidak datang. Libur dan tutup rentang tidak dihitung tersedia. Tanpa nama pelanggan.
import { mutlak, geserHari, hariMinggu } from './waktu.js';

export const HARI_LAPORAN = 28;
export const CUKUP = { booking: 20, hari: 14 };

const gabung = (r) => {
  const out = [];
  for (const [a, b] of [...r].sort((x, y) => x[0] - y[0])) {
    const z = out[out.length - 1];
    if (z && a <= z[1]) z[1] = Math.max(z[1], b);
    else out.push([a, b]);
  }
  return out;
};
const irisan = (p, q) => p.flatMap(([a, b]) => q.map(([c, d]) => [Math.max(a, c), Math.min(b, d)]).filter(([x, y]) => y > x));
const kurang = (p, q) => q.reduce((sisa, [c, d]) => sisa.flatMap(([a, b]) => [[a, Math.min(b, c)], [Math.max(a, d), b]].filter(([x, y]) => y > x)), p);

export function laporanKosong(data, hariIni) {
  const sel = new Map(); // "hari-jam" -> menit
  const total = { sedia: 0, pakai: 0, kosong: 0, batal: 0 };
  let hariData = 0;
  let jumlah = 0;
  let belumDitandai = 0;
  // Booking dan tutup rentang dikelompokkan per tempat; hanya yang dekat jendela laporan.
  const awal = geserHari(hariIni, -HARI_LAPORAN - 2);
  const dekat = (x) => x.hari >= awal && x.hari <= hariIni;
  const booking = data.booking.filter(dekat);
  const tutup = data.tutup.filter(dekat);
  for (let i = HARI_LAPORAN; i >= 1; i--) {
    const hari = geserHari(hariIni, -i);
    const versi = data.riwayat.findLast((r) => r.sejak <= hari);
    if (!versi) continue;
    if (data.libur.includes(hari)) continue;
    const dow = hariMinggu(hari);
    const buka = versi.jam[dow].map(([a, b]) => [mutlak(hari, a), mutlak(hari, b)]);
    if (!buka.length || !versi.tempat.length) continue;
    hariData += 1;
    jumlah += booking.filter((b) => b.hari === hari).length;
    belumDitandai += booking.filter((b) => b.hari === hari && b.status === 'jadwal').length;
    const nol = mutlak(hari, 0);
    for (const t of versi.tempat) {
      const rentang = (cocok) => gabung(booking.filter((b) => b.tempat === t && cocok(b)).map((b) => [mutlak(b.hari, b.mulai), mutlak(b.hari, b.mulai) + b.durasi + b.jeda]));
      const libur = gabung(tutup.filter((x) => !x.tempat || x.tempat === t).map((x) => [mutlak(x.hari, x.mulai), mutlak(x.hari, x.sampai)]));
      const sedia = kurang(buka, libur);
      const pakai = irisan(sedia, rentang((b) => b.status === 'jadwal' || b.status === 'selesai'));
      const kosong = kurang(sedia, pakai);
      const batal = irisan(kosong, rentang((b) => b.status === 'batal' || b.status === 'absen'));
      for (const [kunci, r] of [['sedia', sedia], ['pakai', pakai], ['kosong', kosong], ['batal', batal]]) {
        for (const [a, b] of r) {
          for (let x = a; x < b;) {
            const jam = Math.floor((x - nol) / 60) % 24;
            const z = Math.min(b, nol + (Math.floor((x - nol) / 60) + 1) * 60);
            const k = `${dow}-${jam}`;
            if (!sel.has(k)) sel.set(k, { hari: dow, jam, sedia: 0, pakai: 0, kosong: 0, batal: 0 });
            sel.get(k)[kunci] += z - x;
            total[kunci] += z - x;
            x = z;
          }
        }
      }
    }
  }
  return { sel: [...sel.values()].sort((a, b) => ((a.hari + 6) % 7) - ((b.hari + 6) % 7) || a.jam - b.jam), total, hariData, jumlah, belumDitandai, cukup: jumlah >= CUKUP.booking && hariData >= CUKUP.hari };
}
