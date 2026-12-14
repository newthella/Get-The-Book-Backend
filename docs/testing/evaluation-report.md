# Evaluasi Backend — Kandidat 1.0.0

Tanggal: 10 Desember 2026 (WIB). Branch: `release/backend-1.0.0`, dasar source `db98829`. Penilai: pengujian otomatis dan pemeriksaan dokumen lokal. **Status rilis: HOLD**, bukan persetujuan deployment atau tag. Versi manifest disiapkan `1.0.0`; hasil Postman, validasi UI, dan integrasi fix upload masih terbuka.

## Verifikasi dan Validasi

**Verifikasi** menilai implementasi melalui suite otomatis, parsing artefak dan lint. **Validasi** menilai kesesuaian kebutuhan pengguna/PRD; API test tidak membuktikan modal, tampilan, atau alur browser sudah diterima pengguna.

| Cakupan penerimaan | Bukti | Status dan batas |
| :--- | :--- | :--- |
| PRD 3.1.8: B003 dibuat dengan sampul dan bertahan setelah reload | CRUD API + DB dan static cover diuji otomatis; koleksi request 04/07/14/15 disiapkan | Lapisan API terverifikasi; reload browser/UAT belum divalidasi pada tugas ini |
| ID duplikat menghasilkan pesan yang ditentukan | Tes `exact message on duplicate ID`, respons 409 | API PASS; modal gagal UI di luar verifikasi ini |
| Edit/hapus tercermin di DB | Tes CRUD/state transition dan cleanup file | API PASS; interaksi/success modal UI belum diuji |
| Cari/filter/reset/paginasi 0/1/>1 halaman | Integration repository/API dan validator | API PASS; tombol reset/debounce UI belum diuji |
| Cocok screenshot 1440×1024 | Tidak ada UI pada node backend | Belum diuji; evaluasi frontend/UAT terpisah |
| Backend dimatikan → UI error/retry | Tidak diuji pada tugas ini | Belum divalidasi |
| Bukti seluruh materi PRD 3.1.9 | Test case, bug log, API, otomatis/security, BE-08/09, collection | Sebagian lintas-branch; hasil Collection Runner belum tersedia |
| PRD 3.2.1 BE-F01–BE-F05 CRUD | 56 tes integrasi ditambah security/white-box | PASS untuk snapshot dan kasus yang dijalankan |
| BE-F06 health | GET health dengan checker MySQL sukses/gagal | PASS untuk status aplikasi dan DB |
| BE-F07 proteksi tulis | Matriks empat operasi × key invalid, snapshot DB/file | PASS, kecocokan setelah normalisasi HTTP sesuai keputusan pengguna |
| BE-F08 sampul | Upload/serving/replace/delete otomatis | Jalur utama PASS; tiga fix kasus ekstrem belum terintegrasi, lihat bug log |
| BE-F09 opsi referensi | GET book-options terhadap sumber konfigurasi | PASS |

Penerimaan UI/global tidak dicentang atas dasar asumsi. Butir 3.2.1 tentang sukses dan minimal dua kegagalan per endpoint belum diaudit lengkap per endpoint: terutama endpoint opsi read-only tidak memiliki dua kegagalan domain; galat global perlu dipisahkan dari domain validation. Butir envelope galat, limit/page invalid, dan JSON >100 KB terbukti oleh suite otomatis.

## Parameter Evaluasi

