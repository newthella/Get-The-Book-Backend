# Test Case Black-box API

Lingkungan: app Express lengkap via Supertest dan MySQL `get_the_book_test`; upload memakai direktori sementara. Actual/PASS di bawah berasal dari run Jest 10 Desember 2026 pada branch `release/backend-1.0.0`. Status ini tidak menyatakan Collection Runner sudah dijalankan. Data valid dasar: B003, Manusia Setengah Salmon, Komedi, Raditya Dika, Gagas Media, Indonesia, tahun 2011, ISBN `978-979-780-530-2`, stok 4, AVAILABLE. Tiap suite melakukan setup fixture sendiri; jangan menjalankan dua proses DB test bersamaan.

Kolom tautan menunjukkan berkas otomatis dan nama/kata kunci tes yang dapat dicari. Matriks parametrik SQLi dan key menghasilkan beberapa kasus per baris, bukan satu baris dianggap satu tes Jest.

| ID | Endpoint / teknik | Data uji dan langkah | Expected | Actual / status | Tes otomatis |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | GET /api/health; positive | Checker DB nyata; GET health | 200, status ok/database up | Sesuai / PASS | [health.test.js](../../tests/integration/health.test.js), `database up` |
| TC-02 | GET /api/health; negative | Checker gagal; GET health | 503 SERVICE_UNAVAILABLE tanpa detail DB | Sesuai / PASS | [health.test.js](../../tests/integration/health.test.js), `checkDatabase fails` |
| TC-03 | GET /api/book-options; domain | GET pilihan referensi | 200; genre, bahasa, status sesuai sumber konfigurasi | Sesuai / PASS | [book-options.api.test.js](../../tests/integration/books/book-options.api.test.js) |
| TC-04 | POST /api/books; positive | POST body valid dasar | 201, Location, ID B003, coverUrl null, tanggal UTC | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `creates a book` |
| TC-05 | POST; negative | Create ulang ID `b003` | 409 BOOK_ID_CONFLICT, pesan tepat | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `exact message on duplicate ID` |
| TC-06 | POST; negative | ID lain, ISBN sama tanpa tanda hubung | 409 ISBN_CONFLICT | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `duplicate ISBN` |
| TC-07 | POST/PUT; decision table | Stok 0 + AVAILABLE versus 0 + UNAVAILABLE | 400 untuk kombinasi pertama; 200 update untuk kedua | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `stock is 0`, `replaces 11 mutable fields` |
| TC-08 | GET /api/books; positive | Seed B001/B002, GET daftar, cari pelangi, genre Romantis, gabungkan filter | 200; jumlah, ID dan meta sesuai; urut ID | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `supports q and genre filters` |
| TC-09 | GET daftar; negative/domain | Genre asing, page abc | 400 VALIDATION_ERROR | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `invalid genre or invalid page` |
| TC-10 | GET /api/books/:id; domain | GET b001, B999, INVALID_ID! | 200 B001; 404 BOOK_NOT_FOUND; 400 VALIDATION_ERROR | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `case-insensitively` |
| TC-11 | PUT /api/books/:id; positive/negative | Seluruh field mutable tanpa ID; ulangi dengan ID dalam body, lalu target tidak ada | 200, ID tetap; 400; 404 | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `replaces 11 mutable fields` |
| TC-12 | DELETE /api/books/:id; state transition | Create → delete → get → delete lagi | 204 body kosong → 404 → 404 | Sesuai / PASS | [books.api.test.js](../../tests/integration/books/books.api.test.js), `deletes book returning 204` |
| TC-13 | Semua operasi tulis; negative auth | Tanpa key/kosong/salah/spasi internal/NBSP/duplikat, buku dengan sampul | 401 UNAUTHORIZED, snapshot seluruh baris dan byte file sama | Sesuai / PASS | [unauthorized-access.test.js](../../tests/security/unauthorized-access.test.js), `without side effects` |
| TC-14 | POST; protocol boundary | Key benar dengan ASCII OWS tepi header | HTTP normalisasi → 201; middleware langsung padded → 401 | Sesuai / PASS | [unauthorized-access.test.js](../../tests/security/unauthorized-access.test.js), `HTTP normalizes`, `middleware rejects` |
| TC-15 | POST/PUT; mass assignment | createdAt/updatedAt/coverUrl/coverFile pada POST, ID pada PUT | 400, detail field, DB/file tetap | Sesuai / PASS | [unauthorized-access.test.js](../../tests/security/unauthorized-access.test.js), `mass assignment`, `ID replacement` |
| TC-16 | GET daftar; SQLi negative/positive | Lima payload termasuk `' OR 1=1 --`, SLEEP(5); cari sebelum/sesudah judul literal dibuat | 200, kosong sebelum; hanya ID literal sesudah, tabel utuh, <1 detik | Sesuai / PASS | [sql-injection.test.js](../../tests/security/sql-injection.test.js), `matches q literally` |
| TC-17 | Query/ID; SQLi negative | Lima payload × genre/id/page/limit | 400 VALIDATION_ERROR, state sama | Sesuai / PASS | [sql-injection.test.js](../../tests/security/sql-injection.test.js), `rejects %s payload` |
| TC-18 | POST/PUT teks; SQLi negative | Lima payload × title/author/publisher/physicalDescription/synopsis | Tersimpan/dibaca literal, tidak dieksekusi, tabel utuh | Sesuai / PASS | [sql-injection.test.js](../../tests/security/sql-injection.test.js), `persists %s as literal text` |
| TC-19 | POST/PUT/GET; XSS | Script dan img onerror pada judul/sinopsis; create/update/list/detail | Literal, application/json, persistensi sama | Sesuai / PASS | [xss.test.js](../../tests/security/xss.test.js) |
| TC-20 | PUT cover; positive | Signature JPEG/PNG/WebP, filename traversal ../../.env.png | 200, nama UUID sesuai type, byte disk/HTTP sesuai, nosniff | Sesuai / PASS | [malicious-upload.test.js](../../tests/security/malicious-upload.test.js), `generates a safe` |
| TC-21 | PUT cover; negative | HTML PNG, SVG script, executable disamarkan image/png | 415 COVER_UNSUPPORTED_TYPE, DB/file sama | Sesuai / PASS | [malicious-upload.test.js](../../tests/security/malicious-upload.test.js), `rejects disguised` |
| TC-22 | PUT cover; boundary | 2 MB + 1 byte | 413 COVER_TOO_LARGE, tanpa mutasi | Sesuai / PASS | [malicious-upload.test.js](../../tests/security/malicious-upload.test.js), `2 MB plus one byte` |
| TC-23 | GET static; traversal | Encoded ../.. dan .env (sentinel file ada) | 404, sentinel tidak bocor, state sama | Sesuai / PASS | [malicious-upload.test.js](../../tests/security/malicious-upload.test.js), `sensitive path` |
| TC-24 | GET/OPTIONS; CORS domain | Origin asing, localhost lookalike, null; kontrol origin terdaftar | Tanpa ACAO untuk asing; origin valid cocok | Sesuai / PASS | [cors-and-dos.test.js](../../tests/security/cors-and-dos.test.js), `foreign origin`, `positive control` |
| TC-25 | POST; payload boundary | JSON dengan synopsis 200 KB | 413 PAYLOAD_TOO_LARGE, state sama | Sesuai / PASS | [cors-and-dos.test.js](../../tests/security/cors-and-dos.test.js), `200 KB JSON` |
| TC-26 | GET/POST; quota boundary | App kuota 5; lima GET lalu POST keenam | Lima 200 lalu 429 RATE_LIMITED + Retry-After | Sesuai / PASS | [cors-and-dos.test.js](../../tests/security/cors-and-dos.test.js), `exact rate quota` |
| TC-27 | GET daftar; boundary/input | Limit 1000, page overflow/negatif, limit pecahan, query berulang | 400 tanpa mutasi | Sesuai / PASS | [cors-and-dos.test.js](../../tests/security/cors-and-dos.test.js), `hunt rejects` |
| TC-28 | GET daftar; literal matching | q %, _, backslash | 200 kosong, tidak mengembang menjadi wildcard SQL | Sesuai / PASS | [cors-and-dos.test.js](../../tests/security/cors-and-dos.test.js), `LIKE wildcard` |
| TC-29 | POST; malformed/prototype | JSON rusak/array, __proto__, constructor.prototype | 400, prototype dan state tidak berubah | Sesuai / PASS | [cors-and-dos.test.js](../../tests/security/cors-and-dos.test.js), `without side effects` |
| TC-30 | PUT cover; multipart negative | Field teks ekstra; berkas kosong | 400 COVER_REQUIRED; 415 COVER_UNSUPPORTED_TYPE | Sesuai / PASS | [cors-and-dos.test.js](../../tests/security/cors-and-dos.test.js), `multipart text fields`, `empty image bytes` |
| TC-31 | POST; fault injection | Clock tidak valid memicu galat INSERT MySQL nyata | 500 generik, detail hanya server log, tanpa X-Powered-By | Sesuai / PASS | [information-leakage.test.js](../../tests/security/information-leakage.test.js), `real MySQL failure` |
| TC-32 | PUT/DELETE cover; lifecycle | Upload → ganti type → GET cover lama → delete buku | File lama 404, sampul baru ada lalu dihapus | Sesuai / PASS | [book-cover.api.test.js](../../tests/integration/books/book-cover.api.test.js), `replaces with PNG`, `also deletes cover` |

## Pemisahan Bukti dan Kekurangan

- Checksum ISBN salah diuji white-box di [validator.test.js](../../tests/unit/books/book.validator.test.js) dan dijadwalkan sebagai request 10 Postman. Actual untuk **Runner** belum tersedia; jangan menyalin PASS unit sebagai hasil Runner.
- Guard koleksi diuji unit terisolasi di [postman-collection.test.js](../../tests/unit/docs/postman-collection.test.js); ini bukan Postman runtime.
- Load/stress dan port scan berasal dari snapshot lain; lihat [evaluasi](evaluation-report.md) untuk provenance dan konfigurasi.
- Kasus upload bit tinggi/disk parsial/race yang diperbaiki pada branch sampul belum ada di snapshot kandidat; lihat [bug log](bug-log.md). Tabel PASS di atas hanya menyatakan kasus yang benar-benar dijalankan.
