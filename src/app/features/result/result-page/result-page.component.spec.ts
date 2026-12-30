import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ExamApiService } from '../../../core/services/exam-api.service';
import { ResultPageComponent } from './result-page.component';

describe('ResultPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResultPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ attemptId: 'att-1' })) }
        },
        {
          provide: ExamApiService,
          useValue: {
            getResult: () =>
              of({
                success: true,
                data: {
                  attemptId: 'att-1',
                  examineeName: 'أحمد علي',
                  attemptNumber: 1,
                  submittedAt: '2026-01-01T12:00:00Z',
                  sectionScores: {
                    section1: { earned: 20, max: 30, classification: 'فوق المتوسط' },
                    section2: { earned: 30, max: 30, classification: 'عالي جداً' },
                    section3: { earned: 10, max: 30, classification: 'منخفض' }
                  },
                  rawScore: 60,
                  maxScore: 90,
                  iqScore: 67,
                  iqScaleMax: 100,
                  iqClassification: 'متوسط',
                  personalityProfile: [
                    { traitName: 'المسئولية', traitValue: 'عالية' },
                    { traitName: 'الذكاء', traitValue: 'اجتماعي' }
                  ],
                  answerBreakdown: [
                    {
                      questionId: 'q1',
                      section: 1,
                      sectionTitle: 'المهارات',
                      order: 1,
                      prompt: 'ما هو العدد التالي؟',
                      questionType: 'text',
                      userAnswer: '12',
                      expectedAnswer: '12',
                      isCorrect: true,
                      earnedPoints: 2,
                      maxPoints: 2
                    },
                    {
                      questionId: 'q2',
                      section: 3,
                      sectionTitle: 'الحسابات الذهنية',
                      order: 1,
                      prompt: 'ما هو ناتج العملية؟',
                      questionType: 'text',
                      userAnswer: '32',
                      expectedAnswer: '24',
                      isCorrect: false,
                      earnedPoints: 0,
                      maxPoints: 3
                    }
                  ]
                }
              })
          }
        }
      ]
    }).compileComponents();
  });

  it('renders the brand emblem header for display and PDF print', () => {
    const fixture = TestBed.createComponent(ResultPageComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.result-brand-header app-brand-logo')).toBeTruthy();
    expect(host.textContent).toContain('تقرير نتيجة اختبار الذكاء وتحليل الشخصية');
    expect(host.textContent).toContain('أحمد علي');
    expect(host.textContent).toContain('67%');
    expect(host.textContent).toContain('متوسط');
    expect(host.textContent).toContain('فوق المتوسط');
    expect(host.textContent).toContain('عالي جداً');
    expect(host.textContent).toContain('منخفض');
    expect(host.textContent).toContain('2 صفات');
  });

  it('renders temporary detailed correct/wrong breakdown and filters properly', () => {
    const fixture = TestBed.createComponent(ResultPageComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.correctCount()).toBe(1);
    expect(comp.wrongCount()).toBe(1);
    expect(comp.filteredBreakdown().length).toBe(2);

    comp.setReviewFilter('wrong');
    fixture.detectChanges();
    expect(comp.filteredBreakdown().length).toBe(1);
    expect(comp.filteredBreakdown()[0].userAnswer).toBe('32');

    comp.setReviewFilter('correct');
    fixture.detectChanges();
    expect(comp.filteredBreakdown().length).toBe(1);
    expect(comp.filteredBreakdown()[0].userAnswer).toBe('12');
  });
});