| Parameter | Hasil konkret | Penilaian |
| :--- | :--- | :--- |
| Functionality | CRUD, filter, validasi, error dan cover diuji dengan DB nyata | Jalur teruji lulus; integrasi tiga fix upload belum selesai |
| Usability API | Format data/error tunggal, pesan Indonesia, Location, UTC, opsi dropdown, docs dan 18 request Postman | Artefak tersedia; Runner pengguna masih pending |
| Performance | Load tuned p95 51 ms/0%; default queue100 menghasilkan 7,222% 503 | NFR-01 bersyarat pada tuning, default belum memenuhi workload burst |
| Maintainability | Folder per lapisan, DI, SQL di repository; ESLint bersih | Baik untuk scope satu resource; tanpa klaim skor kompleksitas yang tidak dihitung |
| Portability | Node 26.7, MySQL 9.7.1, lokal macOS; lockfile dipertahankan | OS/DB/runtime lain tidak diuji |
| Security | SQLi/XSS/unauthorized/CORS/DoS/mass assignment/leakage otomatis; Nmap lokal | 120 tes keamanan lulus, risiko host dan fix upload belum ditutup pada kandidat |
| Compliance | Materi 12.1, 13.1, 13.2, 14.1 ditelusuri, penyimpangan disengaja dicatat | Bukan sertifikasi atau klaim audit eksternal |

## Metrik Aktual

Pengukuran source memakai **baris fisik 19 berkas `src/**/*.js`**, termasuk baris kosong: **1695 baris = 1,695 KLOC**. Entry point, SQL schema, tooling load, dan tests tidak masuk denominator ini. Karena bukan SLOC tanpa blank/comment, angka density tidak dibandingkan dengan benchmark industri.

| Metrik | Nilai dan definisi |
| :--- | :--- |
| Baseline sebelum artefak evaluasi | 22 suites, 330/330 tes lulus, 2,919 s |
| Kandidat akhir | **23 suites, 344/344 tes lulus, 3,081 s**; JSON hasil Jest dihitung per folder |
| Tambahan guard/artefak Postman | 14/14 tes unit; tidak dihitung sebagai hasil Collection Runner |
| Coverage source | 100% statements, branches, functions, lines; seluruh `src/**/*.js`, threshold tidak diturunkan |
| Defect source diketahui | 3 dari branch sampul; belum terintegrasi pada kandidat |
| Density source diketahui | 3 / 1,695 = **1,770 defect/KLOC**; dataset temuan terdokumentasi, bukan estimasi seluruh defect |
| Defect tooling | 1 parser JTL; terpisah dari denominator source aplikasi |
| Defect kapasitas/config | 1 baseline queue100 gagal; tuning belum mengubah default |
| Test case effectiveness historis | **5/5 = 100%** untuk lima defect software/kapasitas tercatat: 3 regresi upload + 1 parser + 1 load baseline ditemukan pengujian otomatis lintas-branch. Bukan tingkat keamanan, bukan metrik efektivitas suite kandidat saat ini, dan tidak memasukkan dua risiko lingkungan/kandidat host/klarifikasi header. Unknown defects tidak dapat menjadi denominator. |
| Postman Runner | Pending, pengguna memilih menjalankan sendiri; bukan nol kegagalan/18 PASS |

Tiga source defect belum tercakup regresi pada suite kandidat walaupun coverage source 100%. Coverage tidak membuktikan semua bentuk input, urutan I/O, atau race telah diuji. [Bug log](bug-log.md) menguraikan lifecycle dan status per snapshot.

## Proporsi Test Pyramid

Baseline hasil JSON Jest: unit **154** (46,667%), integration **56** (16,970%), security **120** (36,364%), total **330**. Security secara perilaku sebagian besar integrasi/HTTP + DB, dengan dua pemeriksaan middleware langsung; dikategorikan menurut folder untuk penghitungan yang dapat diulang. Jumlah suite: unit 8, integration 8, security 6.

Tambahan dokumentasi/guard adalah satu suite unit 14 tes. Jadi kandidat akhir memiliki 168 tes unit, 56 integrasi, 120 security, total 344; proporsi akhir 48,837% / 16,279% / 34,884%. Jumlah unit belum melebihi gabungan integrasi+security; tidak menambah vanity tests untuk membentuk piramida. E2E browser tidak dijalankan; 18 request Runner masih pending. Sampler JMeter tidak disamakan dengan test case Jest dan tidak dijumlahkan ke total tes.

### Evidence Terminal Kandidat

