import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  WorksheetAgeGroup,
  WorksheetBundleType,
  WorksheetCategory,
  WorksheetDifficulty,
  WorksheetItem,
  WorksheetPayload
} from '../../../core/models/worksheet.model';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-worksheets-crud',
  imports: [ReactiveFormsModule, AlertBannerComponent, LoadingSpinnerComponent],
  templateUrl: './worksheets-crud.component.html',
  styleUrl: './worksheets-crud.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorksheetsCrudComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminApi = inject(AdminApiService);

  readonly editorCard = viewChild<ElementRef<HTMLElement>>('editorCard');
  readonly sheets = signal<WorksheetItem[]>([]);
  readonly loading = signal<boolean>(true);
  readonly saving = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly form = this.fb.nonNullable.group({
    slug: ['', [Validators.required, Validators.minLength(2)]],
    title: ['', [Validators.required, Validators.minLength(2)]],
    titleEn: [''],
    description: [''],
    ageGroup: ['3-6' as WorksheetAgeGroup, [Validators.required]],
    difficulty: ['level_1' as WorksheetDifficulty, [Validators.required]],
    exerciseCategory: ['visual_perception' as WorksheetCategory, [Validators.required]],
    bundleType: ['one_skill_one_level' as WorksheetBundleType, [Validators.required]],
    previewFileId: [''],
    previewUrl: ['', [Validators.required]],
    coverImageUrl: [''],
    fullDownloadUrl: [''],
    price: [0, [Validators.required, Validators.min(0)]],
    pageCountLabel: ['نسخة معاينة (Scrap)'],
    order: [1, [Validators.required, Validators.min(1)]],
    isActive: [true]
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.adminApi.loadWorksheets().subscribe({
      next: (res) => {
        this.loading.set(false);
        this.sheets.set(res.data ?? []);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تحميل الشيتات').message);
      }
    });
  }

  startEdit(item: WorksheetItem): void {
    this.editingId.set(item._id);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.form.patchValue({
      slug: item.slug,
      title: item.title,
      titleEn: item.titleEn || '',
      description: item.description || '',
      ageGroup: item.ageGroup,
      difficulty: item.difficulty,
      exerciseCategory: item.exerciseCategory,
      bundleType: item.bundleType,
      previewFileId: item.previewFileId || '',
      previewUrl: item.previewUrl,
      coverImageUrl: item.coverImageUrl || '',
      fullDownloadUrl: item.fullDownloadUrl || '',
      price: item.price || 0,
      pageCountLabel: item.pageCountLabel || '',
      order: item.order || 1,
      isActive: item.isActive !== false
    });
    this.editorCard()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  difficultyLabel(diff: WorksheetDifficulty): string {
    const map: Record<WorksheetDifficulty, string> = {
      level_1: 'المستوى 1',
      level_2: 'المستوى 2',
      level_3: 'المستوى 3',
      all_levels: 'كل المستويات'
    };
    return map[diff] ?? diff;
  }

  resetForm(): void {
    this.editingId.set(null);
    this.form.reset({
      slug: '',
      title: '',
      titleEn: '',
      description: '',
      ageGroup: '3-6',
      difficulty: 'level_1',
      exerciseCategory: 'visual_perception',
      bundleType: 'one_skill_one_level',
      previewFileId: '',
      previewUrl: '',
      coverImageUrl: '',
      fullDownloadUrl: '',
      price: 0,
      pageCountLabel: 'نسخة معاينة (Scrap)',
      order: this.sheets().length + 1,
      isActive: true
    });
  }

  saveSheet(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const payload: WorksheetPayload = { ...raw, skills: [] };
    this.saving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    const editId = this.editingId();
    const req$ = editId
      ? this.adminApi.updateWorksheet(editId, payload)
      : this.adminApi.createWorksheet(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage.set(editId ? 'تم تحديث بيانات الشيت بنجاح' : 'تمت إضافة الشيت بنجاح');
        this.resetForm();
        this.loadAll();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر حفظ الشيت').message);
      }
    });
  }

  toggleActive(item: WorksheetItem): void {
    const nextState = item.isActive === false;
    this.adminApi.updateWorksheet(item._id, { isActive: nextState }).subscribe({
      next: () => this.loadAll(),
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر تغيير حالة التفعيل').message);
      }
    });
  }

  removeSheet(id: string): void {
    this.adminApi.deleteWorksheet(id).subscribe({
      next: () => {
        this.successMessage.set('تم حذف الشيت بنجاح');
        this.loadAll();
      },
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر حذف الشيت').message);
      }
    });
  }
}
