import { JPEG_QUALITY, PHOTO_MAX_EDGE } from '../model/photo';
import type { IdGenerator } from '../ports/id-generator';
import type { ImageProcessor } from '../ports/image-processor';
import type { PhotoSource, PhotoSourceKind } from '../ports/photo-source';
import type { PhotoStore } from '../ports/photo-store';
import type { ReturnRepository } from '../ports/return-repository';

/** Captures, resizes, stores, reads, and prunes return receipt/label photos (F-11, ADR-0003). */
export class PhotoService {
  constructor(
    private readonly source: PhotoSource,
    private readonly processor: ImageProcessor,
    private readonly store: PhotoStore,
    private readonly repository: ReturnRepository,
    private readonly ids: IdGenerator,
  ) {}

  /** Captures a photo from camera or gallery, resizes to <= 1600 px JPEG 80 %, and writes it to storage. */
  async capture(source: PhotoSourceKind): Promise<string | undefined> {
    const raw = await this.source.pick(source);
    if (!raw) {
      return undefined;
    }
    return this.ingest(raw);
  }

  /** Reads an existing local image URI (e.g. imported or shared return label), resizes and stores it. */
  async ingestUri(uri: string): Promise<string | undefined> {
    const raw = await this.source.readUri(uri);
    if (!raw) {
      return undefined;
    }
    return this.ingest(raw);
  }

  /** Resizes raw image bytes to <= 1600 px JPEG 80 % and persists them under a new photo id. */
  async ingest(image: Uint8Array): Promise<string> {
    const resized = await this.processor.resize(image, PHOTO_MAX_EDGE, JPEG_QUALITY);
    const id = this.ids.next();
    await this.store.write(id, resized);
    return id;
  }

  read(id: string): Promise<Uint8Array | undefined> {
    return this.store.read(id);
  }

  /** Removes stored photo files no return item references (discarded drafts, removed photos, deleted returns). */
  pruneUnused(): Promise<void> {
    return pruneUnusedPhotos(this.repository, this.store);
  }
}

export async function pruneUnusedPhotos(repository: ReturnRepository, store: PhotoStore): Promise<void> {
  const items = await repository.list();
  const used = new Set(items.flatMap((item) => item.photos.map((photo) => photo.id)));
  for (const id of await store.list()) {
    if (!used.has(id)) {
      await store.delete(id);
    }
  }
}
