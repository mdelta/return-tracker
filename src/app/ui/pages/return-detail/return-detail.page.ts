import { AsyncPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  ActionSheetController,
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
  IonListHeader,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
  type ViewWillEnter,
} from '@ionic/angular';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import {
  archiveOutline,
  cameraOutline,
  copyOutline,
  createOutline,
  imageOutline,
  openOutline,
  refreshOutline,
  trashOutline,
} from 'ionicons/icons';

import { type Photo, RETURN_STATUSES, type ReturnItem, type ReturnStatus } from '../../../domain/model/return-item';
import type { PhotoSourceKind } from '../../../domain/ports/photo-source';
import { barcodeValueOf } from '../../../domain/services/barcode-value';
import { CarrierRegistry } from '../../../domain/services/carrier-registry';
import { PhotoService } from '../../../domain/services/photo-service';
import { ReturnService } from '../../../domain/services/return-service';
import { StatusSyncService } from '../../../domain/services/status-sync-service';
import { EXTERNAL_LAUNCHER } from '../../../infrastructure/providers';
import { BarcodeViewComponent } from '../../components/barcode-view/barcode-view.component';
import { PhotoViewerComponent } from '../../components/photo-viewer/photo-viewer.component';
import { PhotoUrlPipe, PhotoUrls } from '../../photos/photo-url.pipe';

@Component({
  selector: 'app-return-detail',
  templateUrl: './return-detail.page.html',
  styleUrl: './return-detail.page.scss',
  imports: [
    AsyncPipe,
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
    IonListHeader,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
    PhotoUrlPipe,
    RouterLink,
    TranslocoDirective,
  ],
})
export class ReturnDetailPage implements ViewWillEnter {
  private readonly returnService = inject(ReturnService);
  private readonly statusSync = inject(StatusSyncService);
  private readonly photoService = inject(PhotoService);
  private readonly photoUrls = inject(PhotoUrls);
  private readonly carrierRegistry = inject(CarrierRegistry);
  private readonly launcher = inject(EXTERNAL_LAUNCHER);
  private readonly router = inject(Router);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);
  private readonly transloco = inject(TranslocoService);

  readonly id = input.required<string>();
  readonly statuses = RETURN_STATUSES;
  readonly item = signal<ReturnItem | undefined>(undefined);
  readonly loaded = signal(false);
  readonly refreshing = signal(false);
  readonly trackingUrl = computed(() => {
    const current = this.item();
    return current ? this.carrierRegistry.resolveTrackingUrl(current) : undefined;
  });
  readonly canRefreshStatus = computed(() => {
    const current = this.item();
    return current ? this.statusSync.canTrack(current.carrierId) : false;
  });

  barcodeValue(item: ReturnItem): string {
    return barcodeValueOf(item);
  }

  formatCheckedAt(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
  }

  constructor() {
    addIcons({
      archiveOutline,
      cameraOutline,
      copyOutline,
      createOutline,
      imageOutline,
      openOutline,
      refreshOutline,
      trashOutline,
    });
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

  async refreshStatus(): Promise<void> {
    const current = this.item();
    if (!current || this.refreshing()) {
      return;
    }
    this.refreshing.set(true);
    try {
      const outcome = await this.statusSync.refreshOne(current.id);
      if (!outcome) {
        return;
      }
      this.item.set(outcome.item);
      const key = outcome.updated ? 'tracking.updated' : `tracking.errors.${outcome.error ?? 'network'}`;
      const toast = await this.toastController.create({
        message: this.transloco.translate(key),
        duration: 2800,
      });
      await toast.present();
    } finally {
      this.refreshing.set(false);
    }
  }

  async toggleArchived(): Promise<void> {
    const current = this.item();
    if (!current) {
      return;
    }
    const updated = await this.returnService.setArchived(current.id, !current.archived);
    this.item.set(updated);
  }

  async openAddPhotoOptions(): Promise<void> {
    const sheet = await this.actionSheetController.create({
      header: this.transloco.translate('photos.addSheetHeader'),
      buttons: [
        {
          text: this.transloco.translate('photos.takePhoto'),
          icon: 'camera-outline',
          handler: () => {
            void this.capturePhoto('camera');
          },
        },
        {
          text: this.transloco.translate('photos.chooseFromGallery'),
          icon: 'image-outline',
          handler: () => {
            void this.capturePhoto('gallery');
          },
        },
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async viewPhoto(photo: Photo): Promise<void> {
    const current = this.item();
    if (!current) {
      return;
    }
    const modal = await this.modalController.create({
      component: PhotoViewerComponent,
      componentProps: { photoId: photo.id, role: photo.role, allowDelete: true },
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'delete') {
      const updated = await this.returnService.removePhoto(current.id, photo.id);
      this.photoUrls.evict(photo.id);
      this.item.set(updated);
    }
  }

  private async capturePhoto(source: PhotoSourceKind): Promise<void> {
    const current = this.item();
    if (!current) {
      return;
    }
    try {
      const photoId = await this.photoService.capture(source);
      if (!photoId) {
        return;
      }
      const updated = await this.returnService.addPhoto(current.id, { id: photoId, role: 'receipt' });
      this.item.set(updated);
    } catch {
      const toast = await this.toastController.create({
        message: this.transloco.translate('photos.captureFailed'),
        duration: 2500,
      });
      await toast.present();
    }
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
