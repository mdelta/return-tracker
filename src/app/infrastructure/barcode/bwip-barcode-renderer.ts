import type * as BwipJs from 'bwip-js/browser';

import type { BarcodeType } from '../../domain/model/return-item';
import type { BarcodeRenderer } from '../../domain/ports/barcode-renderer';
import { isStandardCode39 } from '../../domain/services/barcode-value';

const BCID: Record<BarcodeType, string> = {
  aztec: 'azteccode',
  codabar: 'rationalizedCodabar',
  code39: 'code39',
  code93: 'code93ext',
  code128: 'code128',
  data_matrix: 'datamatrix',
  ean8: 'ean8',
  ean13: 'ean13',
  itf: 'interleaved2of5',
  pdf417: 'pdf417',
  qr: 'qrcode',
  upca: 'upca',
  upce: 'upce',
};

type Bwip = Pick<typeof BwipJs, 'toSVG'>;

/** Offline barcode SVG renderer backed by lazy-loaded `bwip-js` (ADR-0006, QS-3). */
export class BwipBarcodeRenderer implements BarcodeRenderer {
  private bwip?: Promise<Bwip>;

  constructor(private readonly load: () => Promise<Bwip> = () => import('bwip-js/browser')) {}

  async toSvg(type: BarcodeType, value: string): Promise<string> {
    const { toSVG } = await this.library();
    return toSVG({ ...options(type, value), scale: 3 });
  }

  private library(): Promise<Bwip> {
    this.bwip ??= this.load();
    return this.bwip;
  }
}

function options(type: BarcodeType, value: string): BwipJs.RenderOptions {
  return {
    bcid: type === 'code39' && !isStandardCode39(value) ? 'code39ext' : BCID[type],
    ...encode(type, value),
    ...(type === 'code93' ? { includecheck: true } : {}),
    paddingwidth: 12,
    paddingheight: 12,
    backgroundcolor: 'FFFFFF',
  };
}

const ECI_TYPES: ReadonlySet<BarcodeType> = new Set(['aztec', 'data_matrix', 'pdf417', 'qr']);

function encode(type: BarcodeType, value: string): { text: string; parsefnc?: boolean } {
  if (type === 'codabar') {
    const upper = value.toUpperCase();
    return { text: /^[A-D]/.test(upper) ? upper : `A${upper}A` };
  }
  if (ECI_TYPES.has(type) && /[\u0080-\uFFFF]/.test(value)) {
    return { text: `^ECI000026${value.replaceAll('^', '^^')}`, parsefnc: true };
  }
  return { text: value };
}
