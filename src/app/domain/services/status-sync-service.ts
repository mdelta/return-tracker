import type { ReturnItem } from '../model/return-item';
import {
  CarrierStatusError,
  type CarrierStatusErrorCode,
  type CarrierStatusProvider,
} from '../ports/carrier-status-provider';

import type { ReturnService } from './return-service';

export interface StatusSyncOutcome {
  readonly item: ReturnItem;
  readonly updated: boolean;
  readonly error?: CarrierStatusErrorCode;
}

export interface BatchStatusSyncSummary {
  readonly refreshed: number;
  readonly skipped: number;
  readonly failed: number;
  readonly lastError?: CarrierStatusErrorCode;
}

/** Coordinates on-demand carrier API status lookups while preserving manual status on errors or refunds (F-08, F-09). */
export class StatusSyncService {
  private readonly providersByCarrier: ReadonlyMap<string, CarrierStatusProvider>;

  constructor(
    private readonly returnService: ReturnService,
    providers: readonly CarrierStatusProvider[],
  ) {
    this.providersByCarrier = new Map(providers.map((provider) => [provider.carrierId, provider]));
  }

  canTrack(carrierId: string): boolean {
    return this.providersByCarrier.has(carrierId);
  }

  async isConfigured(carrierId: string): Promise<boolean> {
    const provider = this.providersByCarrier.get(carrierId);
    return provider ? provider.isConfigured() : false;
  }

  async refreshOne(itemId: string): Promise<StatusSyncOutcome | undefined> {
    const item = await this.returnService.get(itemId);
    if (!item) {
      return undefined;
    }
    return this.refreshItem(item);
  }

  async refreshAllActive(): Promise<BatchStatusSyncSummary> {
    const items = await this.returnService.list({ archived: false });
    let refreshed = 0;
    let skipped = 0;
    let failed = 0;
    let lastError: CarrierStatusErrorCode | undefined;

    for (const item of items) {
      const provider = this.providersByCarrier.get(item.carrierId);
      if (!provider || !(await provider.isConfigured())) {
        skipped += 1;
        continue;
      }

      const outcome = await this.refreshItem(item);
      if (outcome.updated) {
        refreshed += 1;
      } else if (outcome.error) {
        failed += 1;
        lastError = outcome.error;
      } else {
        skipped += 1;
      }
    }

    return {
      refreshed,
      skipped,
      failed,
      ...(lastError ? { lastError } : {}),
    };
  }

  private async refreshItem(item: ReturnItem): Promise<StatusSyncOutcome> {
    const provider = this.providersByCarrier.get(item.carrierId);
    if (!provider) {
      return { item, updated: false, error: 'unsupported' };
    }
    if (!(await provider.isConfigured())) {
      return { item, updated: false, error: 'missingApiKey' };
    }

    try {
      const result = await provider.fetchStatus(item.trackingCode);
      const latest = await this.returnService.get(item.id);
      if (!latest || latest.carrierId !== item.carrierId || latest.trackingCode !== item.trackingCode) {
        return { item: latest ?? item, updated: false };
      }
      // Carriers do not know about shop refunds; keep 'refunded' while still recording carrier metadata.
      const nextStatus = latest.status === 'refunded' ? 'refunded' : result.status;
      const updated = await this.returnService.setStatus(latest.id, nextStatus, {
        source: 'api',
        carrierStatusText: result.rawStatusText,
        checkedAt: result.checkedAt,
      });
      return { item: updated, updated: true };
    } catch (error) {
      const code: CarrierStatusErrorCode = error instanceof CarrierStatusError ? error.code : 'network';
      return { item, updated: false, error: code };
    }
  }
}
