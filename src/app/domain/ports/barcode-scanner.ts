import type { BarcodeType } from '../model/return-item';

export interface ScannedBarcode {
  type: BarcodeType;
  value: string;
}

export interface PickedImageBarcodes {
  path: string;
  barcodes: ScannedBarcode[];
}

/** Camera barcode scanning and on-device image barcode decoding (F-03, F-04, ADR-0005). */
export interface BarcodeScanner {
  /** False where native ML Kit scanning is unavailable (e.g. browser); the UI hides scan/image-decode actions. */
  readonly available: boolean;
  /** Opens the camera scanner; resolves to `undefined` on cancel, or rejects with `ScannerNotReadyError` while installing. */
  scan(): Promise<ScannedBarcode | undefined>;
  /** Opens the system photo picker and decodes all barcodes in the chosen image; `undefined` on cancel. */
  pickImageAndRead(): Promise<PickedImageBarcodes | undefined>;
  /** Decodes all barcodes in a local image file path or content URI (e.g. from Android Share). */
  readFromImage(path: string): Promise<ScannedBarcode[]>;
}

export class ScannerNotReadyError extends Error {
  constructor() {
    super('The barcode scanner is not installed yet.');
    this.name = 'ScannerNotReadyError';
  }
}
