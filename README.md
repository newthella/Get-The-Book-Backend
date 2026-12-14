## Software Pendukung

- Node.js 26.7+
- MySQL (lokal, mis. via Homebrew: `brew install mysql && brew services start mysql`)

## Install Project

```bash
npm install
cp .env.example .env
```

Isi `API_KEY` (min. 32 karakter) dan kredensial MySQL di `.env`, lalu buat skema & seed DB:

```bash
npm run db:schema
npm run db:seed
```

## Koneksi ke Frontend

Pastikan nilai pada `.env` sesuai dengan frontend:

```env
PORT=3000
CORS_ORIGINS=http://localhost:5173
API_KEY=<samakan-dengan-API_KEY-frontend>
```

## Run

```bash
npm run dev
```

Atau tanpa nodemon:

```bash
npm start
```

Server berjalan di `http://localhost:3000`.
