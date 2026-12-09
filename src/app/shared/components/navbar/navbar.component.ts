import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import { DashboardApiService } from '../../../core/services/dashboard-api.service';
import { ExamApiService } from '../../../core/services/exam-api.service';
import { ThemeService } from '../../../core/services/theme.service';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, BrandLogoComponent],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NavbarComponent implements OnInit {
  private readonly authApi = inject(AuthApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly examApi = inject(ExamApiService);
  private readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly currentUser = this.authApi.currentUser;
  readonly isUserLoggedIn = this.authApi.isUserLoggedIn;
  readonly isAdminLoggedIn = this.authApi.isAdminLoggedIn;
  readonly isDark = this.themeService.isDark;
  readonly coursesVisible = this.courseApi.sectionVisible;
  readonly isHidden = signal<boolean>(false);
  private lastScrollY = 0;

  ngOnInit(): void {
    this.courseApi.loadConfig().subscribe();
    this.setupScrollVisibility();
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.isHidden.set(false);
        this.lastScrollY = Math.max(0, this.doc.defaultView?.scrollY ?? 0);
      });
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  logoutUser(): void {
    this.authApi.logoutUser();
    this.dashboardApi.clearCache();
    this.examApi.clearSession();
    this.courseApi.clearCoursesCache();
    void this.router.navigate(['/']);
  }

  logoutAdmin(): void {
    this.authApi.logoutAdmin();
    void this.router.navigate(['/admin/login']);
  }

  private setupScrollVisibility(): void {
    const win = this.doc.defaultView;
    if (!win) return;

    this.lastScrollY = Math.max(0, win.scrollY);
    let ticking = false;
    let rafId: number | null = null;

    const updateVisibility = (): void => {
      ticking = false;
      rafId = null;
      const currentY = Math.max(0, win.scrollY);
      const delta = currentY - this.lastScrollY;
      if (currentY <= 80) {
        this.isHidden.set(false);
        this.lastScrollY = currentY;
        return;
      }
      if (delta > 12) {
        this.isHidden.set(true);
        this.lastScrollY = currentY;
      } else if (delta < -12) {
        this.isHidden.set(false);
        this.lastScrollY = currentY;
      }
    };

    const onScroll = (): void => {
      if (!ticking) {
        ticking = true;
        rafId = win.requestAnimationFrame(updateVisibility);
      }
    };

    win.addEventListener('scroll', onScroll, { passive: true });
    this.destroyRef.onDestroy(() => {
      win.removeEventListener('scroll', onScroll);
      if (rafId !== null) {
        win.cancelAnimationFrame(rafId);
      }
    });
  }
}
