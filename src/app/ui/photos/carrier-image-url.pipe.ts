import { Injectable, Pipe, type PipeTransform, inject } from '@angular/core';

import { toBase64 } from '../../infrastructure/photos/base64';
import { CARRIER_IMAGE_STORE } from '../../infrastructure/providers';

const NONE = Promise.resolve(undefined);

/** Caches data URLs for stored custom carrier images. */
@Injectable({ providedIn: 'root' })
export class CarrierImageUrls {
  private readonly store = inject(CARRIER_IMAGE_STORE);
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

/** Transforms a stored carrier image id into a cached data URL promise. */
@Pipe({ name: 'carrierImageUrl' })
export class CarrierImageUrlPipe implements PipeTransform {
  private readonly urls = inject(CarrierImageUrls);

  transform(id: string | undefined): Promise<string | undefined> {
    return id ? this.urls.url(id) : NONE;
  }
}
