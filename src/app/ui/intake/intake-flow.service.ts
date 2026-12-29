import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ActionSheetController, AlertController, ToastController } from '@ionic/angular';
import { TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { createOutline, imageOutline, scanOutline } from 'ionicons/icons';

import type { BarcodeType, PhotoDraft } from '../../domain/model/return-item';
import { type ScannedBarcode, ScannerNotReadyError } from '../../domain/ports/barcode-scanner';
import type { SharedPayload } from '../../domain/ports/share-intake';
import { type BarcodeCandidate, BarcodeIntakeService } from '../../domain/services/barcode-intake-service';
import { PhotoService } from '../../domain/services/photo-service';
import { BARCODE_SCANNER, SHARE_INTAKE } from '../../infrastructure/providers';

export interface ReturnPrefill {
  shopName?: string;
  trackingCode?: string;
  barcodeType?: BarcodeType;
  barcodeValue?: string;
  carrierId?: string;
  description?: string;
  returnDeadline?: string;
  trackingUrlOverride?: string;
  photos?: readonly PhotoDraft[];
}

/**
 * Coordinates the "+" intake action sheet (camera scan / gallery image / manual entry),
 * multi-barcode chooser dialog, and incoming Android Share intents (F-03, F-04, ADR-0005).
 */
@Injectable({ providedIn: 'root' })
export class IntakeFlowService {
  private readonly scanner = inject(BARCODE_SCANNER);
  private readonly shareIntake = inject(SHARE_INTAKE);
  private readonly intakeService = inject(BarcodeIntakeService);
  private readonly photoService = inject(PhotoService);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);

  readonly prefill = signal<ReturnPrefill | undefined>(undefined);
  private shareStarted = false;

  constructor() {
    addIcons({ createOutline, imageOutline, scanOutline });
  }

  /** Starts listening for pending and live Android Share intents once at app startup. */
  initShareListener(): void {
    if (this.shareStarted) {
      return;
    }
    this.shareStarted = true;
    this.shareIntake.subscribe((payload) => {
      void this.handleSharedPayload(payload);
    });
    void this.shareIntake.consumePending().then((payload) => {
      if (payload) {
        void this.handleSharedPayload(payload);
      }
    });
  }

  consumePrefill(): ReturnPrefill | undefined {
    const value = this.prefill();
    this.prefill.set(undefined);
    return value;
  }

  async openAddOptions(): Promise<void> {
    if (!this.scanner.available) {
      await this.router.navigate(['/returns/new']);
      return;
    }

    const sheet = await this.actionSheetController.create({
      header: this.transloco.translate('intake.addSheetHeader'),
      buttons: [
        {
          text: this.transloco.translate('intake.scanBarcode'),
          icon: 'scan-outline',
          handler: () => {
            void this.scanCamera();
          },
        },
        {
          text: this.transloco.translate('intake.importFromImage'),
          icon: 'image-outline',
          handler: () => {
            void this.importFromImage();
          },
        },
        {
          text: this.transloco.translate('intake.enterManually'),
          icon: 'create-outline',
          handler: () => {
            void this.router.navigate(['/returns/new']);
          },
        },
        {
          text: this.transloco.translate('common.cancel'),
          role: 'cancel',
        },
      ],
    });
    await sheet.present();
  }

  async scanCamera(): Promise<void> {
    try {
      const barcode = await this.scanner.scan();
      if (!barcode) {
        return;
      }
      const candidate = this.intakeService.toCandidate(barcode);
      await this.openEditorWithCandidate(candidate);
    } catch (error) {
      if (error instanceof ScannerNotReadyError) {
        await this.showToast('intake.scannerInstalling');
        return;
      }
      await this.showToast('intake.scanFailed');
    }
  }

  async importFromImage(): Promise<void> {
    try {
      const picked = await this.scanner.pickImageAndRead();
      if (picked === undefined) {
        return;
      }
      const labelPhoto = await this.tryAttachLabelPhoto(picked.path);
      await this.handleDecodedBarcodes(picked.barcodes, labelPhoto);
    } catch {
      await this.showToast('intake.imageReadFailed');
    }
  }

  async handleSharedPayload(payload: SharedPayload): Promise<void> {
    if (payload.kind === 'text') {
      const prefill = this.intakeService.fromSharedText(payload.text);
      await this.openEditor(prefill);
      return;
    }

    if (!payload.path) {
      await this.showToast('intake.imageReadFailed');
      await this.openEditor();
      return;
    }

    const labelPhoto = await this.tryAttachLabelPhoto(payload.path);
    try {
      const barcodes = await this.scanner.readFromImage(payload.path);
      await this.handleDecodedBarcodes(barcodes, labelPhoto);
    } catch {
      await this.showToast('intake.imageReadFailed');
      await this.openEditor(labelPhoto ? { photos: [labelPhoto] } : undefined);
    }
  }

  private async handleDecodedBarcodes(barcodes: readonly ScannedBarcode[], labelPhoto?: PhotoDraft): Promise<void> {
    const candidates = this.intakeService.rankBarcodes(barcodes);
    if (candidates.length === 0) {
      await this.showToast('intake.noBarcodeFound');
      await this.openEditor(labelPhoto ? { photos: [labelPhoto] } : undefined);
      return;
    }
    if (candidates.length === 1) {
      await this.openEditorWithCandidate(candidates[0], labelPhoto);
      return;
    }
    await this.presentBarcodeChooser(candidates, labelPhoto);
  }

  private async presentBarcodeChooser(candidates: readonly BarcodeCandidate[], labelPhoto?: PhotoDraft): Promise<void> {
    const alert = await this.alertController.create({
      header: this.transloco.translate('intake.chooseBarcodeHeader'),
      message: this.transloco.translate('intake.chooseBarcodeMessage'),
      inputs: candidates.map((candidate, index) => ({
        type: 'radio',
        label: this.formatCandidateLabel(candidate),
        value: String(index),
        checked: index === 0,
      })),
      buttons: [
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
        {
          text: this.transloco.translate('intake.useSelected'),
          handler: (selectedIndex: string) => {
            const chosen = candidates[Number(selectedIndex)];
            if (chosen) {
              void this.openEditorWithCandidate(chosen, labelPhoto);
            }
          },
        },
      ],
    });
    await alert.present();
  }

  private formatCandidateLabel(candidate: BarcodeCandidate): string {
    const format = this.transloco.translate(`barcode.types.${candidate.barcode.type}`);
    if (candidate.matchedCarrier) {
      const carrier = this.transloco.translate(`carriers.${candidate.carrierId}`);
      return `${carrier}: ${candidate.trackingCode} (${format})`;
    }
    return `${candidate.trackingCode} (${format})`;
  }

  private async openEditorWithCandidate(candidate: BarcodeCandidate, labelPhoto?: PhotoDraft): Promise<void> {
    await this.openEditor({
      shopName: candidate.shopName,
      trackingCode: candidate.trackingCode,
      barcodeType: candidate.barcode.type,
      barcodeValue: candidate.barcodeValue,
      carrierId: candidate.carrierId,
      description: candidate.description,
      returnDeadline: candidate.returnDeadline,
      photos: labelPhoto ? [labelPhoto] : undefined,
    });
  }

  private async tryAttachLabelPhoto(uri: string): Promise<PhotoDraft | undefined> {
    try {
      const id = await this.photoService.ingestUri(uri);
      return id ? { id, role: 'label' } : undefined;
    } catch {
      return undefined;
    }
  }

  private async openEditor(prefill?: ReturnPrefill): Promise<void> {
    if (prefill) {
      this.prefill.set(prefill);
    }
    await this.router.navigate(['/returns/new']);
  }

  private async showToast(key: string): Promise<void> {
    const toast = await this.toastController.create({
      message: this.transloco.translate(key),
      duration: 3000,
    });
    await toast.present();
  }
}
