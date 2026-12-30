import { Directory, Encoding, type FilesystemPlugin } from '@capacitor/filesystem';
import type { PreferencesPlugin } from '@capacitor/preferences';

import { isTheme, type Theme } from '../../domain/model/app-settings';
import type { AppSettingsStore } from '../../domain/ports/app-settings-store';

const THEME_KEY = 'theme';
const CARRIER_API_KEYS_PATH = 'secrets/carrier-api-keys.json';

type SecretFilesystem = Pick<FilesystemPlugin, 'readFile' | 'writeFile' | 'deleteFile'>;

/**
 * Stores theme preference in Capacitor Preferences (backed up with UI preferences)
 * and personal carrier API keys in `Directory.Data/secrets/` (excluded from Android backup/transfer).
 */
export class PreferencesAppSettingsStore implements AppSettingsStore {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly preferences: Pick<PreferencesPlugin, 'get' | 'set'>,
    private readonly filesystem: SecretFilesystem,
  ) {}

  async theme(): Promise<Theme> {
    const { value } = await this.preferences.get({ key: THEME_KEY });
    return isTheme(value) ? value : 'system';
  }

  async setTheme(theme: Theme): Promise<void> {
    await this.preferences.set({ key: THEME_KEY, value: theme });
  }

  async carrierApiKey(carrierId: string): Promise<string | undefined> {
    const keys = await this.readApiKeys();
    const trimmed = keys[carrierId]?.trim();
    return trimmed ? trimmed : undefined;
  }

  async setCarrierApiKey(carrierId: string, apiKey: string | undefined): Promise<void> {
    const next = this.writeQueue.then(async () => {
      const keys = await this.readApiKeys();
      const trimmed = apiKey?.trim();
      if (!trimmed) {
        delete keys[carrierId];
      } else {
        keys[carrierId] = trimmed;
      }
      await this.writeApiKeys(keys);
    });
    this.writeQueue = next.catch(() => undefined);
    await next;
  }

  private async readApiKeys(): Promise<Record<string, string>> {
    try {
      const { data } = await this.filesystem.readFile({
        path: CARRIER_API_KEYS_PATH,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      if (typeof data !== 'string' || !data.trim()) {
        return {};
      }
      const parsed: unknown = JSON.parse(data);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }
      const result: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === 'string' && value.trim()) {
          result[key] = value.trim();
        }
      }
      return result;
    } catch {
      return {};
    }
  }

  private async writeApiKeys(keys: Record<string, string>): Promise<void> {
    if (Object.keys(keys).length === 0) {
      try {
        await this.filesystem.deleteFile({
          path: CARRIER_API_KEYS_PATH,
          directory: Directory.Data,
        });
      } catch {
        // Ignore when no secret file exists yet.
      }
      return;
    }
    await this.filesystem.writeFile({
      path: CARRIER_API_KEYS_PATH,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
      data: JSON.stringify(keys),
    });
  }
}
