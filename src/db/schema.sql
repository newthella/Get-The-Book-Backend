CREATE DATABASE IF NOT EXISTS `__DB_NAME__`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `__DB_NAME__`;

CREATE TABLE IF NOT EXISTS books (
  id VARCHAR(20) NOT NULL,
  title VARCHAR(255) NOT NULL,
  genre VARCHAR(50) NOT NULL,
  author VARCHAR(255) NOT NULL,
  publisher VARCHAR(255) NOT NULL,
  language VARCHAR(50) NOT NULL,
  physical_description VARCHAR(500) NULL,
  publication_year SMALLINT UNSIGNED NOT NULL,
  isbn_issn VARCHAR(20) NOT NULL,
  isbn_issn_digits VARCHAR(13) GENERATED ALWAYS AS (REPLACE(isbn_issn, '-', '')) STORED,
  stock SMALLINT UNSIGNED NOT NULL,
  synopsis TEXT NULL,
  cover_file VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_books_isbn_issn (isbn_issn_digits),
  KEY idx_books_title (title),
  KEY idx_books_genre (genre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
