import { Pool, PoolClient, QueryResult } from 'pg';
import { getConfig } from './config';

const cfg = getConfig();

// Create a single connection pool.  SSL is enabled when DB_SSL=true.
export const pool = new Pool({
  connectionString: cfg.database.connectionString,
  ssl: cfg.database.ssl ? { rejectUnauthorized: false } : undefined,
});

/**
 * Execute a parameterized query using the global pool.  Intended for simple
 * statements; complex transactions should use withTransaction().
 */
export async function query<T = any>(text: string, params: any[] = []): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

/**
 * Run a function within a database transaction.  The callback receives a
 * PoolClient.  If the callback resolves, the transaction is committed; if it
 * rejects, the transaction is rolled back.
 */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}