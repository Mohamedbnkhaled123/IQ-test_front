import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { StartExamResponse } from '../../../core/models/exam.model';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { ExamApiService } from '../../../core/services/exam-api.service';
import { ExamRunnerComponent } from './exam-runner.component';

function makeSession(overrides: Partial<StartExamResponse> = {}): StartExamResponse {
  return {
    attemptId: 'att-1',
    grantId: 'grant-1',
    startedAt: '2026-01-01T10:00:00Z',
    examTitle: 'اختبار الذكاء وتحليل الشخصية للبالغين',
    questions: [
      {
        _id: 'q1',
        section: 1,
        sectionTitle: 'المهارات',
        order: 1,
        prompt: 'سؤال كتابي أول',
        imageUrl: null,
        questionType: 'text',
        inputConstraint: 'any',
        timeLimitSeconds: 20,
        points: 2,
        options: []
      },
      {
        _id: 'q2',
        section: 1,
        sectionTitle: 'المهارات',
        order: 2,
        prompt: 'سؤال كتابي ثانٍ',
        imageUrl: null,
        questionType: 'text',
        inputConstraint: 'any',
        timeLimitSeconds: 25,
        points: 2,
        options: []
      }
    ],
    ...overrides
  };
}

describe('ExamRunnerComponent', () => {
  const saveProgressSpy = vi.fn();
  const submitExamSpy = vi.fn();
  const startExamSpy = vi.fn();

  beforeEach(async () => {
    saveProgressSpy.mockReset();
    submitExamSpy.mockReset();
    startExamSpy.mockReset();
    saveProgressSpy.mockReturnValue(of({ success: true, data: { attemptId: 'att-1', currentQuestionIndex: 1 } }));
    submitExamSpy.mockReturnValue(of({ success: true, data: { attemptId: 'att-1' } }));

    await TestBed.configureTestingModule({
      imports: [ExamRunnerComponent],
      providers: [
        provideRouter([]),
        {
          provide: ExamApiService,
          useValue: {
            startExam: startExamSpy,
            saveProgress: saveProgressSpy,
            submitExam: submitExamSpy
          }
        },
        {
          provide: AuthApiService,
          useValue: {
            currentUser: signal({ name: 'أحمد', phone: '01012345678' })
          }
        }
      ]
    }).compileComponents();
  });

  it('disables empty manual skip, clears text input DOM element on question transition, and persists progress', () => {
    startExamSpy.mockReturnValue(of({ success: true, data: makeSession() }));
    const fixture = TestBed.createComponent(ExamRunnerComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.showingModuleIntro()).toBe(true);
    comp.onStartModule();
    fixture.detectChanges();
    expect(saveProgressSpy).toHaveBeenCalledWith('att-1', {
      currentQuestionIndex: 0,
      answer: undefined,
      questionStarted: true
    });

    const host = fixture.nativeElement as HTMLElement;
    const nextBtn = host.querySelector('.exam-footer button.btn-primary') as HTMLButtonElement;
    expect(nextBtn.disabled).toBe(true);

    // Manual advance with empty answer must be blocked
    comp.advanceQuestion(false);
    expect(comp.currentIndex()).toBe(0);

    // Type an answer into Q1 input
    const firstInput = host.querySelector('#answer-input') as HTMLInputElement;
    firstInput.value = 'إجابة السؤال الأول';
    firstInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(comp.hasCurrentAnswer()).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    // Advance to Q2 -> must recreate/clear DOM input completely
    comp.advanceQuestion(false);
    fixture.detectChanges();

    expect(comp.currentIndex()).toBe(1);
    expect(comp.textAnswer()).toBe('');
    const secondInput = host.querySelector('#answer-input') as HTMLInputElement;
    expect(secondInput).not.toBe(firstInput);
    expect(secondInput.value).toBe('');
    expect(saveProgressSpy).toHaveBeenCalledWith('att-1', {
      currentQuestionIndex: 1,
      answer: { questionId: 'q1', answer: 'إجابة السؤال الأول' },
      questionStarted: true
    });
  });

  it('resumes in-progress session directly at stopped question with remainingSeconds', () => {
    startExamSpy.mockReturnValue(
      of({
        success: true,
        data: makeSession({
          resumed: true,
          currentQuestionIndex: 1,
          remainingSeconds: 14,
          questionStarted: true,
          savedAnswers: [{ questionId: 'q1', answer: '12' }]
        })
      })
    );
    const fixture = TestBed.createComponent(ExamRunnerComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.showingModuleIntro()).toBe(false);
    expect(comp.currentIndex()).toBe(1);
    expect(comp.secondsLeft()).toBe(14);

    // Timer expiry auto-advances even when empty, persists final progress, and submits with restored savedAnswers
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    comp.advanceQuestion(true);
    expect(saveProgressSpy).toHaveBeenCalledWith('att-1', {
      currentQuestionIndex: 2,
      answer: { questionId: 'q2', answer: '' },
      questionStarted: false
    });
    expect(submitExamSpy).toHaveBeenCalledWith('att-1', [
      { questionId: 'q1', answer: '12' },
      { questionId: 'q2', answer: '' }
    ]);
    expect(navSpy).toHaveBeenCalledWith(['/result', 'att-1']);
  });

  it('auto-submits immediately when resumed session returns readyToSubmit', () => {
    startExamSpy.mockReturnValue(
      of({
        success: true,
        data: makeSession({
          resumed: true,
          readyToSubmit: true,
          currentQuestionIndex: 1,
          remainingSeconds: 0,
          questionStarted: true,
          savedAnswers: [
            { questionId: 'q1', answer: '12' },
            { questionId: 'q2', answer: '13' }
          ]
        })
      })
    );
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ExamRunnerComponent);
    fixture.detectChanges();

    expect(submitExamSpy).toHaveBeenCalledWith('att-1', [
      { questionId: 'q1', answer: '12' },
      { questionId: 'q2', answer: '13' }
    ]);
    expect(navSpy).toHaveBeenCalledWith(['/result', 'att-1']);
  });
});
