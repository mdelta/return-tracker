import type { Barcode, BarcodeFormat, BarcodeScannerPlugin } from '@capacitor-mlkit/barcode-scanning';
import type { FilePickerPlugin } from '@capawesome/capacitor-file-picker';

import type { BarcodeType } from '../../domain/model/return-item';
import {
  type BarcodeScanner,
  type PickedImageBarcodes,
  type ScannedBarcode,
  ScannerNotReadyError,
} from '../../domain/ports/barcode-scanner';

type MlKitPlugin = Pick<
  BarcodeScannerPlugin,
  'scan' | 'readBarcodesFromImage' | 'isGoogleBarcodeScannerModuleAvailable' | 'installGoogleBarcodeScannerModule'
>;

type ImagePickerPlugin = Pick<FilePickerPlugin, 'pickImages'>;

const SCAN_CANCELED = 'scan canceled.';
const PICK_CANCELED = 'pickImages canceled.';

const MLKIT_TO_DOMAIN: Readonly<Record<string, BarcodeType>> = {
  AZTEC: 'aztec',
  CODABAR: 'codabar',
  CODE_39: 'code39',
  CODE_93: 'code93',
  CODE_128: 'code128',
  DATA_MATRIX: 'data_matrix',
  EAN_8: 'ean8',
  EAN_13: 'ean13',
  ITF: 'itf',
  PDF_417: 'pdf417',
  QR_CODE: 'qr',
  UPC_A: 'upca',
  UPC_E: 'upce',
};

const SUPPORTED_FORMATS = Object.keys(MLKIT_TO_DOMAIN) as BarcodeFormat[];

/**
 * `BarcodeScanner` backed by Google ML Kit (`@capacitor-mlkit/barcode-scanning`) and
 * Android's system photo picker (`@capawesome/capacitor-file-picker`), requiring neither
 * `CAMERA` nor broad media permissions (F-03, F-04, ADR-0005).
 */
export class MlKitBarcodeScanner implements BarcodeScanner {
  constructor(
    private readonly plugin: MlKitPlugin,
    private readonly filePicker: ImagePickerPlugin,
    readonly available: boolean,
  ) {}

  async scan(): Promise<ScannedBarcode | undefined> {
    const { available } = await this.plugin.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
      await this.plugin.installGoogleBarcodeScannerModule().catch(() => undefined);
      throw new ScannerNotReadyError();
    }

    let barcodes: Barcode[];
    try {
      ({ barcodes } = await this.plugin.scan({ formats: SUPPORTED_FORMATS }));
    } catch (error) {
      if (isCancelError(error, SCAN_CANCELED)) {
        return undefined;
      }
      throw error;
    }

    return mapBarcodes(barcodes)[0];
  }

  async pickImageAndRead(): Promise<PickedImageBarcodes | undefined> {
    let files;
    try {
      ({ files } = await this.filePicker.pickImages({ limit: 1, readData: false }));
    } catch (error) {
      if (isCancelError(error, PICK_CANCELED)) {
        return undefined;
      }
      throw error;
    }

    const path = files[0]?.path;
    if (!path) {
      return undefined;
    }
    const barcodes = await this.readFromImage(path);
    return { path, barcodes };
  }

  async readFromImage(path: string): Promise<ScannedBarcode[]> {
    const { barcodes } = await this.plugin.readBarcodesFromImage({ path, formats: SUPPORTED_FORMATS });
    return mapBarcodes(barcodes);
  }
}

function mapBarcodes(barcodes: readonly Barcode[]): ScannedBarcode[] {
  const mapped: ScannedBarcode[] = [];
  for (const barcode of barcodes) {
    const type = MLKIT_TO_DOMAIN[barcode.format];
    if (!type) {
      continue;
    }
    const value = barcode.rawValue || latin1(barcode.bytes ?? []);
    if (value) {
      mapped.push({ type, value });
    }
  }
  return mapped;
}

function isCancelError(error: unknown, expectedMessage: string): boolean {
  return error instanceof Error && error.message.toLowerCase().includes(expectedMessage.toLowerCase());
}

/** Fallback when `rawValue` is empty (non-UTF-8 content); Android delivers Java's signed bytes. */
function latin1(bytes: number[]): string {
  return String.fromCharCode(...bytes.map((byte) => byte & 0xff));
}
