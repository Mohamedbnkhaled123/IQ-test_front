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
                    section1: { earned: 16, max: 20 },
                    section2: { earned: 18, max: 20 },
                    section3: { earned: 18, max: 21 }
                  },
                  rawScore: 52,
                  maxScore: 61,
                  iqScore: 134,
                  iqClassification: 'ذكاء عالي',
                  personalityProfile: [
                    { traitName: 'المسئولية', traitValue: 'عالية' },
                    { traitName: 'الذكاء', traitValue: 'اجتماعي' }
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
    expect(host.textContent).toContain('2 صفات');
  });
});
