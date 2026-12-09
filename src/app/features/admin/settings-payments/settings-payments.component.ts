import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PaymentRecord } from '../../../core/models/payment.model';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-settings-payments',
  imports: [ReactiveFormsModule, DatePipe, AlertBannerComponent, LoadingSpinnerComponent],
  templateUrl: './settings-payments.component.html',
  styleUrl: './settings-payments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SettingsPaymentsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminApi = inject(AdminApiService);

  readonly payments = input<PaymentRecord[]>([]);
  readonly settingsSaved = output<void>();

  readonly loadingSettings = signal<boolean>(true);
  readonly settingsLoaded = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly settingsForm = this.fb.group({
    examTitle: ['', [Validators.required]],
    baseExamPrice: [null as number | null, [Validators.required, Validators.min(0)]],
    retakeMultiplier: [null as number | null, [Validators.required, Validators.min(1)]],
    iqScaleMin: [null as number | null, [Validators.required]],
    iqScaleMax: [null as number | null, [Validators.required]],
    lowMax: [null as number | null, [Validators.required]],
    averageMax: [null as number | null, [Validators.required]]
  });

  ngOnInit(): void {
    this.loadingSettings.set(true);
    this.adminApi.loadSettings().subscribe({
      next: (res) => {
        this.loadingSettings.set(false);
        const s = res.data;
        if (s) {
          this.settingsForm.patchValue({
            examTitle: s.examTitle,
            baseExamPrice: s.baseExamPrice,
            retakeMultiplier: s.retakeMultiplier,
            iqScaleMin: s.iqScaleMin,
            iqScaleMax: s.iqScaleMax,
            lowMax: s.iqBands.lowMax,
            averageMax: s.iqBands.averageMax
          });
          this.settingsLoaded.set(true);
        }
      },
      error: (err: unknown) => {
        this.loadingSettings.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تحميل الإعدادات').message);
      }
    });
  }

  saveSettings(): void {
    if (this.settingsForm.invalid || this.saving() || !this.settingsLoaded()) {
      return;
    }
    const raw = this.settingsForm.getRawValue();
    if (
      raw.examTitle === null ||
      raw.baseExamPrice === null ||
      raw.retakeMultiplier === null ||
      raw.iqScaleMin === null ||
      raw.iqScaleMax === null ||
      raw.lowMax === null ||
      raw.averageMax === null
    ) {
      return;
    }
    this.saving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.adminApi
      .updateSettings({
        examTitle: raw.examTitle,
        baseExamPrice: raw.baseExamPrice,
        retakeMultiplier: raw.retakeMultiplier,
        iqScaleMin: raw.iqScaleMin,
        iqScaleMax: raw.iqScaleMax,
        iqBands: { lowMax: raw.lowMax, averageMax: raw.averageMax }
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.successMessage.set('تم حفظ الإعدادات وتحديث التسعير بنجاح.');
          this.settingsSaved.emit();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.errorMessage.set(parseHttpError(err, 'تعذر حفظ الإعدادات').message);
        }
      });
  }

  buyerDisplay(payment: PaymentRecord): string {
    if (payment.buyerUserId && typeof payment.buyerUserId === 'object') {
      return `${payment.buyerUserId.name} (${payment.buyerUserId.phone})`;
    }
    return '—';
  }

  confidenceLabel(value: number | null | undefined): string {
    const num = Number(value);
    return Number.isFinite(num) ? `${(num * 100).toFixed(0)}%` : '—';
  }
}
