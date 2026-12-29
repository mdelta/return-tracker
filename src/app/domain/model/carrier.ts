import type { BarcodeType } from './return-item';

export type CarrierRegion = 'DE' | 'AT' | 'CH' | 'DACH' | 'GLOBAL';

export type CarrierApiCapability = 'none' | 'open' | 'user_key';

export interface CarrierPayloadParseResult {
  readonly trackingCode: string;
  readonly barcodeType?: BarcodeType;
  readonly shopName?: string;
  readonly returnDeadline?: string;
  readonly description?: string;
}

/** Metadata, code pattern matching, and tracking URL construction for a parcel carrier (ADR-0004). */
export interface CarrierDefinition {
  readonly id: string;
  readonly region: CarrierRegion;
  readonly apiCapability: CarrierApiCapability;
  readonly defaultColor: string;
  buildTrackingUrl(trackingCode: string): string | undefined;
  matchesCode(trackingCode: string): boolean;
  extractFromUrl?(url: URL): string | undefined;
  parsePayload?(raw: string): CarrierPayloadParseResult | undefined;
}

export interface CarrierDetection extends CarrierPayloadParseResult {
  readonly carrierId: string;
}
