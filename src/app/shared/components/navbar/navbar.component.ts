import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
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

  readonly currentUser = this.authApi.currentUser;
  readonly isUserLoggedIn = this.authApi.isUserLoggedIn;
  readonly isAdminLoggedIn = this.authApi.isAdminLoggedIn;
  readonly isDark = this.themeService.isDark;
  readonly coursesVisible = this.courseApi.sectionVisible;

  ngOnInit(): void {
    this.courseApi.loadConfig().subscribe();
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
}
