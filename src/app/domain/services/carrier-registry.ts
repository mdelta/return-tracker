import type { CarrierDefinition, CarrierDetection, CarrierPayloadParseResult } from '../model/carrier';
import type { ReturnItem } from '../model/return-item';

const UPS_RE = /^1Z[A-Z0-9]{16}$/i;
const DHL_PATTERNS = [/^0034\d{16}$/, /^JJD\d{16,20}$/i, /^C[YLBR]\d{9}DE$/i, /^3S[A-Z0-9]{11,15}$/i, /^\d{12}$/];
const DEUTSCHE_POST_PATTERNS = [/^A0[A-Z0-9]{14,18}$/i, /^[RL][A-Z]\d{9}DE$/i];
const SWISS_POST_PATTERNS = [/^99\.\d{2}\.\d{6}\.\d{8}$/, /^99\d{16}$/, /^[A-Z]{2}\d{9}CH$/i];
const POST_AT_PATTERNS = [/^10\d{20}$/, /^[A-Z]{2}\d{9}AT$/i];
const HERMES_PATTERNS = [/^H\d{19}$/i, /^(?:01|02|4\d)\d{12}$/];
const DPD_PATTERNS = [/^%00\d{25}$/, /^0[03-9]\d{12}$/];
const GLS_PATTERNS = [/^\d{11}$/];

function hostMatches(url: URL, domain: string): boolean {
  const host = url.hostname.toLowerCase();
  return host === domain || host.endsWith(`.${domain}`);
}

function queryParam(url: URL, ...names: string[]): string | undefined {
  for (const name of names) {
    const value = url.searchParams.get(name)?.trim();
    if (value) {
      return value;
    }
  }
  return undefined;
}

function encodeCode(code: string): string {
  return encodeURIComponent(normalizeCode(code));
}

function normalizeCode(input: string): string {
  return input.replace(/\s+/g, '');
}

