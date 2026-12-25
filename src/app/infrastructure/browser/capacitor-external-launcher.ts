import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

import type { ExternalLauncher } from '../../domain/ports/external-launcher';

/** Opens HTTP(S) URLs in a Custom Tab on Android or an isolated tab on the web (ADR-0004). */
export class CapacitorExternalLauncher implements ExternalLauncher {
  async openUrl(url: string): Promise<void> {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
    }
    const target = parsed.toString();
    if (Capacitor.getPlatform() === 'web') {
      window.open(target, '_blank', 'noopener,noreferrer');
      return;
    }
    await Browser.open({ url: target });
  }
}
