import { Component, type OnDestroy, effect, inject, input, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonNote,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeOutline, expandOutline } from 'ionicons/icons';

import type { BarcodeType } from '../../../domain/model/return-item';
import { BARCODE_RENDERER, PRESENTATION_MODE } from '../../../infrastructure/providers';

@Component({
  selector: 'app-barcode-view',
  templateUrl: './barcode-view.component.html',
  styleUrl: './barcode-view.component.scss',
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonNote,
    IonTitle,
    IonToolbar,
    TranslocoDirective,
  ],
})
export class BarcodeViewComponent implements OnDestroy {
  private readonly renderer = inject(BARCODE_RENDERER);
  private readonly presentationMode = inject(PRESENTATION_MODE);

  readonly type = input.required<BarcodeType>();
  readonly value = input.required<string>();
  readonly label = input.required<string>();

  readonly svgDataUrl = signal<string | undefined>(undefined);
  readonly renderFailed = signal(false);
  readonly presenting = signal(false);

  private renderToken = 0;

  constructor() {
    addIcons({ closeOutline, expandOutline });
    effect(() => {
      const type = this.type();
      const value = this.value();
      void this.render(type, value);
    });
  }

  async openPresentation(): Promise<void> {
    if (!this.svgDataUrl() || this.presenting()) {
      return;
    }
    this.presenting.set(true);
    await this.presentationMode.enter();
  }

  async closePresentation(): Promise<void> {
    if (!this.presenting()) {
      return;
    }
    this.presenting.set(false);
    await this.presentationMode.exit();
  }

  ngOnDestroy(): void {
    if (this.presenting()) {
      this.presenting.set(false);
      void this.presentationMode.exit();
    }
  }

  private async render(type: BarcodeType, value: string): Promise<void> {
    const token = ++this.renderToken;
    this.renderFailed.set(false);
    try {
      const svg = await this.renderer.toSvg(type, value);
      if (token !== this.renderToken) {
        return;
      }
      this.svgDataUrl.set(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    } catch {
      if (token !== this.renderToken) {
        return;
      }
      this.svgDataUrl.set(undefined);
      this.renderFailed.set(true);
    }
  }
}
