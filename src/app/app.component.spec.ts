import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppComponent } from './app.component';
import { IntakeFlowService } from './ui/intake/intake-flow.service';

describe('AppComponent', () => {
  it('creates the root component', () => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), { provide: IntakeFlowService, useValue: { initShareListener: vi.fn() } }],
    });
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
