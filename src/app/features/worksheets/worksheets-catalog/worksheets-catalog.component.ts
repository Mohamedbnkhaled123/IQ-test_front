import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  WorksheetCategory,
  WorksheetDifficulty,
  WorksheetItem
} from '../../../core/models/worksheet.model';
import { WorksheetApiService } from '../../../core/services/worksheet-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { WorksheetPreviewModalComponent } from '../worksheet-preview-modal/worksheet-preview-modal.component';
import { ageGroupLabel, bundleLabel, categoryLabel, difficultyLabel } from '../worksheets-labels.util';

@Component({
  selector: 'app-worksheets-catalog',
  imports: [RouterLink, AlertBannerComponent, LoadingSpinnerComponent, WorksheetPreviewModalComponent],
  templateUrl: './worksheets-catalog.component.html',
  styleUrl: './worksheets-catalog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorksheetsCatalogComponent implements OnInit {
  private readonly worksheetApi = inject(WorksheetApiService);

  readonly limitCount = input<number>(0);

  readonly allSheets = this.worksheetApi.worksheets;
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string>('');
  readonly selectedLevel = signal<WorksheetDifficulty | ''>('');
  readonly selectedCategory = signal<WorksheetCategory | ''>('');
  readonly activePreview = signal<WorksheetItem | null>(null);
  readonly brokenThumbs = signal<Record<string, boolean>>({});

  readonly filteredSheets = computed<WorksheetItem[]>(() => {
    const level = this.selectedLevel();
    const cat = this.selectedCategory();
    const matched = this.allSheets().filter((item) => {
      const levelOk = !level || item.difficulty === level || item.difficulty === 'all_levels';
      const catOk = !cat || item.exerciseCategory === cat;
      return levelOk && catOk;
    });
    const cap = this.limitCount();
    return cap > 0 ? matched.slice(0, cap) : matched;
  });

  readonly totalCount = computed<number>(() => this.allSheets().length);

  ngOnInit(): void {
    if (this.allSheets().length > 0) {
      this.loading.set(false);
      return;
    }
    this.worksheetApi.loadWorksheets().subscribe({
      next: () => this.loading.set(false),
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تحميل مكتبة الشيتات').message);
      }
    });
  }

  setLevel(level: WorksheetDifficulty | ''): void {
    this.selectedLevel.set(level);
  }

  setCategory(cat: WorksheetCategory | ''): void {
    this.selectedCategory.set(cat);
  }

  openPreview(sheet: WorksheetItem): void {
    this.activePreview.set(sheet);
  }

  closePreview(): void {
    this.activePreview.set(null);
  }

  markThumbFailed(id: string): void {
    this.brokenThumbs.update((map) => ({ ...map, [id]: true }));
  }

  ageText(item: WorksheetItem): string {
    return ageGroupLabel(item.ageGroup);
  }

  levelText(item: WorksheetItem): string {
    return difficultyLabel(item.difficulty);
  }

  catText(item: WorksheetItem): string {
    return categoryLabel(item.exerciseCategory);
  }

  bundleText(item: WorksheetItem): string {
    return bundleLabel(item.bundleType);
  }
}
