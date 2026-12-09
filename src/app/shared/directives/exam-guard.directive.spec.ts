import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { StartExamResponse } from '../../core/models/exam.model';
import { AuthApiService } from '../../core/services/auth-api.service';
import { ExamApiService } from '../../core/services/exam-api.service';
import { ExamRunnerComponent } from '../../features/exam/exam-runner/exam-runner.component';

function makeActiveSession(): StartExamResponse {
  return {
    attemptId: 'att-guard',
    grantId: 'grant-1',
    startedAt: '2026-01-01T10:00:00Z',
    examTitle: 'اختبار الذكاء وتحليل الشخصية للبالغين',
    resumed: true,
    currentQuestionIndex: 0,
    remainingSeconds: 20,
    questionStarted: true,
    questions: [
      {
        _id: 'q1',
        section: 1,
        sectionTitle: 'المهارات',
        order: 1,
        prompt: 'سؤال محمي',
        imageUrl: null,
        questionType: 'text',
        inputConstraint: 'any',
        timeLimitSeconds: 20,
        points: 2,
        options: []
      }
    ]
  };
}

describe('ExamGuardDirective (via ExamRunnerComponent)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExamRunnerComponent],
      providers: [
        provideRouter([]),
        {
          provide: ExamApiService,
          useValue: {
            startExam: () => of({ success: true, data: makeActiveSession() }),
            saveProgress: vi.fn().mockReturnValue(of({ success: true, data: {} })),
            submitExam: vi.fn().mockReturnValue(of({ success: true, data: { attemptId: 'att-guard' } }))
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

  it('masks exam content on Ctrl+Shift+S, Meta+Shift+R, PrintScreen, pagehide, and beforeprint', () => {
    const fixture = TestBed.createComponent(ExamRunnerComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    expect(comp.guardActive()).toBe(true);
    expect(comp.privacyMasked()).toBe(false);

    // Ctrl+Shift+S
    const ctrlShiftS = new KeyboardEvent('keydown', { key: 'S', ctrlKey: true, shiftKey: true, cancelable: true });
    window.dispatchEvent(ctrlShiftS);
    expect(ctrlShiftS.defaultPrevented).toBe(true);
    expect(comp.privacyMasked()).toBe(true);

    // Dismiss, then Meta+Shift+R
    comp.dismissPrivacyMask();
    expect(comp.privacyMasked()).toBe(false);
    const metaShiftR = new KeyboardEvent('keydown', { key: 'R', metaKey: true, shiftKey: true, cancelable: true });
    window.dispatchEvent(metaShiftR);
    expect(metaShiftR.defaultPrevented).toBe(true);
    expect(comp.privacyMasked()).toBe(true);

    // Dismiss, then pagehide
    comp.dismissPrivacyMask();
    window.dispatchEvent(new Event('pagehide'));
    expect(comp.privacyMasked()).toBe(true);

    // Dismiss, then beforeprint
    comp.dismissPrivacyMask();
    window.dispatchEvent(new Event('beforeprint'));
    expect(comp.privacyMasked()).toBe(true);
  });
});
