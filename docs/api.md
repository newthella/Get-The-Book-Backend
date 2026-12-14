# Get The Book API — 1.0.0 candidate

API REST JSON untuk katalog buku. Struktur dokumentasi memakai Request Specification dan Response Specification per endpoint. Kandidat lokal; [status evaluasi dan batas rilis](testing/evaluation-report.md).

Base URL development: `http://localhost:3000`. Prefix resource `/api`; berkas sampul berada di `/uploads/covers`. [Collection Postman](testing/get-the-book.postman_collection.json) dan [panduan Runner](testing/postman-run.md).

## Konvensi Bersama

### Headers

| Key | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `x-api-key` | string | Operasi tulis | Cocok persis setelah normalisasi OWS HTTP; tanpa key/key salah → `401`. Key tidak dikirim di URL. |
| `Content-Type` | string | Body JSON | `application/json`; upload memakai `multipart/form-data` dengan boundary yang dibuat klien. |

Sukses: `{ "data": ... }`; daftar menambahkan `meta`. Galat: `{ "error": { "code": "...", "message": "...", "details": [] } }`, dengan `details` opsional. Tidak ada properti `status` tambahan. `204` tidak mempunyai body. Pesan pengguna berbahasa Indonesia. Tanggal berformat ISO-8601 UTC, berakhiran `Z`.

### BookResponse

```json
{
  "data": {
    "id": "B003", "title": "Manusia Setengah Salmon", "genre": "Komedi",
    "author": "Raditya Dika", "publisher": "Gagas Media", "language": "Indonesia",
    "physicalDescription": "Kondisi baik", "publicationYear": 2011,
    "isbnIssn": "978-979-780-530-2", "stock": 4,
    "synopsis": "Cerita humor.", "coverUrl": null,
    "createdAt": "2026-12-10T01:00:00.000Z", "updatedAt": "2026-12-10T01:00:00.000Z"
  }
}
```

Nama internal `coverFile` dan kolom SQL tidak dikirim. `coverUrl` bernilai `null` atau path relatif; gabungkan dengan origin server untuk mengunduh gambar.

### Validasi Body

| Field | Create | Update | Aturan |
| :--- | :--- | :--- | :--- |
| `id` | Wajib | Dilarang | Trim, uppercase, huruf ASCII/angka/hubung, 1–20 karakter, unik. |
| `title`, `author`, `publisher` | Wajib | Wajib | Teks trim 1–255, karakter kontrol ditolak. |
| `genre`, `language` | Wajib | Wajib | Pilihan persis dari `/api/book-options`. |
| `physicalDescription` | Opsional | Opsional | Teks ≤500; kosong/null/absen dinormalisasi null. |
| `publicationYear` | Wajib | Wajib | Integer 1000–tahun UTC berjalan. |
| `isbnIssn` | Wajib | Wajib | ISBN-10/13 atau ISSN checksum valid; unik dengan tanda hubung diabaikan. |
| `stock` | Wajib | Wajib | Integer 0–9999. |
| `status` | Wajib | Wajib | `AVAILABLE` atau `UNAVAILABLE`; stok 0 wajib `UNAVAILABLE`. |
| `synopsis` | Opsional | Opsional | Teks ≤2000; kosong/null/absen menjadi null. |

Field selain whitelist, termasuk `createdAt`, `updatedAt`, `coverUrl`, dan `coverFile`, ditolak `400`. Update adalah penggantian seluruh field mutable, bukan PATCH. Teks SQLi/XSS disimpan literal; frontend harus merendernya sebagai teks.

## API Endpoint: `GET /api/health`

**Deskripsi Singkat:** Memeriksa proses API dan koneksi DB.

### Request Specification

HTTP Method `GET`; tanpa auth, parameter, atau body. Header khusus tidak diperlukan.

### Response Specification

Success `200`: `{ "data": { "status": "ok", "database": "up" } }` pada bootstrap asli dengan DB checker. Galat `503 SERVICE_UNAVAILABLE` bila DB gagal. Factory app tanpa checker (tes terisolasi) hanya mengirim `status: ok`; ini bukan bukti DB sehat.

