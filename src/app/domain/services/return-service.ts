import {
  DEFAULT_CARRIER_ID,
  DEFAULT_CURRENCY,
  type Photo,
  type PhotoDraft,
  type ReturnDraft,
  type ReturnFilter,
  type ReturnItem,
  type ReturnStatus,
  type StatusSource,
} from '../model/return-item';
import type { Clock } from '../ports/clock';
import type { IdGenerator } from '../ports/id-generator';
import type { PhotoStore } from '../ports/photo-store';
import type { ReturnRepository } from '../ports/return-repository';

import { barcodeValueOf, isValidBarcodeValue } from './barcode-value';
import { pruneUnusedPhotos } from './photo-service';

export type ReturnValidationCode =
  | 'trackingCodeRequired'
  | 'shopNameRequired'
  | 'invalidRefundAmount'
  | 'invalidDeadline'
  | 'invalidTrackingUrl'
  | 'invalidBarcodeValue';

export class ReturnValidationError extends Error {
  constructor(readonly errors: readonly ReturnValidationCode[]) {
    super(`Invalid return item: ${errors.join(', ')}`);
    this.name = 'ReturnValidationError';
  }
}

export class ReturnNotFoundError extends Error {
  constructor(readonly id: string) {
    super(`Return item not found: ${id}`);
    this.name = 'ReturnNotFoundError';
  }
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Domain service managing package return lifecycle, validation, filtering, and archiving (F-01, F-05, F-07, F-09, F-12). */
export class ReturnService {
  constructor(
    private readonly repository: ReturnRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly photoStore?: PhotoStore,
  ) {}

  async list(filter?: ReturnFilter): Promise<ReturnItem[]> {
    const items = await this.repository.list();
    const filtered = filter ? items.filter((item) => matchesFilter(item, filter)) : items;
    return [...filtered].sort(compareReturns);
  }

  async get(id: string): Promise<ReturnItem | undefined> {
    return this.repository.get(id);
  }

  async create(draft: ReturnDraft): Promise<ReturnItem> {
    const normalized = validateAndNormalize(draft);
    const now = this.clock.now();
    const id = this.ids.next();
    const item: ReturnItem = {
      id,
      ...normalized,
      status: draft.status ?? 'created',
      statusSource: 'manual',
      archived: draft.archived ?? false,
      photos: normalizePhotos(id, draft.photos ?? []),
      createdAt: now,
      updatedAt: now,
    };
    await this.repository.save(item);
    await this.pruneOrphans();
    return item;
  }

  async update(id: string, draft: ReturnDraft): Promise<ReturnItem> {
    const existing = await this.requireExisting(id);
    const normalized = validateAndNormalize(draft);
    const status = draft.status ?? existing.status;
    const statusChanged = status !== existing.status;
    const trackingChanged =
      normalized.trackingCode !== existing.trackingCode || normalized.carrierId !== existing.carrierId;
    const clearCarrierStatus = statusChanged || trackingChanged;
    const updated: ReturnItem = {
      ...existing,
      ...normalized,
      status,
      statusSource: clearCarrierStatus ? 'manual' : existing.statusSource,
      carrierStatusText: clearCarrierStatus ? undefined : existing.carrierStatusText,
      lastCheckedAt: trackingChanged ? undefined : existing.lastCheckedAt,
      archived: draft.archived ?? existing.archived,
      photos: draft.photos !== undefined ? normalizePhotos(id, draft.photos) : existing.photos,
      updatedAt: this.clock.now(),
    };
    await this.repository.save(updated);
    await this.pruneOrphans();
    return updated;
  }

  async setStatus(
    id: string,
    status: ReturnStatus,
    options: { source?: StatusSource; carrierStatusText?: string; checkedAt?: string } = {},
  ): Promise<ReturnItem> {
    const existing = await this.requireExisting(id);
    const source = options.source ?? 'manual';
    const updated: ReturnItem = {
      ...existing,
      status,
      statusSource: source,
      carrierStatusText: source === 'api' ? trimOptional(options.carrierStatusText) : undefined,
      lastCheckedAt: source === 'api' ? (options.checkedAt ?? this.clock.now()) : existing.lastCheckedAt,
      updatedAt: this.clock.now(),
    };
    await this.repository.save(updated);
    return updated;
  }

  async setArchived(id: string, archived: boolean): Promise<ReturnItem> {
    const existing = await this.requireExisting(id);
    if (existing.archived === archived) {
      return existing;
    }
    const updated: ReturnItem = {
      ...existing,
      archived,
      updatedAt: this.clock.now(),
    };
    await this.repository.save(updated);
    return updated;
  }

