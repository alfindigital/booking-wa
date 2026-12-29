# Cara menguji Booking lewat WA

## Jadwal dengan jeda

Jalankan dari akar repositori dengan data rekaan.

```sh
node --test --test-concurrency=1 tests/acuan.test.js
```

Semua kasus harus lulus. Untuk layanan 45 menit dan jeda 15 menit, pesanan pukul 10.00 menutup pilihan 10.00 dan 10.30. Pukul 11.00 tetap tersedia.

## Pemeriksaan situs

Buka [Booking lewat WA](https://booking-wa.pages.dev/) dan buat tautan dari data contoh. Buka tautan itu untuk melihat pilihan jadwal tanpa mengirim pesan.
Jika jalur `/pesan/` dibuka tanpa data, pesan “Tautan tidak bisa dibuka” memang diharapkan.
Jika hasil berbeda, cocokkan `js/jadwal.js` dan `sw.js` yang dilayani situs dengan berkas dari revisi yang diuji.
Untuk memeriksa kedua zona waktu, jalankan `npm test`.
