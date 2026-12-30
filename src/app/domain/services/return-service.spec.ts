import { InMemoryReturnRepository } from '../../../testing/in-memory-return-repository';
import { buildReturnDraft, buildReturnItem } from '../../../testing/return-builder';

import { ReturnNotFoundError, ReturnService, ReturnValidationError } from './return-service';

function createService(initial = [] as ReturnType<typeof buildReturnItem>[]) {
  let time = 0;
  const times = ['2026-12-20T10:00:00.000Z', '2026-12-20T11:00:00.000Z', '2026-12-20T12:00:00.000Z'];
  let idCounter = 1;
  const repo = new InMemoryReturnRepository(initial);
  const service = new ReturnService(
    repo,
    { now: () => times[Math.min(time++, times.length - 1)] },
    { next: () => `id-${idCounter++}` },
  );
  return { service, repo };
}

describe('ReturnService', () => {
  it('creates a return with trimmed fields, defaults, and timestamps', async () => {
    const { service } = createService();

    const created = await service.create(
      buildReturnDraft({
        trackingCode: '  JJD14100012345  ',
        shopName: '  Zalando  ',
        carrierId: 'dhl',
        description: '  Winter jacket  ',
        refundAmount: 79.95,
        currency: 'eur',
        returnDeadline: '2026-12-31',
        trackingUrlOverride: 'https://example.com/track/123',
      }),
    );

    expect(created).toEqual({
      id: 'id-1',
      trackingCode: 'JJD14100012345',
      barcodeValue: undefined,
      barcodeType: undefined,
      carrierId: 'dhl',
      shopName: 'Zalando',
      description: 'Winter jacket',
      status: 'created',
      statusSource: 'manual',
      refundAmount: 79.95,
      currency: 'EUR',
      returnDeadline: '2026-12-31',
      trackingUrlOverride: 'https://example.com/track/123',
      archived: false,
      photos: [],
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
    });
  });

  it('rejects invalid drafts with typed validation errors', async () => {
    const { service } = createService();

    await expect(
      service.create({
        trackingCode: '   ',
        carrierId: 'dhl',
        shopName: '',
        refundAmount: -5,
        returnDeadline: '2026-02-30',
        trackingUrlOverride: 'javascript:alert(1)',
      }),
    ).rejects.toThrowError(ReturnValidationError);

    try {
      await service.create({
        trackingCode: '',
        carrierId: '',
        shopName: '',
        refundAmount: -1,
        returnDeadline: 'not-a-date',
        trackingUrlOverride: 'ftp://example.com',
      });
    } catch (error) {
      expect(error).toBeInstanceOf(ReturnValidationError);
      expect((error as ReturnValidationError).errors).toEqual([
        'trackingCodeRequired',
        'shopNameRequired',
        'invalidRefundAmount',
        'invalidDeadline',
        'invalidTrackingUrl',
      ]);
    }
  });

  it('lists returns filtered by archived flag, status, and search query, newest first', async () => {
    const older = buildReturnItem({
      id: 'r-1',
      shopName: 'Zalando',
      trackingCode: 'DHL111',
      status: 'dropped_off',
      archived: false,
      updatedAt: '2026-12-19T10:00:00.000Z',
    });
    const newer = buildReturnItem({
      id: 'r-2',
      shopName: 'Otto',
      trackingCode: 'HERMES222',
      description: 'Sneakers',
      status: 'in_transit',
      archived: false,
      updatedAt: '2026-12-20T10:00:00.000Z',
    });
    const archivedItem = buildReturnItem({
      id: 'r-3',
      shopName: 'Zalando',
      trackingCode: 'DHL333',
      status: 'refunded',
      archived: true,
      updatedAt: '2026-12-21T10:00:00.000Z',
    });
    const { service } = createService([older, newer, archivedItem]);

    expect((await service.list({ archived: false })).map((r) => r.id)).toEqual(['r-2', 'r-1']);
    expect((await service.list({ archived: true })).map((r) => r.id)).toEqual(['r-3']);
    expect((await service.list({ archived: false, status: 'dropped_off' })).map((r) => r.id)).toEqual(['r-1']);
    expect((await service.list({ archived: false, query: 'sneak' })).map((r) => r.id)).toEqual(['r-2']);
    expect((await service.list({ archived: false, query: 'dhl111' })).map((r) => r.id)).toEqual(['r-1']);
  });

  it('updates status manually or from an API and preserves/clears carrierStatusText', async () => {
    const item = buildReturnItem({ id: 'r-1' });
    const { service } = createService([item]);

    const fromApi = await service.setStatus('r-1', 'in_transit', {
      source: 'api',
      carrierStatusText: 'Processed at parcel center',
      checkedAt: '2026-12-20T10:30:00.000Z',
    });
    expect(fromApi.status).toBe('in_transit');
    expect(fromApi.statusSource).toBe('api');
    expect(fromApi.carrierStatusText).toBe('Processed at parcel center');
    expect(fromApi.lastCheckedAt).toBe('2026-12-20T10:30:00.000Z');

    const manual = await service.setStatus('r-1', 'refunded');
    expect(manual.status).toBe('refunded');
    expect(manual.statusSource).toBe('manual');
    expect(manual.carrierStatusText).toBeUndefined();
  });

  it('archives, unarchives, edits, and deletes return items', async () => {
    const { service } = createService();
    const created = await service.create(buildReturnDraft());

    const archived = await service.setArchived(created.id, true);
    expect(archived.archived).toBe(true);

    const edited = await service.update(created.id, {
      ...buildReturnDraft(),
      shopName: 'Updated Shop',
      status: 'delivered',
    });
    expect(edited.shopName).toBe('Updated Shop');
    expect(edited.status).toBe('delivered');
    expect(edited.archived).toBe(true);

    await service.delete(created.id);
    expect(await service.get(created.id)).toBeUndefined();
  });

  it('preserves leading and trailing whitespace in explicit barcodeValue', async () => {
    const { service } = createService();
    const created = await service.create(
      buildReturnDraft({
        barcodeType: 'code128',
        barcodeValue: '  RET-123  ',
      }),
    );
    expect(created.barcodeValue).toBe('  RET-123  ');
  });

  it('throws ReturnNotFoundError when updating a missing item', async () => {
    const { service } = createService();
    await expect(service.setArchived('missing', true)).rejects.toThrowError(ReturnNotFoundError);
  });

  it('clears cached carrier status metadata when tracking code or carrier changes', async () => {
    const { service } = createService();
    const created = await service.create({
      trackingCode: '00340434161094042557',
      carrierId: 'dhl',
      shopName: 'Zalando',
    });
    const synced = await service.setStatus(created.id, 'in_transit', {
      source: 'api',
      carrierStatusText: 'Processed at parcel center',
      checkedAt: '2026-12-30T12:05:00.000Z',
    });
    expect(synced.statusSource).toBe('api');
    expect(synced.carrierStatusText).toBe('Processed at parcel center');
    expect(synced.lastCheckedAt).toBe('2026-12-30T12:05:00.000Z');

    const edited = await service.update(created.id, {
      trackingCode: '233049989333',
      carrierId: 'dhl',
      shopName: 'Zalando',
      status: 'in_transit',
    });
    expect(edited.statusSource).toBe('manual');
    expect(edited.carrierStatusText).toBeUndefined();
    expect(edited.lastCheckedAt).toBeUndefined();
  });
});
