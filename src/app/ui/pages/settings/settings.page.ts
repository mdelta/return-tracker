import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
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
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { colorPaletteOutline, contrastOutline } from 'ionicons/icons';

import { THEMES, type Theme } from '../../../domain/model/app-settings';
import { ThemeService } from '../../theme.service';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
  imports: [
    IonBackButton,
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
    IonTitle,
    IonToolbar,
    RouterLink,
    TranslocoDirective,
  ],
})
export class SettingsPage {
  private readonly themeService = inject(ThemeService);

  readonly themes = THEMES;
  readonly theme = this.themeService.theme;

  constructor() {
    addIcons({ colorPaletteOutline, contrastOutline });
  }

  async onThemeChange(value: Theme): Promise<void> {
    await this.themeService.set(value);
  }
}
