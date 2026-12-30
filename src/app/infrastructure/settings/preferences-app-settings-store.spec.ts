import { PreferencesAppSettingsStore } from './preferences-app-settings-store';

describe('PreferencesAppSettingsStore', () => {
  function createStore() {
    const data = new Map<string, string>();
    const store = new PreferencesAppSettingsStore({
      get: async ({ key }) => ({ value: data.get(key) ?? null }),
      set: async ({ key, value }) => {
        data.set(key, value);
      },
      remove: async ({ key }) => {
        data.delete(key);
      },
    });
    return { store, data };
  }

  it('defaults theme to system and persists valid theme updates', async () => {
    const { store, data } = createStore();
    expect(await store.theme()).toBe('system');

    await store.setTheme('dark');
    expect(await store.theme()).toBe('dark');

    await store.setTheme('light');
    expect(await store.theme()).toBe('light');

    data.set('theme', 'invalid');
    expect(await store.theme()).toBe('system');
  });

  it('stores, trims, and removes per-carrier API keys', async () => {
    const { store, data } = createStore();
    expect(await store.carrierApiKey('dhl')).toBeUndefined();

    await store.setCarrierApiKey('dhl', '  secret-key-123  ');
    expect(await store.carrierApiKey('dhl')).toBe('secret-key-123');
    expect(data.get('carrierApiKey:dhl')).toBe('secret-key-123');

    await store.setCarrierApiKey('dhl', '   ');
    expect(await store.carrierApiKey('dhl')).toBeUndefined();
    expect(data.has('carrierApiKey:dhl')).toBe(false);
  });
});
