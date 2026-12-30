import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import type { Theme } from '../domain/model/app-settings';
import { APP_SETTINGS_STORE } from '../infrastructure/providers';

const DARK_CLASS = 'ion-palette-dark';

/** Applies the chosen color theme (system / light / dark) via Ionic's `ion-palette-dark` class. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly store = inject(APP_SETTINGS_STORE);
  private readonly document = inject(DOCUMENT);
  private readonly systemDark = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');

  readonly theme = signal<Theme>('system');

  constructor() {
    this.systemDark?.addEventListener('change', () => this.apply());
  }

  async init(): Promise<void> {
    this.theme.set(await this.store.theme());
    this.apply();
  }

  async set(theme: Theme): Promise<void> {
    this.theme.set(theme);
    this.apply();
    await this.store.setTheme(theme);
  }

  private apply(): void {
    const theme = this.theme();
    const dark = theme === 'dark' || (theme === 'system' && Boolean(this.systemDark?.matches));
    this.document.documentElement.classList.toggle(DARK_CLASS, dark);
  }
}
