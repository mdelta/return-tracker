import { fitWithin } from '../../domain/model/photo';
import type { ImageProcessor } from '../../domain/ports/image-processor';

type DecodeBitmap = (image: Blob) => Promise<ImageBitmap>;

/** Resizes images via WebView `createImageBitmap` + HTML5 canvas into JPEG binaries (ADR-0003). */
export class CanvasImageProcessor implements ImageProcessor {
  constructor(
    private readonly document: Pick<Document, 'createElement'>,
    private readonly decode: DecodeBitmap = (image) => createImageBitmap(image),
  ) {}

  async resize(image: Uint8Array, maxEdge: number, quality: number): Promise<Uint8Array> {
    const bitmap = await this.decode(new Blob([image as Uint8Array<ArrayBuffer>]));
    try {
      const size = fitWithin(bitmap, maxEdge);
      const canvas = this.document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Canvas 2D context unavailable');
      }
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
