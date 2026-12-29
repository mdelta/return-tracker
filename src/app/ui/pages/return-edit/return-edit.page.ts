import { AsyncPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonList,
  IonListHeader,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
  type ViewWillEnter,
  type ViewWillLeave,
} from '@ionic/angular';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { cameraOutline, imageOutline, trashOutline } from 'ionicons/icons';

import {
  BARCODE_TYPES,
  type BarcodeType,
  DEFAULT_CARRIER_ID,
  DEFAULT_CURRENCY,
  PHOTO_ROLES,
  type PhotoDraft,
  type PhotoRole,
  RETURN_STATUSES,
  type ReturnDraft,
  type ReturnStatus,
} from '../../../domain/model/return-item';
import type { PhotoSourceKind } from '../../../domain/ports/photo-source';
import { CarrierRegistry } from '../../../domain/services/carrier-registry';
import { PhotoService } from '../../../domain/services/photo-service';
import {
  ReturnService,
  ReturnValidationError,
  type ReturnValidationCode,
} from '../../../domain/services/return-service';
import { PhotoViewerComponent } from '../../components/photo-viewer/photo-viewer.component';
import { IntakeFlowService, type ReturnPrefill } from '../../intake/intake-flow.service';
import { PhotoUrlPipe, PhotoUrls } from '../../photos/photo-url.pipe';

const CURRENCIES = ['EUR', 'CHF', 'USD', 'GBP'] as const;

const ERROR_KEYS: Record<ReturnValidationCode, string> = {
  trackingCodeRequired: 'editor.errors.trackingCodeRequired',
  shopNameRequired: 'editor.errors.shopNameRequired',
  invalidRefundAmount: 'editor.errors.invalidRefundAmount',
  invalidDeadline: 'editor.errors.invalidDeadline',
  invalidTrackingUrl: 'editor.errors.invalidTrackingUrl',
  invalidBarcodeValue: 'editor.errors.invalidBarcodeValue',
};

