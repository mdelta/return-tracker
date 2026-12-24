import type { SqlDatabase } from './sql-database';

export interface Migration {
  readonly version: number;
  readonly statements: readonly string[];
}

/** Append-only SQLite schema migrations (ADR-0003, ADR-0006). Released migrations are never edited. */
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE return_item (
        id TEXT PRIMARY KEY NOT NULL,
        tracking_code TEXT NOT NULL,
        barcode_value TEXT,
        barcode_type TEXT,
        carrier_id TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL,
        status_source TEXT NOT NULL,
        carrier_status_text TEXT,
        last_checked_at TEXT,
        refund_amount REAL,
        currency TEXT NOT NULL,
        return_deadline TEXT,
        tracking_url_override TEXT,
        archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE photo (
        id TEXT PRIMARY KEY NOT NULL,
        return_item_id TEXT NOT NULL REFERENCES return_item(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE INDEX idx_return_item_archived_updated ON return_item(archived, updated_at DESC)`,
      `CREATE INDEX idx_photo_return_item ON photo(return_item_id, position)`,
    ],
  },
];

export async function migrate(db: SqlDatabase, migrations: readonly Migration[] = MIGRATIONS): Promise<void> {
  await db.execute(
    `CREATE TABLE IF NOT EXISTS schema_migration (
      version INTEGER PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL
    )`,
  );
  const appliedRows = await db.query<{ version: number }>('SELECT version FROM schema_migration');
  const applied = new Set(appliedRows.map((row) => row.version));

  for (const migration of migrations) {
    if (applied.has(migration.version)) {
      continue;
    }
    await db.transaction(async (tx) => {
      for (const statement of migration.statements) {
        await tx.execute(statement);
      }
      await tx.run('INSERT INTO schema_migration (version, applied_at) VALUES (?, ?)', [
        migration.version,
        new Date().toISOString(),
      ]);
    });
  }
}