```text
npm run test:coverage (dengan opsi --json dan --outputFile ke berkas sementara OS)
Test Suites: 23 passed, 23 total
Tests:       344 passed, 344 total
All src files: 100% statements, branches, functions, lines
Time:        3.081 s

npm run lint -- --max-warnings=0: exit 0
Postman JSON + JavaScript syntax: 18 requests, 20 scripts compiled
Version metadata: package.json/package-lock root = 1.0.0
```

JSON hasil Jest adalah artefak sementara, bukan payload yang memuat secret. Tidak ada build/type checker terpisah pada proyek CommonJS; source dan script dikompilasi/dijalankan lewat Node/Jest dan diperiksa ESLint.

## Performance Analysis Ex Post

Pengukuran BE-08 dilakukan pada **worktree lain**, bukan rerun kandidat ini. Mesin Apple M5/10 logical CPU/24 GiB, macOS 26.6.2, Node 26.7.0, MySQL 9.7.1, Java 26.0.2, JMeter 5.6.3. API/JMeter/DB berada di mesin sama; DB `get_the_book_jmeter_test`, data 10 seed. Limiter untuk load dinaikkan agar kapasitas terpisah dari kuota proteksi.

| Profil | Sampel | p50 / p90 / p95 / p99 ms | HTTP error | Interpretasi |
| :--- | ---: | :--- | :--- | :--- |
| Load pool10/queue100 | 2520 | 9 / 23 / 38 / 62 | 182×503 = 7,222% | Gagal NFR-01 karena error meskipun p95 rendah |
| Load pool10/queue200 | 2520 | 8 / 35 / 51 / 72 | 0% | Lulus pada konfigurasi tuning, 120 thread aktif terbukti |
| Stress limiter300/60s | 7500 | 1 / 12 / 58 / 114 | 7202×429, 96,027% | Semua penolakan sesuai kontrak; bukan kapasitas hardware |
| Stress pool1/queue1 | 7500 | 1 / 8 / 84 / 199 | 7233×503, 96,440% | Penolakan terkendali, bukan konfigurasi default |

NFR-01 untuk list secara spesifik: p95 list tuned **64 ms** (600 sampel), total profil 51 ms. Load memakai 120 thread/ramp-up 12 s/5 loop dan barrier burst; throughput burst tuned **3812,405 req/s selama 661 ms**, sedangkan ringkasan CLI yang memasukkan ramp-up sekitar **199,3 req/s selama 13 s**. Angka burst bukan throughput berkelanjutan.

Stress pertama ditolak pada tahap nominal 50; tidak ada pengukuran biner 1–49 untuk batas presisi. Tahap nominal 400 hanya mencapai maksimum aktual 311/384 thread aktif pada profil limiter/pool. Recovery teramati tiga pasangan probe detail+health sukses tanpa restart **59,636 s / 2,534 s** sejak sampel terakhir. HTTP overload tetap dihitung error; unexpected error nol pada kedua stress. Cleanup 148/141 baris milik run, sepuluh seed utuh. NFR-02 terbukti untuk profil lokal tersebut, tanpa klaim soak atau hardware lain.

## Provenance Bukti Lintas-Branch

| Bukti | Snapshot sumber | Status integrasi kandidat |
| :--- | :--- | :--- |
| Laporan load/stress asli | Branch `test/jmeter-load-stress`, `docs/testing/load-test-report.md`, worktree bernama `jmeter-load-stress`; run 10 Desember 08:05–08:11 WIB | Belum diintegrasikan. Baca laporan di worktree asal; data utama direkap di atas. JTL/dashboard hanya lokal/di-ignore. |
| Laporan Nmap asli | Branch `test/nmap-port-scan-report`, commit `7bf460a`, `docs/testing/nmap-report.md`; 07:57–08:01 WIB | Belum diintegrasikan. 65.535 port TCP IPv4, 24 open/2 filtered/65.509 closed, lima port IPv6 diperiksa. |
| Fix upload + regresi | Branch `feat/book-cover-upload`, commit `496513a` | Belum terintegrasi. WebP bit tinggi, write parsial, race replacement masih penghambat kandidat. |

