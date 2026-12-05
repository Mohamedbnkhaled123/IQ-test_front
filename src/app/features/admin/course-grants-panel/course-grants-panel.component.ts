import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminCourseItem, CourseGrantItem } from '../../../core/models/course.model';
import { AdminCourseApiService } from '../../../core/services/admin-course-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';

@Component({
  selector: 'app-course-grants-panel',
  imports: [ReactiveFormsModule, DatePipe, AlertBannerComponent],
  templateUrl: './course-grants-panel.component.html',
  styleUrl: './course-grants-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CourseGrantsPanelComponent {
  private readonly fb = inject(FormBuilder);
  private readonly adminCourseApi = inject(AdminCourseApiService);

  readonly courses = input.required<AdminCourseItem[]>();
  readonly grants = input.required<CourseGrantItem[]>();
  readonly changed = output<void>();

  readonly saving = signal<boolean>(false);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly form = this.fb.nonNullable.group({
    courseId: ['', [Validators.required]],
    nomineeName: [''],
    nomineePhone: ['', [Validators.required, Validators.minLength(8)]],
    amountPaid: [0, [Validators.required, Validators.min(0)]]
  });

  grantAccess(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');

    this.adminCourseApi.grantCourseAccess(this.form.getRawValue()).subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage.set('تم تفعيل اشتراك الكورس للمستخدم بنجاح');
        this.form.patchValue({ nomineeName: '', nomineePhone: '', amountPaid: 0 });
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تفعيل الاشتراك').message);
      }
    });
  }

  revoke(grantId: string): void {
    if (!window.confirm('هل أنت متأكد من إلغاء اشتراك هذا المستخدم في الكورس؟')) return;
    this.errorMessage.set('');
    this.adminCourseApi.revokeGrant(grantId).subscribe({
      next: () => {
        this.successMessage.set('تم إلغاء الاشتراك بنجاح');
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر إلغاء الاشتراك').message);
      }
    });
  }
}
