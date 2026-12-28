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
  AdminQuestion,
  InputConstraint,
  QuestionOption,
  QuestionPayload,
  QuestionType
} from '../../../core/models/question.model';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { compressImageFile } from '../../../core/utils/compress-image.util';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { CanvasConnectComponent } from '../../exam/canvas-connect/canvas-connect.component';
import {
  AnswerSummaryBadge,
  addOptionTraitImpact,
  cloneOptions,
  collectKnownTraitNames,
  formatAdminAnswerSummary,
  hasMissingCorrectOption,
  removeOptionTraitImpact,
  sanitizeOptionsForPayload,
  selectCorrectMcqOption,
  updateOptionTraitImpact
} from './questions-crud.helper';

@Component({
  selector: 'app-questions-crud',
  imports: [ReactiveFormsModule, AlertBannerComponent, LoadingSpinnerComponent, CanvasConnectComponent],
  templateUrl: './questions-crud.component.html',
  styleUrl: './questions-crud.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class QuestionsCrudComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminApi = inject(AdminApiService);

  readonly editorCard = viewChild<ElementRef<HTMLElement>>('editorCard');
  readonly promptInput = viewChild<ElementRef<HTMLTextAreaElement>>('promptInput');

  readonly questions = this.adminApi.questions;
  readonly loading = signal<boolean>(true);
  readonly saving = signal<boolean>(false);
  readonly uploading = signal<boolean>(false);
  readonly sectionFilter = signal<number>(0);
  readonly editingId = signal<string | null>(null);
  readonly editingMeta = signal<string>('');
  readonly editingOptions = signal<QuestionOption[]>([]);
  readonly editingCanvasColors = signal<string[]>(['blue', 'yellow', 'red', 'green']);
  readonly editingCanvasPairs = signal<number>(4);
  readonly previewUrl = signal<string>('');
  readonly selectedFileName = signal<string>('');
  readonly previewBroken = signal<boolean>(false);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly filteredQuestions = computed<AdminQuestion[]>(() => {
    const sec = this.sectionFilter();
    const list = this.questions();
    return sec === 0 ? list : list.filter((q) => q.section === sec);
  });

  readonly hasSelectedCorrectOption = computed<boolean>(() =>
    this.editingOptions().some((opt) => Boolean(opt.isCorrect))
  );

  readonly knownTraitNames = computed<string[]>(() =>
    collectKnownTraitNames(this.questions())
  );

  readonly form = this.fb.nonNullable.group({
    section: [1, [Validators.required, Validators.min(1), Validators.max(4)]],
    sectionTitle: ['المهارات والتركيز والذاكرة البصرية', [Validators.required]],
    order: [1, [Validators.required, Validators.min(1)]],
    prompt: ['', [Validators.required]],
    imageUrl: [''],
    questionType: ['text' as QuestionType, [Validators.required]],
    inputConstraint: ['any' as InputConstraint, [Validators.required]],
    timeLimitSeconds: [15, [Validators.required, Validators.min(1)]],
    points: [2, [Validators.required, Validators.min(0)]],
    acceptedAnswersText: [''],
    gridRows: [2, [Validators.min(1)]],
    gridCols: [3, [Validators.min(1)]],
    gridCorrectCell: [1, [Validators.min(1)]],
    isActive: [true],
    adminNote: ['']
  });

  ngOnInit(): void {
    this.reloadQuestions();
  }

  reloadQuestions(): void {
    this.loading.set(true);
    this.adminApi.loadQuestions().subscribe({
      next: () => this.loading.set(false),
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تحميل الأسئلة').message);
      }
    });
  }

  setFilter(section: number): void {
    this.sectionFilter.set(section);
  }

  startEdit(q: AdminQuestion): void {
    this.editingId.set(q._id);
    this.editingMeta.set(`ق${q.section} · #${q.order}`);
    this.editingOptions.set(cloneOptions(q.options));
    this.editingCanvasColors.set(q.canvasConfig?.colors?.length ? [...q.canvasConfig.colors] : ['blue', 'yellow', 'red', 'green']);
    this.editingCanvasPairs.set(q.canvasConfig?.requiredPairs ?? 4);
    this.form.patchValue({
      section: q.section,
      sectionTitle: q.sectionTitle,
      order: q.order,
      prompt: q.prompt,
      imageUrl: q.imageUrl ?? '',
      questionType: q.questionType,
      inputConstraint: q.inputConstraint,
      timeLimitSeconds: q.timeLimitSeconds,
      points: q.points,
      acceptedAnswersText: q.acceptedAnswers.join('\n'),
      gridRows: q.gridConfig?.rows ?? 2,
      gridCols: q.gridConfig?.cols ?? 3,
      gridCorrectCell: (q.gridConfig?.correctCellIndex ?? 0) + 1,
      isActive: q.isActive,
      adminNote: q.adminNote
    });
    this.setPreviewUrl(q.imageUrl ?? '');
    this.selectedFileName.set('');
    this.clearFeedback();
    this.scrollToEditor();
  }

  answerSummary(q: AdminQuestion): AnswerSummaryBadge {
    return formatAdminAnswerSummary(q);
  }

  questionTypeLabel(type: QuestionType): string {
    const labels: Record<QuestionType, string> = {
      text: 'إجابة نصية',
      mcq: 'اختيار متعدد',
      memory_preview: 'معاينة ذاكرة',
      memory_grid: 'شبكة ذاكرة',
      canvas_connect: 'توصيل ألوان'
    };
    return labels[type] ?? type;
  }

  private scrollToEditor(): void {
    const cardEl = this.editorCard()?.nativeElement;
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setTimeout(() => {
      this.promptInput()?.nativeElement.focus({ preventScroll: true });
    }, 220);
  }

  resetEditor(): void {
    this.editingId.set(null);
    this.editingMeta.set('');
    this.editingOptions.set([]);
    this.editingCanvasColors.set(['blue', 'yellow', 'red', 'green']);
    this.editingCanvasPairs.set(4);
    this.setPreviewUrl('');
    this.selectedFileName.set('');
    this.form.reset({
      section: 1,
      sectionTitle: 'المهارات والتركيز والذاكرة البصرية',
      order: 1,
      prompt: '',
      imageUrl: '',
      questionType: 'text',
      inputConstraint: 'any',
      timeLimitSeconds: 15,
      points: 2,
      acceptedAnswersText: '',
      gridRows: 2,
      gridCols: 3,
      gridCorrectCell: 1,
      isActive: true,
      adminNote: ''
    });
  }

  addOption(): void {
    const idx = this.editingOptions().length + 1;
    this.editingOptions.update((opts) => [
      ...opts,
      { key: `opt_${idx}`, label: '', isCorrect: false, traitImpacts: [] }
    ]);
  }

  markCorrectOption(index: number): void {
    this.editingOptions.update((opts) => selectCorrectMcqOption(opts, index));
  }

  gridCellNumbers(): number[] {
    const rows = Math.max(1, Math.min(6, Number(this.form.controls.gridRows.value) || 2));
    const cols = Math.max(1, Math.min(6, Number(this.form.controls.gridCols.value) || 3));
    return Array.from({ length: rows * cols }, (_, i) => i + 1);
  }

  selectGridCell(cellNumber: number): void {
    this.form.controls.gridCorrectCell.setValue(cellNumber);
  }

  updateOptionLabel(index: number, event: Event): void {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    this.editingOptions.update((opts) =>
      opts.map((opt, i) => (i === index ? { ...opt, label: target.value } : opt))
    );
  }

  removeOption(index: number): void {
    this.editingOptions.update((opts) => opts.filter((_, i) => i !== index));
  }

  addTraitImpact(optionIndex: number): void {
    this.editingOptions.update((opts) => addOptionTraitImpact(opts, optionIndex));
  }

  updateTraitImpact(
    optionIndex: number,
    impactIndex: number,
    field: 'traitName' | 'traitValue' | 'priority',
    event: Event
  ): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.editingOptions.update((opts) =>
      updateOptionTraitImpact(opts, optionIndex, impactIndex, field, value)
    );
  }

  removeTraitImpact(optionIndex: number, impactIndex: number): void {
    this.editingOptions.update((opts) => removeOptionTraitImpact(opts, optionIndex, impactIndex));
  }

  onImageUrlInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value.trim();
    this.setPreviewUrl(val);
  }

  clearImage(): void {
    this.form.patchValue({ imageUrl: '' });
    this.setPreviewUrl('');
    this.selectedFileName.set('');
  }

  onPreviewError(): void {
    this.previewBroken.set(true);
  }

  async onImageFileSelected(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement;
    const rawFile = target.files?.[0];
    if (!rawFile) return;
    this.uploading.set(true);
    this.clearFeedback();
    try {
      const compressed = await compressImageFile(rawFile, {
        maxDimension: 1200,
        maxBytes: 450 * 1024,
        preferType: 'image/webp'
      });
      this.selectedFileName.set(compressed.name);
      this.adminApi.uploadQuestionImage(compressed).subscribe({
        next: (res) => {
          this.uploading.set(false);
          target.value = '';
          this.form.patchValue({ imageUrl: res.data.imageUrl });
          this.setPreviewUrl(res.data.imageUrl);
          this.successMessage.set('تم ضغط ورفع صورة السؤال بنجاح');
        },
        error: (err: unknown) => {
          this.uploading.set(false);
          this.selectedFileName.set('');
          target.value = '';
          this.errorMessage.set(parseHttpError(err, 'تعذر رفع الصورة').message);
        }
      });
    } catch (err: unknown) {
      this.uploading.set(false);
      this.selectedFileName.set('');
      target.value = '';
      this.errorMessage.set(err instanceof Error ? err.message : 'تعذر ضغط الصورة');
    }
  }

  private setPreviewUrl(url: string): void {
    this.previewBroken.set(false);
    this.previewUrl.set(url.trim());
  }

  saveQuestion(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    if (hasMissingCorrectOption(Number(raw.section), raw.questionType, this.editingOptions())) {
      this.errorMessage.set('يرجى تحديد الإجابة الصحيحة من بين الاختيارات قبل الحفظ.');
      return;
    }
    this.saving.set(true);
    this.clearFeedback();
    const payload = this.buildPayload();
    const id = this.editingId();
    const req$ = id
      ? this.adminApi.updateQuestion(id, payload)
      : this.adminApi.createQuestion(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage.set(id ? 'تم تحديث السؤال بنجاح.' : 'تمت إضافة السؤال بنجاح.');
        this.resetEditor();
        this.reloadQuestions();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر حفظ السؤال').message);
      }
    });
  }

  toggleActive(q: AdminQuestion): void {
    this.clearFeedback();
    this.adminApi.updateQuestion(q._id, { isActive: !q.isActive }).subscribe({
      next: () => {
        this.successMessage.set(`تم ${!q.isActive ? 'تفعيل' : 'تعطيل'} السؤال بنجاح.`);
        this.reloadQuestions();
      },
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر تغيير حالة السؤال').message);
      }
    });
  }

  deleteQuestion(id: string): void {
    if (!window.confirm('هل أنت متأكد من حذف هذا السؤال نهائياً؟')) return;
    this.clearFeedback();
    this.adminApi.deleteQuestion(id).subscribe({
      next: () => {
        if (this.editingId() === id) {
          this.resetEditor();
        }
        this.successMessage.set('تم حذف السؤال.');
        this.reloadQuestions();
      },
      error: (err: unknown) => {
        this.errorMessage.set(parseHttpError(err, 'تعذر حذف السؤال').message);
      }
    });
  }

  private buildPayload(): QuestionPayload {
    const raw = this.form.getRawValue();
    const acceptedAnswers = raw.acceptedAnswersText
      .split(/[\n,،]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    const payload: QuestionPayload = {
      section: Number(raw.section),
      sectionTitle: raw.sectionTitle.trim(),
      order: Number(raw.order),
      prompt: raw.prompt.trim(),
      imageUrl: raw.imageUrl.trim() || null,
      questionType: raw.questionType,
      inputConstraint: raw.inputConstraint,
      timeLimitSeconds: Number(raw.timeLimitSeconds),
      points: Number(raw.points),
      acceptedAnswers,
      options: sanitizeOptionsForPayload(this.editingOptions()),
      isActive: raw.isActive,
      adminNote: raw.adminNote.trim()
    };
    if (raw.questionType === 'memory_grid') {
      payload.gridConfig = {
        rows: Number(raw.gridRows) || 2,
        cols: Number(raw.gridCols) || 3,
        correctCellIndex: Math.max(0, (Number(raw.gridCorrectCell) || 1) - 1)
      };
    }
    if (raw.questionType === 'canvas_connect') {
      payload.canvasConfig = {
        colors: this.editingCanvasColors(),
        requiredPairs: this.editingCanvasPairs()
      };
    }
    return payload;
  }

  private clearFeedback(): void {
    this.successMessage.set('');
    this.errorMessage.set('');
  }
}
