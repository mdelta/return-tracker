import type { ReturnStatus } from '../model/return-item';

export type CarrierStatusErrorCode =
  'missingApiKey' | 'unauthorized' | 'notFound' | 'rateLimited' | 'network' | 'unsupported';

export class CarrierStatusError extends Error {
  constructor(
    readonly code: CarrierStatusErrorCode,
    message?: string,
  ) {
    super(message ?? `Carrier status lookup failed: ${code}`);
    this.name = 'CarrierStatusError';
  }
}

export interface CarrierStatusResult {
  readonly status: ReturnStatus;
  readonly rawStatusText: string;
  readonly checkedAt: string;
}

/** Optional live tracking adapter for a carrier with an open or user-keyed API (ADR-0004, F-08). */
export interface CarrierStatusProvider {
  readonly carrierId: string;
  readonly requiresApiKey: boolean;
  isConfigured(): Promise<boolean>;
  fetchStatus(trackingCode: string): Promise<CarrierStatusResult>;
}
