# Menjalankan Collection Runner

Status: **belum dijalankan di aplikasi Postman**. Pengguna memilih menjalankan sendiri; validasi JSON/script oleh Node tidak menggantikan hasil Collection Runner.

## Persiapan

1. Gunakan DB lokal khusus uji, misalnya `get_the_book_test`, dengan skema resmi. Hentikan pengujian Jest yang memakai DB sama selama Runner berjalan. Jangan arahkan koleksi ke DB development/produksi.
2. Jalankan API memakai konfigurasi privat untuk DB uji. `.env` development biasanya memakai `get_the_book`, sehingga periksa `DB_NAME` sebelum start. Jangan mengubahnya diam-diam atau menjalankan `npm start` dengan DB yang belum diperiksa.
3. Bila memakai `.env.test` yang sudah berisi konfigurasi lengkap untuk DB uji, jalankan `node --env-file=.env.test index.js`. `--env-file` memuat konfigurasi dari berkas tersebut. Tidak ada berkas rahasia yang disediakan/dicommit oleh koleksi ini.
4. Pastikan ID `B003`, ID `PM-ISBN-CONFLICT`, dan ISBN `9789797805302` belum dipakai. Koleksi melakukan preflight B003 dan tidak menghapus data yang sudah ada agar run dapat dimulai. Gunakan sandbox bersih; jangan menghapus buku nyata untuk memenuhi prasyarat.
5. Import **hanya [collection](get-the-book.postman_collection.json)** ke Postman. Pilih **No environment**. Klik collection → **Variables**, lalu isi tiga variabel berikut pada nilai lokal/pribadi collection. Tidak ada file environment terpisah; seluruh variabel terisolasi di dalam collection.

| Variabel collection | Nilai lokal yang harus diisi |
| :--- | :--- |
| `baseUrl` | Origin API, misalnya `http://127.0.0.1:3000`, tanpa `/api` dan tanpa slash akhir. |
| `apiKey` | Key privat dari konfigurasi API, minimal 32 karakter; isi nilai lokal/pribadi, jangan bagikan atau ekspor nilainya. |
| `confirmTestDatabase` | Nama DB `_test` yang benar-benar dipakai API, misalnya `get_the_book_test`. |

`confirmTestDatabase` adalah konfirmasi operator, **bukan verifikasi otomatis DB server**. Guard menolak origin selain HTTP localhost/127.0.0.1, key kosong/pendek, dan nama DB tanpa suffix `_test`. File collection yang disediakan berisi konfigurasi kosong. Script membaca konfigurasi hanya dari `pm.collectionVariables`; tidak membaca/menulis environment atau global. Nilai untuk URL/header/body disalin ke scope lokal request/run agar variabel bernama sama pada scope lain tidak menggantinya. Pilih No environment saat run.

## Dua Field File yang Harus Dipilih

- Request **13 Upload non-image**: pada Body → form-data → `cover` (File), pilih [fake.png](../../tests/fixtures/covers/fake.png), yang berisi HTML, bukan gambar. Jangan mengganti jenis field menjadi Text.
- Request **14 Upload cover**: pilih berkas JPEG/PNG/WebP nyata ≤2 MB milik Anda. Jangan memakai fragmen signature pada `tests/fixtures/covers/samples.js` di branch ini sebagai gambar untuk penilaian visual.
- Biarkan Postman membuat header multipart dan boundary. Koleksi tidak menanam path lokal dan tidak mengunggah file ke layanan eksternal.

## Run dan Hasil yang Diharapkan

Jalankan **seluruh 18 request**, sesuai urutan nama, satu iterasi. Jangan menonaktifkan request upload atau assertion untuk membuat hasil hijau.

| Request | Expected |
| :--- | :--- |
| 01 health, 02 options | 200, DB up dan opsi Komedi tersedia |
| 03 preflight | 404 BOOK_NOT_FOUND; bila sudah ada, jangan lanjut menulis |
| 04 create | 201 + Location, B003 tersimpan; ID disimpan ke collection variable |
| 05 duplicate ID | 409 BOOK_ID_CONFLICT + pesan `ID buku sudah terdaftar di katalog` |
| 06 duplicate ISBN | 409 ISBN_CONFLICT |
| 07 detail, 08 filter | 200, B003 ditemukan dengan data benar |
| 09 status invalid, 10 checksum invalid | 400 VALIDATION_ERROR dengan field terkait |
| 11 tanpa key | 401 UNAUTHORIZED |
| 12 update stok nol | 200, UNAVAILABLE, ID tetap B003 |
| 13 file HTML | 415 COVER_UNSUPPORTED_TYPE |
| 14 sampul nyata, 15 GET sampul | 200, URL UUID, raster dan nosniff |
| 16 limit=1000 | 400 VALIDATION_ERROR |
| 17 delete | 204 body kosong; hanya bila koleksi berhasil membuat B003 |
| 18 detail setelah delete | 404 BOOK_NOT_FOUND |

Guard memakai `throw new Error(...)` pada script Pre-request (tidak memakai `skipRequest()`) agar penyebab error selalu tampil jelas di Postman apabila konfigurasi `Variables` belum diisi atau prasyarat `14 Upload cover` / `04 Create book` (sebelum `17 Delete`) belum terpenuhi. Untuk request `04`–`14`, permintaan tetap dikirim ke server agar error domain (`409`, `401`, `400`, `415`) langsung terlihat di panel Response. **Request gagal di Pre-request bukan PASS.** Review tab failures, errors, dan hasil Response. Jika create gagal, guard tetap mencegah `17 Delete` menghapus buku yang bukan milik run. Bila run berhenti setelah create, verifikasi buku uji milik run sebelum menghapusnya secara manual; jangan menghapus berdasarkan ID saja di DB lain.

## Bukti yang Perlu Dikembalikan

Simpan ringkasan/export hasil lokal tanpa key collection, request headers rahasia, atau kredensial. Jangan ekspor collection yang telah diisi key untuk dibagikan. Catat tanggal, versi Postman/API, nama DB uji, 18/18 request dieksekusi, jumlah assertion PASS/FAIL, error/skip, dua hasil upload dan cleanup. Kirim ringkasannya agar bukti Runner dapat dicatat ke laporan evaluasi dan tiket.

Belum ada hasil Runner yang diklaim. Publikasi/tag `v1.0.0` juga belum dilakukan; lihat [penghambat rilis](evaluation-report.md).
