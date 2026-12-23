import type { EnvironmentProviders } from '@angular/core';
import { provideTransloco, type Translation, type TranslocoLoader } from '@jsverse/transloco';
import { type Observable, of } from 'rxjs';

import en from '../assets/i18n/en.json';

class StaticTranslocoLoader implements TranslocoLoader {
  getTranslation(): Observable<Translation> {
    return of(en as Translation);
  }
}

/** Provides Transloco with the bundled English dictionary for deterministic unit tests. */
export function provideTranslocoTesting(): EnvironmentProviders[] {
  return provideTransloco({
    config: {
      availableLangs: ['en'],
      defaultLang: 'en',
      reRenderOnLangChange: false,
      prodMode: true,
    },
    loader: StaticTranslocoLoader,
  });
}
