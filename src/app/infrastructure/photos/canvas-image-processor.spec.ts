import { CanvasImageProcessor } from './canvas-image-processor';

describe('CanvasImageProcessor', () => {
  it('scales images proportionally into a JPEG blob and closes the decoded bitmap', async () => {
    const drawImage = vi.fn();
    const toBlob = vi.fn((cb: BlobCallback, _type?: string, _quality?: number) => {
      cb(new Blob([new Uint8Array([0xff, 0xd8])], { type: 'image/jpeg' }));
    });
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage })),
      toBlob,
    };
    const close = vi.fn();
    const bitmap = { width: 3200, height: 1600, close } as unknown as ImageBitmap;

    const processor = new CanvasImageProcessor(
      { createElement: () => canvas as unknown as HTMLCanvasElement },
      vi.fn().mockResolvedValue(bitmap),
    );

    const output = await processor.resize(new Uint8Array([1, 2, 3]), 1600, 0.8);

    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(800);
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1600, 800);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8);
    expect(close).toHaveBeenCalledTimes(1);
    expect(output).toEqual(new Uint8Array([0xff, 0xd8]));
  });
});
