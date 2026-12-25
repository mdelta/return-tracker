import { DEFAULT_CURRENCY, type ReturnDraft, type ReturnItem } from '../app/domain/model/return-item';

let sequence = 1;

export function buildReturnItem(overrides: Partial<ReturnItem> = {}): ReturnItem {
  const n = sequence++;
  return {
    id: `ret-${n}`,
    trackingCode: `0034043416109404${String(n).padStart(4, '0')}`,
    carrierId: 'dhl',
    shopName: `Shop ${n}`,
    status: 'created',
    statusSource: 'manual',
    currency: DEFAULT_CURRENCY,
    archived: false,
    photos: [],
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

export function buildReturnDraft(overrides: Partial<ReturnDraft> = {}): ReturnDraft {
  return {
    trackingCode: '00340434161094042557',
    carrierId: 'dhl',
    shopName: 'Zalando',
    ...overrides,
  };
}