## API Endpoint: `GET /api/book-options`

**Deskripsi Singkat:** Mengambil pilihan genre, bahasa, dan status.

### Request Specification

HTTP Method `GET`; tanpa auth, parameter, atau body. Header khusus tidak diperlukan.

### Response Specification

Success `200`: `{ "data": { "genres": ["Petualangan", "Romantis", "Komedi", "..."], "languages": ["Indonesia", "Inggris", "..."], "statuses": [{ "value": "AVAILABLE", "label": "Tersedia" }, { "value": "UNAVAILABLE", "label": "Tidak Tersedia" }] } }`. Array genre/bahasa contoh dipersingkat; gunakan respons aktual sebagai sumber opsi, bukan elipsis literal. Galat global tetap berlaku.

## API Endpoint: `GET /api/books`

**Deskripsi Singkat:** Daftar buku, urut ID naik, pencarian judul dan filter genre.

### Request Specification

HTTP Method `GET`; tanpa auth/body. Header khusus tidak diperlukan.

| Parameter query | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `q` | string | Tidak | ≤100 karakter, cocok sebagian pada judul saja, tidak peka kapital; `%`, `_`, backslash literal. |
| `genre` | string | Tidak | Nilai dari opsi; kosong berarti semua. |
| `page` | integer string | Tidak | ≥1, default 1; bilangan aman JavaScript. |
| `limit` | integer string | Tidak | 1–100, default 10. |

### Response Specification

Success `200`: `{ "data": [], "meta": { "page": 1, "limit": 10, "totalItems": 0, "totalPages": 1 } }`. Item memakai BookResponse tanpa pembungkus `data` per item. Query invalid/berulang untuk field yang dikenal → `400 VALIDATION_ERROR`.

## API Endpoint: `GET /api/books/:id`

**Deskripsi Singkat:** Detail satu buku.

### Request Specification

HTTP Method `GET`; tanpa auth/body. URL parameter `id` wajib, aturan ID seperti tabel validasi; huruf kecil dinormalisasi uppercase.

### Response Specification

Success `200`: BookResponse. ID invalid → `400 VALIDATION_ERROR`; ID valid tidak ada → `404 BOOK_NOT_FOUND`.

## API Endpoint: `POST /api/books`

**Deskripsi Singkat:** Membuat data buku; upload sampul dilakukan terpisah setelah sukses.

### Request Specification

HTTP Method `POST`; headers `x-api-key`, `Content-Type: application/json`. Tanpa parameter URL/query. Body lengkap:

```json
{
  "id": "B003", "title": "Manusia Setengah Salmon", "genre": "Komedi",
  "author": "Raditya Dika", "publisher": "Gagas Media", "language": "Indonesia",
  "physicalDescription": "Kondisi baik", "publicationYear": 2011,
  "isbnIssn": "978-979-780-530-2", "stock": 4,
  "synopsis": "Cerita humor."
}
```

### Response Specification

Success `201` + `Location: /api/books/B003`, body BookResponse dengan `coverUrl: null`. Galat `400` validasi, `401` auth, `409` ID/ISBN duplikat, `413` body besar.

## API Endpoint: `PUT /api/books/:id`

**Deskripsi Singkat:** Mengganti seluruh field mutable tanpa mengganti ID atau sampul.

### Request Specification

HTTP Method `PUT`; headers sama seperti POST; URL parameter `id` wajib. Request body sama seperti POST **tanpa properti `id`**. Contoh perubahan stok nol cukup menyertakan `"stock": 0` bersama semua field wajib lainnya (status otomatis diturunkan menjadi `"UNAVAILABLE"`).

### Response Specification

Success `200`: BookResponse. Galat `400` (termasuk `id` di body), `401`, `404`, `409 ISBN_CONFLICT`, `413`.

## API Endpoint: `PUT /api/books/:id/cover`

