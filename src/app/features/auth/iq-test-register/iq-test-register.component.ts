import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SelfIqRating } from '../../../core/models/user.model';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { ExamApiService } from '../../../core/services/exam-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { SpotlightDirective } from '../../../shared/directives/spotlight.directive';
import { EXAM_MODULES, formatDurationSeconds } from '../../exam/exam-runner/exam-modules.config';

type AuthTab = 'register' | 'login';

@Component({
  selector: 'app-iq-test-register',
  imports: [ReactiveFormsModule, RouterLink, AlertBannerComponent, SpotlightDirective],
  templateUrl: './iq-test-register.component.html',
  styleUrl: './iq-test-register.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class IqTestRegisterComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApiService);
  private readonly examApi = inject(ExamApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly activeTab = signal<AuthTab>('register');
  readonly loading = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly dobSignal = signal<string>('');
  readonly isLoggedIn = this.authApi.isUserLoggedIn;
  readonly currentUser = this.authApi.currentUser;
  readonly sectionSummaries = this.examApi.sectionSummaries;

  readonly iqRatings: SelfIqRating[] = ['ذكاء عالي', 'ذكاء متوسط', 'أقل من المتوسط'];
  readonly modules = EXAM_MODULES;
  readonly maxDob = new Date().toISOString().slice(0, 10);

  private readonly trimmedMin2 = (control: AbstractControl): ValidationErrors | null =>
    String(control.value || '').trim().length >= 2 ? null : { minTrimmed: true };

  private readonly validPhone = (control: AbstractControl): ValidationErrors | null => {
    const digits = String(control.value || '').replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 15 ? null : { invalidPhone: true };
  };

  private readonly validDob = (control: AbstractControl): ValidationErrors | null => {
    const val = String(control.value || '').trim();
    if (!val) return { required: true };
    const dob = new Date(val);
    if (Number.isNaN(dob.getTime())) return { invalidDate: true };
    const today = new Date();
    return dob <= today && dob.getUTCFullYear() >= 1920 ? null : { invalidDateRange: true };
  };

  readonly registerForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, this.trimmedMin2]],
    phone: ['', [Validators.required, this.validPhone]],
    dateOfBirth: ['', [Validators.required, this.validDob]],
    occupation: ['', [Validators.required, this.trimmedMin2]],
    hobbies: ['', [Validators.required, this.trimmedMin2]],
    selfIqRating: ['ذكاء متوسط' as SelfIqRating, [Validators.required]]
  });

  readonly loginForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, this.trimmedMin2]],
    phone: ['', [Validators.required, this.validPhone]]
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
    this.examApi.loadPublicSummary().subscribe();
  }

  moduleDurationLabel(section: number): string {
    return formatDurationSeconds(this.sectionSummaries()[section]?.totalSeconds);
  }

  switchTab(tab: AuthTab): void {
    this.activeTab.set(tab);
    this.errorMessage.set('');
  }

  onDateOfBirthInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.dobSignal.set(target.value);
  }

  submitRegister(): void {
    if (this.loading()) return;
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.errorMessage.set('يرجى استكمال جميع الحقول المطلوبة بشكل صحيح قبل المتابعة.');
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
    if (this.loading()) return;
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.errorMessage.set('يرجى إدخال الاسم المسجل ورقم التليفون بشكل صحيح.');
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
