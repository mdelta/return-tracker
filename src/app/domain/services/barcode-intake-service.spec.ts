import { BarcodeIntakeService } from './barcode-intake-service';
import { CarrierRegistry } from './carrier-registry';

describe('BarcodeIntakeService', () => {
  const service = new BarcodeIntakeService(new CarrierRegistry());

  it('extracts tracking code from a scanned carrier URL while preserving raw barcodeValue', () => {
    const url = 'https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434161094042557';
    const candidate = service.toCandidate({ type: 'qr', value: url });

    expect(candidate.matchedCarrier).toBe(true);
    expect(candidate.carrierId).toBe('dhl');
    expect(candidate.trackingCode).toBe('00340434161094042557');
    expect(candidate.barcodeValue).toBe(url);
  });

  it('preserves raw barcodeValue on unrecognized drop-off barcodes even when trackingCode matches initially', () => {
    const candidate = service.toCandidate({ type: 'qr', value: 'RET-99887766' });

    expect(candidate.matchedCarrier).toBe(false);
    expect(candidate.trackingCode).toBe('RET-99887766');
    expect(candidate.barcodeValue).toBe('RET-99887766');
  });

  it('ranks DACH carrier matches ahead of unrecognized shipping label barcodes and deduplicates', () => {
    const ranked = service.rankBarcodes([
      { type: 'code128', value: 'ROUTING-42010115' },
      { type: 'code128', value: '00340434161094042557' },
      { type: 'code128', value: '00340434161094042557' },
      { type: 'qr', value: '1Z999AA10123456784' },
    ]);

    expect(ranked).toHaveLength(3);
    expect(ranked[0]).toMatchObject({ carrierId: 'dhl', matchedCarrier: true });
    expect(ranked[1]).toMatchObject({ carrierId: 'ups', matchedCarrier: true });
    expect(ranked[2]).toMatchObject({ carrierId: 'other', matchedCarrier: false, trackingCode: 'ROUTING-42010115' });
  });

  it('extracts carrier and tracking code from shared email/app text containing a tracking URL', () => {
    const prefill = service.fromSharedText(
      'Track your return parcel here: https://tracking.dpd.de/status/de_DE/parcel/01501234567890 thanks!',
    );

    expect(prefill).toEqual({
      trackingCode: '01501234567890',
      carrierId: 'dpd',
    });
  });

  it('does not include trailing prose after a shared carrier URL in the tracking code', () => {
    const prefill = service.fromSharedText(
      'https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434161094042557 Return for Zalando',
    );

    expect(prefill).toEqual({
      trackingCode: '00340434161094042557',
      carrierId: 'dhl',
    });
  });

  it('falls back to trackingUrlOverride for unrecognized shared URLs', () => {
    const prefill = service.fromSharedText('https://shop.example/returns/track(1)!');

    expect(prefill).toEqual({
      trackingCode: '',
      carrierId: 'other',
      trackingUrlOverride: 'https://shop.example/returns/track(1)!',
    });
  });

  it('extracts DHL Retoure metadata from a scanned QR while keeping the full payload in barcodeValue', () => {
    const payload =
      'RON|233041614891||DHL RETOURE|A|AMAZON Rücksendezentrum||AMAZONSTRASSE 300|86836|GRABEN|Deutschland|' +
      'Amazon - Customer Returns||Breslauer Str. 200|01458|Ottendorf-Okrilla|Deutschland|||LFBFAMZ|01458120200334|' +
      '233041614891|190127|DRVCxWrrRRMA|5';

    const candidate = service.toCandidate({ type: 'qr', value: payload });

    expect(candidate).toEqual({
      barcode: { type: 'qr', value: payload },
      trackingCode: '233041614891',
      barcodeValue: payload,
      carrierId: 'dhl',
      matchedCarrier: true,
      shopName: 'AMAZON Rücksendezentrum',
      returnDeadline: '2027-01-19',
      description: 'Label-free / box-free · Ref: DRVCxWrrRRMA',
    });
  });

  it('extracts DHL Retoure metadata and QR payload from shared text', () => {
    const payload =
      'RON|236239736679||DHL RETOURE|A|Zalando SE ||.|17240|Neustrelitz|Deutschland|' +
      'Zalando SE ||.|17240|Neustrelitz|Deutschland||||17240111000338|236239736679|270127|1040980420495567|9';

    expect(service.fromSharedText(payload)).toEqual({
      trackingCode: '236239736679',
      carrierId: 'dhl',
      barcodeType: 'qr',
      barcodeValue: payload,
      shopName: 'Zalando SE',
      returnDeadline: '2027-01-27',
      description: 'Ref: 1040980420495567',
    });
  });
});
