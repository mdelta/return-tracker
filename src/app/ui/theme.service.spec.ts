import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';

import type { Theme } from '../domain/model/app-settings';
import type { AppSettingsStore } from '../domain/ports/app-settings-store';
import { APP_SETTINGS_STORE } from '../infrastructure/providers';

import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  function setup(initialTheme: Theme, systemMatches: boolean) {
    let savedTheme = initialTheme;
    let listener: (() => void) | undefined;
    const mediaQuery = {
      matches: systemMatches,
      addEventListener: vi.fn((_event: string, cb: () => void) => {
        listener = cb;
      }),
    };
    const store: AppSettingsStore = {
      theme: vi.fn(async () => savedTheme),
      setTheme: vi.fn(async (theme: Theme) => {
        savedTheme = theme;
      }),
      carrierApiKey: vi.fn(async () => undefined),
      setCarrierApiKey: vi.fn(async () => undefined),
    };

    const classList = document.documentElement.classList;
    classList.remove('ion-palette-dark');

    TestBed.configureTestingModule({
      providers: [
        ThemeService,
        { provide: APP_SETTINGS_STORE, useValue: store },
        {
          provide: DOCUMENT,
          useValue: {
            documentElement: { classList },
            defaultView: { matchMedia: () => mediaQuery },
          },
        },
      ],
    });

    const service = TestBed.inject(ThemeService);
    return {
      service,
      store,
      mediaQuery,
      triggerSystemChange: (matches: boolean) => {
        mediaQuery.matches = matches;
        listener?.();
      },
      isDark: () => classList.contains('ion-palette-dark'),
    };
  }

  afterEach(() => {
    document.documentElement.classList.remove('ion-palette-dark');
  });

  it('applies dark class when stored theme is dark and removes it for light', async () => {
    const { service, store, isDark } = setup('dark', false);
    await service.init();
    expect(isDark()).toBe(true);

    await service.set('light');
    expect(isDark()).toBe(false);
    expect(store.setTheme).toHaveBeenCalledWith('light');
  });

  it('follows system color scheme changes when theme is system', async () => {
    const { service, triggerSystemChange, isDark } = setup('system', false);
    await service.init();
    expect(isDark()).toBe(false);

    triggerSystemChange(true);
    expect(isDark()).toBe(true);

    await service.set('light');
    triggerSystemChange(true);
    expect(isDark()).toBe(false);
  });
});
