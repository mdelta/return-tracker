import {
  CARRIER_IMAGE_MAX_EDGE,
  CARRIER_IMAGE_QUALITY,
  type CarrierAppearanceOverride,
  FALLBACK_CARRIER_COLOR,
  type ResolvedCarrierAppearance,
  normalizeHexColor,
} from '../model/carrier-appearance';
import type { CarrierAppearanceStore } from '../ports/carrier-appearance-store';
import type { IdGenerator } from '../ports/id-generator';
import type { ImageProcessor } from '../ports/image-processor';
import type { PhotoSource, PhotoSourceKind } from '../ports/photo-source';
import type { PhotoStore } from '../ports/photo-store';

import type { CarrierRegistry } from './carrier-registry';

/** Manages per-carrier list ribbon colors and optional user-supplied carrier images. */
export class CarrierAppearanceService {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly registry: CarrierRegistry,
    private readonly store: CarrierAppearanceStore,
    private readonly imageStore: PhotoStore,
    private readonly photoSource: PhotoSource,
    private readonly imageProcessor: ImageProcessor,
    private readonly ids: IdGenerator,
  ) {}

  async list(): Promise<ResolvedCarrierAppearance[]> {
    const overrides = await this.store.load();
    return this.registry.list().map((carrier) => this.resolve(carrier.id, overrides[carrier.id]));
  }

  async resolveAll(): Promise<ReadonlyMap<string, ResolvedCarrierAppearance>> {
    const items = await this.list();
    return new Map(items.map((item) => [item.carrierId, item]));
  }

  async get(carrierId: string): Promise<ResolvedCarrierAppearance> {
    const overrides = await this.store.load();
    return this.resolve(carrierId, overrides[carrierId]);
  }

  async setColor(carrierId: string, color: string): Promise<ResolvedCarrierAppearance> {
    const normalized = normalizeHexColor(color);
    if (!normalized) {
      throw new Error(`Invalid hex color: ${color}`);
    }
    const defaultColor = this.defaultColorFor(carrierId);
    return this.updateOverride(carrierId, (existing) => ({
      ...existing,
      color: normalized === defaultColor ? undefined : normalized,
    }));
  }

  async resetColor(carrierId: string): Promise<ResolvedCarrierAppearance> {
    return this.updateOverride(carrierId, (existing) => ({
      ...existing,
      color: undefined,
    }));
  }

  async setImageFromSource(carrierId: string, source: PhotoSourceKind): Promise<ResolvedCarrierAppearance | undefined> {
    const raw = await this.photoSource.pick(source);
    if (!raw) {
      return undefined;
    }
    return this.setImage(carrierId, raw);
  }

  async setImage(carrierId: string, image: Uint8Array): Promise<ResolvedCarrierAppearance> {
    const resized = await this.imageProcessor.resize(image, CARRIER_IMAGE_MAX_EDGE, CARRIER_IMAGE_QUALITY);
    const id = this.ids.next();
    await this.imageStore.write(id, resized);
    try {
      return await this.updateOverride(carrierId, (existing) => ({ ...existing, imageId: id }));
    } catch (error) {
      await this.imageStore.delete(id);
      throw error;
    }
  }

  async removeImage(carrierId: string): Promise<ResolvedCarrierAppearance> {
    return this.updateOverride(carrierId, (existing) => ({ ...existing, imageId: undefined }));
  }

  async reset(carrierId: string): Promise<ResolvedCarrierAppearance> {
    return this.updateOverride(carrierId, () => ({}));
  }

  readImage(imageId: string): Promise<Uint8Array | undefined> {
    return this.imageStore.read(imageId);
  }

  private defaultColorFor(carrierId: string): string {
    return this.registry.get(carrierId)?.defaultColor ?? FALLBACK_CARRIER_COLOR;
  }

  private resolve(carrierId: string, override?: CarrierAppearanceOverride): ResolvedCarrierAppearance {
    const defaultColor = this.defaultColorFor(carrierId);
    const customColor = override?.color ? normalizeHexColor(override.color) : undefined;
    const isCustomColor = Boolean(customColor && customColor !== defaultColor);
    return {
      carrierId,
      color: isCustomColor && customColor ? customColor : defaultColor,
      defaultColor,
      imageId: override?.imageId || undefined,
      isCustomColor,
    };
  }

  private updateOverride(
    carrierId: string,
    mutate: (existing: CarrierAppearanceOverride) => CarrierAppearanceOverride,
  ): Promise<ResolvedCarrierAppearance> {
    const run = this.writeQueue.then(async () => {
      const overrides = { ...(await this.store.load()) };
      const previousImageId = overrides[carrierId]?.imageId;
      const next = mutate(overrides[carrierId] ?? {});
      if (next.color || next.imageId) {
        overrides[carrierId] = {
          ...(next.color ? { color: next.color } : {}),
          ...(next.imageId ? { imageId: next.imageId } : {}),
        };
      } else {
        delete overrides[carrierId];
      }
      await this.store.save(overrides);
      if (
        previousImageId &&
        previousImageId !== next.imageId &&
        !Object.values(overrides).some((entry) => entry.imageId === previousImageId)
      ) {
        await this.imageStore.delete(previousImageId);
      }
      return this.resolve(carrierId, overrides[carrierId]);
    });
    this.writeQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
}
