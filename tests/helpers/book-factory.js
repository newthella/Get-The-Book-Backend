let sequence = 0;

function computeIsbn13CheckDigit(twelveDigits) {
  let sum = 0;
  for (let i = 0; i < twelveDigits.length; i += 1) {
    const weight = i % 2 === 0 ? 1 : 3;
    sum += Number(twelveDigits[i]) * weight;
  }
  return (10 - (sum % 10)) % 10;
}

function generateValidIsbn13(index) {
  const padded = String(index).padStart(6, '0');
  const base = `978602${padded}`;
  const checkDigit = computeIsbn13CheckDigit(base);
  return `978-602-${padded}-${checkDigit}`;
}

function buildBookInput(overrides = {}) {
  sequence += 1;
  const paddedId = String(sequence).padStart(4, '0');
  return {
    id: `T${paddedId}`,
    title: `Buku Uji ${paddedId}`,
    genre: 'Komedi',
    author: `Penulis ${paddedId}`,
    publisher: `Penerbit ${paddedId}`,
    language: 'Indonesia',
    physicalDescription: 'Kondisi baik',
    publicationYear: 2020,
    isbnIssn: generateValidIsbn13(sequence),
    stock: 5,
    synopsis: 'Sinopsis buku uji.',
    ...overrides,
  };
}

function resetBookFactory() {
  sequence = 0;
}

module.exports = {
  buildBookInput,
  resetBookFactory,
};