**Deskripsi Singkat:** Mengunggah/mengganti sampul raster.

### Request Specification

HTTP Method `PUT`; header `x-api-key`. URL parameter `id` wajib. Body `multipart/form-data`, satu field berjenis **file**, bernama `cover`. Biarkan klien membuat `Content-Type` dan boundary; jangan set `application/json` atau boundary manual. JPEG/PNG/WebP diperiksa melalui signature, maksimum default 2.097.152 byte; nama file klien tidak dipakai untuk penyimpanan. Tidak menerima field teks atau file kedua.

### Response Specification

Success `200`: BookResponse dengan `coverUrl` UUID berakhiran jpg/png/webp. Galat `400 COVER_REQUIRED`, `401 UNAUTHORIZED`, `404 BOOK_NOT_FOUND`, `413 COVER_TOO_LARGE`, `415 COVER_UNSUPPORTED_TYPE`. Metadata buku dan file adalah dua langkah; kegagalan upload setelah POST tidak membatalkan data buku yang sudah tersimpan.

## API Endpoint: `DELETE /api/books/:id`

**Deskripsi Singkat:** Menghapus buku dan sampul terkait.

### Request Specification

HTTP Method `DELETE`; header `x-api-key`; URL parameter `id` wajib; tanpa body/query.

### Response Specification

Success `204`, body kosong. Galat `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 BOOK_NOT_FOUND`.

## API Endpoint: `GET /uploads/covers/:file`

**Deskripsi Singkat:** Mengunduh sampul melalui `coverUrl` respons API.

### Request Specification

HTTP Method `GET`; tanpa auth/body; parameter `file` berasal dari `coverUrl`. Path ini berada di luar `/api`.

### Response Specification

Success `200` berisi byte gambar, `Content-Type: image/jpeg`, `image/png`, atau `image/webp`; `X-Content-Type-Options: nosniff`; `Cache-Control: public, max-age=86400`. Path tidak ada/dotfile/traversal → `404`; respons gagal memakai kontrak galat JSON.

## Error Responses Bersama

| HTTP | `error.code` | Kondisi |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | Body/query/ID invalid, checksum salah, stok/status tidak konsisten, JSON rusak. |
| 400 | `COVER_REQUIRED` | Upload kosong/tidak sesuai field/jumlah. |
| 401 | `UNAUTHORIZED` | Key tidak ada/tidak cocok. |
| 404 | `BOOK_NOT_FOUND`, `ROUTE_NOT_FOUND` | Buku/rute tidak ada. |
| 409 | `BOOK_ID_CONFLICT` | Pesan tepat `ID buku sudah terdaftar di katalog`. |
| 409 | `ISBN_CONFLICT` | ISBN/ISSN sudah terdaftar. |
| 413 | `PAYLOAD_TOO_LARGE`, `COVER_TOO_LARGE` | JSON melebihi BODY_LIMIT (default 100kb) / file terlalu besar. |
| 415 | `COVER_UNSUPPORTED_TYPE` | Signature file bukan raster yang diizinkan. |
| 429 | `RATE_LIMITED` | Kuota default 300/60 detik, header `Retry-After`. |
| 503 | `SERVICE_UNAVAILABLE` | DB/pool tidak tersedia atau antrean penuh. |
| 500 | `INTERNAL_ERROR` | Galat tak terduga, tanpa stack/SQL di respons. |

```json
{"error":{"code":"BOOK_ID_CONFLICT","message":"ID buku sudah terdaftar di katalog","details":[{"field":"id","message":"ID buku sudah terdaftar di katalog"}]}}
```

CORS hanya memberi allow-origin untuk origin yang dikonfigurasi (default `http://localhost:5173`). Ketiadaan header CORS pada origin asing bukan pengganti autentikasi klien nonbrowser. API key statis melindungi operasi tulis, bukan sistem login/RBAC. Batas keamanan kandidat dan risiko host dicatat di [bug log](testing/bug-log.md).
