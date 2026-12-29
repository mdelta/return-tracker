import type { FilesystemPlugin } from '@capacitor/filesystem';
import { Directory } from '@capacitor/filesystem';

import type { PhotoStore } from '../../domain/ports/photo-store';

import { fromBase64, toBase64 } from './base64';

const DEFAULT_PHOTO_DIR = 'photos';
const EXTENSION = '.jpg';

/**
 * `PhotoStore` storing resized JPEG images in `Directory.Data` as `<directory>/<id>.jpg` (ADR-0003),
 * included automatically in Android Auto Backup (ADR-0007).
 */
export class FilesystemPhotoStore implements PhotoStore {
  constructor(
    private readonly filesystem: Pick<FilesystemPlugin, 'writeFile' | 'readFile' | 'deleteFile' | 'readdir'>,
    private readonly directoryName = DEFAULT_PHOTO_DIR,
  ) {}

  async write(id: string, data: Uint8Array): Promise<void> {
    await this.filesystem.writeFile({ ...this.location(id), data: toBase64(data), recursive: true });
  }

  async read(id: string): Promise<Uint8Array | undefined> {
    try {
      const { data } = await this.filesystem.readFile(this.location(id));
      return typeof data === 'string' ? fromBase64(data) : new Uint8Array(await data.arrayBuffer());
    } catch {
      return undefined;
    }
  }

  async delete(id: string): Promise<void> {
    await this.filesystem.deleteFile(this.location(id)).catch(() => undefined);
  }

  async list(): Promise<string[]> {
    try {
      const { files } = await this.filesystem.readdir({ path: this.directoryName, directory: Directory.Data });
      return files
        .map((file) => file.name)
        .filter((name) => name.endsWith(EXTENSION))
        .map((name) => name.slice(0, -EXTENSION.length));
    } catch {
      return [];
    }
  }

  private location(id: string): { path: string; directory: Directory } {
    return { path: `${this.directoryName}/${id}${EXTENSION}`, directory: Directory.Data };
  }
}
