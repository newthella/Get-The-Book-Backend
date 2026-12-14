# Bug Log dan Risiko Kandidat 1.0.0

Snapshot evaluasi: branch `release/backend-1.0.0`, dasar `db98829`. Sumber: execution log pengembangan, security hunt, branch `feat/book-cover-upload` tip `496513a`, worktree `test/jmeter-load-stress`, dan laporan branch `test/nmap-port-scan-report` tip `7bf460a`. Status lintas-branch tidak disamakan dengan perbaikan di kandidat rilis.

## Defect Kode Aplikasi

### BUG-01 — Signature WebP bit tinggi diterima

- **Title:** Byte non-ASCII dengan bit tinggi pada tag WebP lolos deteksi.
- **Severity / Priority:** Security/Privacy, Medium / High.
- **Environment:** Node 26.7.0; implementasi deteksi memakai `toString('ascii')`.
- **Steps to Reproduce:** Buat header RIFF/WEBP dengan bit tinggi pada byte tag; jalankan `detectImageType` atau unggah buffer pada endpoint cover dengan key valid.
- **Expected:** `null` / `415 COVER_UNSUPPORTED_TYPE` untuk tag yang tidak cocok eksak.
- **Actual:** Deteksi mengembalikan `webp` karena decoder ASCII menanggalkan bit tinggi.
- **Assigned to:** Backend, perbaikan sampul.
- **Status:** FIXED di `feat/book-cover-upload`; **integrasi kandidat rilis masih OPEN**.
- **Lifecycle:** NEW → WORKING → RED test → FIXED → TESTING (256 tes hijau di snapshot sampul) → menunggu integrasi/retest kandidat.
- **Remediation:** Bandingkan Buffer signature secara eksak. Regresi: `tests/unit/services/cover.service.test.js`, `rejects WebP tags with their high bits set` di branch sampul.

### BUG-02 — Berkas parsial tertinggal ketika disk gagal

- **Title:** Kegagalan write dapat meninggalkan berkas baru yang tidak direferensikan DB.
- **Severity / Priority:** Broken Flow, Medium / High.
- **Environment:** Storage lokal; kegagalan write setelah sebagian byte ditulis, misalnya disk penuh.
- **Steps to Reproduce:** Pada unit test service, write membuat berkas parsial lalu melempar error; jalankan replaceCover dan periksa isi direktori serta cover lama.
- **Expected:** Berkas parsial dibersihkan, cover lama dan DB tetap utuh; collision EEXIST tidak menghapus file lama.
- **Actual:** Write di luar try/catch meninggalkan file parsial.
- **Assigned to:** Backend, perbaikan sampul.
- **Status:** FIXED di branch sampul; **integrasi kandidat OPEN**.
- **Lifecycle:** NEW → WORKING → RED (asersi file tambahan) → FIXED → TESTING → menunggu integrasi.
- **Remediation:** Cleanup write failure dengan pengecualian EEXIST. Regresi `removes a partial file when disk write fails and preserves the old cover` pada suite service branch sampul.

### BUG-03 — Upload bersamaan meninggalkan sampul yatim

- **Title:** Dua replacement membaca cover lama yang sama sehingga salah satu file baru menjadi yatim.
- **Severity / Priority:** Money/Data Loss (integritas storage), Medium / High.
- **Environment:** Dua request cover untuk ID sama, operasi write/DB bersamaan.
- **Steps to Reproduce:** Jalankan dua replaceCover bersamaan dan bandingkan seluruh file dengan filename yang akhirnya tersimpan di DB.
- **Expected:** Hanya file pemenang yang direferensikan; file yang tergantikan dibersihkan.
- **Actual:** Dua file baru tertinggal, DB menunjuk satu saja.
- **Assigned to:** Backend, perbaikan sampul.
- **Status:** FIXED di branch sampul melalui transaksi row-lock `replaceCoverFile`; **integrasi kandidat OPEN**.
- **Lifecycle:** NEW → WORKING → RED (file ekstra, metode repository belum ada) → FIXED → TESTING → menunggu integrasi/retest.
- **Remediation:** Ambil filename sebelumnya dari transaksi terkunci. Regresi service `concurrent replacements leave only the committed winning file` dan `tests/unit/books/book-cover.repository.test.js` pada branch sampul.

Ketiga fix di atas belum ada pada source kandidat saat evaluasi: service masih mendekode tag sebagai ASCII, menulis di luar guard cleanup, dan memanggil `updateCoverFile` tanpa transaksi penggantian. Full suite kandidat yang hijau tidak membuktikan tiga kasus tersebut sudah tertutup.

## Defect Tooling dan Kapasitas

### BUG-04 — Header JTL duplikat dapat mengganti nilai latensi

