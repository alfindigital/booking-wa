# Booking lewat WA

Buku jadwal satu HP untuk jasa lokal (servis AC, pijat, cuci mobil), salon atau barbershop, dan sewa lapangan per jam. Tanpa server, tanpa akun pelanggan.

**Coba langsung:** https://booking-wa.pages.dev

## Cara kerja

1. Pemilik mengisi nama usaha, nomor WhatsApp, jam buka, hari libur, tempat (kursi, kapster, teknisi, lapangan), dan layanan.
2. Pemilik membuat **tautan booking** di menu Tautan lalu membagikannya.
3. Pelanggan memilih layanan, tempat, tanggal, dan jam, mengisi nama, lalu menekan tombol yang membuka WhatsApp.
4. Pemilik menempel pesan itu di menu Tempel. Aplikasi memeriksa ulang terhadap jadwal sekarang, lalu pemilik menekan Terima.

## Yang perlu diketahui

- Tautan adalah potret saat dibuat. Jam di dalamnya bisa sudah terisi. Booking baru sah sesudah dikonfirmasi pemilik.
- Tautan memuat paling banyak 14 hari. Kalau jadwal padat, harinya dikurangi dan jumlahnya disebut. Batas panjang alamat yang dipakai 6.000 huruf. Angka ini pilihan kami, belum diuji di WhatsApp. Hasil ukur: 5 tempat, 10 layanan, 6 booking per tempat per hari kira-kira 3.600 huruf (14 hari ikut); 12 tempat dan 30 layanan sepadat itu hanya memuat 5 hari.
- Semua isi tautan ada sesudah tanda `#`, jadi tidak dikirim ke server. Isinya bisa dibaca siapa saja yang memegang tautan: nama usaha, nomor WhatsApp, layanan, harga, tempat, jam buka, dan jam terisi. Nama dan nomor pelanggan tidak ikut.
- Siapa pun bisa membuat tautan palsu di alamat yang sama. Pemeriksa jumlah di tautan dan di kode pesan hanya mendeteksi teks kepotong atau berubah tidak sengaja. Itu bukan tanda tangan.
- Harga dan lama layanan selalu diambil dari data pemilik, bukan dari pesan.
- Tidak ada notifikasi atau pengingat otomatis. Tidak ada pembayaran. DP hanya dicatat.
- Data hanya ada di browser HP pemilik. Tidak tersinkron ke HP lain. Buat cadangan lewat menu Atur, Data dan cadangan.
- Buku dibatasi 8.000 booking. Sesudah mendekati batas, unduh cadangan lalu buang yang lama. Booking 28 hari terakhir tidak bisa dibuang.
- Jam memakai waktu tempat usaha (WIB, WITA, WIT, atau zona yang dipilih).

## Aturan hitung

- **Tawaran jam**: mulai dari jam buka, tiap 15, 30, atau 60 menit. Layanan harus selesai paling lambat jam tutup. Jeda sesudahnya ikut diperiksa terhadap booking berikutnya.
- **Tarif sewa**: tarif mengikuti jam dinding, hari mengikuti hari buka. Aturan paling atas yang cocok dipakai. Sewa yang melintasi batas dihitung per bagian, lalu dibulatkan sekali di akhir ke rupiah terdekat.
- **Komisi**: persen dibulatkan ke bawah per pekerjaan, jasa dan produk masing-masing. Komisi rupiah tidak terpengaruh diskon. Tip seluruhnya untuk pekerja, jadi tip hanya bisa diisi kalau pekerjanya dipilih. Angka dibekukan saat booking ditandai selesai. Ketentuan komisi disalin saat booking dibuat, dan "Buka lagi" mempertahankan yang sudah dipakai. Ini catatan komisi, bukan slip gaji resmi.
- **Kursi kosong**: 28 hari sampai kemarin. Terpakai termasuk jeda. Libur dan jam yang ditutup tidak dihitung tersedia. Jam buka disimpan per perubahan, jadi hari sebelum usaha dicatat tidak dihitung.

## Arah tampilan

Papan jadwal dan karcis antrean. Kertas hangat dan tinta gelap supaya terbaca di bawah lampu toko. Merah bata hanya untuk tindakan utama. Kuning karcis untuk sobekan di kiri tiap booking (motif pengenal) dan penanda fokus. Angka jam memakai huruf sempit supaya kolomnya sejajar. Tanpa animasi.

## Menjalankan

```
npm start      # http://localhost:8121
npm test       # tes, dijalankan di dua zona waktu
```

Tanpa dependensi dan tanpa build. Pasang sebagai situs statis. Naikkan `VERSI` di `sw.js` setiap kali berkas aplikasi berubah.

## Lisensi

MIT
