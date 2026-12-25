import { barcodeValueOf, isStandardCode39, isValidBarcodeValue } from './barcode-value';

describe('barcode-value', () => {
  it('falls back to trackingCode when barcodeValue is absent', () => {
    expect(barcodeValueOf({ trackingCode: '00340434161094042557' })).toBe('00340434161094042557');
    expect(barcodeValueOf({ trackingCode: '00340434161094042557', barcodeValue: 'https://dhl.de/retoure/abc' })).toBe(
      'https://dhl.de/retoure/abc',
    );
  });

  it('rejects empty values for all barcode types', () => {
    expect(isValidBarcodeValue('qr', '')).toBe(false);
    expect(isValidBarcodeValue('code128', '')).toBe(false);
  });

  it.each([
    ['qr', 'https://dhl.de/retoure/äöü', true],
    ['data_matrix', 'RET-2026-0001', true],
    ['aztec', 'AZTEC-PAYLOAD', true],
    ['pdf417', 'PDF417-PAYLOAD', true],
    ['code128', '00340434161094042557', true],
    ['code128', 'äöü', false],
    ['code39', 'ABC-123', true],
    ['code39', 'abc-123', true],
    ['code93', 'ABC123', true],
    ['codabar', 'A12345B', true],
    ['codabar', '12345', true],
    ['codabar', 'INVALID', false],
    ['itf', '12345678', true],
    ['itf', '1234567', false],
    ['ean13', '4006381333931', true],
    ['ean13', '400638133393', true],
    ['ean13', '4006381333932', false],
    ['ean8', '96385074', true],
    ['ean8', '96385075', false],
    ['upca', '036000291452', true],
    ['upca', '036000291453', false],
    ['upce', '01234565', true],
    ['upce', '21234565', false],
  ] as const)('validates %s (%s) -> %s', (type, value, expected) => {
    expect(isValidBarcodeValue(type, value)).toBe(expected);
  });

  it('distinguishes standard vs extended Code 39', () => {
    expect(isStandardCode39('ABC-123')).toBe(true);
    expect(isStandardCode39('abc-123')).toBe(false);
  });
});
