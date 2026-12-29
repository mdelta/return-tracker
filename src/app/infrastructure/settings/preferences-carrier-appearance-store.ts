import type { PreferencesPlugin } from '@capacitor/preferences';

import { type CarrierAppearanceOverride, normalizeHexColor } from '../../domain/model/carrier-appearance';
import type { CarrierAppearanceStore } from '../../domain/ports/carrier-appearance-store';

const STORAGE_KEY = 'carrierAppearance';

/** Persists per-carrier ribbon color and image overrides in `@capacitor/preferences`. */
export class PreferencesCarrierAppearanceStore implements CarrierAppearanceStore {
  constructor(private readonly preferences: Pick<PreferencesPlugin, 'get' | 'set'>) {}

  async load(): Promise<Record<string, CarrierAppearanceOverride>> {
    const { value } = await this.preferences.get({ key: STORAGE_KEY });
    if (!value) {
      return {};
    }
    try {
      const parsed: unknown = JSON.parse(value);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }
      const result: Record<string, CarrierAppearanceOverride> = Object.create(null);
      for (const [carrierId, entry] of Object.entries(parsed as Record<string, unknown>)) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          continue;
        }
        const raw = entry as Record<string, unknown>;
        const color = typeof raw['color'] === 'string' ? normalizeHexColor(raw['color']) : undefined;
        const imageId = typeof raw['imageId'] === 'string' && raw['imageId'].trim() ? raw['imageId'].trim() : undefined;
        if (color || imageId) {
          result[carrierId] = {
            ...(color ? { color } : {}),
            ...(imageId ? { imageId } : {}),
          };
        }
      }
      return result;
    } catch {
      return {};
    }
  }

  async save(overrides: Record<string, CarrierAppearanceOverride>): Promise<void> {
    await this.preferences.set({ key: STORAGE_KEY, value: JSON.stringify(overrides) });
  }
}
