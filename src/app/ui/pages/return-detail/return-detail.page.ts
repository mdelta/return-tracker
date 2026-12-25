import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  ToastController,
  type ViewWillEnter,
} from '@ionic/angular';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { archiveOutline, copyOutline, createOutline, openOutline, trashOutline } from 'ionicons/icons';

import { RETURN_STATUSES, type ReturnItem, type ReturnStatus } from '../../../domain/model/return-item';
import { barcodeValueOf } from '../../../domain/services/barcode-value';
import { CarrierRegistry } from '../../../domain/services/carrier-registry';
import { ReturnService } from '../../../domain/services/return-service';
import { EXTERNAL_LAUNCHER } from '../../../infrastructure/providers';
import { BarcodeViewComponent } from '../../components/barcode-view/barcode-view.component';

@Component({
  selector: 'app-return-detail',
  templateUrl: './return-detail.page.html',
  styleUrl: './return-detail.page.scss',
  imports: [
    BarcodeViewComponent,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToolbar,
    RouterLink,
    TranslocoDirective,
  ],
})
export class ReturnDetailPage implements ViewWillEnter {
  private readonly returnService = inject(ReturnService);
  private readonly carrierRegistry = inject(CarrierRegistry);
  private readonly launcher = inject(EXTERNAL_LAUNCHER);
  private readonly router = inject(Router);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  private readonly transloco = inject(TranslocoService);

  readonly id = input.required<string>();
  readonly statuses = RETURN_STATUSES;
  readonly item = signal<ReturnItem | undefined>(undefined);
  readonly loaded = signal(false);
  readonly trackingUrl = computed(() => {
    const current = this.item();
    return current ? this.carrierRegistry.resolveTrackingUrl(current) : undefined;
  });

  barcodeValue(item: ReturnItem): string {
    return barcodeValueOf(item);
  }

  constructor() {
    addIcons({ archiveOutline, copyOutline, createOutline, openOutline, trashOutline });
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  async openTracking(): Promise<void> {
    const url = this.trackingUrl();
    if (url) {
      await this.launcher.openUrl(url);
    }
  }

  async copyTrackingCode(): Promise<void> {
    const current = this.item();
    if (!current || !navigator.clipboard?.writeText) {
      return;
    }
    await navigator.clipboard.writeText(current.trackingCode);
    const toast = await this.toastController.create({
      message: this.transloco.translate('detail.copiedCode'),
      duration: 1800,
    });
    await toast.present();
  }

  async onStatusChange(status: ReturnStatus): Promise<void> {
    const current = this.item();
    if (!current || current.status === status) {
      return;
    }
    const updated = await this.returnService.setStatus(current.id, status);
    this.item.set(updated);
  }

  async toggleArchived(): Promise<void> {
    const current = this.item();
    if (!current) {
      return;
    }
    const updated = await this.returnService.setArchived(current.id, !current.archived);
    this.item.set(updated);
  }

  async confirmDelete(): Promise<void> {
    const current = this.item();
    if (!current) {
      return;
    }
    const alert = await this.alertController.create({
      header: this.transloco.translate('detail.deleteConfirmHeader'),
      message: this.transloco.translate('detail.deleteConfirmMessage', { shop: current.shopName }),
      buttons: [
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
        {
          text: this.transloco.translate('common.delete'),
          role: 'destructive',
          handler: () => {
            void this.deleteItem(current.id);
          },
        },
      ],
    });
    await alert.present();
  }

  private async deleteItem(id: string): Promise<void> {
    await this.returnService.delete(id);
    await this.router.navigateByUrl('/', { replaceUrl: true });
  }

  private async load(): Promise<void> {
    const found = await this.returnService.get(this.id());
    this.item.set(found);
    this.loaded.set(true);
  }
}
