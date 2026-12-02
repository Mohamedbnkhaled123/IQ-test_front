import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CourseSummary,
  LecturePlaybackPayload,
  LectureSummary
} from '../../../core/models/course.model';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { CourseSubscribeModalComponent } from '../course-subscribe-modal/course-subscribe-modal.component';
import { ProtectedVideoPlayerComponent } from '../protected-video-player/protected-video-player.component';

@Component({
  selector: 'app-course-detail-page',
  imports: [
    RouterLink,
    AlertBannerComponent,
    LoadingSpinnerComponent,
    ProtectedVideoPlayerComponent,
    CourseSubscribeModalComponent
  ],
  templateUrl: './course-detail-page.component.html',
  styleUrl: './course-detail-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CourseDetailPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly courseApi = inject(CourseApiService);
  private readonly authApi = inject(AuthApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoggedIn = this.authApi.isUserLoggedIn;
  readonly loading = signal<boolean>(true);
  readonly loadingPlayback = signal<boolean>(false);
  readonly course = signal<CourseSummary | null>(null);
  readonly lectures = signal<LectureSummary[]>([]);
  readonly selectedLecture = signal<LectureSummary | null>(null);
  readonly activePlayback = signal<LecturePlaybackPayload | null>(null);
  readonly showSubscribeModal = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly playbackNotice = signal<string>('');
  readonly successMessage = signal<string>('');

  private currentSlug = '';
  private playbackRequestSeq = 0;

  readonly needsSubscription = computed(() => {
    const c = this.course();
    return Boolean(c && !c.isEnrolled && c.price > 0);
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug') || '';
      if (!slug) {
        void this.router.navigate(['/courses']);
        return;
      }
      this.currentSlug = slug;
      this.loadCourse(slug);
    });
  }

  loadCourse(slug: string, preserveLectureId?: string, preserveSuccess = false): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.playbackNotice.set('');
    if (!preserveSuccess) {
      this.successMessage.set('');
    }
    this.courseApi.loadCourseBySlug(slug).subscribe({
      next: (res) => {
        this.loading.set(false);
        const detail = res.data;
        if (!detail) return;
        this.course.set(detail.course);
        this.lectures.set(detail.lectures);
        this.autoSelectLecture(detail.lectures, preserveLectureId, preserveSuccess);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        const parsed = parseHttpError(err, 'تعذر تحميل بيانات الكورس');
        this.errorMessage.set(parsed.message);
        if (parsed.code === 'COURSES_DISABLED') {
          this.courseApi.setSectionVisibleLocal(false);
          void this.router.navigate(['/']);
        }
      }
    });
  }

  selectLecture(lecture: LectureSummary, preserveSuccess = false): void {
    this.selectedLecture.set(lecture);
    this.playbackNotice.set('');
    if (!preserveSuccess) {
      this.successMessage.set('');
    }

    if (!lecture.canWatch) {
      this.playbackRequestSeq += 1;
      this.loadingPlayback.set(false);
      this.activePlayback.set(null);
      const isPaidCourse = (this.course()?.price ?? 0) > 0;
      this.playbackNotice.set(
        !isPaidCourse
          ? 'هذه المحاضرة مغلقة حالياً وتتطلب تفعيلاً يدوياً من الإدارة.'
          : this.isLoggedIn()
            ? 'هذه المحاضرة متاحة للمشتركين في الكورس فقط. اشترك الآن لفتح جميع المحاضرات.'
            : 'هذه المحاضرة باشتراك. سجل دخولك أولاً ثم اشترك في الكورس للمشاهدة.'
      );
      return;
    }

    this.fetchPlayback(lecture);
  }

  openSubscribe(): void {
    const c = this.course();
    if (!c) return;
    if (!this.isLoggedIn()) {
      void this.router.navigate(['/iq-test'], { queryParams: { returnUrl: `/courses/${c.slug}` } });
      return;
    }
    this.showSubscribeModal.set(true);
  }

  closeSubscribe(): void {
    this.showSubscribeModal.set(false);
  }

  onSubscribed(): void {
    this.showSubscribeModal.set(false);
    this.successMessage.set('تم تفعيل اشتراكك في الكورس بنجاح! يمكنك الآن مشاهدة جميع المحاضرات.');
    const targetId = this.selectedLecture()?._id;
    this.loadCourse(this.currentSlug, targetId, true);
  }

  private autoSelectLecture(
    list: LectureSummary[],
    preserveId?: string,
    preserveSuccess = false
  ): void {
    if (!list.length) {
      this.selectedLecture.set(null);
      this.activePlayback.set(null);
      return;
    }
    const target =
      (preserveId ? list.find((l) => l._id === preserveId) : null) ??
      list.find((l) => l.canWatch) ??
      list[0];
    this.selectLecture(target, preserveSuccess);
  }

  private fetchPlayback(lecture: LectureSummary): void {
    const c = this.course();
    if (!c) return;
    const reqSeq = ++this.playbackRequestSeq;
    this.loadingPlayback.set(true);
    this.courseApi.requestLecturePlayback(c._id, lecture._id).subscribe({
      next: (res) => {
        if (reqSeq !== this.playbackRequestSeq) return;
        this.loadingPlayback.set(false);
        if (res.success && res.data) {
          this.activePlayback.set(res.data);
        }
      },
      error: (err: unknown) => {
        if (reqSeq !== this.playbackRequestSeq) return;
        this.loadingPlayback.set(false);
        this.activePlayback.set(null);
        const parsed = parseHttpError(err, 'تعذر تشغيل المحاضرة');
        if (parsed.code === 'COURSES_DISABLED') {
          this.courseApi.setSectionVisibleLocal(false);
          void this.router.navigate(['/']);
          return;
        }
        this.playbackNotice.set(parsed.message);
      }
    });
  }
}
