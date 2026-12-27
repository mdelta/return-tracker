import type { Barcode, BarcodeFormat, BarcodeScannerPlugin } from '@capacitor-mlkit/barcode-scanning';
import type { FilePickerPlugin } from '@capawesome/capacitor-file-picker';

import { ScannerNotReadyError } from '../../domain/ports/barcode-scanner';

import { MlKitBarcodeScanner } from './mlkit-barcode-scanner';

function createMocks() {
  const plugin = {
    scan: vi.fn<BarcodeScannerPlugin['scan']>(),
    readBarcodesFromImage: vi.fn<BarcodeScannerPlugin['readBarcodesFromImage']>(),
    isGoogleBarcodeScannerModuleAvailable: vi
      .fn<BarcodeScannerPlugin['isGoogleBarcodeScannerModuleAvailable']>()
      .mockResolvedValue({ available: true }),
    installGoogleBarcodeScannerModule: vi
      .fn<BarcodeScannerPlugin['installGoogleBarcodeScannerModule']>()
      .mockResolvedValue(undefined),
  };
  const filePicker = {
    pickImages: vi.fn<FilePickerPlugin['pickImages']>(),
  };
  return { plugin, filePicker, scanner: new MlKitBarcodeScanner(plugin, filePicker, true) };
}

describe('MlKitBarcodeScanner', () => {
  it('maps scanned ML Kit barcode formats to domain BarcodeType', async () => {
    const { plugin, scanner } = createMocks();
    plugin.scan.mockResolvedValue({
      barcodes: [{ format: 'QR_CODE' as BarcodeFormat, rawValue: 'https://dhl.de/123' } as Barcode],
    });

    await expect(scanner.scan()).resolves.toEqual({ type: 'qr', value: 'https://dhl.de/123' });
  });

  it('returns undefined when user cancels camera scan', async () => {
    const { plugin, scanner } = createMocks();
    plugin.scan.mockRejectedValue(new Error('scan canceled.'));

    await expect(scanner.scan()).resolves.toBeUndefined();
  });

  it('triggers background install and throws ScannerNotReadyError when Google module is unavailable', async () => {
    const { plugin, scanner } = createMocks();
    plugin.isGoogleBarcodeScannerModuleAvailable.mockResolvedValue({ available: false });

    await expect(scanner.scan()).rejects.toBeInstanceOf(ScannerNotReadyError);
    expect(plugin.installGoogleBarcodeScannerModule).toHaveBeenCalledTimes(1);
  });

  it('picks an image and decodes all supported barcodes from it', async () => {
    const { plugin, filePicker, scanner } = createMocks();
    filePicker.pickImages.mockResolvedValue({
      files: [{ path: '/tmp/label.png', mimeType: 'image/png', name: 'label.png', size: 100 }],
    });
    plugin.readBarcodesFromImage.mockResolvedValue({
      barcodes: [
        { format: 'CODE_128' as BarcodeFormat, rawValue: '00340434161094042557' } as Barcode,
        { format: 'DATA_MATRIX' as BarcodeFormat, rawValue: 'DM-999' } as Barcode,
      ],
    });

    await expect(scanner.pickImageAndRead()).resolves.toEqual({
      path: '/tmp/label.png',
      barcodes: [
        { type: 'code128', value: '00340434161094042557' },
        { type: 'data_matrix', value: 'DM-999' },
      ],
    });
  });

  it('returns undefined when image picker is canceled', async () => {
    const { filePicker, scanner } = createMocks();
    filePicker.pickImages.mockRejectedValue(new Error('pickImages canceled.'));

    await expect(scanner.pickImageAndRead()).resolves.toBeUndefined();
  });
});
