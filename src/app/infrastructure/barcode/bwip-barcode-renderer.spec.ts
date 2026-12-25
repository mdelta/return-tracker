import { BARCODE_TYPES, type BarcodeType } from '../../domain/model/return-item';

import { BwipBarcodeRenderer } from './bwip-barcode-renderer';

const SAMPLES: Record<BarcodeType, string> = {
  qr: 'https://www.dhl.de/retoure/äöü',
  data_matrix: '00340434161094042557',
  aztec: 'AZTEC-RET-001',
  pdf417: 'PDF417-RET-001',
  ean13: '4006381333931',
  ean8: '96385074',
  upca: '036000291452',
  upce: '01234565',
  code128: '00340434161094042557',
  code39: 'RET-123',
  code93: 'RET-123',
  codabar: 'A12345B',
  itf: '12345678',
};

describe('BwipBarcodeRenderer', () => {
  const renderer = new BwipBarcodeRenderer();

  it.each(BARCODE_TYPES)('renders valid SVG for %s within 1s (QS-3)', async (type) => {
    const start = performance.now();
    const svg = await renderer.toSvg(type, SAMPLES[type]);
    const elapsedMs = performance.now() - start;

    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(elapsedMs).toBeLessThan(1000);
  });

  it('includes mandatory check characters for Code 93', async () => {
    const toSVG = vi.fn().mockReturnValue('<svg></svg>');
    const spyRenderer = new BwipBarcodeRenderer(() => Promise.resolve({ toSVG }));

    await spyRenderer.toSvg('code93', 'RET-123');

    expect(toSVG).toHaveBeenCalledWith(expect.objectContaining({ bcid: 'code93ext', includecheck: true }));
  });
});
