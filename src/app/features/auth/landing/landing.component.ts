import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SelfIqRating } from '../../../core/models/user.model';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { SpotlightDirective } from '../../../shared/directives/spotlight.directive';
import { CoursesCatalogComponent } from '../../courses/courses-catalog/courses-catalog.component';
import { EXAM_MODULES } from '../../exam/exam-runner/exam-modules.config';
import { WorksheetsCatalogComponent } from '../../worksheets/worksheets-catalog/worksheets-catalog.component';

type AuthTab = 'register' | 'login';

@Component({
  selector: 'app-landing',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AlertBannerComponent,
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
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly activeTab = signal<AuthTab>('register');
  readonly loading = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly dobSignal = signal<string>('');
  readonly isLoggedIn = this.authApi.isUserLoggedIn;
  readonly coursesVisible = this.courseApi.sectionVisible;

  readonly iqRatings: SelfIqRating[] = ['ذكاء عالي', 'ذكاء متوسط', 'أقل من المتوسط'];
  readonly modules = EXAM_MODULES;

  readonly registerForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.minLength(8)]],
    dateOfBirth: ['', [Validators.required]],
    occupation: ['', [Validators.required, Validators.minLength(2)]],
    hobbies: ['', [Validators.required, Validators.minLength(2)]],
    selfIqRating: ['ذكاء متوسط' as SelfIqRating, [Validators.required]]
  });

  readonly loginForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.minLength(8)]]
  });

  readonly calculatedAge = computed<number | null>(() => {
    const dobValue = this.dobSignal();
    if (!dobValue) {
      return null;
    }
    const dob = new Date(dobValue);
    if (Number.isNaN(dob.getTime())) {
      return null;
    }
    const today = new Date();
    let age = today.getUTCFullYear() - dob.getUTCFullYear();
    const monthDiff = today.getUTCMonth() - dob.getUTCMonth();
    const dayDiff = today.getUTCDate() - dob.getUTCDate();
    if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
      age -= 1;
    }
    return Math.max(0, age);
  });

  ngOnInit(): void {
    this.courseApi.loadConfig().subscribe();
  }

  switchTab(tab: AuthTab): void {
    this.activeTab.set(tab);
    this.errorMessage.set('');
  }

  scrollToSection(sectionId: string): void {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  onDateOfBirthInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.dobSignal.set(target.value);
  }

  submitRegister(): void {
    if (this.registerForm.invalid || this.loading()) {
      this.registerForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.authApi.register(this.registerForm.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.navigateAfterAuth();
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر إتمام التسجيل').message);
      }
    });
  }

  submitLogin(): void {
    if (this.loginForm.invalid || this.loading()) {
      this.loginForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.authApi.login(this.loginForm.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.navigateAfterAuth();
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(parseHttpError(err, 'تعذر تسجيل الدخول').message);
      }
    });
  }

  private navigateAfterAuth(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
      void this.router.navigateByUrl(returnUrl);
      return;
    }
    void this.router.navigate(['/dashboard']);
  }
}
