import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AdminCourseItem,
  AdminLectureItem,
  AdminLecturePayload
} from '../../../core/models/course.model';
import { AdminCourseApiService } from '../../../core/services/admin-course-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';

@Component({
  selector: 'app-course-lectures-panel',
  imports: [ReactiveFormsModule, AlertBannerComponent],
  templateUrl: './course-lectures-panel.component.html',
  styleUrl: './course-lectures-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CourseLecturesPanelComponent {
  private readonly fb = inject(FormBuilder);
  private readonly adminCourseApi = inject(AdminCourseApiService);

  readonly editorCard = viewChild<ElementRef<HTMLElement>>('editorCard');
  readonly course = input.required<AdminCourseItem>();
  readonly changed = output<void>();

  readonly saving = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    description: [''],
    youtubeUrl: ['', [Validators.required, Validators.minLength(5)]],
    durationLabel: [''],
    order: [1, [Validators.required, Validators.min(1)]],
    isFree: [false],
    isActive: [true]
  });

  private lastCourseId = '';

  constructor() {
    effect(() => {
      const c = this.course();
      if (c._id !== this.lastCourseId) {
        this.lastCourseId = c._id;
        this.resetForm();
      }
    });
  }

  startEdit(lecture: AdminLectureItem): void {
    this.editingId.set(lecture._id);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.form.patchValue({
      title: lecture.title,
      description: lecture.description || '',
      youtubeUrl: lecture.youtubeUrl || lecture.youtubeVideoId,
      durationLabel: lecture.durationLabel || '',
      order: lecture.order || 1,
      isFree: Boolean(lecture.isFree),
      isActive: lecture.isActive !== false
    });
    this.editorCard()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.form.reset({
      title: '',
      description: '',
      youtubeUrl: '',
      durationLabel: '',
      order: (this.course().lectures?.length || 0) + 1,
      isFree: false,
      isActive: true
    });
  }

  saveLecture(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const payload: AdminLecturePayload = this.form.getRawValue();
    this.saving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');

    const editId = this.editingId();
    const req$ = editId
      ? this.adminCourseApi.updateLecture(editId, payload)
      : this.adminCourseApi.createLecture(this.course()._id, payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage.set(editId ? 'تم تحديث المحاضرة بنجاح' : 'تمت إضافة المحاضرة بنجاح');
        this.resetForm();
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر حفظ المحاضرة').message);
      }
    });
  }

  toggleActive(lecture: AdminLectureItem): void {
    this.errorMessage.set('');
    this.adminCourseApi.updateLecture(lecture._id, { isActive: lecture.isActive === false }).subscribe({
      next: () => this.changed.emit(),
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر تغيير حالة الظهور').message);
      }
    });
  }

  toggleFree(lecture: AdminLectureItem): void {
    this.errorMessage.set('');
    this.adminCourseApi.updateLecture(lecture._id, { isFree: !lecture.isFree }).subscribe({
      next: () => this.changed.emit(),
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر تغيير نوع المحاضرة').message);
      }
    });
  }

  removeLecture(lectureId: string): void {
    if (!window.confirm('هل أنت متأكد من حذف هذه المحاضرة؟')) return;
    this.errorMessage.set('');
    this.adminCourseApi.deleteLecture(lectureId).subscribe({
      next: () => {
        this.successMessage.set('تم حذف المحاضرة بنجاح');
        if (this.editingId() === lectureId) this.resetForm();
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر حذف المحاضرة').message);
      }
    });
  }
}
