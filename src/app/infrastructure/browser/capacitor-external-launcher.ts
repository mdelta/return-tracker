import { Browser } from '@capacitor/browser';

import type { ExternalLauncher } from '../../domain/ports/external-launcher';

/** Opens HTTP(S) URLs in a Custom Tab on Android or a new tab on the web (ADR-0004). */
export class CapacitorExternalLauncher implements ExternalLauncher {
  async openUrl(url: string): Promise<void> {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
    }
    await Browser.open({ url: parsed.toString() });
  }
}
