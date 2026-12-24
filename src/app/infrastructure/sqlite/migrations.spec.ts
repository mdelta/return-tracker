import { createTestDatabase } from '../../../testing/sql-js-database';

import { migrate } from './migrations';

describe('SQLite migrations', () => {
  it('applies migrations once and creates return_item and photo tables', async () => {
    const db = await createTestDatabase({ migrated: false });

    await migrate(db);
    await migrate(db);

    const versions = await db.query<{ version: number }>('SELECT version FROM schema_migration');
    expect(versions).toEqual([{ version: 1 }]);

    const tables = await db.query<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('return_item', 'photo') ORDER BY name",
    );
    expect(tables.map((t) => t.name)).toEqual(['photo', 'return_item']);
  });
});
