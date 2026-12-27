import type { CameraPlugin } from '@capacitor/camera';
import type { FilesystemPlugin } from '@capacitor/filesystem';

import { toBase64 } from './base64';
import { CapacitorPhotoSource } from './capacitor-photo-source';

describe('CapacitorPhotoSource', () => {
  function makeSource() {
    const camera: Pick<CameraPlugin, 'takePhoto' | 'chooseFromGallery'> = {
      takePhoto: vi.fn(),
      chooseFromGallery: vi.fn(),
    };
    const filesystem: Pick<FilesystemPlugin, 'readFile'> = {
      readFile: vi.fn(),
    };
    const fetchUrl = vi.fn();
    return { camera, filesystem, fetchUrl, source: new CapacitorPhotoSource(camera, filesystem, fetchUrl) };
  }

  it('fetches captured camera photo bytes via webPath', async () => {
    const { camera, fetchUrl, source } = makeSource();
    vi.mocked(camera.takePhoto).mockResolvedValue({
      webPath: 'blob:camera-1',
    } as never);
    fetchUrl.mockResolvedValue({ arrayBuffer: async () => new Uint8Array([7, 8, 9]).buffer });

    await expect(source.pick('camera')).resolves.toEqual(new Uint8Array([7, 8, 9]));
  });

  it('returns undefined when camera or gallery is canceled', async () => {
    const { camera, source } = makeSource();
    vi.mocked(camera.chooseFromGallery).mockRejectedValue(new Error('User cancelled photos app'));

    await expect(source.pick('gallery')).resolves.toBeUndefined();
  });

  it('reads local image URIs via Filesystem.readFile', async () => {
    const { filesystem, source } = makeSource();
    const bytes = new Uint8Array([10, 20, 30]);
    vi.mocked(filesystem.readFile).mockResolvedValue({ data: toBase64(bytes) });

    await expect(source.readUri('file:///cache/share.img')).resolves.toEqual(bytes);
    expect(filesystem.readFile).toHaveBeenCalledWith({ path: 'file:///cache/share.img' });
  });
});
