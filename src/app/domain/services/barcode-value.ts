import type { BarcodeType, ReturnItem } from '../model/return-item';

const DIGITS = /^\d+$/;
const PRINTABLE_ASCII = /^[\x20-\x7E]+$/;
const CODE_39_STANDARD = /^[0-9A-Z \-.$/+%]+$/;
const CODE_39_SINGLE = /[0-9A-Z \-.]/;
const CODE_39_MAX_SYMBOLS = 500;
const CODABAR = /^([A-D][0-9\-$:/.+]*[A-D]|[0-9\-$:/.+]+)$/i;

const RULES: Record<BarcodeType, (value: string) => boolean> = {
  aztec: () => true,
  codabar: (v) => CODABAR.test(v),
  code39: (v) => PRINTABLE_ASCII.test(v) && code39Symbols(v) <= CODE_39_MAX_SYMBOLS,
  code93: (v) => PRINTABLE_ASCII.test(v),
  code128: (v) => PRINTABLE_ASCII.test(v),
  data_matrix: () => true,
  ean8: (v) => isGtin(v, 7),
  ean13: (v) => isGtin(v, 12),
  itf: (v) => DIGITS.test(v) && v.length % 2 === 0,
  pdf417: () => true,
  qr: () => true,
  upca: (v) => isGtin(v, 11),
  upce: isUpcE,
};

/** Value encoded in the drop-off barcode: raw `barcodeValue` when stored, otherwise `trackingCode` (ADR-0006). */
export function barcodeValueOf(item: Pick<ReturnItem, 'trackingCode' | 'barcodeValue'>): string {
  return item.barcodeValue ?? item.trackingCode;
}

/** Whether `value` can be encoded as `type` (allowed characters, length, and optional GS1 check digit). */
export function isValidBarcodeValue(type: BarcodeType, value: string): boolean {
  return value.length > 0 && RULES[type](value);
}

/** Whether a Code 39 value can use standard Code 39 without extended two-symbol encoding. */
export function isStandardCode39(value: string): boolean {
  return CODE_39_STANDARD.test(value);
}

function code39Symbols(value: string): number {
  if (isStandardCode39(value)) {
    return value.length;
  }
  return [...value].reduce((count, char) => count + (CODE_39_SINGLE.test(char) ? 1 : 2), 0);
}

function isGtin(value: string, payloadLength: number): boolean {
  if (!DIGITS.test(value)) {
    return false;
  }
  if (value.length === payloadLength) {
    return true;
  }
  return value.length === payloadLength + 1 && checkDigit(value.slice(0, -1)) === Number(value.at(-1));
}

function isUpcE(value: string): boolean {
  if (!/^[01]\d{6,7}$/.test(value)) {
    return false;
  }
  return value.length === 7 || checkDigit(expandUpcE(value.slice(0, 7))) === Number(value[7]);
}

function expandUpcE(value: string): string {
  const [ns, d1, d2, d3, d4, d5, d6] = value;
  switch (d6) {
    case '0':
    case '1':
    case '2':
      return `${ns}${d1}${d2}${d6}0000${d3}${d4}${d5}`;
    case '3':
      return `${ns}${d1}${d2}${d3}00000${d4}${d5}`;
    case '4':
      return `${ns}${d1}${d2}${d3}${d4}00000${d5}`;
    default:
      return `${ns}${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  }
}

function checkDigit(payload: string): number {
  const sum = [...payload].reverse().reduce((acc, digit, i) => acc + Number(digit) * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}