  async addPhoto(id: string, photo: PhotoDraft): Promise<ReturnItem> {
    const existing = await this.requireExisting(id);
    const nextPhotos = normalizePhotos(id, [...existing.photos, photo]);
    const updated: ReturnItem = {
      ...existing,
      photos: nextPhotos,
      updatedAt: this.clock.now(),
    };
    await this.repository.save(updated);
    await this.pruneOrphans();
    return updated;
  }

  async removePhoto(id: string, photoId: string): Promise<ReturnItem> {
    const existing = await this.requireExisting(id);
    const remaining = existing.photos.filter((photo) => photo.id !== photoId);
    if (remaining.length === existing.photos.length) {
      return existing;
    }
    const updated: ReturnItem = {
      ...existing,
      photos: normalizePhotos(id, remaining),
      updatedAt: this.clock.now(),
    };
    await this.repository.save(updated);
    await this.pruneOrphans();
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
    await this.pruneOrphans();
  }

  private async pruneOrphans(): Promise<void> {
    if (this.photoStore) {
      await pruneUnusedPhotos(this.repository, this.photoStore);
    }
  }

  private async requireExisting(id: string): Promise<ReturnItem> {
    const existing = await this.repository.get(id);
    if (!existing) {
      throw new ReturnNotFoundError(id);
    }
    return existing;
  }
}

function normalizePhotos(returnItemId: string, photos: readonly PhotoDraft[]): Photo[] {
  const seen = new Set<string>();
  const normalized: Photo[] = [];
  for (const photo of photos) {
    if (!photo.id || seen.has(photo.id)) {
      continue;
    }
    seen.add(photo.id);
    normalized.push({
      id: photo.id,
      returnItemId,
      role: photo.role,
      position: normalized.length,
    });
  }
  return normalized;
}

function validateAndNormalize(draft: ReturnDraft) {
  const errors: ReturnValidationCode[] = [];
  const trackingCode = draft.trackingCode.trim();
  const shopName = draft.shopName.trim();
  const carrierId = draft.carrierId.trim() || DEFAULT_CARRIER_ID;
  const currency = (draft.currency?.trim() || DEFAULT_CURRENCY).toUpperCase();
  const returnDeadline = trimOptional(draft.returnDeadline);
  const trackingUrlOverride = trimOptional(draft.trackingUrlOverride);

  const barcodeValue = draft.barcodeValue === undefined || draft.barcodeValue === '' ? undefined : draft.barcodeValue;

  if (!trackingCode) {
    errors.push('trackingCodeRequired');
  }
  if (!shopName) {
    errors.push('shopNameRequired');
  }
  if (draft.refundAmount !== undefined && (!Number.isFinite(draft.refundAmount) || draft.refundAmount < 0)) {
    errors.push('invalidRefundAmount');
  }
  if (returnDeadline !== undefined && !isValidIsoDate(returnDeadline)) {
    errors.push('invalidDeadline');
  }
  if (trackingUrlOverride !== undefined && !isHttpUrl(trackingUrlOverride)) {
    errors.push('invalidTrackingUrl');
  }
  if (draft.barcodeType && trackingCode.length > 0) {
    const encodedValue = barcodeValueOf({ trackingCode, barcodeValue });
    if (!isValidBarcodeValue(draft.barcodeType, encodedValue)) {
      errors.push('invalidBarcodeValue');
    }
  }

  if (errors.length > 0) {
    throw new ReturnValidationError(errors);
  }

  return {
    trackingCode,
    barcodeValue,
    barcodeType: draft.barcodeType,
    carrierId,
    shopName,
    description: trimOptional(draft.description),
    refundAmount: draft.refundAmount,
    currency,
    returnDeadline,
    trackingUrlOverride,
  };
}

function trimOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function matchesFilter(item: ReturnItem, filter: ReturnFilter): boolean {
  if (item.archived !== filter.archived) {
    return false;
  }
  if (filter.status && item.status !== filter.status) {
    return false;
  }
  const query = filter.query?.trim().toLowerCase();
  if (!query) {
    return true;
  }
  return [item.shopName, item.trackingCode, item.description ?? '', item.carrierId].some((field) =>
    field.toLowerCase().includes(query),
  );
}

/** Most recently updated items first, with deterministic id tiebreaker. */
function compareReturns(a: ReturnItem, b: ReturnItem): number {
  const byUpdated = b.updatedAt.localeCompare(a.updatedAt);
  return byUpdated !== 0 ? byUpdated : a.id.localeCompare(b.id);
}
