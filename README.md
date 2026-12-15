# Jadwal Sholat & Arah Kiblat

Jadwal sholat untuk seluruh Indonesia (514 kabupaten/kota dan 7.230 kecamatan). Semua waktu dihitung langsung di browser, jadi tetap jalan tanpa internet dan tidak butuh API.

**Demo:** https://jadwal-sholat-two-rust.vercel.app (Vercel)

## Fitur

- **Hari ini**: 8 waktu (Imsak, Subuh, Terbit, Dhuha, Dzuhur/Jumat, Ashar, Maghrib, Isya), hitung mundur ke waktu berikutnya, tanggal Masehi dan Hijriah.
- **Lokasi**:
  - Cari kabupaten/kota atau kecamatan (bisa diketik "kota ...", "kab ...", "kec ...").
  - Pakai GPS.
  - Riwayat 5 lokasi terakhir.
  - Zona WIB/WITA/WIT otomatis sesuai provinsi, tidak tergantung jam di perangkat.
- **Jadwal bulanan**: pilih bulan/tahun, ada tanggal Hijriah. Hari Jumat dan hari besar Islam ditandai. Bisa dicetak (muat 1 lembar A4) atau diunduh sebagai CSV.
- **Imsakiyah Ramadan**: otomatis menampilkan Ramadan yang sedang atau akan berjalan. Bisa dicetak dan diunduh CSV.
- **Arah kiblat**:
  - Derajat dari utara dan jarak ke Ka'bah.
  - Kompas langsung di HP (iOS dan Android). Ada tanda kalau sudah menghadap kiblat, plus getar.
  - Jam bayangan kiblat harian dan tanggal rashdul kiblat.
- **Pengingat**: bunyi lonceng dan notifikasi saat masuk waktu, opsional juga 5–30 menit sebelumnya. Bisa diatur per waktu lewat ikon lonceng.
- **Pengaturan**:
  - Metode: Kemenag RI (bawaan), Muhammadiyah, MWL, ISNA, Mesir, JAKIM.
  - Ashar Syafi'i/Hanafi.
  - Ihtiyat dan koreksi manual per waktu.
  - Penyesuaian tanggal Hijriah ±2 hari.
  - Tema terang/gelap.
- **Hari besar Islam terdekat**: berapa hari lagi.
- **PWA**: bisa dipasang ke layar utama dan jalan offline.
- **Bagikan**: jadwal hari ini plus tautan lokasi (`?lokasi=lat,lon,zona`).

## Cara hitung

- Posisi matahari memakai rumus astronomi standar (Meeus), dengan dua iterasi per waktu.
- Subuh/Isya memakai sudut depresi matahari sesuai metode. Kemenag: Subuh −20°, Isya −18°, ihtiyat 2 menit.
- Terbit/Maghrib memakai −0,833° (refraksi + jari-jari matahari).
- Dhuha saat matahari +4,5°. Imsak = Subuh − 10 menit.
- Pembulatan seperti jadwal Kemenag: waktu sholat dibulatkan ke atas, Terbit ke bawah.
- Hasil sebelum ihtiyat sudah dicocokkan dengan pustaka [adhan](https://github.com/batoulapps/adhan-js) untuk 5 kota di 3 zona. Selisihnya ≤ 1 menit, yang berasal dari pembulatan.
- Kalender Hijriah memakai Ummul Qura (`Intl`), dengan cadangan kalender tabular.

## Struktur

```
index.html            tampilan + CSS
app.js                logika aplikasi
hitung.js             mesin hitung waktu sholat, kiblat, Hijriah (tanpa dependensi)
data/wilayah.json     koordinat 34 provinsi, 514 kab/kota, 7.230 kecamatan
sw.js, manifest.webmanifest, ikon/   PWA
```

Koordinat kab/kota dan kecamatan adalah median koordinat desa/kelurahan di dalamnya. Data diambil dari paket npm [geografis](https://www.npmjs.com/package/geografis) (MIT), berbasis kode wilayah Kemendagri.

## Menjalankan

Situs statis, tanpa build. Contoh: `npx serve .` lalu buka `http://localhost:3000`. Harus lewat server (bukan `file://`) karena memakai ES module dan `fetch`.

## Batasan

- Pengingat hanya bekerja selama halaman terbuka (boleh di tab lain atau diminimalkan). Browser tidak mengizinkan alarm terjadwal tanpa server push.
- Akurasi kompas tergantung sensor HP. Kalibrasi dengan gerakan angka 8 dan jauhkan dari logam.
- Awal Ramadan/Syawal resmi ditetapkan lewat sidang isbat. Sesuaikan lewat pengaturan tanggal Hijriah.
