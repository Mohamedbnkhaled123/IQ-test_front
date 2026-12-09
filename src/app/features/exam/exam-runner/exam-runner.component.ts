import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal, viewChild
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ExamAnswerPayload, StartExamResponse } from '../../../core/models/exam.model';
import { StudentQuestion } from '../../../core/models/question.model';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { ExamApiService } from '../../../core/services/exam-api.service';
import { parseHttpError } from '../../../core/utils/http-error.util';
import { AlertBannerComponent } from '../../../shared/components/alert-banner/alert-banner.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { ExamGuardDirective } from '../../../shared/directives/exam-guard.directive';
import { InputConstraintDirective } from '../../../shared/directives/input-constraint.directive';
import { CanvasConnectComponent } from '../canvas-connect/canvas-connect.component';
import { MemoryGridComponent } from '../memory-grid/memory-grid.component';
import { ModuleIntroComponent } from '../module-intro/module-intro.component';
import { EXAM_MODULES, ExamModuleMeta, getModuleMeta } from './exam-modules.config';
import {
  QuestionCountdown, buildAnswerPayload, buildSessionResumePlan, computeModuleTotalSeconds,
  computeTimerDuration, computeTimerPercent, hasAnswerForQuestion, upsertAnswerList
} from './exam-runner.helper';

