export type SqlValue = string | number | null;

/** Minimal SQL access used by the SQLite adapters; implemented per platform (ADR-0003). */
export interface SqlDatabase {
  execute(sql: string): Promise<void>;
  query<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  transaction<T>(work: (tx: SqlDatabase) => Promise<T>): Promise<T>;
}
