import { TestBed } from '@angular/core/testing';

import { provideTranslocoTesting } from '../../../../testing/transloco-testing';

import { HomePage } from './home.page';

describe('HomePage', () => {
  it('renders the localized app title and empty state', () => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideTranslocoTesting()],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Return Tracker');
    expect(text).toContain('No returns yet');
  });
});
