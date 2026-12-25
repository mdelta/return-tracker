import type { BarcodeType } from '../model/return-item';

/** Offline barcode SVG renderer (ADR-0006). */
export interface BarcodeRenderer {
  toSvg(type: BarcodeType, value: string): Promise<string>;
}
