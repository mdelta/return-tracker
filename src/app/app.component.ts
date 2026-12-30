import { Component, inject, viewChild } from '@angular/core';
import { App } from '@capacitor/app';
import { IonApp, IonRouterOutlet, Platform } from '@ionic/angular';

import { IntakeFlowService } from './ui/intake/intake-flow.service';
import { ThemeService } from './ui/theme.service';

@Component({
  selector: 'app-root',
  template: `<ion-app><ion-router-outlet></ion-router-outlet></ion-app>`,
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly outlet = viewChild.required(IonRouterOutlet);

  constructor() {
    void inject(ThemeService).init();
    inject(IntakeFlowService).initShareListener();
    const platform = inject(Platform);
    // Lowest priority: runs only when no page, overlay, or modal handled Android Back.
    platform.backButton.subscribeWithPriority(-1, () => {
      if (!this.outlet().canGoBack()) {
        void App.exitApp();
      }
    });
  }
}
