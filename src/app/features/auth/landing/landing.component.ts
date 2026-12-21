import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { SpotlightDirective } from '../../../shared/directives/spotlight.directive';
import { CoursesCatalogComponent } from '../../courses/courses-catalog/courses-catalog.component';
import { EXAM_MODULES } from '../../exam/exam-runner/exam-modules.config';
import { WorksheetsCatalogComponent } from '../../worksheets/worksheets-catalog/worksheets-catalog.component';

@Component({
  selector: 'app-landing',
  imports: [
    RouterLink,
    BrandLogoComponent,
    SpotlightDirective,
    CoursesCatalogComponent,
    WorksheetsCatalogComponent
  ],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingComponent implements OnInit {
  private readonly authApi = inject(AuthApiService);
  private readonly courseApi = inject(CourseApiService);

  readonly isLoggedIn = this.authApi.isUserLoggedIn;
  readonly coursesVisible = this.courseApi.sectionVisible;
  readonly modules = EXAM_MODULES;

  ngOnInit(): void {
    this.courseApi.loadConfig().subscribe();
  }
}
