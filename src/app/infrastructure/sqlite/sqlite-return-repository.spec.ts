import { buildReturnItem } from '../../../testing/return-builder';
import { createTestDatabase } from '../../../testing/sql-js-database';

import { SqliteReturnRepository } from './sqlite-return-repository';

describe('SqliteReturnRepository', () => {
  it('saves, reads, lists, updates, and deletes return items with photos', async () => {
    const db = await createTestDatabase();
    const repo = new SqliteReturnRepository(db);

    const item = buildReturnItem({
      id: 'ret-1',
      trackingCode: '00340434161094042557',
      barcodeValue: 'https://dhl.de/retoure/123',
      barcodeType: 'qr',
      carrierId: 'dhl',
      shopName: 'Zalando',
      description: 'Boots',
      status: 'in_transit',
      statusSource: 'api',
      carrierStatusText: 'In transit',
      lastCheckedAt: '2026-12-20T12:00:00.000Z',
      refundAmount: 89.5,
      currency: 'EUR',
      returnDeadline: '2026-12-31',
      trackingUrlOverride: 'https://example.com/track',
      archived: false,
      photos: [
        { id: 'p-1', returnItemId: 'ret-1', role: 'receipt', position: 0 },
        { id: 'p-2', returnItemId: 'ret-1', role: 'label', position: 1 },
      ],
    });

    await repo.save(item);
    expect(await repo.get('ret-1')).toEqual(item);
    expect(await repo.list()).toEqual([item]);

    const updated = {
      ...item,
      shopName: 'Zalando DE',
      archived: true,
      photos: [{ id: 'p-1', returnItemId: 'ret-1', role: 'receipt' as const, position: 0 }],
    };
    await repo.save(updated);
    expect(await repo.get('ret-1')).toEqual(updated);

    await repo.delete('ret-1');
    expect(await repo.get('ret-1')).toBeUndefined();
    expect(await db.query('SELECT * FROM photo')).toEqual([]);
  });
});