@Component({
  selector: 'app-exam-runner',
  imports: [
    RouterLink, AlertBannerComponent, LoadingSpinnerComponent,
    ExamGuardDirective, InputConstraintDirective, MemoryGridComponent,
    CanvasConnectComponent, ModuleIntroComponent
  ],
  templateUrl: './exam-runner.component.html',
  styleUrl: './exam-runner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExamRunnerComponent implements OnInit {
  private readonly examApi = inject(ExamApiService);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly answerInput = viewChild<ElementRef<HTMLInputElement>>('answerInput');
  private readonly countdown = new QuestionCountdown();

  readonly modules = EXAM_MODULES;
  readonly loading = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly submitFailedAttemptId = signal<string | null>(null);
  readonly privacyMasked = signal<boolean>(false);
  readonly securityWarning = signal<string>('');
  readonly session = signal<StartExamResponse | null>(null);
  readonly currentIndex = signal<number>(0);
  readonly secondsLeft = signal<number>(0);
  readonly showingModuleIntro = signal<boolean>(true);
  readonly completedModuleTitle = signal<string>('');
  readonly textAnswer = signal<string>('');
  readonly selectedOptionKey = signal<string>('');
  readonly selectedCellIndex = signal<number | null>(null);
  readonly canvasSolved = signal<boolean>(false);

  private answers: ExamAnswerPayload[] = [];
  private warningTimerId: ReturnType<typeof setTimeout> | null = null;
  private lastAdvanceAt = 0;

  readonly watermarkLabel = computed<string>(() => {
    const user = this.authApi.currentUser();
    return user ? `${user.name} · ${user.phone}` : 'اختبار سري محمي';
  });
  readonly guardActive = computed<boolean>(() => !this.loading() && !this.submitting() && !this.errorMessage() && Boolean(this.session()));
  readonly currentQuestion = computed<StudentQuestion | null>(() => this.session()?.questions[this.currentIndex()] ?? null);
  readonly hasCurrentAnswer = computed<boolean>(() => hasAnswerForQuestion(this.currentQuestion(), this.currentInputState()));
  readonly currentModuleMeta = computed<ExamModuleMeta>(() => getModuleMeta(this.currentQuestion()?.section ?? 1));
  readonly currentModuleQuestions = computed<StudentQuestion[]>(() => {
    const s = this.session();
    const q = this.currentQuestion();
    return s && q ? s.questions.filter((item) => item.section === q.section) : [];
  });
  readonly currentModuleTotalSeconds = computed<number>(() => computeModuleTotalSeconds(this.currentModuleQuestions()));
  readonly currentModulePosition = computed<number>(() => {
    const q = this.currentQuestion();
    return q ? this.currentModuleQuestions().findIndex((item) => item._id === q._id) + 1 : 0;
  });
  readonly isLastQuestion = computed<boolean>(() => {
    const s = this.session();
    return s ? this.currentIndex() >= s.questions.length - 1 : false;
  });
  readonly timerPercent = computed<number>(() => computeTimerPercent(this.currentQuestion(), this.secondsLeft()));

  ngOnInit(): void {
    const onBeforeUnload = (e: BeforeUnloadEvent): void => {
      if (this.guardActive() && !this.submitFailedAttemptId()) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      this.countdown.stop();
      if (this.warningTimerId !== null) clearTimeout(this.warningTimerId);
    });
    this.beginExam();
  }

  onPrivacyMaskChange(masked: boolean): void { this.privacyMasked.set(masked); }
  dismissPrivacyMask(): void { this.privacyMasked.set(false); }
  onTextInput(event: Event): void { this.textAnswer.set((event.target as HTMLInputElement).value); }
  selectOption(key: string): void { this.selectedOptionKey.set(key); }
  onCellSelected(index: number): void { this.selectedCellIndex.set(index); }
  onCanvasSolved(isSolved: boolean): void { this.canvasSolved.set(isSolved); }
  onTextEnter(event: Event): void {
    event.preventDefault();
    if (this.hasCurrentAnswer()) this.advanceQuestion(false);
  }

  onSecurityViolation(message: string): void {
    this.securityWarning.set(message);
    if (this.warningTimerId !== null) clearTimeout(this.warningTimerId);
    this.warningTimerId = setTimeout(() => {
      this.warningTimerId = null;
      this.securityWarning.set('');
    }, 3500);
  }

  moduleStatus(section: number): 'completed' | 'active' | 'upcoming' {
    const activeSection = this.currentQuestion()?.section ?? 1;
    return section < activeSection ? 'completed' : section === activeSection ? 'active' : 'upcoming';
  }

  onStartModule(): void {
    this.privacyMasked.set(false);
    this.showingModuleIntro.set(false);
    this.persistProgress(this.currentIndex(), undefined, true);
    this.startQuestionTimer();
  }

  advanceQuestion(fromTimer = false): void {
    if (this.submitting() || (!fromTimer && !this.hasCurrentAnswer())) return;
    const now = Date.now();
    if (!fromTimer && now - this.lastAdvanceAt < 450) return;
    const q = this.currentQuestion();
    const s = this.session();
    if (!q || !s) return;
    this.lastAdvanceAt = now;
    this.countdown.stop();
    this.privacyMasked.set(false);
    const payload = buildAnswerPayload(q, this.currentInputState());
    this.answers = upsertAnswerList(this.answers, payload);
    if (this.currentIndex() >= s.questions.length - 1) {
      this.persistProgress(s.questions.length, payload, false);
      this.submitAllAnswers(s.attemptId);
      return;
    }
    const nextIdx = this.currentIndex() + 1;
    const enteringNewModule = Boolean(s.questions[nextIdx] && s.questions[nextIdx].section !== q.section);
    this.currentIndex.set(nextIdx);
    this.resetQuestionInputs();
    this.persistProgress(nextIdx, payload, !enteringNewModule);
    if (enteringNewModule) {
      this.completedModuleTitle.set(getModuleMeta(q.section).title);
      this.showingModuleIntro.set(true);
      return;
    }
    this.startQuestionTimer();
  }

  retrySubmit(): void {
    const failedId = this.submitFailedAttemptId();
    if (!failedId || this.submitting()) return;
    this.errorMessage.set('');
    this.submitAllAnswers(failedId);
  }

  private beginExam(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.examApi.startExam().subscribe({
      next: (res) => this.applyStartedSession(res.data),
      error: (err: unknown) => {
        this.loading.set(false);
        const parsed = parseHttpError(err, 'تعذر بدء الاختبار');
        if (parsed.status === 402) { void this.router.navigate(['/payment']); return; }
        this.errorMessage.set(parsed.message);
      }
    });
  }

  private applyStartedSession(data: StartExamResponse): void {
    this.loading.set(false);
    this.session.set(data);
    this.completedModuleTitle.set('');
    this.resetQuestionInputs();
    const plan = buildSessionResumePlan(data);
    this.answers = plan.savedAnswers;
    this.currentIndex.set(plan.startIndex);
    this.showingModuleIntro.set(plan.showIntro);
    if (plan.autoSubmit) { this.submitAllAnswers(data.attemptId); return; }
    if (!plan.showIntro) this.startQuestionTimer(plan.initialSeconds);
  }

  private persistProgress(nextIndex: number, answer: ExamAnswerPayload | undefined, questionStarted: boolean): void {
    const attemptId = this.session()?.attemptId;
    if (!attemptId) return;
    this.examApi.saveProgress(attemptId, { currentQuestionIndex: nextIndex, answer, questionStarted })
      .subscribe({ error: () => undefined });
  }

  private submitAllAnswers(attemptId: string): void {
    this.submitting.set(true);
    this.submitFailedAttemptId.set(null);
    this.privacyMasked.set(false);
    this.examApi.submitExam(attemptId, this.answers).subscribe({
      next: (res) => {
        this.submitting.set(false);
        void this.router.navigate(['/result', res.data?.attemptId || attemptId]);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.submitFailedAttemptId.set(attemptId);
        this.errorMessage.set(parseHttpError(err, 'حدث خطأ أثناء تسليم الاختبار').message);
      }
    });
  }

  private currentInputState() {
    return {
      textAnswer: this.textAnswer(), selectedOptionKey: this.selectedOptionKey(),
      selectedCellIndex: this.selectedCellIndex(), canvasSolved: this.canvasSolved()
    };
  }

  private resetQuestionInputs(): void {
    this.textAnswer.set('');
    this.selectedOptionKey.set('');
    this.selectedCellIndex.set(null);
    this.canvasSolved.set(false);
    const inputEl = this.answerInput()?.nativeElement;
    if (inputEl) inputEl.value = '';
  }

  private startQuestionTimer(customSeconds?: number): void {
    const q = this.currentQuestion();
    if (!q) return;
    this.countdown.start(
      computeTimerDuration(q.timeLimitSeconds, customSeconds),
      (rem) => this.secondsLeft.set(rem),
      () => this.advanceQuestion(true)
    );
  }
}
