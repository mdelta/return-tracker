import type { ReturnStatus } from '../../domain/model/return-item';
import type { AppSettingsStore } from '../../domain/ports/app-settings-store';
import {
  CarrierStatusError,
  type CarrierStatusProvider,
  type CarrierStatusResult,
} from '../../domain/ports/carrier-status-provider';
import type { Clock } from '../../domain/ports/clock';

export interface SimpleHttpClient {
  get(options: { url: string; headers?: Record<string, string> }): Promise<{ status: number; data: unknown }>;
}

const DHL_TRACKING_ENDPOINT = 'https://api-eu.dhl.com/track/shipments';

interface DhlShipmentStatus {
  statusCode?: string;
  status?: string;
  description?: string;
}

interface DhlTrackingResponse {
  shipments?: {
    status?: DhlShipmentStatus;
  }[];
}

/**
 * Optional user-keyed adapter for the official DHL Shipment Tracking – Unified API (ADR-0004).
 * Uses `CapacitorHttp` so native Android requests avoid WebView CORS restrictions.
 */
export class DhlStatusProvider implements CarrierStatusProvider {
  readonly carrierId = 'dhl';
  readonly requiresApiKey = true;

  constructor(
    private readonly settingsStore: AppSettingsStore,
    private readonly http: SimpleHttpClient,
    private readonly clock: Clock,
  ) {}

  async isConfigured(): Promise<boolean> {
    return Boolean(await this.settingsStore.carrierApiKey(this.carrierId));
  }

  async fetchStatus(trackingCode: string): Promise<CarrierStatusResult> {
    const apiKey = await this.settingsStore.carrierApiKey(this.carrierId);
    if (!apiKey) {
      throw new CarrierStatusError('missingApiKey');
    }

    const code = trackingCode.replace(/\s+/g, '');
    let response: { status: number; data: unknown };
    try {
      response = await this.http.get({
        url: `${DHL_TRACKING_ENDPOINT}?trackingNumber=${encodeURIComponent(code)}`,
        headers: {
          'DHL-API-Key': apiKey,
          Accept: 'application/json',
        },
      });
    } catch {
      throw new CarrierStatusError('network');
    }

    if (response.status === 401 || response.status === 403) {
      throw new CarrierStatusError('unauthorized');
    }
    if (response.status === 404) {
      throw new CarrierStatusError('notFound');
    }
    if (response.status === 429) {
      throw new CarrierStatusError('rateLimited');
    }
    if (response.status < 200 || response.status >= 300) {
      throw new CarrierStatusError('network');
    }

    const payload = parseJsonPayload(response.data);
    const shipmentStatus = payload?.shipments?.[0]?.status;
    if (!shipmentStatus) {
      throw new CarrierStatusError('notFound');
    }

    const rawStatusText =
      shipmentStatus.description?.trim() ||
      shipmentStatus.status?.trim() ||
      shipmentStatus.statusCode?.trim() ||
      'Unknown';

    return {
      status: mapDhlStatusCode(shipmentStatus.statusCode),
      rawStatusText,
      checkedAt: this.clock.now(),
    };
  }
}

function parseJsonPayload(data: unknown): DhlTrackingResponse | undefined {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data) as DhlTrackingResponse;
    } catch {
      return undefined;
    }
  }
  return data && typeof data === 'object' ? (data as DhlTrackingResponse) : undefined;
}

function mapDhlStatusCode(statusCode: string | undefined): ReturnStatus {
  switch (statusCode?.trim().toLowerCase()) {
    case 'delivered':
      return 'delivered';
    case 'transit':
    case 'failure':
      return 'in_transit';
    case 'pre-transit':
    default:
      return 'created';
  }
}
