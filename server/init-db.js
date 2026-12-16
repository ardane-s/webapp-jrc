import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './env.js';
import { getPool, getLastDbError } from './db.js';

async function main() {
  const pool = await getPool();
  if (!pool) {
    console.error('Failed to connect to PostgreSQL:', getLastDbError());
    console.error('Make sure PostgreSQL is running, `npm install` was run, and `.env` is configured.');
    process.exit(1);
  }

  const schemaSql = fs.readFileSync(path.join(ROOT_DIR, 'db', 'schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(ROOT_DIR, 'db', 'seed.sql'), 'utf8');

  await pool.query(schemaSql);
  await pool.query(seedSql);
  console.log('PostgreSQL schema and seed data initialized successfully.');
  await pool.end();
}

main().catch((error) => {
  console.error('Database initialization failed:', error);
  process.exit(1);
});
