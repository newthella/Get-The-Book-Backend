const GENRES = Object.freeze([
  'Petualangan',
  'Romantis',
  'Komedi',
  'Fantasi',
  'Misteri',
  'Horor',
  'Fiksi Ilmiah',
  'Sejarah',
  'Biografi',
  'Pengembangan Diri',
  'Pendidikan',
  'Agama',
  'Anak-anak',
  'Lainnya',
]);

const LANGUAGES = Object.freeze([
  'Indonesia',
  'Inggris',
  'Arab',
  'Mandarin',
  'Jepang',
  'Daerah',
  'Lainnya',
]);

const STATUSES = Object.freeze({
  AVAILABLE: Object.freeze({ value: 'AVAILABLE', label: 'Tersedia' }),
  UNAVAILABLE: Object.freeze({ value: 'UNAVAILABLE', label: 'Tidak Tersedia' }),
});

module.exports = {
  GENRES,
  LANGUAGES,
  STATUSES,
};
