/** Maximum pixel length of the longer edge of a stored photo (ADR-0003). */
export const PHOTO_MAX_EDGE = 1600;

/** JPEG quality (0–1) for stored photos (ADR-0003). */
export const JPEG_QUALITY = 0.8;

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Scales `size` down proportionally so neither edge exceeds `maxEdge`; never upscales. */
export function fitWithin(size: Size, maxEdge: number): Size {
  const longer = Math.max(size.width, size.height);
  if (longer <= maxEdge || longer <= 0) {
    return { width: size.width, height: size.height };
  }
  const scale = maxEdge / longer;
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  };
}
