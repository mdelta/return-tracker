import { fitWithin, type Size } from '../../domain/model/photo';
import type { ImageProcessor } from '../../domain/ports/image-processor';

type DecodeBitmap = (image: Blob) => Promise<ImageBitmap>;

/** Maximum decoded edge length allowed before rejecting an image as a decompression bomb. */
export const MAX_SOURCE_EDGE = 16_384;

/** Maximum decoded pixel count (64 MP) allowed before rejecting an image as a decompression bomb. */
export const MAX_SOURCE_PIXELS = 64_000_000;

/** Resizes images via WebView `createImageBitmap` + HTML5 canvas into JPEG binaries (ADR-0003). */
export class CanvasImageProcessor implements ImageProcessor {
  constructor(
    private readonly document: Pick<Document, 'createElement'>,
    private readonly decode: DecodeBitmap = (image) => createImageBitmap(image),
  ) {}

  async resize(image: Uint8Array, maxEdge: number, quality: number): Promise<Uint8Array> {
    const headerSize = parseImageDimensions(image);
    if (headerSize) {
      assertWithinDecodeBudget(headerSize);
    }
    const bitmap = await this.decode(new Blob([image as Uint8Array<ArrayBuffer>]));
    try {
      assertWithinDecodeBudget(bitmap);
      const size = fitWithin(bitmap, maxEdge);
      const canvas = this.document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Canvas 2D context unavailable');
      }
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, size.width, size.height);
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob) {
        throw new Error('Image encoding failed');
      }
      return new Uint8Array(await blob.arrayBuffer());
    } finally {
      bitmap.close?.();
    }
  }
}

function assertWithinDecodeBudget(size: Size): void {
  if (
    size.width <= 0 ||
    size.height <= 0 ||
    size.width > MAX_SOURCE_EDGE ||
    size.height > MAX_SOURCE_EDGE ||
    size.width * size.height > MAX_SOURCE_PIXELS
  ) {
    throw new Error(`Image dimensions ${size.width}x${size.height} exceed decode limit`);
  }
}

/** Parses image dimensions from PNG, JPEG, GIF, WebP, or BMP headers without decoding pixels. */
export function parseImageDimensions(bytes: Uint8Array): Size | undefined {
  if (bytes.length < 10) {
    return undefined;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // PNG
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
  }

  // GIF
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
  }

  // BMP
  if (bytes.length >= 26 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { width: view.getInt32(18, true), height: Math.abs(view.getInt32(22, true)) };
  }

  // WebP
  if (
    bytes.length >= 25 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === 'VP8X' && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { width, height };
    }
    if (chunk === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    }
    if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const bits = view.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    return undefined;
  }

  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 1 < bytes.length) {
      while (offset < bytes.length && bytes[offset] === 0xff) {
        offset++;
      }
      if (offset >= bytes.length) {
        break;
      }
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) {
        break;
      }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        continue;
      }
      if (offset + 2 > bytes.length) {
        break;
      }
      const length = view.getUint16(offset, false);
      if (length < 2 || offset + length > bytes.length) {
        break;
      }
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && length >= 7) {
        return { width: view.getUint16(offset + 5, false), height: view.getUint16(offset + 3, false) };
      }
      offset += length;
    }
  }

  return undefined;
}