@Component({
  selector: 'app-return-edit',
  templateUrl: './return-edit.page.html',
  styleUrl: './return-edit.page.scss',
  imports: [
    AsyncPipe,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonList,
    IonListHeader,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonThumbnail,
    IonTitle,
    IonToolbar,
    PhotoUrlPipe,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
})
export class ReturnEditPage implements ViewWillEnter, ViewWillLeave {
  private readonly fb = inject(FormBuilder);
  private readonly returnService = inject(ReturnService);
  private readonly photoService = inject(PhotoService);
  private readonly photoUrls = inject(PhotoUrls);
  private readonly carrierRegistry = inject(CarrierRegistry);
  private readonly router = inject(Router);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly intakeFlow = inject(IntakeFlowService);

  constructor() {
    addIcons({ cameraOutline, imageOutline, trashOutline });
    effect(() => {
      const prefill = this.intakeFlow.prefill();
      if (this.viewEntered() && !this.isEditing() && prefill) {
        this.intakeFlow.consumePrefill();
        this.applyPrefill(prefill, false);
      }
    });
  }

  readonly id = input<string | undefined>(undefined);
  readonly isEditing = computed(() => Boolean(this.id()));

  readonly carriers = this.carrierRegistry.list();
  readonly barcodeTypes = BARCODE_TYPES;
  readonly photoRoles = PHOTO_ROLES;
  readonly currencies = CURRENCIES;
  readonly statuses = RETURN_STATUSES;
  readonly photos = signal<PhotoDraft[]>([]);
  readonly errorKeys = signal<string[]>([]);
  readonly detectedCarrierId = signal<string | undefined>(undefined);
  private readonly pendingPhotoCaptures = signal(0);
  readonly isCapturingPhoto = computed(() => this.pendingPhotoCaptures() > 0);

  private carrierManuallyChosen = false;
  private savedShopName = '';
  private autoFilled: { shopName?: string; returnDeadline?: string; description?: string } = {};
  private readonly viewEntered = signal(false);

  readonly form = this.fb.nonNullable.group({
    shopName: '',
    trackingCode: '',
    barcodeType: '' as '' | BarcodeType,
    barcodeValue: '',
    carrierId: DEFAULT_CARRIER_ID as string,
    status: 'created' as ReturnStatus,
    description: '',
    refundAmount: '',
    currency: DEFAULT_CURRENCY as string,
    returnDeadline: '',
    trackingUrlOverride: '',
  });

  ionViewWillEnter(): void {
    this.errorKeys.set([]);
    this.detectedCarrierId.set(undefined);
    this.savedShopName = '';
    this.autoFilled = {};
    const editId = this.id();
    if (!editId) {
      const prefill = this.intakeFlow.consumePrefill();
      this.applyPrefill(prefill ?? {}, true);
      this.viewEntered.set(true);
      return;
    }
    this.carrierManuallyChosen = true;
    this.viewEntered.set(true);
    void this.loadExisting(editId);
  }

  ionViewWillLeave(): void {
    this.viewEntered.set(false);
  }

  onTrackingCodeInput(rawValue: string | number | null | undefined): void {
    const raw = rawValue === null || rawValue === undefined ? '' : String(rawValue);
    const detected = this.carrierRegistry.detect(raw);
    if (!detected) {
      this.detectedCarrierId.set(undefined);
      if (!this.carrierManuallyChosen) {
        this.form.controls.carrierId.setValue(DEFAULT_CARRIER_ID, { emitEvent: false });
      }
      return;
    }

    const trimmed = raw.trim();
    if (/^https?:\/\//i.test(trimmed) || detected.barcodeType) {
      this.form.controls.trackingCode.setValue(detected.trackingCode, { emitEvent: false });
    }
    if (detected.barcodeType) {
      this.form.controls.barcodeType.setValue(detected.barcodeType, { emitEvent: false });
      this.form.controls.barcodeValue.setValue(trimmed, { emitEvent: false });
      this.applyAutoFilledMetadata(detected);
    }

    if (!this.carrierManuallyChosen) {
      this.form.controls.carrierId.setValue(detected.carrierId, { emitEvent: false });
      this.detectedCarrierId.set(detected.carrierId);
    }
  }

  onCarrierChange(): void {
    this.carrierManuallyChosen = true;
    this.detectedCarrierId.set(undefined);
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

  onPhotoRoleChange(photoId: string, role: PhotoRole): void {
    this.photos.update((list) => list.map((p) => (p.id === photoId ? { ...p, role } : p)));
  }

  removePhoto(photoId: string): void {
    this.photos.update((list) => list.filter((p) => p.id !== photoId));
    this.photoUrls.evict(photoId);
  }

  async viewPhoto(photo: PhotoDraft): Promise<void> {
    const modal = await this.modalController.create({
      component: PhotoViewerComponent,
      componentProps: { photoId: photo.id, role: photo.role, allowDelete: true },
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'delete') {
      this.removePhoto(photo.id);
    }
  }

  private async capturePhoto(source: PhotoSourceKind): Promise<void> {
    this.pendingPhotoCaptures.update((count) => count + 1);
    try {
      const id = await this.photoService.capture(source);
      if (id) {
        this.photos.update((list) => [...list, { id, role: 'receipt' }]);
      }
    } catch {
      const toast = await this.toastController.create({
        message: this.transloco.translate('photos.captureFailed'),
        duration: 2500,
      });
      await toast.present();
    } finally {
      this.pendingPhotoCaptures.update((count) => Math.max(0, count - 1));
    }
  }

  private applyPrefill(prefill: ReturnPrefill, resetAll: boolean): void {
    if (!resetAll) {
      if (prefill.trackingCode !== undefined) {
        this.form.controls.trackingCode.setValue(prefill.trackingCode);
      }
      if (prefill.barcodeType !== undefined) {
        this.form.controls.barcodeType.setValue(prefill.barcodeType);
      }
      if (prefill.barcodeValue !== undefined) {
        this.form.controls.barcodeValue.setValue(prefill.barcodeValue);
      } else if (prefill.trackingCode !== undefined || prefill.barcodeType !== undefined) {
        this.form.controls.barcodeValue.setValue('');
      }
      if (prefill.carrierId !== undefined) {
        this.carrierManuallyChosen = false;
        this.form.controls.carrierId.setValue(prefill.carrierId);
        this.detectedCarrierId.set(prefill.carrierId !== DEFAULT_CARRIER_ID ? prefill.carrierId : undefined);
      }
      if (prefill.shopName !== undefined || prefill.description !== undefined || prefill.returnDeadline !== undefined) {
        this.applyAutoFilledMetadata(prefill);
      }
      if (prefill.trackingUrlOverride !== undefined) {
        this.form.controls.trackingUrlOverride.setValue(prefill.trackingUrlOverride);
      }
      if (prefill.photos?.length) {
        this.photos.update((list) => [...list, ...prefill.photos!]);
      }
      return;
    }

    const carrierId = prefill.carrierId ?? DEFAULT_CARRIER_ID;
    this.carrierManuallyChosen = false;
    this.detectedCarrierId.set(carrierId !== DEFAULT_CARRIER_ID ? carrierId : undefined);
    this.autoFilled = {
      shopName: prefill.shopName,
      returnDeadline: prefill.returnDeadline,
      description: prefill.description,
    };
    this.photos.set([...(prefill.photos ?? [])]);
    this.form.reset({
      shopName: prefill.shopName ?? '',
      trackingCode: prefill.trackingCode ?? '',
      barcodeType: prefill.barcodeType ?? ('' as '' | BarcodeType),
      barcodeValue: prefill.barcodeValue ?? '',
      carrierId,
      trackingUrlOverride: prefill.trackingUrlOverride ?? '',
      status: 'created',
      description: prefill.description ?? '',
      refundAmount: '',
      currency: DEFAULT_CURRENCY,
      returnDeadline: prefill.returnDeadline ?? '',
    });
  }

  private applyAutoFilledMetadata(metadata: {
    shopName?: string;
    returnDeadline?: string;
    description?: string;
  }): void {
    const fields = ['shopName', 'returnDeadline', 'description'] as const;
    for (const field of fields) {
      const control = this.form.controls[field];
      const current = control.value.trim();
      const previous = this.autoFilled[field];
      if (!current || (previous !== undefined && current === previous)) {
        const next = metadata[field] ?? '';
        control.setValue(next, { emitEvent: false });
        this.autoFilled[field] = metadata[field];
      }
    }
  }

  async confirmDelete(): Promise<void> {
    const editId = this.id();
    if (!editId) {
      return;
    }
    const shop = this.savedShopName || this.form.controls.shopName.value.trim();
    const alert = await this.alertController.create({
      header: this.transloco.translate('detail.deleteConfirmHeader'),
      message: this.transloco.translate('detail.deleteConfirmMessage', { shop }),
      buttons: [
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
        {
          text: this.transloco.translate('common.delete'),
          role: 'destructive',
          handler: () => {
            void this.deleteItem(editId);
          },
        },
      ],
    });
    await alert.present();
  }

  private async deleteItem(editId: string): Promise<void> {
    await this.returnService.delete(editId);
    await this.router.navigateByUrl('/', { replaceUrl: true });
  }

  async save(): Promise<void> {
    if (this.isCapturingPhoto()) {
      return;
    }
    this.errorKeys.set([]);
    const draft = this.buildDraft();
    try {
      const editId = this.id();
      if (editId) {
        const updated = await this.returnService.update(editId, draft);
        await this.router.navigate(['/returns', updated.id], { replaceUrl: true });
      } else {
        const created = await this.returnService.create(draft);
        await this.router.navigate(['/returns', created.id], { replaceUrl: true });
      }
    } catch (error) {
      if (error instanceof ReturnValidationError) {
        this.errorKeys.set(error.errors.map((code) => ERROR_KEYS[code]));
        return;
      }
      throw error;
    }
  }

  private async loadExisting(editId: string): Promise<void> {
    const existing = await this.returnService.get(editId);
    if (!existing) {
      await this.router.navigateByUrl('/', { replaceUrl: true });
      return;
    }
    this.carrierManuallyChosen = existing.carrierId !== DEFAULT_CARRIER_ID;
    this.savedShopName = existing.shopName;
    this.photos.set(existing.photos.map(({ id, role }) => ({ id, role })));
    this.form.setValue({
      shopName: existing.shopName,
      trackingCode: existing.trackingCode,
      barcodeType: existing.barcodeType ?? '',
      barcodeValue: existing.barcodeValue ?? '',
      carrierId: existing.carrierId,
      status: existing.status,
      description: existing.description ?? '',
      refundAmount: existing.refundAmount !== undefined ? String(existing.refundAmount) : '',
      currency: existing.currency,
      returnDeadline: existing.returnDeadline ?? '',
      trackingUrlOverride: existing.trackingUrlOverride ?? '',
    });
  }

  private buildDraft(): ReturnDraft {
    const value = this.form.getRawValue();
    const detected = this.carrierRegistry.detect(value.trackingCode);
    const trackingCode = detected ? detected.trackingCode : value.trackingCode;
    const rawAmount: unknown = value.refundAmount;
    const trimmedAmount = rawAmount === null || rawAmount === undefined ? '' : String(rawAmount).trim();
    return {
      shopName: value.shopName,
      trackingCode,
      barcodeType: value.barcodeType || undefined,
      barcodeValue: value.barcodeValue || undefined,
      carrierId: value.carrierId,
      status: value.status,
      description: value.description || undefined,
      refundAmount: trimmedAmount === '' ? undefined : parseDecimalAmount(trimmedAmount),
      currency: value.currency,
      returnDeadline: value.returnDeadline || undefined,
      trackingUrlOverride: value.trackingUrlOverride || undefined,
      photos: this.photos(),
    };
  }
}

const DECIMAL_AMOUNT_RE = /^-?\d+(?:[.,]\d+)?$/;

function parseDecimalAmount(raw: string): number {
  if (!DECIMAL_AMOUNT_RE.test(raw)) {
    return Number.NaN;
  }
  return Number(raw.replace(',', '.'));
}
