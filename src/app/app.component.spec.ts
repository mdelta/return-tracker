import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppComponent } from './app.component';
import { IntakeFlowService } from './ui/intake/intake-flow.service';
import { ThemeService } from './ui/theme.service';

describe('AppComponent', () => {
  it('creates the root component', () => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        { provide: IntakeFlowService, useValue: { initShareListener: vi.fn() } },
        { provide: ThemeService, useValue: { init: vi.fn(async () => undefined) } },
      ],
    });
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
