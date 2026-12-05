import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AdminCourseItem,
  AdminCoursePayload,
  CourseGrantItem
} from '../../../core/models/course.model';
import { AdminCourseApiService } from '../../../core/services/admin-course-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { CourseGrantsPanelComponent } from '../course-grants-panel/course-grants-panel.component';
import { CourseLecturesPanelComponent } from '../course-lectures-panel/course-lectures-panel.component';

@Component({
  selector: 'app-courses-crud',
  imports: [
    ReactiveFormsModule,
    AlertBannerComponent,
    LoadingSpinnerComponent,
    CourseLecturesPanelComponent,
    CourseGrantsPanelComponent
  ],
  templateUrl: './courses-crud.component.html',
  styleUrl: './courses-crud.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CoursesCrudComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminCourseApi = inject(AdminCourseApiService);
  private readonly courseApi = inject(CourseApiService);

  readonly editorCard = viewChild<ElementRef<HTMLElement>>('editorCard');
  readonly loading = signal<boolean>(true);
  readonly saving = signal<boolean>(false);
  readonly togglingVisibility = signal<boolean>(false);
  readonly sectionVisible = signal<boolean>(false);
  readonly courses = signal<AdminCourseItem[]>([]);
  readonly grants = signal<CourseGrantItem[]>([]);
  readonly editingId = signal<string | null>(null);
  readonly selectedCourseId = signal<string | null>(null);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly selectedCourse = computed<AdminCourseItem | null>(() => {
    const id = this.selectedCourseId();
    if (!id) return null;
    return this.courses().find((c) => c._id === id) ?? null;
  });

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    slug: [''],
    description: [''],
    coverImageUrl: [''],
    price: [0, [Validators.required, Validators.min(0)]],
    order: [1, [Validators.required, Validators.min(1)]],
    isActive: [true]
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.adminCourseApi.loadOverview().subscribe({
      next: (res) => {
        this.loading.set(false);
        const data = res.data;
        if (!data) return;
        this.sectionVisible.set(data.coursesSectionVisible);
        this.courseApi.setSectionVisibleLocal(data.coursesSectionVisible);
        this.courses.set(data.courses);
        this.grants.set(data.grants);
        this.syncSelectedCourse(data.courses);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تحميل بيانات الكورسات').message);
      }
    });
  }

  toggleSectionVisibility(): void {
    if (this.togglingVisibility()) return;
    const nextVisible = !this.sectionVisible();
    this.togglingVisibility.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.adminCourseApi.setVisibility(nextVisible).subscribe({
      next: (res) => {
        this.togglingVisibility.set(false);
        const updated = Boolean(res.data?.coursesSectionVisible);
        this.sectionVisible.set(updated);
        this.courseApi.setSectionVisibleLocal(updated);
        this.successMessage.set(
          updated
            ? 'تم إظهار قسم الكورسات للمستخدمين في الموقع الآن'
            : 'تم إخفاء قسم الكورسات عن المستخدمين بنجاح'
        );
      },
      error: (err: unknown) => {
        this.togglingVisibility.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تحديث ظهور قسم الكورسات').message);
      }
    });
  }

  selectCourse(courseId: string): void {
    this.selectedCourseId.set(courseId);
  }

  startEdit(course: AdminCourseItem): void {
    this.editingId.set(course._id);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.form.patchValue({
      title: course.title,
      slug: course.slug,
      description: course.description || '',
      coverImageUrl: course.coverImageUrl || '',
      price: course.price || 0,
      order: course.order || 1,
      isActive: course.isActive !== false
    });
    this.editorCard()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.form.reset({
      title: '',
      slug: '',
      description: '',
      coverImageUrl: '',
      price: 0,
      order: this.courses().length + 1,
      isActive: true
    });
  }

  saveCourse(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const payload: AdminCoursePayload = this.form.getRawValue();
    this.saving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    const editId = this.editingId();
    const req$ = editId
      ? this.adminCourseApi.updateCourse(editId, payload)
      : this.adminCourseApi.createCourse(payload);

    req$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.successMessage.set(editId ? 'تم تحديث الكورس بنجاح' : 'تمت إضافة الكورس بنجاح');
        if (!editId && res.data?._id) {
          this.selectedCourseId.set(res.data._id);
        }
        this.resetForm();
        this.loadAll();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر حفظ الكورس').message);
      }
    });
  }

  toggleCourseActive(course: AdminCourseItem): void {
    this.adminCourseApi.updateCourse(course._id, { isActive: course.isActive === false }).subscribe({
      next: () => this.loadAll(),
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر تغيير حالة الكورس').message);
      }
    });
  }

  removeCourse(courseId: string): void {
    if (!window.confirm('سيتم حذف الكورس وجميع محاضراته واشتراكاته نهائياً. هل تريد المتابعة؟')) return;
    this.adminCourseApi.deleteCourse(courseId).subscribe({
      next: () => {
        this.successMessage.set('تم حذف الكورس وجميع محاضراته بنجاح');
        if (this.editingId() === courseId) this.resetForm();
        if (this.selectedCourseId() === courseId) this.selectedCourseId.set(null);
        this.loadAll();
      },
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر حذف الكورس').message);
      }
    });
  }

  private syncSelectedCourse(list: AdminCourseItem[]): void {
    const currentId = this.selectedCourseId();
    if (currentId && list.some((c) => c._id === currentId)) return;
    this.selectedCourseId.set(list[0]?._id ?? null);
  }
}
