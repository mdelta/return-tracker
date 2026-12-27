/** Resizes and re-encodes raw images into bounded JPEG binaries (ADR-0003). */
export interface ImageProcessor {
  resize(image: Uint8Array, maxEdge: number, quality: number): Promise<Uint8Array>;
}
