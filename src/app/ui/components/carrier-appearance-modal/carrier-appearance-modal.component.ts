import { AsyncPipe } from '@angular/common';
import { Component, Input, type OnInit, inject, signal } from '@angular/core';
import {
  ActionSheetController,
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
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { cameraOutline, checkmark, closeOutline, imageOutline, refreshOutline, trashOutline } from 'ionicons/icons';

import {
  CARRIER_COLOR_PRESETS,
  type ResolvedCarrierAppearance,
  normalizeHexColor,
} from '../../../domain/model/carrier-appearance';
import type { PhotoSourceKind } from '../../../domain/ports/photo-source';
import { CarrierAppearanceService } from '../../../domain/services/carrier-appearance-service';
import { CarrierImageUrlPipe, CarrierImageUrls } from '../../photos/carrier-image-url.pipe';

@Component({
  selector: 'app-carrier-appearance-modal',
  imports: [
    AsyncPipe,
    CarrierImageUrlPipe,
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
    IonTitle,
    IonToolbar,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-title>{{ t('carriers.' + appearance().carrierId) }}</ion-title>
          <ion-buttons slot="end">
            <ion-button (click)="close()" [attr.aria-label]="t('common.close')">
              <ion-icon slot="icon-only" name="close-outline"></ion-icon>
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>

      <ion-content>
        @let current = appearance();
        @let imageSrc = current.imageId | carrierImageUrl | async;

        <ion-list>
          <ion-list-header>
            <ion-note>{{ t('settings.carriers.preview') }}</ion-note>
          </ion-list-header>

          <ion-item
            class="preview-item"
            [class.has-carrier-ribbon]="!imageSrc"
            [style.--carrier-ribbon-color]="current.color"
          >
            @if (imageSrc) {
              <div slot="start" class="carrier-image">
                <img [src]="imageSrc" [alt]="t('carriers.' + current.carrierId)" />
              </div>
            }
            <ion-label>
              <h2>{{ t('settings.carriers.sampleShop') }}</h2>
              <p class="code">00340434161094042557</p>
              <p>{{ t('carriers.' + current.carrierId) }}</p>
            </ion-label>
          </ion-item>

          <ion-list-header>
            <ion-note>{{ t('settings.carriers.ribbonColor') }}</ion-note>
          </ion-list-header>

          <div class="swatch-grid ion-padding">
            @for (swatch of presets(); track swatch) {
              <button
                type="button"
                class="swatch"
                [style.background-color]="swatch"
                [class.selected]="current.color === swatch"
                [attr.aria-label]="swatch"
                [attr.aria-pressed]="current.color === swatch"
                (click)="selectColor(swatch)"
              >
                @if (current.color === swatch) {
                  <ion-icon name="checkmark" class="swatch-check"></ion-icon>
                }
              </button>
            }
          </div>

          <ion-item>
            <ion-label>{{ t('settings.carriers.customColor') }}</ion-label>
            <input
              type="color"
              class="color-input"
              [value]="current.color"
              [attr.aria-label]="t('settings.carriers.customColor')"
              (change)="onColorInput($event)"
            />
          </ion-item>

          @if (current.isCustomColor) {
            <ion-item lines="none">
              <ion-button fill="clear" size="small" (click)="resetColor()">
                <ion-icon slot="start" name="refresh-outline"></ion-icon>
                {{ t('settings.carriers.resetColor') }}
              </ion-button>
            </ion-item>
          }

          <ion-list-header>
            <ion-note>{{ t('settings.carriers.customImage') }}</ion-note>
          </ion-list-header>

          <ion-item lines="none">
            <ion-note>{{ t('settings.carriers.customImageHint') }}</ion-note>
          </ion-item>

          <ion-item lines="none">
            <div class="image-actions">
              <ion-button fill="outline" size="small" (click)="openImageOptions()" [disabled]="busy()">
                <ion-icon slot="start" name="image-outline"></ion-icon>
                {{ current.imageId ? t('settings.carriers.replaceImage') : t('settings.carriers.chooseImage') }}
              </ion-button>
              @if (current.imageId) {
                <ion-button fill="clear" color="danger" size="small" (click)="removeImage()" [disabled]="busy()">
                  <ion-icon slot="start" name="trash-outline"></ion-icon>
                  {{ t('settings.carriers.removeImage') }}
                </ion-button>
              }
            </div>
          </ion-item>
        </ion-list>
      </ion-content>
    </ng-container>
  `,
  styles: [
    `
      .preview-item.has-carrier-ribbon {
        border-inline-start: 6px solid var(--carrier-ribbon-color);
      }

      .carrier-image {
        width: 40px;
        height: 40px;
        border-radius: 8px;
        overflow: hidden;
        background: var(--ion-color-light);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;

        img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
      }

      .code {
        font-family: monospace;
      }

      .swatch-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 0.65rem;
      }

      .swatch {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 2px solid rgba(0, 0, 0, 0.14);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
      }

      .swatch.selected {
        outline: 2px solid var(--ion-color-primary);
        outline-offset: 2px;
      }

      .swatch-check {
        color: #ffffff;
        filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.6));
        font-size: 1.1rem;
      }

      .color-input {
        width: 44px;
        height: 32px;
        border: none;
        background: transparent;
        padding: 0;
        cursor: pointer;
      }

      .image-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        padding-block: 0.25rem;
      }
    `,
  ],
})
export class CarrierAppearanceModalComponent implements OnInit {
  private readonly modalController = inject(ModalController);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly toastController = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly appearanceService = inject(CarrierAppearanceService);
  private readonly carrierImageUrls = inject(CarrierImageUrls);

  @Input({ required: true }) initialAppearance!: ResolvedCarrierAppearance;

  readonly appearance = signal<ResolvedCarrierAppearance>({
    carrierId: 'other',
    color: '#6B7280',
    defaultColor: '#6B7280',
    isCustomColor: false,
  });
  readonly presets = signal<readonly string[]>(CARRIER_COLOR_PRESETS);
  readonly busy = signal(false);

  constructor() {
    addIcons({ cameraOutline, checkmark, closeOutline, imageOutline, refreshOutline, trashOutline });
  }

  ngOnInit(): void {
    this.appearance.set(this.initialAppearance);
    if (
      !CARRIER_COLOR_PRESETS.includes(this.initialAppearance.defaultColor as (typeof CARRIER_COLOR_PRESETS)[number])
    ) {
      this.presets.set([this.initialAppearance.defaultColor, ...CARRIER_COLOR_PRESETS]);
    }
  }

  async selectColor(color: string): Promise<void> {
    const updated = await this.appearanceService.setColor(this.appearance().carrierId, color);
    this.appearance.set(updated);
  }

  async onColorInput(event: Event): Promise<void> {
    const value = (event.target as HTMLInputElement).value;
    const normalized = normalizeHexColor(value);
    if (normalized) {
      await this.selectColor(normalized);
    }
  }

  async resetColor(): Promise<void> {
    const updated = await this.appearanceService.resetColor(this.appearance().carrierId);
    this.appearance.set(updated);
  }

  async openImageOptions(): Promise<void> {
    const sheet = await this.actionSheetController.create({
      header: this.transloco.translate('settings.carriers.customImage'),
      buttons: [
        {
          text: this.transloco.translate('photos.chooseFromGallery'),
          icon: 'image-outline',
          handler: () => {
            void this.pickImage('gallery');
          },
        },
        {
          text: this.transloco.translate('photos.takePhoto'),
          icon: 'camera-outline',
          handler: () => {
            void this.pickImage('camera');
          },
        },
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async removeImage(): Promise<void> {
    const previousId = this.appearance().imageId;
    this.busy.set(true);
    try {
      const updated = await this.appearanceService.removeImage(this.appearance().carrierId);
      if (previousId) {
        this.carrierImageUrls.evict(previousId);
      }
      this.appearance.set(updated);
    } finally {
      this.busy.set(false);
    }
  }

  async close(): Promise<void> {
    await this.modalController.dismiss(this.appearance());
  }

  private async pickImage(source: PhotoSourceKind): Promise<void> {
    const previousId = this.appearance().imageId;
    this.busy.set(true);
    try {
      const updated = await this.appearanceService.setImageFromSource(this.appearance().carrierId, source);
      if (updated) {
        if (previousId && previousId !== updated.imageId) {
          this.carrierImageUrls.evict(previousId);
        }
        this.appearance.set(updated);
      }
    } catch {
      const toast = await this.toastController.create({
        message: this.transloco.translate('settings.carriers.imageFailed'),
        duration: 2500,
      });
      await toast.present();
    } finally {
      this.busy.set(false);
    }
  }
}
