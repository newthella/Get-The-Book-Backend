const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

const SAFE_DB_NAME_PATTERN = /^[A-Za-z0-9_]+$/;

function parseArgs(argv) {
  const action = argv[2];
  const isTest = argv.includes('--test');
  if (action !== 'schema' && action !== 'seed') {
    throw new Error('Usage: node src/db/run-sql.js <schema|seed> [--test]');
  }
  return { action, isTest };
}

function getDbConfig(isTest) {
  const defaultDbName = isTest ? 'get_the_book_test' : 'get_the_book';
  const database = process.env.DB_NAME || defaultDbName;
  if (!SAFE_DB_NAME_PATTERN.test(database)) {
    throw new Error(`Invalid DB_NAME: "${database}". Only letters, numbers, and underscores are allowed.`);
  }
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database,
  };
}

async function run() {
  const { action, isTest } = parseArgs(process.argv);
  const config = getDbConfig(isTest);
  const sqlFile = action === 'schema' ? 'schema.sql' : 'seed.sql';
  let sql = fs.readFileSync(path.join(__dirname, sqlFile), 'utf8');

  if (action === 'schema') {
    sql = sql.replace(/__DB_NAME__/g, config.database);
  }

  const connectionOptions = {
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    multipleStatements: true,
  };
  if (action === 'seed') {
    connectionOptions.database = config.database;
  }

  let connection;
  try {
    connection = await mysql.createConnection(connectionOptions);
    await connection.query(sql);
    console.log(`${action === 'schema' ? 'Schema' : 'Seed'} berhasil dijalankan untuk database "${config.database}".`);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

run().catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
