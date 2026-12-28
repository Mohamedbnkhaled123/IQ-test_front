import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { IqLevel } from '../../../core/models/admin.model';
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
  readonly iqLevels = signal<IqLevel[]>([]);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly settingsForm = this.fb.group({
    examTitle: ['', [Validators.required]],
    baseExamPrice: [null as number | null, [Validators.required, Validators.min(0)]],
    retakeMultiplier: [null as number | null, [Validators.required, Validators.min(1)]],
    iqScaleMin: [null as number | null, [Validators.required, Validators.min(0)]],
    iqScaleMax: [null as number | null, [Validators.required, Validators.min(1)]]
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
            iqScaleMax: s.iqScaleMax
          });
          this.iqLevels.set(Array.isArray(s.iqLevels) ? s.iqLevels.map((lvl) => ({ ...lvl })) : []);
          this.settingsLoaded.set(true);
        }
      },
      error: (err: unknown) => {
        this.loadingSettings.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تحميل الإعدادات').message);
      }
    });
  }

  addLevel(): void {
    const list = this.iqLevels();
    const nextMin = list.length ? list[list.length - 1].max + 1 : Number(this.settingsForm.controls.iqScaleMin.value ?? 0);
    const scaleMax = Number(this.settingsForm.controls.iqScaleMax.value ?? nextMin);
    this.iqLevels.update((items) => [...items, { min: nextMin, max: Math.max(nextMin, scaleMax), label: '' }]);
  }

  updateLevel(index: number, field: 'min' | 'max' | 'label', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.iqLevels.update((items) =>
      items.map((lvl, i) => {
        if (i !== index) return lvl;
        if (field === 'label') return { ...lvl, label: val };
        const parsed = Number(val);
        return { ...lvl, [field]: Number.isFinite(parsed) ? parsed : 0 };
      })
    );
  }

  removeLevel(index: number): void {
    this.iqLevels.update((items) => items.filter((_, i) => i !== index));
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
      raw.iqScaleMax === null
    ) {
      return;
    }
    const levelsError = this.validateLevels(this.iqLevels());
    if (levelsError) {
      this.errorMessage.set(levelsError);
      return;
    }
    this.saving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    const cleanedLevels = this.iqLevels()
      .map((lvl) => ({ min: Number(lvl.min), max: Number(lvl.max), label: lvl.label.trim() }))
      .sort((a, b) => a.min - b.min);
    this.adminApi
      .updateSettings({
        examTitle: raw.examTitle,
        baseExamPrice: raw.baseExamPrice,
        retakeMultiplier: raw.retakeMultiplier,
        iqScaleMin: raw.iqScaleMin,
        iqScaleMax: raw.iqScaleMax,
        iqLevels: cleanedLevels
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.iqLevels.set(cleanedLevels);
          this.successMessage.set('تم حفظ الإعدادات وتحديث مقياس الذكاء بنجاح.');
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

  private validateLevels(levels: IqLevel[]): string | null {
    if (!levels.length) {
      return 'يرجى إضافة مستوى واحد على الأقل لتقييم الذكاء.';
    }
    for (const lvl of levels) {
      if (!lvl.label.trim()) return 'يرجى إدخال اسم كل مستوى قبل الحفظ.';
      if (Number(lvl.min) > Number(lvl.max)) {
        return `نطاق المستوى «${lvl.label}» غير صالح (من أكبر من إلى).`;
      }
    }
    const sorted = [...levels].sort((a, b) => Number(a.min) - Number(b.min));
    for (let i = 1; i < sorted.length; i += 1) {
      if (Number(sorted[i].min) <= Number(sorted[i - 1].max)) {
        return 'يوجد تداخل بين نطاقات مستويات التقييم، يرجى مراجعة الأرقام.';
      }
    }
    return null;
  }
}
