import { CanvasImageProcessor, parseImageDimensions } from './canvas-image-processor';

function pngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function jpegSof0(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(11);
  bytes.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x07, 0x08], 0);
  const view = new DataView(bytes.buffer);
  view.setUint16(7, height, false);
  view.setUint16(9, width, false);
  return bytes;
}

describe('CanvasImageProcessor', () => {
  it('scales images proportionally into a JPEG blob over a white background and closes the decoded bitmap', async () => {
    const ops: string[] = [];
    const fillRect = vi.fn(() => ops.push('fillRect'));
    const drawImage = vi.fn(() => ops.push('drawImage'));
    const context = { fillStyle: '', fillRect, drawImage };
    const toBlob = vi.fn((cb: BlobCallback, _type?: string, _quality?: number) => {
      cb(new Blob([new Uint8Array([0xff, 0xd8])], { type: 'image/jpeg' }));
    });
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => context),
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
    expect(context.fillStyle).toBe('#ffffff');
    expect(fillRect).toHaveBeenCalledWith(0, 0, 1600, 800);
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1600, 800);
    expect(ops).toEqual(['fillRect', 'drawImage']);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8);
    expect(close).toHaveBeenCalledTimes(1);
    expect(output).toEqual(new Uint8Array([0xff, 0xd8]));
  });

  it('rejects oversized image headers before decoding pixels', async () => {
    const decode = vi.fn();
    const processor = new CanvasImageProcessor({ createElement: vi.fn() as never }, decode);

    await expect(processor.resize(pngHeader(20_000, 20_000), 1600, 0.8)).rejects.toThrow(/exceed decode limit/i);
    expect(decode).not.toHaveBeenCalled();
  });

  it('parses PNG and JPEG header dimensions', () => {
    expect(parseImageDimensions(pngHeader(1200, 800))).toEqual({ width: 1200, height: 800 });
    expect(parseImageDimensions(jpegSof0(4032, 3024))).toEqual({ width: 4032, height: 3024 });
  });
});
