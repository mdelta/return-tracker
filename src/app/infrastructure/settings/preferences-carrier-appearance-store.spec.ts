import type { PreferencesPlugin } from '@capacitor/preferences';

import { PreferencesCarrierAppearanceStore } from './preferences-carrier-appearance-store';

describe('PreferencesCarrierAppearanceStore', () => {
  function makeStore() {
    const data = new Map<string, string>();
    const preferences: Pick<PreferencesPlugin, 'get' | 'set'> = {
      get: vi.fn(async ({ key }) => ({ value: data.get(key) ?? null })),
      set: vi.fn(async ({ key, value }) => {
        data.set(key, value);
      }),
    };
    return { data, preferences, store: new PreferencesCarrierAppearanceStore(preferences) };
  }

  it('returns an empty map when nothing is saved', async () => {
    const { store } = makeStore();
    await expect(store.load()).resolves.toEqual({});
  });

  it('round-trips valid color and image overrides', async () => {
    const { store } = makeStore();
    await store.save({
      dhl: { color: '#112233', imageId: 'img-1' },
      hermes: { color: '#0091D5' },
    });

    await expect(store.load()).resolves.toEqual({
      dhl: { color: '#112233', imageId: 'img-1' },
      hermes: { color: '#0091D5' },
    });
  });

  it('ignores malformed JSON or invalid override values', async () => {
    const { data, store } = makeStore();
    data.set('carrierAppearance', '{not-json');
    await expect(store.load()).resolves.toEqual({});

    data.set('carrierAppearance', JSON.stringify({ dhl: { color: 'bad', imageId: '  ' }, dpd: { color: '#dc0032' } }));
    await expect(store.load()).resolves.toEqual({ dpd: { color: '#DC0032' } });
  });
});
