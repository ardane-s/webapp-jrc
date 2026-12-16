import { loadEnv } from './env.js';

loadEnv();

let poolPromise = null;
let lastDbError = null;

function buildPoolConfig() {
  if (process.env.DATABASE_URL) {
    const isSupabase = /supabase\.(co|com)/i.test(process.env.DATABASE_URL);
    return {
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 8000,
      ...(isSupabase ? { ssl: { rejectUnauthorized: false } } : {})
    };
  }
  return {
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'juragan_roti_canai',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || 'postgres',
    connectionTimeoutMillis: 2500
  };
}

/**
 * Returns a connected PostgreSQL pool if `pg` is installed and reachable,
 * or null when running without an active database connection.
 */
export async function getPool() {
  if (!poolPromise) {
    poolPromise = (async () => {
      try {
        const pgModule = await import('pg');
        const Pool = pgModule.Pool || pgModule.default?.Pool;
        if (!Pool) {
          lastDbError = 'Package "pg" does not export Pool.';
          return null;
        }
        const pool = new Pool(buildPoolConfig());
        await pool.query('SELECT 1');
        lastDbError = null;
        return pool;
      } catch (error) {
        lastDbError = error?.message || 'Unable to connect to PostgreSQL.';
        return null;
      }
    })();
  }
  return poolPromise;
}

/**
 * Queries PostgreSQL or resets cached pool on connection errors so subsequent
 * requests can recover once PostgreSQL comes online.
 */
export async function queryDb(sql, params = []) {
  const pool = await getPool();
  if (!pool) return null;

  try {
    return await pool.query(sql, params);
  } catch (error) {
    lastDbError = error?.message || 'PostgreSQL query failed.';
    poolPromise = null;
    return null;
  }
}

export function getLastDbError() {
  return lastDbError;
}
