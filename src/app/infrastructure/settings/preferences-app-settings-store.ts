import type { PreferencesPlugin } from '@capacitor/preferences';

import { isTheme, type Theme } from '../../domain/model/app-settings';
import type { AppSettingsStore } from '../../domain/ports/app-settings-store';

const THEME_KEY = 'theme';
const CARRIER_API_KEY_PREFIX = 'carrierApiKey:';

/** Stores theme preference and local-only personal carrier API keys in Capacitor Preferences. */
export class PreferencesAppSettingsStore implements AppSettingsStore {
  constructor(private readonly preferences: Pick<PreferencesPlugin, 'get' | 'set' | 'remove'>) {}

  async theme(): Promise<Theme> {
    const { value } = await this.preferences.get({ key: THEME_KEY });
    return isTheme(value) ? value : 'system';
  }

  async setTheme(theme: Theme): Promise<void> {
    await this.preferences.set({ key: THEME_KEY, value: theme });
  }

  async carrierApiKey(carrierId: string): Promise<string | undefined> {
    const { value } = await this.preferences.get({ key: `${CARRIER_API_KEY_PREFIX}${carrierId}` });
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  }

  async setCarrierApiKey(carrierId: string, apiKey: string | undefined): Promise<void> {
    const key = `${CARRIER_API_KEY_PREFIX}${carrierId}`;
    const trimmed = apiKey?.trim();
    if (!trimmed) {
      await this.preferences.remove({ key });
      return;
    }
    await this.preferences.set({ key, value: trimmed });
  }
}
