import { type BarcodeType, DEFAULT_CARRIER_ID } from '../model/return-item';
import type { ScannedBarcode } from '../ports/barcode-scanner';

import type { CarrierRegistry } from './carrier-registry';

export interface BarcodeCandidate {
  barcode: ScannedBarcode;
  trackingCode: string;
  barcodeValue?: string;
  carrierId: string;
  matchedCarrier: boolean;
  shopName?: string;
  returnDeadline?: string;
  description?: string;
}

export interface SharedTextPrefill {
  trackingCode: string;
  carrierId: string;
  barcodeType?: BarcodeType;
  barcodeValue?: string;
  shopName?: string;
  returnDeadline?: string;
  description?: string;
  trackingUrlOverride?: string;
}

const STANDALONE_URL_RE = /^https?:\/\/\S+$/i;
const EMBEDDED_URL_RE = /https?:\/\/[^\s<>()]+/i;

/**
 * Normalizes scanned/decoded barcodes and shared text into pre-filled return drafts,
 * ranking DACH carrier matches first on multi-barcode shipping labels (F-03, F-04, ADR-0005).
 */
export class BarcodeIntakeService {
  constructor(private readonly carrierRegistry: CarrierRegistry) {}

  toCandidate(barcode: ScannedBarcode): BarcodeCandidate {
    const detected = this.carrierRegistry.detect(barcode.value);
    if (detected) {
      return {
        barcode,
        trackingCode: detected.trackingCode,
        barcodeValue: barcode.value !== detected.trackingCode ? barcode.value : undefined,
        carrierId: detected.carrierId,
        matchedCarrier: true,
        ...(detected.shopName ? { shopName: detected.shopName } : {}),
        ...(detected.returnDeadline ? { returnDeadline: detected.returnDeadline } : {}),
        ...(detected.description ? { description: detected.description } : {}),
      };
    }

    const trackingCode = barcode.value.trim() || barcode.value;
    return {
      barcode,
      trackingCode,
      barcodeValue: barcode.value,
      carrierId: DEFAULT_CARRIER_ID,
      matchedCarrier: false,
    };
  }

  rankBarcodes(barcodes: readonly ScannedBarcode[]): BarcodeCandidate[] {
    const seen = new Set<string>();
    const unique: ScannedBarcode[] = [];
    for (const barcode of barcodes) {
      const key = `${barcode.type}:${barcode.value}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(barcode);
      }
    }

    return unique
      .map((barcode) => this.toCandidate(barcode))
      .sort((a, b) => Number(b.matchedCarrier) - Number(a.matchedCarrier));
  }

  fromSharedText(text: string): SharedTextPrefill {
    const trimmed = text.trim();
    if (!trimmed) {
      return { trackingCode: '', carrierId: DEFAULT_CARRIER_ID };
    }

    const url = STANDALONE_URL_RE.test(trimmed)
      ? trimmed
      : EMBEDDED_URL_RE.exec(trimmed)?.[0].replace(/[.,;:!?]+$/, '');
    if (url) {
      const fromUrl = this.carrierRegistry.detect(url);
      if (fromUrl) {
        return { trackingCode: fromUrl.trackingCode, carrierId: fromUrl.carrierId };
      }
      return { trackingCode: '', carrierId: DEFAULT_CARRIER_ID, trackingUrlOverride: url };
    }

    const direct = this.carrierRegistry.detect(trimmed);
    if (direct) {
      return {
        trackingCode: direct.trackingCode,
        carrierId: direct.carrierId,
        ...(direct.barcodeType ? { barcodeType: direct.barcodeType } : {}),
        ...(direct.barcodeType && trimmed !== direct.trackingCode ? { barcodeValue: trimmed } : {}),
        ...(direct.shopName ? { shopName: direct.shopName } : {}),
        ...(direct.returnDeadline ? { returnDeadline: direct.returnDeadline } : {}),
        ...(direct.description ? { description: direct.description } : {}),
      };
    }

    return { trackingCode: trimmed, carrierId: DEFAULT_CARRIER_ID };
  }
}
