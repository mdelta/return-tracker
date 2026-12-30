import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
  type ViewWillEnter,
} from '@ionic/angular';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import type { ResolvedCarrierAppearance } from '../../../domain/model/carrier-appearance';
import { CarrierAppearanceService } from '../../../domain/services/carrier-appearance-service';
import { CarrierRegistry } from '../../../domain/services/carrier-registry';
import { APP_SETTINGS_STORE } from '../../../infrastructure/providers';
import { CarrierAppearanceModalComponent } from '../../components/carrier-appearance-modal/carrier-appearance-modal.component';
import { CarrierImageUrlPipe } from '../../photos/carrier-image-url.pipe';

@Component({
  selector: 'app-carrier-settings',
  templateUrl: './carrier-settings.page.html',
  styleUrl: './carrier-settings.page.scss',
  imports: [
    AsyncPipe,
    CarrierImageUrlPipe,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonInput,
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
export class CarrierSettingsPage implements ViewWillEnter {
  private readonly appearanceService = inject(CarrierAppearanceService);
  private readonly carrierRegistry = inject(CarrierRegistry);
  private readonly settingsStore = inject(APP_SETTINGS_STORE);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);
  private readonly transloco = inject(TranslocoService);

  readonly carriers = signal<ResolvedCarrierAppearance[]>([]);
  readonly apiCarriers = this.carrierRegistry.list().filter((carrier) => carrier.apiCapability === 'user_key');
  readonly apiKeyDrafts = signal<Readonly<Record<string, string>>>({});
  readonly configuredKeys = signal<ReadonlySet<string>>(new Set());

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

  onApiKeyInput(carrierId: string, value: string | number | null | undefined): void {
    const text = value === null || value === undefined ? '' : String(value);
    this.apiKeyDrafts.update((drafts) => ({ ...drafts, [carrierId]: text }));
  }

  async saveApiKey(carrierId: string): Promise<void> {
    const draft = this.apiKeyDrafts()[carrierId] ?? '';
    await this.settingsStore.setCarrierApiKey(carrierId, draft);
    await this.loadApiKeys();
    const key = draft.trim() ? 'settings.carriers.apiKeySaved' : 'settings.carriers.apiKeyCleared';
    const toast = await this.toastController.create({
      message: this.transloco.translate(key),
      duration: 2000,
    });
    await toast.present();
  }

  async clearApiKey(carrierId: string): Promise<void> {
    await this.settingsStore.setCarrierApiKey(carrierId, undefined);
    await this.loadApiKeys();
    const toast = await this.toastController.create({
      message: this.transloco.translate('settings.carriers.apiKeyCleared'),
      duration: 2000,
    });
    await toast.present();
  }

  private async load(): Promise<void> {
    const [appearances] = await Promise.all([this.appearanceService.list(), this.loadApiKeys()]);
    this.carriers.set(appearances);
  }

  private async loadApiKeys(): Promise<void> {
    const drafts: Record<string, string> = {};
    const configured = new Set<string>();
    for (const carrier of this.apiCarriers) {
      const stored = await this.settingsStore.carrierApiKey(carrier.id);
      drafts[carrier.id] = stored ?? '';
      if (stored) {
        configured.add(carrier.id);
      }
    }
    this.apiKeyDrafts.set(drafts);
    this.configuredKeys.set(configured);
  }
}
