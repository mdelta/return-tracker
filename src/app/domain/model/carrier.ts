export type CarrierRegion = 'DE' | 'AT' | 'CH' | 'DACH' | 'GLOBAL';

export type CarrierApiCapability = 'none' | 'open' | 'user_key';

/** Metadata, code pattern matching, and tracking URL construction for a parcel carrier (ADR-0004). */
export interface CarrierDefinition {
  readonly id: string;
  readonly region: CarrierRegion;
  readonly apiCapability: CarrierApiCapability;
  readonly defaultColor: string;
  buildTrackingUrl(trackingCode: string): string | undefined;
  matchesCode(trackingCode: string): boolean;
  extractFromUrl?(url: URL): string | undefined;
}

export interface CarrierDetection {
  readonly carrierId: string;
  readonly trackingCode: string;
}
