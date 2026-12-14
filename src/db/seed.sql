INSERT INTO books (
  id, title, genre, author, publisher, language,
  physical_description, publication_year, isbn_issn,
  stock, synopsis, cover_file, created_at, updated_at
) VALUES
  (
    'B001', 'Laskar Pelangi', 'Petualangan', 'Andrea Hirata', 'Bentang Pustaka', 'Indonesia',
    'Dalam kondisi baik', 2005, '979-3062-79-7',
    5, 'Kisah perjuangan sepuluh anak Belitung menempuh pendidikan di sekolah dasar Muhammadiyah.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B002', 'Dilan 1990', 'Romantis', 'Pidi Baiq', 'Pastel Books', 'Indonesia',
    'Terdapat noda di cover', 2014, '978-602-7870-41-3',
    5, 'Kisah asmara remaja di Bandung pada tahun 1990 antara Dilan dan Milea.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B004', 'Dilan 1991', 'Romantis', 'Pidi Baiq', 'Pastel Books', 'Indonesia',
    'Kondisi baik, sampul utuh', 2015, '978-602-7870-99-4',
    3, 'Kelanjutan kisah Dilan dan Milea di masa SMA Bandung.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B005', 'Bumi Manusia', 'Sejarah', 'Pramoedya Ananta Toer', 'Lentera Dipantara', 'Indonesia',
    'Edisi cetak ulang, halaman bersih', 2005, '979-97312-3-2',
    4, 'Roman pertama Tetralogi Buru tentang Minke dan Nyai Ontosoroh di masa kolonial Hindia Belanda.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B006', 'Laut Bercerita', 'Sejarah', 'Leila S. Chudori', 'Kepustakaan Populer Gramedia', 'Indonesia',
    'Kondisi sangat baik', 2017, '978-602-424-694-5',
    6, 'Novel tentang persahabatan, aktivisme mahasiswa, dan keluarga yang menanti kepulangan.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B007', 'Filosofi Teras', 'Pengembangan Diri', 'Henry Manampiring', 'Penerbit Buku Kompas', 'Indonesia',
    'Softcover, kondisi mulus', 2018, '978-602-412-518-9',
    7, 'Pengantar filsafat Stoa untuk menghadapi kecemasan dan emosi negatif sehari-hari.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B008', 'Atomic Habits', 'Pengembangan Diri', 'James Clear', 'Gramedia Pustaka Utama', 'Indonesia',
    'Stok habis terpinjam', 2019, '978-602-06-3317-6',
    0, 'Panduan praktis membangun kebiasaan baik dan menghentikan kebiasaan buruk secara bertahap.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B009', 'Perahu Kertas', 'Romantis', 'Dee Lestari', 'Bentang Pustaka', 'Indonesia',
    'Kondisi baik', 2009, '978-979-1227-78-0',
    2, 'Kisah Kugy dan Keenan dalam menemukan jati diri, impian, dan cinta.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B010', 'Negeri 5 Menara', 'Pendidikan', 'Ahmad Fuadi', 'Gramedia Pustaka Utama', 'Indonesia',
    'Sampul sedikit terlipat', 2009, '978-979-22-4861-6',
    4, 'Perjalanan enam santri dari berbagai daerah di Pondok Madani dengan semangat man jadda wajada.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  ),
  (
    'B011', 'Pulang', 'Petualangan', 'Tere Liye', 'Republika Penerbit', 'Indonesia',
    'Menunggu restok', 2015, '978-602-0822-12-9',
    0, 'Kisah Bujang dalam menemukan arti pulang setelah menapaki dunia bayangan.',
    NULL, '2026-12-09 00:00:00.000', '2026-12-09 00:00:00.000'
  )
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  genre = VALUES(genre),
  author = VALUES(author),
  publisher = VALUES(publisher),
  language = VALUES(language),
  physical_description = VALUES(physical_description),
  publication_year = VALUES(publication_year),
  isbn_issn = VALUES(isbn_issn),
  stock = VALUES(stock),
  synopsis = VALUES(synopsis),
  updated_at = VALUES(updated_at);
