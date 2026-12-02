import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  WorksheetCategory,
  WorksheetDifficulty,
  WorksheetItem
} from '../../../core/models/worksheet.model';
import { WorksheetApiService } from '../../../core/services/worksheet-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { SpotlightDirective } from '../../../shared/directives/spotlight.directive';
import { WorksheetPreviewModalComponent } from '../worksheet-preview-modal/worksheet-preview-modal.component';
import { ageGroupLabel, bundleLabel, categoryLabel, difficultyLabel } from '../worksheets-labels.util';

@Component({
  selector: 'app-worksheets-catalog',
  imports: [
    RouterLink,
    AlertBannerComponent,
    LoadingSpinnerComponent,
    SpotlightDirective,
    WorksheetPreviewModalComponent
  ],
  templateUrl: './worksheets-catalog.component.html',
  styleUrl: './worksheets-catalog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorksheetsCatalogComponent implements OnInit {
  private readonly worksheetApi = inject(WorksheetApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly limitCount = input<number>(0);
  readonly deckMode = input<boolean>(false);

  readonly allSheets = this.worksheetApi.worksheets;
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string>('');
  readonly selectedLevel = signal<WorksheetDifficulty | ''>('');
  readonly selectedCategory = signal<WorksheetCategory | ''>('');
  readonly deckExpanded = signal<boolean>(false);
  readonly activePreview = signal<WorksheetItem | null>(null);
  readonly brokenThumbs = signal<Record<string, boolean>>({});

  readonly matchedSheets = computed<WorksheetItem[]>(() => {
    const level = this.selectedLevel();
    const cat = this.selectedCategory();
    return this.allSheets().filter((item) => {
      const levelOk = !level || item.difficulty === level || item.difficulty === 'all_levels';
      const catOk = !cat || item.exerciseCategory === cat;
      return levelOk && catOk;
    });
  });

  readonly filteredSheets = computed<WorksheetItem[]>(() => {
    const matched = this.matchedSheets();
    if (this.deckMode()) {
      const initialCap = this.limitCount() > 0 ? this.limitCount() : 6;
      return matched.slice(0, initialCap);
    }
    const cap = this.limitCount();
    return cap > 0 ? matched.slice(0, cap) : matched;
  });

  readonly deckPreviewCards = computed<WorksheetItem[]>(() => this.matchedSheets().slice(0, 3));
  readonly isDeckCollapsed = computed<boolean>(() => this.deckMode() && !this.deckExpanded());
  readonly totalCount = computed<number>(() => this.allSheets().length);

  ngOnInit(): void {
    if (this.allSheets().length > 0) {
      this.loading.set(false);
      this.openSheetFromQueryParam();
      return;
    }
    this.worksheetApi.loadWorksheets().subscribe({
      next: () => {
        this.loading.set(false);
        this.openSheetFromQueryParam();
      },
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

  openDeck(): void {
    this.deckExpanded.set(true);
  }

  collapseDeck(): void {
    this.deckExpanded.set(false);
  }

  openPreview(sheet: WorksheetItem): void {
    this.activePreview.set(sheet);
  }

  closePreview(): void {
    this.activePreview.set(null);
    if (!this.deckMode() && this.route.snapshot.queryParamMap.has('sheet')) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { sheet: null },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });
    }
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

  private openSheetFromQueryParam(): void {
    if (this.deckMode()) {
      return;
    }
    const targetId = this.route.snapshot.queryParamMap.get('sheet');
    if (!targetId) {
      return;
    }
    const found = this.allSheets().find((item) => item._id === targetId);
    if (found) {
      this.activePreview.set(found);
    }
  }
}
