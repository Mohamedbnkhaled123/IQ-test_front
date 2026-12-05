import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { CourseSummary } from '../../../core/models/course.model';
import { PaymentFailureInfo } from '../../../core/models/payment.model';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import { PaymentApiService } from '../../../core/services/payment-api.service';
import { compressImageFile } from '../../../core/utils/compress-image.util';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-course-subscribe-modal',
  imports: [AlertBannerComponent, LoadingSpinnerComponent],
  templateUrl: './course-subscribe-modal.component.html',
  styleUrl: './course-subscribe-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CourseSubscribeModalComponent implements OnInit {
  private readonly courseApi = inject(CourseApiService);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly authApi = inject(AuthApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly course = input.required<CourseSummary>();
  readonly closed = output<void>();
  readonly subscribed = output<void>();

  readonly paymentInfo = this.paymentApi.paymentInfo;
  readonly loadingInfo = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly selectedFile = signal<File | null>(null);
  readonly previewUrl = signal<string>('');
  readonly failureInfo = signal<PaymentFailureInfo | null>(null);

  readonly fallbackWhatsappUrl = computed<string>(() => {
    const info = this.paymentInfo();
    const user = this.authApi.currentUser();
    if (!info?.whatsappNumber) return '';
    const digits = info.whatsappNumber.replace(/\D/g, '');
    const text = `مرحباً، أرغب في تفعيل اشتراك كورس "${this.course().title}" (${this.course().price} ج.م). الاسم: ${user?.name ?? ''} - الهاتف: ${user?.phone ?? ''}`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.revokePreview());
  }

  ngOnInit(): void {
    this.paymentApi.loadPaymentInfo().subscribe({
      next: () => this.loadingInfo.set(false),
      error: () => this.loadingInfo.set(false)
    });
  }

  async onFileSelected(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const rawFile = inputEl.files?.[0] ?? null;
    this.failureInfo.set(null);
    this.revokePreview();
    if (!rawFile) {
      this.selectedFile.set(null);
      return;
    }
    try {
      const compressed = await compressImageFile(rawFile, {
        maxDimension: 1600,
        maxBytes: 1.5 * 1024 * 1024
      });
      this.selectedFile.set(compressed);
      this.previewUrl.set(URL.createObjectURL(compressed));
    } catch (err: unknown) {
      this.selectedFile.set(null);
      inputEl.value = '';
      this.failureInfo.set({
        message: err instanceof Error ? err.message : 'تعذر معالجة صورة الإيصال'
      });
    }
  }

  submitPurchase(): void {
    const file = this.selectedFile();
    if (!file) {
      this.failureInfo.set({ message: 'يرجى اختيار صورة إيصال التحويل أولاً' });
      return;
    }
    if (this.submitting()) return;

    this.submitting.set(true);
    this.failureInfo.set(null);
    this.courseApi.purchaseCourse(this.course()._id, file).subscribe({
      next: () => {
        this.submitting.set(false);
        this.subscribed.emit();
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const parsed = parseHttpError(err, 'تعذر التحقق من الإيصال حالياً');
        this.failureInfo.set({
          message: parsed.message,
          reason: parsed.reason,
          whatsappUrl: parsed.whatsappUrl
        });
      }
    });
  }

  close(): void {
    this.closed.emit();
  }

  private revokePreview(): void {
    const current = this.previewUrl();
    if (current) {
      URL.revokeObjectURL(current);
      this.previewUrl.set('');
    }
  }
}
