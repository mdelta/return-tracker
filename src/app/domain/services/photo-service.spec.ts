import { JPEG_QUALITY, PHOTO_MAX_EDGE } from '../model/photo';
import type { ReturnItem } from '../model/return-item';
import type { ImageProcessor } from '../ports/image-processor';
import type { PhotoSource } from '../ports/photo-source';
import type { PhotoStore } from '../ports/photo-store';
import type { ReturnRepository } from '../ports/return-repository';

import { PhotoService } from './photo-service';
import { ReturnService } from './return-service';

function makeStore(): PhotoStore & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    write: async (id, data) => {
      files.set(id, data);
    },
    read: async (id) => files.get(id),
    delete: async (id) => {
      files.delete(id);
    },
    list: async () => [...files.keys()],
  };
}

function makeRepository(): ReturnRepository & { items: Map<string, ReturnItem> } {
  const items = new Map<string, ReturnItem>();
  return {
    items,
    list: async () => [...items.values()],
    get: async (id) => items.get(id),
    save: async (item) => {
      items.set(item.id, item);
    },
    delete: async (id) => {
      items.delete(id);
    },
  };
}

describe('PhotoService & orphan cleanup', () => {
  it('captures, resizes to <= 1600 px JPEG 80 %, and writes to the photo store', async () => {
    const raw = new Uint8Array([1, 2, 3]);
    const resized = new Uint8Array([9, 8]);
    const source: PhotoSource = {
      pick: vi.fn().mockResolvedValue(raw),
      readUri: vi.fn(),
    };
    const processor: ImageProcessor = {
      resize: vi.fn().mockResolvedValue(resized),
    };
    const store = makeStore();
    const repository = makeRepository();
    const service = new PhotoService(source, processor, store, repository, { next: () => 'photo-1' });

    const id = await service.capture('camera');

    expect(id).toBe('photo-1');
    expect(processor.resize).toHaveBeenCalledWith(raw, PHOTO_MAX_EDGE, JPEG_QUALITY);
    expect(await service.read('photo-1')).toEqual(resized);
  });

  it('returns undefined on cancelled capture and ingests shared image URIs', async () => {
    const source: PhotoSource = {
      pick: vi.fn().mockResolvedValue(undefined),
      readUri: vi.fn().mockResolvedValue(new Uint8Array([4, 5])),
    };
    const processor: ImageProcessor = {
      resize: vi.fn().mockResolvedValue(new Uint8Array([6])),
    };
    const store = makeStore();
    const service = new PhotoService(source, processor, store, makeRepository(), { next: () => 'photo-shared' });

    expect(await service.capture('gallery')).toBeUndefined();
    expect(await service.ingestUri('file:///cache/share.img')).toBe('photo-shared');
    expect(store.files.has('photo-shared')).toBe(true);
  });

  it('prunes orphaned photos on save, removal, and return deletion', async () => {
    const store = makeStore();
    const repository = makeRepository();
    await store.write('p-keep', new Uint8Array([1]));
    await store.write('p-drop', new Uint8Array([2]));
    await store.write('p-stale', new Uint8Array([3]));

    let counter = 0;
    const returnService = new ReturnService(
      repository,
      { now: () => '2026-12-27T10:00:00.000Z' },
      { next: () => `ret-${++counter}` },
      store,
    );

    const created = await returnService.create({
      shopName: 'Zalando',
      trackingCode: '00340434161094042557',
      carrierId: 'dhl',
      photos: [
        { id: 'p-keep', role: 'receipt' },
        { id: 'p-drop', role: 'label' },
      ],
    });
    expect([...store.files.keys()]).toEqual(['p-keep', 'p-drop']);

    await returnService.removePhoto(created.id, 'p-drop');
    expect([...store.files.keys()]).toEqual(['p-keep']);

    await returnService.delete(created.id);
    expect([...store.files.keys()]).toEqual([]);
  });
});
