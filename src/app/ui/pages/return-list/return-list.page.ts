import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  type RefresherCustomEvent,
  ToastController,
  type ViewWillEnter,
} from '@ionic/angular';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, openOutline, settingsOutline } from 'ionicons/icons';

import { FALLBACK_CARRIER_COLOR, type ResolvedCarrierAppearance } from '../../../domain/model/carrier-appearance';
import { RETURN_STATUSES, type ReturnItem, type ReturnStatus } from '../../../domain/model/return-item';
import { CarrierAppearanceService } from '../../../domain/services/carrier-appearance-service';
import { CarrierRegistry } from '../../../domain/services/carrier-registry';
import { ReturnService } from '../../../domain/services/return-service';
import { StatusSyncService } from '../../../domain/services/status-sync-service';
import { EXTERNAL_LAUNCHER } from '../../../infrastructure/providers';
import { IntakeFlowService } from '../../intake/intake-flow.service';
import { CarrierImageUrlPipe } from '../../photos/carrier-image-url.pipe';

@Component({
  selector: 'app-return-list',
  templateUrl: './return-list.page.html',
  styleUrl: './return-list.page.scss',
  imports: [
    AsyncPipe,
    CarrierImageUrlPipe,
    IonBadge,
    IonButton,
    IonButtons,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonRefresher,
    IonRefresherContent,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToolbar,
    RouterLink,
    TranslocoDirective,
  ],
})
export class ReturnListPage implements ViewWillEnter {
  private readonly returnService = inject(ReturnService);
  private readonly statusSync = inject(StatusSyncService);
  private readonly carrierRegistry = inject(CarrierRegistry);
  private readonly carrierAppearanceService = inject(CarrierAppearanceService);
  private readonly launcher = inject(EXTERNAL_LAUNCHER);
  private readonly intakeFlow = inject(IntakeFlowService);
  private readonly toastController = inject(ToastController);
  private readonly transloco = inject(TranslocoService);

  readonly statuses = RETURN_STATUSES;
  readonly items = signal<ReturnItem[]>([]);
  readonly appearances = signal<ReadonlyMap<string, ResolvedCarrierAppearance>>(new Map());
  readonly tab = signal<'active' | 'archived'>('active');
  readonly query = signal('');
  readonly statusFilter = signal<ReturnStatus | ''>('');

  constructor() {
    addIcons({ add, openOutline, settingsOutline });
    void this.load();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  async onTabChange(value: string | number | undefined): Promise<void> {
    this.tab.set(value === 'archived' ? 'archived' : 'active');
    await this.load();
  }

  async onSearchChange(value: string | null | undefined): Promise<void> {
    this.query.set(value ?? '');
    await this.load();
  }

  async onStatusFilterChange(value: ReturnStatus | ''): Promise<void> {
    this.statusFilter.set(value);
    await this.load();
  }

  hasActiveFilters(): boolean {
    return this.query().trim().length > 0 || this.statusFilter() !== '';
  }

  formatAmount(item: ReturnItem): string | undefined {
    if (item.refundAmount === undefined) {
      return undefined;
    }
    return `${item.refundAmount.toFixed(2)} ${item.currency}`;
  }

  trackingUrl(item: ReturnItem): string | undefined {
    return this.carrierRegistry.resolveTrackingUrl(item);
  }

  async onAddClick(): Promise<void> {
    await this.intakeFlow.openAddOptions();
  }

  async openTracking(item: ReturnItem, event: Event): Promise<void> {
    event.stopPropagation();
    event.preventDefault();
    const url = this.trackingUrl(item);
    if (url) {
      await this.launcher.openUrl(url);
    }
  }

  carrierAppearance(carrierId: string): ResolvedCarrierAppearance {
    const resolved = this.appearances().get(carrierId);
    if (resolved) {
      return resolved;
    }
    const defaultColor = this.carrierRegistry.get(carrierId)?.defaultColor ?? FALLBACK_CARRIER_COLOR;
    return {
      carrierId,
      color: defaultColor,
      defaultColor,
      isCustomColor: false,
    };
  }

  async onPullRefresh(event: RefresherCustomEvent): Promise<void> {
    try {
      if (this.tab() === 'active') {
        const summary = await this.statusSync.refreshAllActive();
        await this.load();
        if (summary.refreshed > 0) {
          await this.showToast(this.transloco.translate('tracking.batchUpdated', { count: summary.refreshed }));
        } else if (summary.failed > 0 && summary.lastError) {
          await this.showToast(this.transloco.translate(`tracking.errors.${summary.lastError}`));
        }
      } else {
        await this.load();
      }
    } finally {
      await event.target.complete();
    }
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastController.create({ message, duration: 2500 });
    await toast.present();
  }

  private async load(): Promise<void> {
    const status = this.statusFilter();
    const [results, appearances] = await Promise.all([
      this.returnService.list({
        archived: this.tab() === 'archived',
        query: this.query(),
        status: status || undefined,
      }),
      this.carrierAppearanceService.resolveAll(),
    ]);
    this.items.set(results);
    this.appearances.set(appearances);
  }
}
