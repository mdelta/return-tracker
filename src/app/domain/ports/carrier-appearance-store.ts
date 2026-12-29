import type { CarrierAppearanceOverride } from '../model/carrier-appearance';

/** Persists per-carrier ribbon color and custom image overrides locally. */
export interface CarrierAppearanceStore {
  load(): Promise<Record<string, CarrierAppearanceOverride>>;
  save(overrides: Record<string, CarrierAppearanceOverride>): Promise<void>;
}
