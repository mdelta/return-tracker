import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  type ViewWillEnter,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, openOutline } from 'ionicons/icons';

import { RETURN_STATUSES, type ReturnItem, type ReturnStatus } from '../../../domain/model/return-item';
import { CarrierRegistry } from '../../../domain/services/carrier-registry';
import { ReturnService } from '../../../domain/services/return-service';
import { EXTERNAL_LAUNCHER } from '../../../infrastructure/providers';
import { IntakeFlowService } from '../../intake/intake-flow.service';

@Component({
  selector: 'app-return-list',
  templateUrl: './return-list.page.html',
  styleUrl: './return-list.page.scss',
  imports: [
    IonBadge,
    IonButton,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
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
  private readonly carrierRegistry = inject(CarrierRegistry);
  private readonly launcher = inject(EXTERNAL_LAUNCHER);
  private readonly intakeFlow = inject(IntakeFlowService);

  readonly statuses = RETURN_STATUSES;
  readonly items = signal<ReturnItem[]>([]);
  readonly tab = signal<'active' | 'archived'>('active');
  readonly query = signal('');
  readonly statusFilter = signal<ReturnStatus | ''>('');

  constructor() {
    addIcons({ add, openOutline });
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

  private async load(): Promise<void> {
    const status = this.statusFilter();
    const results = await this.returnService.list({
      archived: this.tab() === 'archived',
      query: this.query(),
      status: status || undefined,
    });
    this.items.set(results);
  }
}
