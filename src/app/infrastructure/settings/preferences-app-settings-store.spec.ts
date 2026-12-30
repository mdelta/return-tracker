import { PreferencesAppSettingsStore } from './preferences-app-settings-store';

describe('PreferencesAppSettingsStore', () => {
  function createStore() {
    const prefs = new Map<string, string>();
    const files = new Map<string, string>();
    const store = new PreferencesAppSettingsStore(
      {
        get: async ({ key }) => ({ value: prefs.get(key) ?? null }),
        set: async ({ key, value }) => {
          prefs.set(key, value);
        },
      },
      {
        readFile: async ({ path }) => {
          const data = files.get(path);
          if (data === undefined) {
            throw new Error('File does not exist');
          }
          return { data };
        },
        writeFile: async ({ path, data }) => {
          files.set(path, typeof data === 'string' ? data : '');
          return { uri: path };
        },
        deleteFile: async ({ path }) => {
          files.delete(path);
        },
      },
    );
    return { store, prefs, files };
  }

  it('defaults theme to system and persists valid theme updates in preferences', async () => {
    const { store, prefs } = createStore();
    expect(await store.theme()).toBe('system');

    await store.setTheme('dark');
    expect(await store.theme()).toBe('dark');

    await store.setTheme('light');
    expect(await store.theme()).toBe('light');

    prefs.set('theme', 'invalid');
    expect(await store.theme()).toBe('system');
  });

  it('stores, trims, and removes per-carrier API keys under secrets/ without touching preferences', async () => {
    const { store, prefs, files } = createStore();
    expect(await store.carrierApiKey('dhl')).toBeUndefined();

    await store.setCarrierApiKey('dhl', '  secret-key-123  ');
    expect(await store.carrierApiKey('dhl')).toBe('secret-key-123');
    expect(prefs.size).toBe(0);
    expect(files.get('secrets/carrier-api-keys.json')).toBe('{"dhl":"secret-key-123"}');

    await store.setCarrierApiKey('dhl', '   ');
    expect(await store.carrierApiKey('dhl')).toBeUndefined();
    expect(files.has('secrets/carrier-api-keys.json')).toBe(false);
  });

  it('serializes concurrent API key writes without losing updates', async () => {
    const { store } = createStore();
    await Promise.all([store.setCarrierApiKey('dhl', 'key-dhl'), store.setCarrierApiKey('dpd', 'key-dpd')]);

    expect(await store.carrierApiKey('dhl')).toBe('key-dhl');
    expect(await store.carrierApiKey('dpd')).toBe('key-dpd');
  });
});
