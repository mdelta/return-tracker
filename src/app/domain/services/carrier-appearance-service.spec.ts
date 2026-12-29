import {
  CARRIER_IMAGE_MAX_EDGE,
  CARRIER_IMAGE_QUALITY,
  type CarrierAppearanceOverride,
} from '../model/carrier-appearance';
import type { CarrierAppearanceStore } from '../ports/carrier-appearance-store';
import type { ImageProcessor } from '../ports/image-processor';
import type { PhotoSource } from '../ports/photo-source';
import type { PhotoStore } from '../ports/photo-store';

import { CarrierAppearanceService } from './carrier-appearance-service';
import { CarrierRegistry } from './carrier-registry';

function createFixture() {
  let overrides: Record<string, CarrierAppearanceOverride> = {};
  const store: CarrierAppearanceStore = {
    load: vi.fn(async () => ({ ...overrides })),
    save: vi.fn(async (next) => {
      overrides = { ...next };
    }),
  };

  const files = new Map<string, Uint8Array>();
  const imageStore: PhotoStore = {
    write: vi.fn(async (id, data) => {
      files.set(id, data);
    }),
    read: vi.fn(async (id) => files.get(id)),
    delete: vi.fn(async (id) => {
      files.delete(id);
    }),
    list: vi.fn(async () => [...files.keys()]),
  };

  const photoSource: PhotoSource = {
    pick: vi.fn(),
    readUri: vi.fn(),
  };

  const imageProcessor: ImageProcessor = {
    resize: vi.fn(async (bytes) => new Uint8Array([...bytes, 0xff])),
  };

  let seq = 0;
  const ids = { next: () => `img-${++seq}` };

  const service = new CarrierAppearanceService(
    new CarrierRegistry(),
    store,
    imageStore,
    photoSource,
    imageProcessor,
    ids,
  );

  return { service, store, imageStore, photoSource, imageProcessor, files };
}

describe('CarrierAppearanceService', () => {
  it('returns default colors for all DACH carriers when no overrides exist', async () => {
    const { service } = createFixture();
    const list = await service.list();

    expect(list.length).toBeGreaterThanOrEqual(9);
    const dhl = list.find((c) => c.carrierId === 'dhl');
    expect(dhl).toEqual({
      carrierId: 'dhl',
      color: '#FFCC00',
      defaultColor: '#FFCC00',
      imageId: undefined,
      isCustomColor: false,
    });
  });

  it('persists normalized custom hex colors and resets to default when matching default color', async () => {
    const { service, store } = createFixture();

    const updated = await service.setColor('dhl', '#12ab34');
    expect(updated.color).toBe('#12AB34');
    expect(updated.isCustomColor).toBe(true);

    const resetViaColor = await service.setColor('dhl', '#ffcc00');
    expect(resetViaColor.color).toBe('#FFCC00');
    expect(resetViaColor.isCustomColor).toBe(false);
    expect(await store.load()).toEqual({});
  });

  it('rejects invalid hex colors', async () => {
    const { service } = createFixture();

    await expect(service.setColor('dhl', 'yellow')).rejects.toThrow(/invalid hex color/i);
    await expect(service.setColor('dhl', '#FFF')).rejects.toThrow(/invalid hex color/i);
  });

  it('resizes, stores, replaces, and removes custom carrier images while pruning unused files', async () => {
    const { service, photoSource, imageProcessor, files } = createFixture();

    vi.mocked(photoSource.pick).mockResolvedValueOnce(new Uint8Array([1, 2]));
    const first = await service.setImageFromSource('dhl', 'gallery');
    expect(first?.imageId).toBe('img-1');
    expect(imageProcessor.resize).toHaveBeenCalledWith(
      new Uint8Array([1, 2]),
      CARRIER_IMAGE_MAX_EDGE,
      CARRIER_IMAGE_QUALITY,
    );
    expect(files.has('img-1')).toBe(true);

    vi.mocked(photoSource.pick).mockResolvedValueOnce(new Uint8Array([3, 4]));
    const replaced = await service.setImageFromSource('dhl', 'gallery');
    expect(replaced?.imageId).toBe('img-2');
    expect(files.has('img-1')).toBe(false);
    expect(files.has('img-2')).toBe(true);

    const removed = await service.removeImage('dhl');
    expect(removed.imageId).toBeUndefined();
    expect(files.size).toBe(0);
  });

  it('returns undefined when image selection is canceled', async () => {
    const { service, photoSource } = createFixture();
    vi.mocked(photoSource.pick).mockResolvedValueOnce(undefined);

    await expect(service.setImageFromSource('hermes', 'gallery')).resolves.toBeUndefined();
  });

  it('does not delete a concurrently uploaded image when another carrier removes its image', async () => {
    const { service, imageStore, files } = createFixture();
    await service.setImage('hermes', new Uint8Array([1]));

    let releaseWrite!: () => void;
    const writePending = new Promise<void>((resolve) => {
      releaseWrite = resolve;
    });
    const originalWrite = imageStore.write;
    vi.mocked(imageStore.write).mockImplementationOnce(async (id, data) => {
      await originalWrite(id, data);
      await writePending;
    });

    const upload = service.setImage('dhl', new Uint8Array([2]));
    await Promise.resolve();
    await Promise.resolve();

    await service.removeImage('hermes');
    releaseWrite();
    const dhl = await upload;

    expect(dhl.imageId).toBe('img-2');
    expect(files.has('img-1')).toBe(false);
    expect(files.has('img-2')).toBe(true);
  });
});
