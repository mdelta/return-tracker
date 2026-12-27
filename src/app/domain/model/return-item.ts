export const RETURN_STATUSES = ['created', 'dropped_off', 'in_transit', 'delivered', 'refunded'] as const;

export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export type StatusSource = 'manual' | 'api';

export const BARCODE_TYPES = [
  'qr',
  'data_matrix',
  'aztec',
  'pdf417',
  'ean13',
  'ean8',
  'upca',
  'upce',
  'code128',
  'code39',
  'code93',
  'codabar',
  'itf',
] as const;

export type BarcodeType = (typeof BARCODE_TYPES)[number];

export const PHOTO_ROLES = ['receipt', 'label', 'other'] as const;

export type PhotoRole = (typeof PHOTO_ROLES)[number];

export interface Photo {
  readonly id: string;
  readonly returnItemId: string;
  readonly role: PhotoRole;
  readonly position: number;
}

export interface PhotoDraft {
  readonly id: string;
  readonly role: PhotoRole;
}

/** Package return record (arc42 §5.1, ADR-0006). */
export interface ReturnItem {
  readonly id: string;
  readonly trackingCode: string;
  readonly barcodeValue?: string;
  readonly barcodeType?: BarcodeType;
  readonly carrierId: string;
  readonly shopName: string;
  readonly description?: string;
  readonly status: ReturnStatus;
  readonly statusSource: StatusSource;
  readonly carrierStatusText?: string;
  readonly lastCheckedAt?: string;
  readonly refundAmount?: number;
  readonly currency: string;
  readonly returnDeadline?: string;
  readonly trackingUrlOverride?: string;
  readonly archived: boolean;
  readonly photos: readonly Photo[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Input used to create or update a return entry. */
export interface ReturnDraft {
  readonly trackingCode: string;
  readonly barcodeValue?: string;
  readonly barcodeType?: BarcodeType;
  readonly carrierId: string;
  readonly shopName: string;
  readonly description?: string;
  readonly status?: ReturnStatus;
  readonly refundAmount?: number;
  readonly currency?: string;
  readonly returnDeadline?: string;
  readonly trackingUrlOverride?: string;
  readonly archived?: boolean;
  readonly photos?: readonly PhotoDraft[];
}

export interface ReturnFilter {
  readonly archived: boolean;
  readonly query?: string;
  readonly status?: ReturnStatus;
}

export const DEFAULT_CURRENCY = 'EUR';
export const DEFAULT_CARRIER_ID = 'other';
