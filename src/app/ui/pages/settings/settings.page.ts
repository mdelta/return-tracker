import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonTitle,
  IonToolbar,
  ModalController,
  type ViewWillEnter,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';

import type { ResolvedCarrierAppearance } from '../../../domain/model/carrier-appearance';
import { CarrierAppearanceService } from '../../../domain/services/carrier-appearance-service';
import { CarrierAppearanceModalComponent } from '../../components/carrier-appearance-modal/carrier-appearance-modal.component';
import { CarrierImageUrlPipe } from '../../photos/carrier-image-url.pipe';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
  imports: [
    AsyncPipe,
    CarrierImageUrlPipe,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonListHeader,
    IonNote,
    IonTitle,
    IonToolbar,
    TranslocoDirective,
  ],
})
export class SettingsPage implements ViewWillEnter {
  private readonly appearanceService = inject(CarrierAppearanceService);
  private readonly modalController = inject(ModalController);

  readonly carriers = signal<ResolvedCarrierAppearance[]>([]);

  constructor() {
    void this.load();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  async editCarrier(appearance: ResolvedCarrierAppearance): Promise<void> {
    const modal = await this.modalController.create({
      component: CarrierAppearanceModalComponent,
      componentProps: { initialAppearance: appearance },
    });
    await modal.present();
    await modal.onWillDismiss();
    await this.load();
  }

  private async load(): Promise<void> {
    this.carriers.set(await this.appearanceService.list());
  }
}