- **Title:** Parser hasil pengujian menerima nama kolom duplikat.
- **Severity / Priority:** Broken Flow (integritas metrik), Medium / High.
- **Environment:** Helper JMeter di worktree `test/jmeter-load-stress`.
- **Steps to Reproduce:** Parse CSV dengan dua kolom `elapsed`, bernilai 10 dan 999999.
- **Expected / Actual:** Tolak duplikasi / nilai sebelumnya ditimpa sehingga metrik tidak dapat dipercaya.
- **Assigned to:** Backend, tooling beban.
- **Status:** CLOSED pada worktree JMeter, belum menjadi file kandidat rilis.
- **Lifecycle:** NEW → RED → FIXED (guard duplicate headers) → TESTING (23 tes helper) → CLOSED.
- **Evidence:** `tests/unit/load/load-tools.test.js`, `rejects duplicate headers that could silently replace latency values` pada worktree JMeter.

### PERF-01 — Antrean default gagal workload burst 120 thread

- **Title:** Queue 100 menghasilkan penolakan pada profil load, bukan hanya stress.
- **Severity / Priority:** Broken Flow, Medium / High untuk target workload ini.
- **Environment:** Apple M5/24 GiB, Node 26.7/MySQL 9.7.1/JMeter 5.6.3, pool 10, 120 thread, limiter dinaikkan untuk kapasitas.
- **Steps to Reproduce:** Jalankan load BE-08 120 thread/ramp-up 12 s/5 loop, lima pola GET, pool 10/queue 100.
- **Expected / Actual:** p95 ≤300 ms dan 0% error / p95 38 ms tetapi 182/2520 `503` (7,222%).
- **Assigned to:** Backend, evaluasi kapasitas.
- **Status:** OPEN untuk default; WATCH konfigurasi tuning queue 200 (p95 51 ms, 0% error), **bukan fix default**.
- **Lifecycle:** NEW (baseline exit 1) → TRIAGED → tuning diuji PASS → WATCH/OPEN untuk keputusan konfigurasi dan beban representatif.
- **Evidence:** [sumber pengukuran](evaluation-report.md#provenance-bukti-lintas-branch).

## Risiko Lingkungan dan Klarifikasi

| ID | Title / severity / priority | Environment, repro, expected vs actual | Assigned / status / lifecycle |
| :--- | :--- | :--- | :--- |
| ENV-01 | Root MySQL tanpa password; Medium lokal, High bila diteruskan jaringan / High sebelum deployment | Audit read-only autentikasi/metadata localhost: login root tanpa password berhasil; expected akun aplikasi least privilege. DB hanya bind IPv4 loopback saat audit. | Pemilik mesin; risiko lokal diketahui, OPEN untuk hardening di luar mesin; NEW → TRIAGED → rekomendasi, belum remediasi. |
| ENV-02 | API wildcard listener; Low hardening / Medium | Jalankan entrypoint asli, korelasikan lsof dengan health: `*:3000`; expected penggunaan lokal dibatasi loopback. LAN belum diuji. | Backend/pemilik; OPEN, NEW → CONFIRMED → proposal terpisah; tidak mengubah host config di tiket dokumentasi. |
| ENV-03 | Firewall off dan layanan nonproyek; belum divalidasi / tinjauan pemilik | Query firewall dan scan loopback; expected kebutuhan layanan ditinjau. Tidak membuktikan akses Internet. | Pemilik mesin; NEEDS_VALIDATION; tidak dihitung sebagai defect kode terkonfirmasi. |
| SPEC-01 | Spasi ASCII tepi header; bukan defect | HTTP menormalisasi OWS sebelum auth; middleware menolak nilai padded yang diterima langsung. | CLOSED melalui persetujuan kecocokan pascanormalisasi, 10 Desember 2026; tidak dihitung sebagai bug. |

## Metrik dan Damage Assessment

Dataset historis yang dapat ditelusuri berisi **5 defect software/kapasitas** (3 source, 1 tooling, 1 konfigurasi beban), serta 2 risiko lingkungan terkonfirmasi dan 1 kandidat risiko host yang dipisahkan. Tidak mengarang bug dari tes RED fitur yang implementasinya memang belum ada. Tidak ada defect lain yang tercatat pada bukti BE-01–BE-06; ini tidak berarti sistem bebas defect.

Ketiga defect source belum tertutup di kandidat rilis. Tidak dilakukan merge otomatis atau perubahan `src/` pada tiket evaluasi ini. Data historis development/produksi dan storage pengguna tidak diaudit/dibersihkan. Tes fungsional memakai `_test`, tes beban memakai `get_the_book_jmeter_test`; snapshot/cleanup uji tidak membuktikan seluruh data historis pengguna bersih. Periksa direktori upload sebelum remediasi historis setelah integrasi diperbolehkan.
