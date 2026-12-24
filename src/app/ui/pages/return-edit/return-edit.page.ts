import { Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonTitle,
  IonToolbar,
  type ViewWillEnter,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';

import {
  DEFAULT_CARRIER_ID,
  DEFAULT_CURRENCY,
  RETURN_STATUSES,
  type ReturnDraft,
  type ReturnStatus,
} from '../../../domain/model/return-item';
import {
  ReturnService,
  ReturnValidationError,
  type ReturnValidationCode,
} from '../../../domain/services/return-service';

const CARRIER_IDS = ['dhl', 'deutsche-post', 'hermes', 'dpd', 'gls', 'ups', 'post-at', 'swiss-post', 'other'] as const;

const CURRENCIES = ['EUR', 'CHF', 'USD', 'GBP'] as const;

const ERROR_KEYS: Record<ReturnValidationCode, string> = {
  trackingCodeRequired: 'editor.errors.trackingCodeRequired',
  shopNameRequired: 'editor.errors.shopNameRequired',
  invalidRefundAmount: 'editor.errors.invalidRefundAmount',
  invalidDeadline: 'editor.errors.invalidDeadline',
  invalidTrackingUrl: 'editor.errors.invalidTrackingUrl',
};

@Component({
  selector: 'app-return-edit',
  templateUrl: './return-edit.page.html',
  styleUrl: './return-edit.page.scss',
  imports: [
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonList,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonTitle,
    IonToolbar,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
})
export class ReturnEditPage implements ViewWillEnter {
  private readonly fb = inject(FormBuilder);
  private readonly returnService = inject(ReturnService);
  private readonly router = inject(Router);

  readonly id = input<string | undefined>(undefined);
  readonly isEditing = computed(() => Boolean(this.id()));

  readonly carriers = CARRIER_IDS;
  readonly currencies = CURRENCIES;
  readonly statuses = RETURN_STATUSES;
  readonly errorKeys = signal<string[]>([]);

  readonly form = this.fb.nonNullable.group({
    shopName: '',
    trackingCode: '',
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
    const editId = this.id();
    if (!editId) {
      this.form.reset({
        shopName: '',
        trackingCode: '',
        carrierId: DEFAULT_CARRIER_ID,
        status: 'created',
        description: '',
        refundAmount: '',
        currency: DEFAULT_CURRENCY,
        returnDeadline: '',
        trackingUrlOverride: '',
      });
      return;
    }
    void this.loadExisting(editId);
  }

  async save(): Promise<void> {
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
    this.form.setValue({
      shopName: existing.shopName,
      trackingCode: existing.trackingCode,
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
    const rawAmount: unknown = value.refundAmount;
    const trimmedAmount = rawAmount === null || rawAmount === undefined ? '' : String(rawAmount).trim();
    return {
      shopName: value.shopName,
      trackingCode: value.trackingCode,
      carrierId: value.carrierId,
      status: value.status,
      description: value.description || undefined,
      refundAmount: trimmedAmount === '' ? undefined : parseDecimalAmount(trimmedAmount),
      currency: value.currency,
      returnDeadline: value.returnDeadline || undefined,
      trackingUrlOverride: value.trackingUrlOverride || undefined,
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
