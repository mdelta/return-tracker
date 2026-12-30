import type { Theme } from '../model/app-settings';

/** Local persistence port for user preferences and optional personal carrier API keys. */
export interface AppSettingsStore {
  theme(): Promise<Theme>;
  setTheme(theme: Theme): Promise<void>;
  carrierApiKey(carrierId: string): Promise<string | undefined>;
  setCarrierApiKey(carrierId: string, apiKey: string | undefined): Promise<void>;
}
