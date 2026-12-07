// PostgreSQL access: one pool, transactions, and snake_case <-> camelCase mapping.
import pg from "pg";

// Return NUMERIC as numbers, DATE/TIME as plain strings (no timezone shifting).
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric
pg.types.setTypeParser(1082, (v) => v); // date  -> "YYYY-MM-DD"
pg.types.setTypeParser(1083, (v) => v); // time  -> "HH:MM:SS"

export type Queryable = Pick<pg.PoolClient, "query">;

export function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  // Every connection works inside the "peoples" schema.
  return new pg.Pool({ connectionString, max: Number(process.env.DB_POOL_MAX ?? 10), options: "-c search_path=peoples,public" });
}

export async function withTransaction<T>(pool: pg.Pool, fn: (tx: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
export const toCamel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Row from Postgres (snake_case) -> DTO shape (camelCase). */
export function rowToDto<T = Record<string, unknown>>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = v instanceof Date ? v.toISOString() : v;
  return out as T;
}

/** Quote a trusted identifier (identifiers only ever come from our own DTO definitions). */
export const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`unsafe identifier: ${name}`);
  return `"${name}"`;
};