/** Initial DACH carrier registry (ADR-0004). Order determines detection priority when formats are tested. */
export const DACH_CARRIERS: readonly CarrierDefinition[] = [
  {
    id: 'dhl',
    region: 'DACH',
    apiCapability: 'user_key',
    defaultColor: '#FFCC00',
    buildTrackingUrl: (code: string): string =>
      `https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=${encodeCode(code)}`,
    matchesCode: (code: string): boolean => DHL_PATTERNS.some((re) => re.test(code)),
    extractFromUrl: (url: URL): string | undefined => {
      if (!hostMatches(url, 'dhl.de') && !hostMatches(url, 'dhl.com')) {
        return undefined;
      }
      return queryParam(url, 'piececode', 'tracking-id', 'AWB', 'idc');
    },
    parsePayload: parseDhlRetourePayload,
  },
  {
    id: 'deutsche-post',
    region: 'DE',
    apiCapability: 'none',
    defaultColor: '#E5A800',
    buildTrackingUrl: (code: string): string =>
      `https://www.deutschepost.de/de/s/sendungsverfolgung.html?piececode=${encodeCode(code)}`,
    matchesCode: (code: string): boolean => DEUTSCHE_POST_PATTERNS.some((re) => re.test(code)),
    extractFromUrl: (url: URL): string | undefined =>
      hostMatches(url, 'deutschepost.de') ? queryParam(url, 'piececode') : undefined,
  },
  {
    id: 'hermes',
    region: 'DACH',
    apiCapability: 'none',
    defaultColor: '#0091D5',
    buildTrackingUrl: (code: string): string =>
      `https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#${encodeCode(code)}`,
    matchesCode: (code: string): boolean => HERMES_PATTERNS.some((re) => re.test(code)),
    extractFromUrl: (url: URL): string | undefined => {
      if (!hostMatches(url, 'myhermes.de') && !hostMatches(url, 'hermesworld.com')) {
        return undefined;
      }
      const hash = url.hash.replace(/^#/, '').trim();
      return hash || queryParam(url, 'shipmentId', 'suche');
    },
  },
  {
    id: 'dpd',
    region: 'DACH',
    apiCapability: 'none',
    defaultColor: '#DC0032',
    buildTrackingUrl: (code: string): string => `https://tracking.dpd.de/status/de_DE/parcel/${encodeCode(code)}`,
    matchesCode: (code: string): boolean => DPD_PATTERNS.some((re) => re.test(code)),
    extractFromUrl: (url: URL): string | undefined => {
      if (!hostMatches(url, 'dpd.de') && !hostMatches(url, 'dpd.com')) {
        return undefined;
      }
      const match = /\/parcel\/([^/?#]+)/i.exec(url.pathname);
      return match ? decodeURIComponent(match[1]) : queryParam(url, 'query', 'parcelNumber');
    },
  },
  {
    id: 'gls',
    region: 'DACH',
    apiCapability: 'none',
    defaultColor: '#003399',
    buildTrackingUrl: (code: string): string => `https://gls-group.com/DE/de/paketverfolgung?match=${encodeCode(code)}`,
    matchesCode: (code: string): boolean => GLS_PATTERNS.some((re) => re.test(code)),
    extractFromUrl: (url: URL): string | undefined => {
      if (!hostMatches(url, 'gls-group.com') && !hostMatches(url, 'gls-pakete.de')) {
        return undefined;
      }
      return queryParam(url, 'match', 'parcelNumber');
    },
  },
  {
    id: 'ups',
    region: 'GLOBAL',
    apiCapability: 'none',
    defaultColor: '#644117',
    buildTrackingUrl: (code: string): string => `https://www.ups.com/track?tracknum=${encodeCode(code)}`,
    matchesCode: (code: string): boolean => UPS_RE.test(code),
    extractFromUrl: (url: URL): string | undefined =>
      hostMatches(url, 'ups.com') ? queryParam(url, 'tracknum', 'trackingNumber') : undefined,
  },
  {
    id: 'post-at',
    region: 'AT',
    apiCapability: 'none',
    defaultColor: '#F5B800',
    buildTrackingUrl: (code: string): string => `https://www.post.at/sv/sendungsdetails?snr=${encodeCode(code)}`,
    matchesCode: (code: string): boolean => POST_AT_PATTERNS.some((re) => re.test(code)),
    extractFromUrl: (url: URL): string | undefined =>
      hostMatches(url, 'post.at') ? queryParam(url, 'snr') : undefined,
  },
  {
    id: 'swiss-post',
    region: 'CH',
    apiCapability: 'none',
    defaultColor: '#D52B1E',
    buildTrackingUrl: (code: string): string => `https://service.post.ch/ekp-web/ui/entry/search/${encodeCode(code)}`,
    matchesCode: (code: string): boolean => SWISS_POST_PATTERNS.some((re) => re.test(code)),
    extractFromUrl: (url: URL): string | undefined => {
      if (!hostMatches(url, 'post.ch')) {
        return undefined;
      }
      const match = /\/search\/([^/?#]+)/i.exec(url.pathname);
      return match ? decodeURIComponent(match[1]) : queryParam(url, 'formattedParcelCodes');
    },
  },
  {
    id: 'other',
    region: 'GLOBAL',
    apiCapability: 'none',
    defaultColor: '#6B7280',
    buildTrackingUrl: (): undefined => undefined,
    matchesCode: (): boolean => false,
  },
];

/** Resolves DACH carriers, detects carriers from codes or URLs, and builds tracking URLs (ADR-0004). */
export class CarrierRegistry {
  private readonly byId: ReadonlyMap<string, CarrierDefinition>;

  constructor(private readonly carriers: readonly CarrierDefinition[] = DACH_CARRIERS) {
    this.byId = new Map(carriers.map((carrier) => [carrier.id, carrier]));
  }

  list(): readonly CarrierDefinition[] {
    return this.carriers;
  }

  get(id: string): CarrierDefinition | undefined {
    return this.byId.get(id);
  }

  detect(input: string): CarrierDetection | undefined {
    const trimmed = input.trim();
    if (!trimmed) {
      return undefined;
    }

    const parsedUrl = tryParseHttpUrl(trimmed);
    if (parsedUrl) {
      for (const carrier of this.carriers) {
        const extracted = carrier.extractFromUrl?.(parsedUrl)?.trim();
        if (extracted) {
          return { carrierId: carrier.id, trackingCode: extracted };
        }
      }
      return undefined;
    }

    for (const carrier of this.carriers) {
      const parsed = carrier.parsePayload?.(trimmed);
      if (parsed) {
        return { carrierId: carrier.id, ...parsed };
      }
    }

    const compact = normalizeCode(trimmed);
    for (const carrier of this.carriers) {
      if (carrier.matchesCode(compact)) {
        return { carrierId: carrier.id, trackingCode: compact };
      }
    }
    return undefined;
  }

  resolveTrackingUrl(item: Pick<ReturnItem, 'carrierId' | 'trackingCode' | 'trackingUrlOverride'>): string | undefined {
    const override = item.trackingUrlOverride?.trim();
    if (override) {
      return override;
    }
    const code = item.trackingCode.trim();
    if (!code) {
      return undefined;
    }
    return this.byId.get(item.carrierId)?.buildTrackingUrl(code);
  }
}

function parseDhlRetourePayload(raw: string): CarrierPayloadParseResult | undefined {
  if (!raw.startsWith('RON|')) {
    return undefined;
  }
  const fields = raw.split('|');
  if (fields.length < 4) {
    return undefined;
  }
  const productLabel = fields[3]?.trim() ?? '';
  if (productLabel && !/dhl/i.test(productLabel)) {
    return undefined;
  }

  const candidateCode = normalizeCode(fields[1] || fields[21] || '');
  if (!candidateCode || !DHL_PATTERNS.some((re) => re.test(candidateCode))) {
    return undefined;
  }

  const shopName = fields[5]?.trim() || undefined;
  const returnDeadline = parseDdMmYy(fields[22]?.trim() ?? '');
  const descriptionParts: string[] = [];
  const serviceFlag = fields[19]?.trim() ?? '';
  if (/^LFBF/i.test(serviceFlag)) {
    descriptionParts.push('Label-free / box-free');
  }
  const reference = fields[23]?.trim() ?? '';
  if (reference) {
    descriptionParts.push(`Ref: ${reference}`);
  }
  const description = descriptionParts.length > 0 ? descriptionParts.join(' · ') : undefined;

  return {
    trackingCode: candidateCode,
    barcodeType: 'qr',
    ...(shopName ? { shopName } : {}),
    ...(returnDeadline ? { returnDeadline } : {}),
    ...(description ? { description } : {}),
  };
}

function parseDdMmYy(raw: string): string | undefined {
  const match = /^(\d{2})(\d{2})(\d{2})$/.exec(raw);
  if (!match) {
    return undefined;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = 2000 + Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return undefined;
  }
  return `${String(year)}-${match[2]}-${match[1]}`;
}

function tryParseHttpUrl(input: string): URL | undefined {
  if (!/^https?:\/\//i.test(input)) {
    return undefined;
  }
  try {
    const url = new URL(input);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}
