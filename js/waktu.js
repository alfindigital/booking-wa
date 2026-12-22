// Waktu tempat usaha. Tanggal "YYYY-MM-DD", jam = menit sejak 00.00 hari buka (boleh lewat 1440 = lewat tengah malam).
// "Menit mutlak" = nomor hari x 1440 + menit. Tidak memakai zona waktu HP, jadi sama di HP siapa pun.
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const dua = (n) => String(n).padStart(2, '0');

export function hariSah(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s < '2000' || s > '2101') return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export const nomorHari = (hari) => Date.parse(hari + 'T00:00:00Z') / 86400000;
export const dariNomor = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
export const geserHari = (hari, n) => dariNomor(nomorHari(hari) + n);
export const hariMinggu = (hari) => new Date(hari + 'T00:00:00Z').getUTCDay();
export const mutlak = (hari, menit) => nomorHari(hari) * 1440 + menit;

// Jam sekarang di tempat usaha. zona = selisih menit dari UTC (WIB 420).
export function kini(ms, zona) {
  const menit = Math.floor(ms / 60000) + zona;
  const n = Math.floor(menit / 1440);
  return { menit, hari: dariNomor(n), jam: menit - n * 1440 };
}
export const zonaHp = (d = new Date()) => -d.getTimezoneOffset();
export function namaZona(zona) {
  if (zona === 420) return 'WIB';
  if (zona === 480) return 'WITA';
  if (zona === 540) return 'WIT';
  const a = Math.abs(zona);
  return `UTC${zona < 0 ? '-' : '+'}${dua(Math.floor(a / 60))}.${dua(a % 60)}`;
}

export const tulisJam = (menit) => `${dua(Math.floor((menit % 1440) / 60))}.${dua(menit % 60)}`;
export const isiJam = (menit) => tulisJam(menit).replace('.', ':');
// "HH:MM" atau "HH.MM" menjadi menit. Tidak sah -> null.
export function bacaJam(s) {
  const m = /^([01]\d|2[0-3])[:.]([0-5]\d)$/.exec(String(s ?? ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
export function tulisHari(hari) {
  if (!hariSah(hari)) return '';
  const [y, m, d] = hari.split('-').map(Number);
  return `${HARI[hariMinggu(hari)]}, ${d} ${BULAN[m - 1]} ${y}`;
}
export const tulisHariPendek = (hari) => `${HARI[hariMinggu(hari)].slice(0, 3)} ${Number(hari.slice(8))} ${BULAN[Number(hari.slice(5, 7)) - 1]}`;
// Jadwal sebagai kalimat. Jam lewat tengah malam disebut tanggal kalendernya supaya tidak salah datang.
export function tulisJadwal(hari, mulai, durasi) {
  const lewat = mulai >= 1440 ? ` (dini hari ${tulisHari(geserHari(hari, 1))})` : '';
  return `${tulisHari(hari)}, ${tulisJam(mulai)} sampai ${tulisJam(mulai + durasi)}${lewat}`;
}
export function tulisLama(menit) {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return [j ? `${j} jam` : '', m ? `${m} menit` : ''].filter(Boolean).join(' ') || '0 menit';
}
