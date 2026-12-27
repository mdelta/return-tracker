import type { CameraPlugin, MediaResult } from '@capacitor/camera';
import { MediaTypeSelection } from '@capacitor/camera';
import type { FilesystemPlugin } from '@capacitor/filesystem';

import type { PhotoSource, PhotoSourceKind } from '../../domain/ports/photo-source';

import { fromBase64 } from './base64';

/**
 * `PhotoSource` via `@capacitor/camera` (system camera app + Android photo picker, no permissions)
 * and `@capacitor/filesystem` for reading shared/imported local image URIs (F-11, ADR-0003).
 */
export class CapacitorPhotoSource implements PhotoSource {
  constructor(
    private readonly camera: Pick<CameraPlugin, 'takePhoto' | 'chooseFromGallery'>,
    private readonly filesystem: Pick<FilesystemPlugin, 'readFile'>,
    private readonly fetchUrl: (url: string) => Promise<Pick<Response, 'arrayBuffer'>> = (url) => fetch(url),
    private readonly revokeObjectUrl: (url: string) => void = (url) => URL.revokeObjectURL(url),
  ) {}

  async pick(source: PhotoSourceKind): Promise<Uint8Array | undefined> {
    let result: MediaResult | undefined;
    try {
      result =
        source === 'camera'
          ? await this.camera.takePhoto({ correctOrientation: true, webUseInput: true })
          : (await this.camera.chooseFromGallery({ mediaType: MediaTypeSelection.Photo, webUseInput: true }))
              .results[0];
    } catch (error) {
      if (error instanceof Error && /cancel/i.test(error.message)) {
        return undefined;
      }
      throw error;
    }
    return result ? this.readResult(result) : undefined;
  }

  async readUri(uri: string): Promise<Uint8Array | undefined> {
    if (!uri) {
      return undefined;
    }
    try {
      const { data } = await this.filesystem.readFile({ path: uri });
      return typeof data === 'string' ? fromBase64(data) : new Uint8Array(await data.arrayBuffer());
    } catch {
      return undefined;
    }
  }

  private async readResult(result: MediaResult): Promise<Uint8Array | undefined> {
    if (result.webPath) {
      try {
        return new Uint8Array(await (await this.fetchUrl(result.webPath)).arrayBuffer());
      } finally {
        if (result.webPath.startsWith('blob:')) {
          this.revokeObjectUrl(result.webPath);
        }
      }
    }
    return result.thumbnail ? fromBase64(result.thumbnail) : undefined;
  }
}
