import { Injectable, Pipe, type PipeTransform, inject } from '@angular/core';

import { toBase64 } from '../../infrastructure/photos/base64';
import { PHOTO_STORE } from '../../infrastructure/providers';

const NONE = Promise.resolve(undefined);

/** Caches data URLs for stored JPEG photos (photo binaries are immutable per id). */
@Injectable({ providedIn: 'root' })
export class PhotoUrls {
  private readonly store = inject(PHOTO_STORE);
  private readonly cache = new Map<string, Promise<string | undefined>>();

  url(id: string): Promise<string | undefined> {
    let cached = this.cache.get(id);
    if (!cached) {
      cached = this.store.read(id).then((data) => (data ? `data:image/jpeg;base64,${toBase64(data)}` : undefined));
      this.cache.set(id, cached);
    }
    return cached;
  }

  evict(id: string): void {
    this.cache.delete(id);
  }
}

/** Transforms a stored photo id into a cached data URL promise (`photo.id | photoUrl | async`). */
@Pipe({ name: 'photoUrl' })
export class PhotoUrlPipe implements PipeTransform {
  private readonly urls = inject(PhotoUrls);

  transform(id: string | undefined): Promise<string | undefined> {
    return id ? this.urls.url(id) : NONE;
  }
}
