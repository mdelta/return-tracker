import type { ReturnItem } from '../model/return-item';
import {
  CarrierStatusError,
  type CarrierStatusProvider,
  type CarrierStatusResult,
} from '../ports/carrier-status-provider';
import type { ReturnRepository } from '../ports/return-repository';

import { ReturnService } from './return-service';
import { StatusSyncService } from './status-sync-service';

function createFixture(providers: CarrierStatusProvider[]) {
  const store = new Map<string, ReturnItem>();
  const repository: ReturnRepository = {
    list: async () => [...store.values()],
    get: async (id) => store.get(id),
    save: async (item) => {
      store.set(item.id, item);
    },
    delete: async (id) => {
      store.delete(id);
    },
  };
  let seq = 0;
  const returnService = new ReturnService(
    repository,
    { now: () => '2026-12-30T12:00:00.000Z' },
    { next: () => `ret-${++seq}` },
  );
  const syncService = new StatusSyncService(returnService, providers);
  return { returnService, syncService };
}

describe('StatusSyncService', () => {
  it('updates return status, statusSource, carrierStatusText, and lastCheckedAt on success', async () => {
    const dhlProvider: CarrierStatusProvider = {
      carrierId: 'dhl',
      requiresApiKey: true,
      isConfigured: vi.fn(async () => true),
      fetchStatus: vi.fn(async () => ({
        status: 'in_transit' as const,
        rawStatusText: 'Processed at parcel center',
        checkedAt: '2026-12-30T12:05:00.000Z',
      })),
    };
    const { returnService, syncService } = createFixture([dhlProvider]);
    const created = await returnService.create({
      shopName: 'Zalando',
      trackingCode: '00340434161094042557',
      carrierId: 'dhl',
    });

    const outcome = await syncService.refreshOne(created.id);

    expect(outcome?.updated).toBe(true);
    expect(outcome?.item).toMatchObject({
      status: 'in_transit',
      statusSource: 'api',
      carrierStatusText: 'Processed at parcel center',
      lastCheckedAt: '2026-12-30T12:05:00.000Z',
    });
  });

  it('preserves refunded status instead of downgrading to delivered', async () => {
    const dhlProvider: CarrierStatusProvider = {
      carrierId: 'dhl',
      requiresApiKey: true,
      isConfigured: vi.fn(async () => true),
      fetchStatus: vi.fn(async () => ({
        status: 'delivered' as const,
        rawStatusText: 'Delivered to recipient',
        checkedAt: '2026-12-30T12:05:00.000Z',
      })),
    };
    const { returnService, syncService } = createFixture([dhlProvider]);
    const created = await returnService.create({
      shopName: 'Amazon',
      trackingCode: '233049989333',
      carrierId: 'dhl',
      status: 'refunded',
    });

    const outcome = await syncService.refreshOne(created.id);

    expect(outcome?.updated).toBe(true);
    expect(outcome?.item.status).toBe('refunded');
    expect(outcome?.item.carrierStatusText).toBe('Delivered to recipient');
  });

  it('preserves manual status and returns error code on provider failure or missing key', async () => {
    const dhlProvider: CarrierStatusProvider = {
      carrierId: 'dhl',
      requiresApiKey: true,
      isConfigured: vi.fn(async () => false),
      fetchStatus: vi.fn(),
    };
    const { returnService, syncService } = createFixture([dhlProvider]);
    const created = await returnService.create({
      shopName: 'Zalando',
      trackingCode: '00340434161094042557',
      carrierId: 'dhl',
      status: 'dropped_off',
    });

    expect(await syncService.refreshOne(created.id)).toMatchObject({
      updated: false,
      error: 'missingApiKey',
      item: { status: 'dropped_off', statusSource: 'manual' },
    });

    vi.mocked(dhlProvider.isConfigured).mockResolvedValue(true);
    vi.mocked(dhlProvider.fetchStatus).mockRejectedValueOnce(new CarrierStatusError('rateLimited'));

    expect(await syncService.refreshOne(created.id)).toMatchObject({
      updated: false,
      error: 'rateLimited',
      item: { status: 'dropped_off', statusSource: 'manual' },
    });
  });

  it('refreshes only active configured returns during batch sync', async () => {
    const dhlProvider: CarrierStatusProvider = {
      carrierId: 'dhl',
      requiresApiKey: true,
      isConfigured: vi.fn(async () => true),
      fetchStatus: vi.fn(async () => ({
        status: 'delivered' as const,
        rawStatusText: 'Delivered',
        checkedAt: '2026-12-30T12:10:00.000Z',
      })),
    };
    const { returnService, syncService } = createFixture([dhlProvider]);
    await returnService.create({ shopName: 'DHL Active', trackingCode: '00340434161094042557', carrierId: 'dhl' });
    await returnService.create({
      shopName: 'DHL Archived',
      trackingCode: '233049989333',
      carrierId: 'dhl',
      archived: true,
    });
    await returnService.create({
      shopName: 'Hermes Active',
      trackingCode: 'H1001234567890123456',
      carrierId: 'hermes',
    });

    const summary = await syncService.refreshAllActive();

    expect(summary).toEqual({ refreshed: 1, skipped: 1, failed: 0 });
    expect(dhlProvider.fetchStatus).toHaveBeenCalledTimes(1);
  });

  it('preserves a concurrent refund saved while a carrier lookup is in flight', async () => {
    let releaseLookup!: () => void;
    const dhlProvider: CarrierStatusProvider = {
      carrierId: 'dhl',
      requiresApiKey: true,
      isConfigured: vi.fn(async () => true),
      fetchStatus: vi.fn(
        () =>
          new Promise<CarrierStatusResult>((resolve) => {
            releaseLookup = () =>
              resolve({
                status: 'delivered',
                rawStatusText: 'Delivered',
                checkedAt: '2026-12-30T12:15:00.000Z',
              });
          }),
      ),
    };
    const { returnService, syncService } = createFixture([dhlProvider]);
    const created = await returnService.create({
      shopName: 'Zalando',
      trackingCode: '00340434161094042557',
      carrierId: 'dhl',
      status: 'in_transit',
    });

    const pending = syncService.refreshOne(created.id);
    await vi.waitFor(() => expect(releaseLookup).toBeDefined());
    await returnService.setStatus(created.id, 'refunded');
    releaseLookup();

    const outcome = await pending;
    expect(outcome?.updated).toBe(true);
    expect(outcome?.item.status).toBe('refunded');
    expect(outcome?.item.carrierStatusText).toBe('Delivered');
  });

  it('discards stale carrier result when tracking code changes during lookup', async () => {
    let releaseLookup!: () => void;
    const dhlProvider: CarrierStatusProvider = {
      carrierId: 'dhl',
      requiresApiKey: true,
      isConfigured: vi.fn(async () => true),
      fetchStatus: vi.fn(
        () =>
          new Promise<CarrierStatusResult>((resolve) => {
            releaseLookup = () =>
              resolve({
                status: 'delivered',
                rawStatusText: 'Old shipment delivered',
                checkedAt: '2026-12-30T12:15:00.000Z',
              });
          }),
      ),
    };
    const { returnService, syncService } = createFixture([dhlProvider]);
    const created = await returnService.create({
      shopName: 'Zalando',
      trackingCode: '00340434161094042557',
      carrierId: 'dhl',
      status: 'created',
    });

    const pending = syncService.refreshOne(created.id);
    await vi.waitFor(() => expect(releaseLookup).toBeDefined());
    await returnService.update(created.id, {
      shopName: 'Zalando',
      trackingCode: '233049989333',
      carrierId: 'dhl',
      status: 'created',
    });
    releaseLookup();

    const outcome = await pending;
    expect(outcome?.updated).toBe(false);
    expect(outcome?.error).toBeUndefined();
    const persisted = await returnService.get(created.id);
    expect(persisted?.status).toBe('created');
    expect(persisted?.carrierStatusText).toBeUndefined();
  });
});
