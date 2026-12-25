import type { KeepAwakePlugin } from '@capacitor-community/keep-awake';

import type { PresentationMode } from '../../domain/ports/presentation-mode';

const USER_BRIGHTNESS = -1;

/** Native plugin (`BrightnessPlugin.kt`) controlling only the app window's screen brightness. */
export interface BrightnessPlugin {
  setBrightness(options: { brightness: number }): Promise<void>;
}

/**
 * `PresentationMode` backed by `BrightnessPlugin.kt` and `@capacitor-community/keep-awake`.
 * Failures (e.g. on web) are ignored so barcode presentation is never blocked.
 */
export class CapacitorPresentationMode implements PresentationMode {
  private active = 0;

  constructor(
    private readonly brightness: BrightnessPlugin,
    private readonly keepAwake: Pick<KeepAwakePlugin, 'keepAwake' | 'allowSleep'>,
  ) {}

  async enter(): Promise<void> {
    if (++this.active > 1) {
      return;
    }
    await Promise.allSettled([this.brightness.setBrightness({ brightness: 1 }), this.keepAwake.keepAwake()]);
  }

  async exit(): Promise<void> {
    if (this.active === 0 || --this.active > 0) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve));
    if (this.active > 0) {
      return;
    }
    await Promise.allSettled([
      this.brightness.setBrightness({ brightness: USER_BRIGHTNESS }),
      this.keepAwake.allowSleep(),
    ]);
  }
}
