import { Directory, type FilesystemPlugin } from '@capacitor/filesystem';

import { FilesystemPhotoStore } from './filesystem-photo-store';

describe('FilesystemPhotoStore', () => {
  it('writes, reads, lists, and deletes JPEG files under Directory.Data/photos/', async () => {
    const files = new Map<string, string>();
    const filesystem: Pick<FilesystemPlugin, 'writeFile' | 'readFile' | 'deleteFile' | 'readdir'> = {
      writeFile: vi.fn(async ({ path, data }) => {
        files.set(path, String(data));
        return { uri: `file://${path}` };
      }),
      readFile: vi.fn(async ({ path }) => {
        const data = files.get(path);
        if (data === undefined) {
          throw new Error('not found');
        }
        return { data };
      }),
      deleteFile: vi.fn(async ({ path }) => {
        files.delete(path);
      }),
      readdir: vi.fn(async () => ({
        files: [...files.keys()].map((p) => ({
          name: p.replace(/^photos\//, ''),
          type: 'file' as const,
          size: 1,
          ctime: 0,
          mtime: 0,
          uri: `file://${p}`,
        })),
      })),
    };

    const store = new FilesystemPhotoStore(filesystem);
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

    await store.write('abc', bytes);
    expect(filesystem.writeFile).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'photos/abc.jpg', directory: Directory.Data, recursive: true }),
    );
    expect(await store.read('abc')).toEqual(bytes);
    expect(await store.read('missing')).toBeUndefined();
    expect(await store.list()).toEqual(['abc']);

    await store.delete('abc');
    expect(await store.list()).toEqual([]);
  });
});
