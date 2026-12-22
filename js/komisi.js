// Komisi pekerja. Murni. Persen dibulatkan ke bawah per pekerjaan; komisi jasa dan produk masing-masing.
export function ketentuan(pekerja, layananId, dasar) {
  const k = (Object.hasOwn(pekerja.khusus, layananId) ? pekerja.khusus[layananId] : null) || pekerja.bawaan;
  return { pekerja: pekerja.id, jenis: k.jenis, nilai: k.nilai, persenProduk: pekerja.persenProduk, dasar };
}
export function hitungKomisi({ harga, diskon, produk }, k) {
  const dasar = k.dasar === 'sesudah' ? harga - diskon : harga;
  return {
    jasa: k.jenis === 'persen' ? Math.floor((dasar * k.nilai) / 100) : k.nilai,
    prod: Math.floor((produk * k.persenProduk) / 100),
  };
}
export const tulisKetentuan = (k, rupiah) => (k.jenis === 'persen' ? `${k.nilai}% ${k.dasar === 'sesudah' ? 'dari harga sesudah diskon' : 'dari harga sebelum diskon'}` : `${rupiah(k.nilai)} per pekerjaan`) + `, produk ${k.persenProduk}%`;

// Slip satu pekerja untuk rentang tanggal hari buka. Hanya angka yang sudah dibekukan.
export function slip(booking, pekerjaId, dari, sampai) {
  const baris = booking
    .filter((b) => b.status === 'selesai' && b.akhir && b.akhir.k.pekerja === pekerjaId && b.hari >= dari && b.hari <= sampai)
    .sort((a, b) => (a.hari === b.hari ? a.mulai - b.mulai : a.hari < b.hari ? -1 : 1));
  const total = { jasa: 0, tip: 0, prod: 0, semua: 0 };
  for (const b of baris) {
    total.jasa += b.akhir.jasa;
    total.prod += b.akhir.prod;
    total.tip += b.akhir.tip;
  }
  total.semua = total.jasa + total.prod + total.tip;
  return { baris, total };
}
