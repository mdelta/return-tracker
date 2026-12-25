import { CarrierRegistry } from './carrier-registry';

describe('CarrierRegistry', () => {
  const registry = new CarrierRegistry();

  it('lists all initial DACH carriers plus custom fallback', () => {
    expect(registry.list().map((c) => c.id)).toEqual([
      'dhl',
      'deutsche-post',
      'hermes',
      'dpd',
      'gls',
      'ups',
      'post-at',
      'swiss-post',
      'other',
    ]);
  });

  it.each([
    ['00340434161094042557', 'dhl'],
    ['JJD00039000789123456', 'dhl'],
    ['CY123456789DE', 'dhl'],
    ['123456789012', 'dhl'],
    ['A0012345678901234567', 'deutsche-post'],
    ['RR123456785DE', 'deutsche-post'],
    ['H1001234567890123456', 'hermes'],
    ['01234567890123', 'hermes'],
    ['05123456789012', 'dpd'],
    ['%001234567890123456789012345', 'dpd'],
    ['12345678901', 'gls'],
    ['1Z999AA10123456784', 'ups'],
    ['1012345678901234567890', 'post-at'],
    ['CA123456789AT', 'post-at'],
    ['99.00.123456.12345678', 'swiss-post'],
    ['990012345612345678', 'swiss-post'],
    ['CI123456789CH', 'swiss-post'],
  ])('detects %s as %s', (code, expectedCarrier) => {
    expect(registry.detect(code)).toEqual({
      carrierId: expectedCarrier,
      trackingCode: code,
    });
  });

  it('normalizes whitespace when detecting raw codes', () => {
    expect(registry.detect(' 0034 0434 1610 9404 2557 ')).toEqual({
      carrierId: 'dhl',
      trackingCode: '00340434161094042557',
    });
  });

  it.each([
    [
      'https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434161094042557',
      'dhl',
      '00340434161094042557',
    ],
    [
      'https://www.deutschepost.de/de/s/sendungsverfolgung.html?piececode=RR123456785DE',
      'deutsche-post',
      'RR123456785DE',
    ],
    [
      'https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#H1001234567890123456',
      'hermes',
      'H1001234567890123456',
    ],
    ['https://tracking.dpd.de/status/de_DE/parcel/05123456789012', 'dpd', '05123456789012'],
    ['https://gls-group.com/DE/de/paketverfolgung?match=12345678901', 'gls', '12345678901'],
    ['https://www.ups.com/track?tracknum=1Z999AA10123456784', 'ups', '1Z999AA10123456784'],
    ['https://www.post.at/sv/sendungsdetails?snr=1012345678901234567890', 'post-at', '1012345678901234567890'],
    ['https://service.post.ch/ekp-web/ui/entry/search/99.00.123456.12345678', 'swiss-post', '99.00.123456.12345678'],
  ])('extracts carrier and code from URL %s', (url, carrierId, trackingCode) => {
    expect(registry.detect(url)).toEqual({ carrierId, trackingCode });
  });

  it('returns undefined for unrecognized codes or unrelated URLs', () => {
    expect(registry.detect('')).toBeUndefined();
    expect(registry.detect('CUSTOM-RET-1')).toBeUndefined();
    expect(registry.detect('https://example.com/returns/123')).toBeUndefined();
  });

  it.each([
    [
      'dhl',
      '00340434161094042557',
      'https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434161094042557',
    ],
    [
      'deutsche-post',
      'RR123456785DE',
      'https://www.deutschepost.de/de/s/sendungsverfolgung.html?piececode=RR123456785DE',
    ],
    [
      'hermes',
      'H1001234567890123456',
      'https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#H1001234567890123456',
    ],
    ['dpd', '05123456789012', 'https://tracking.dpd.de/status/de_DE/parcel/05123456789012'],
    ['gls', '12345678901', 'https://gls-group.com/DE/de/paketverfolgung?match=12345678901'],
    ['ups', '1Z999AA10123456784', 'https://www.ups.com/track?tracknum=1Z999AA10123456784'],
    ['post-at', '1012345678901234567890', 'https://www.post.at/sv/sendungsdetails?snr=1012345678901234567890'],
    ['swiss-post', '99.00.123456.12345678', 'https://service.post.ch/ekp-web/ui/entry/search/99.00.123456.12345678'],
    ['other', 'CUSTOM-123', undefined],
  ])('builds tracking URL for %s', (carrierId, trackingCode, expected) => {
    expect(registry.resolveTrackingUrl({ carrierId, trackingCode })).toBe(expected);
  });

  it('prefers trackingUrlOverride over carrier default URL', () => {
    expect(
      registry.resolveTrackingUrl({
        carrierId: 'dhl',
        trackingCode: '00340434161094042557',
        trackingUrlOverride: 'https://shop.example.com/returns/42',
      }),
    ).toBe('https://shop.example.com/returns/42');
  });
});
