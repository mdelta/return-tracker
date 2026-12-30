import type { AppSettingsStore } from '../../domain/ports/app-settings-store';
import { CarrierStatusError } from '../../domain/ports/carrier-status-provider';

import { DhlStatusProvider, type SimpleHttpClient } from './dhl-status-provider';

describe('DhlStatusProvider', () => {
  function createProvider(apiKey: string | undefined, http: SimpleHttpClient) {
    const settingsStore: AppSettingsStore = {
      theme: async () => 'system',
      setTheme: async () => undefined,
      carrierApiKey: async () => apiKey,
      setCarrierApiKey: async () => undefined,
    };
    return new DhlStatusProvider(settingsStore, http, { now: () => '2026-12-30T12:00:00.000Z' });
  }

  it('reports configured state based on stored DHL API key', async () => {
    const http: SimpleHttpClient = { get: vi.fn() };
    expect(await createProvider(undefined, http).isConfigured()).toBe(false);
    expect(await createProvider('my-key', http).isConfigured()).toBe(true);
  });

  it('queries DHL Unified API and maps statusCode to unified ReturnStatus', async () => {
    const http: SimpleHttpClient = {
      get: vi.fn(async () => ({
        status: 200,
        data: {
          shipments: [
            {
              status: {
                statusCode: 'delivered',
                status: 'Delivered',
                description: 'The shipment has been successfully delivered.',
              },
            },
          ],
        },
      })),
    };
    const provider = createProvider('dhl-key-1', http);

    const result = await provider.fetchStatus(' 2330 4998 9333 ');

    expect(http.get).toHaveBeenCalledWith({
      url: 'https://api-eu.dhl.com/track/shipments?trackingNumber=233049989333',
      headers: {
        'DHL-API-Key': 'dhl-key-1',
        Accept: 'application/json',
      },
    });
    expect(result).toEqual({
      status: 'delivered',
      rawStatusText: 'The shipment has been successfully delivered.',
      checkedAt: '2026-12-30T12:00:00.000Z',
    });
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [404, 'notFound'],
    [429, 'rateLimited'],
    [503, 'network'],
  ] as const)('maps HTTP %i to CarrierStatusError(%s)', async (status, expectedCode) => {
    const http: SimpleHttpClient = {
      get: vi.fn(async () => ({ status, data: {} })),
    };
    const provider = createProvider('dhl-key-1', http);

    await expect(provider.fetchStatus('233049989333')).rejects.toEqual(
      expect.objectContaining({ name: 'CarrierStatusError', code: expectedCode }),
    );
  });

  it('throws missingApiKey when no key is configured', async () => {
    const http: SimpleHttpClient = { get: vi.fn() };
    const provider = createProvider(undefined, http);

    await expect(provider.fetchStatus('233049989333')).rejects.toBeInstanceOf(CarrierStatusError);
    expect(http.get).not.toHaveBeenCalled();
  });
});