Provenance menggunakan branch/commit/path repo, tanpa absolute path mesin. Pada host yang mempunyai checkout tersebut, `git worktree list` menunjukkan lokasinya. Branch JMeter masih berisi perubahan belum dikomit saat evaluasi; hash tidak direkayasa. Data sumber harus dibawa/review ketika integrasi dilakukan; laporan ini tidak menggantikan dashboard mentah.

Nmap membuktikan MySQL 3306/33060 hanya IPv4 loopback; tidak membuktikan host bebas risiko. Root tanpa password adalah risiko lokal yang diketahui; API wildcard, firewall off dan layanan OS perlu tinjauan pemilik. Tidak dilakukan remediasi host atau scan jaringan tambahan pada tugas evaluasi.

## Lessons Learned dan Kaitan Materi

1. Pisahkan verifikasi kode dari validasi kebutuhan UI dan penerimaan pengguna (13.1). Dokumen tidak boleh memberi PASS pada hasil yang belum dijalankan.
2. Coverage 100% tetap dapat melewatkan format byte, write parsial dan race. Gunakan negative/boundary/state tests dan regresi berbasis bukti (13.1, 13.2).
3. Load dan stress menguji pertanyaan berbeda. Penolakan cepat menurunkan p95 sekaligus menaikkan error; persentil harus dibaca bersama status dan konfigurasi (13.2).
4. Catat snapshot bukti. Perbaikan di worktree lain tidak otomatis menjadi bagian rilis (14.1 integrasi/versioning).
5. Prepared statements, whitelist body, JSON-only error dan `mysql2`/Express JSON mempertahankan konsep materi dengan implementasi lebih aman; body Postman raw JSON menggantikan x-www-form-urlencoded sesuai penyimpangan yang sudah disepakati.
6. API memakai kontrak REST, DI dan lapisan repository/service/controller/routes; metadata `1.0.0` mengikuti MAJOR.MINOR.REVISION tanpa BUILD (12.1, 14.1).

Graphify saat analisis: 366 nodes/804 edges/10 communities. Hub HTTP_STATUS degree18, AppError17, ERROR_CODES17, loadConfig14, ERROR_MESSAGES11. Ini degree graf undirected, **bukan** fan-in/fan-out impor terarah; tidak menyamakannya dengan metrik fan-in/out tanpa penghitungan terpisah.

## Gerbang Rilis dan Tindak Lanjut

- Dokumen test case, bug log, API, dan koleksi terisolasi siap ditinjau; [panduan Postman](postman-run.md).
- **Menunggu pengguna:** jalankan 18 request melalui Collection Runner dengan dua file dipilih, kembalikan hasil bebas secret. Status AC Runner tetap terbuka sesuai pilihan pengguna.
- **Integrasi:** tiga fix upload harus dibawa dari branch sampul dan regresinya diuji bersama suite security sebelum kandidat dinyatakan layak. Tidak ada merge otomatis pada tiket ini.
- **Kapasitas:** default queue100 gagal profil beban; keputusan konfigurasi/retest representatif tetap terbuka. Laporan tidak mengubah default secara diam-diam.
- **Versi:** `package.json` dan metadata root lockfile = 1.0.0, dependency tetap. Ini persiapan versi, bukan tag/deployment. Tag `v1.0.0` hanya setelah persetujuan pengguna dan gerbang selesai.
- **Belum diuji:** Runner desktop, UAT frontend global, soak/DoS terdistribusi/MITM, runtime/OS/DB lain, LAN/Internet/UDP/full IPv6, efek remediasi host, serta gabungan source semua branch.

Rilis tidak ditandai selesai hanya karena file versi sudah 1.0.0. Data yang tersedia mendukung evaluasi kandidat dengan penghambat yang disebutkan di atas.
