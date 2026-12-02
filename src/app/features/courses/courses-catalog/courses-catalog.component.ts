import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CourseApiService } from '../../../core/services/course-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { SpotlightDirective } from '../../../shared/directives/spotlight.directive';

@Component({
  selector: 'app-courses-catalog',
  imports: [RouterLink, AlertBannerComponent, LoadingSpinnerComponent, SpotlightDirective],
  templateUrl: './courses-catalog.component.html',
  styleUrl: './courses-catalog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CoursesCatalogComponent implements OnInit {
  private readonly courseApi = inject(CourseApiService);

  readonly limitCount = input<number>(0);
  readonly compactMode = input<boolean>(false);

  readonly allCourses = this.courseApi.courses;
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string>('');
  readonly brokenCovers = signal<Record<string, boolean>>({});

  readonly visibleCourses = computed(() => {
    const list = this.allCourses();
    const limit = this.limitCount();
    return limit > 0 ? list.slice(0, limit) : list;
  });

  readonly totalCount = computed(() => this.allCourses().length);

  ngOnInit(): void {
    this.loadCourses();
  }

  loadCourses(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.courseApi.loadCourses().subscribe({
      next: () => this.loading.set(false),
      error: (err: unknown) => {
        this.loading.set(false);
        const parsed = parseHttpError(err, 'تعذر تحميل قائمة الكورسات');
        if (parsed.code === 'COURSES_DISABLED') {
          this.courseApi.setSectionVisibleLocal(false);
          return;
        }
        this.errorMessage.set(parsed.message);
      }
    });
  }

  markCoverFailed(courseId: string): void {
    this.brokenCovers.update((curr) => ({ ...curr, [courseId]: true }));
  }
}
