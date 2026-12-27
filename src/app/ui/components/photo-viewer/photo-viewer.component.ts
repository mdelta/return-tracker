import { AsyncPipe } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeOutline, trashOutline } from 'ionicons/icons';

import type { PhotoRole } from '../../../domain/model/return-item';
import { PhotoUrlPipe } from '../../photos/photo-url.pipe';

/** Fullscreen modal viewer for inspecting (and optionally deleting) an attached return photo (F-11). */
@Component({
  selector: 'app-photo-viewer',
  standalone: true,
  imports: [
    AsyncPipe,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonTitle,
    IonToolbar,
    PhotoUrlPipe,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-title>{{ t('photos.roles.' + role) }}</ion-title>
          <ion-buttons slot="end">
            @if (allowDelete) {
              <ion-button color="danger" [attr.aria-label]="t('common.delete')" (click)="deletePhoto()">
                <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
              </ion-button>
            }
            <ion-button [attr.aria-label]="t('common.close')" (click)="close()">
              <ion-icon slot="icon-only" name="close-outline"></ion-icon>
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>

      <ion-content class="viewer-content">
        @if (photoId | photoUrl | async; as src) {
          <div class="viewer-frame">
            <img [src]="src" [alt]="t('photos.roles.' + role)" />
          </div>
        }
      </ion-content>
    </ng-container>
  `,
  styles: [
    `
      .viewer-content {
        --background: #000;
      }
      .viewer-frame {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        padding: 12px;
      }
      .viewer-frame img {
        max-width: 100%;
        max-height: 85vh;
        object-fit: contain;
        border-radius: 6px;
      }
    `,
  ],
})
export class PhotoViewerComponent {
  private readonly modalController = inject(ModalController);

  @Input({ required: true }) photoId!: string;
  @Input({ required: true }) role!: PhotoRole;
  @Input() allowDelete = false;

  constructor() {
    addIcons({ closeOutline, trashOutline });
  }

  close(): void {
    void this.modalController.dismiss(undefined, 'cancel');
  }

  deletePhoto(): void {
    void this.modalController.dismiss({ delete: true }, 'delete');
  }
}
