import { AdminQuestion, QuestionOption } from '../../../core/models/question.model';
import {
  addOptionTraitImpact,
  collectKnownTraitNames,
  formatAdminAnswerSummary,
  hasMissingCorrectOption,
  removeOptionTraitImpact,
  sanitizeOptionsForPayload,
  selectCorrectMcqOption,
  updateOptionTraitImpact
} from './questions-crud.helper';

function makeQuestion(overrides: Partial<AdminQuestion>): AdminQuestion {
  return {
    _id: 'q1',
    section: 2,
    sectionTitle: 'الذكاء التخيلي',
    order: 1,
    prompt: 'سؤال تجريبي',
    imageUrl: null,
    questionType: 'mcq',
    inputConstraint: 'any',
    timeLimitSeconds: 30,
    points: 2,
    options: [],
    acceptedAnswers: [],
    isActive: true,
    adminNote: '',
    ...overrides
  };
}

describe('questions-crud.helper', () => {
  it('marks only the selected MCQ option as correct', () => {
    const opts: QuestionOption[] = [
      { key: 'a', label: 'أول', isCorrect: true },
      { key: 'b', label: 'ثاني', isCorrect: false },
      { key: 'c', label: 'ثالث', isCorrect: false }
    ];
    const updated = selectCorrectMcqOption(opts, 1);
    expect(updated.map((o) => o.isCorrect)).toEqual([false, true, false]);
  });

  it('flags missing correct option for IQ MCQ (sections 1-3) but not personality (section 4)', () => {
    const unchecked: QuestionOption[] = [
      { key: 'a', label: 'خيار 1', isCorrect: false },
      { key: 'b', label: 'خيار 2', isCorrect: false }
    ];
    expect(hasMissingCorrectOption(2, 'mcq', unchecked)).toBe(true);
    expect(hasMissingCorrectOption(4, 'mcq', unchecked)).toBe(false);
    expect(hasMissingCorrectOption(2, 'mcq', selectCorrectMcqOption(unchecked, 0))).toBe(false);
  });

  it('formats admin answer summary for MCQ, personality, text, and memory_grid', () => {
    const iqMcq = makeQuestion({
      section: 3,
      questionType: 'mcq',
      options: [
        { key: 'a', label: '10', isCorrect: false },
        { key: 'c', label: '20', isCorrect: true }
      ]
    });
    expect(formatAdminAnswerSummary(iqMcq)).toEqual({ text: '20', tone: 'ok' });

    const missingMcq = makeQuestion({
      section: 2,
      questionType: 'mcq',
      options: [{ key: 'a', label: 'خيار', isCorrect: false }]
    });
    expect(formatAdminAnswerSummary(missingMcq).tone).toBe('warn');

    const personalityMcq = makeQuestion({
      section: 4,
      questionType: 'mcq',
      options: [
        {
          key: 'a',
          label: 'نعم',
          isCorrect: false,
          traitImpacts: [{ traitName: 'التعبير اللفظي', traitValue: 'مرن', priority: 'primary' }]
        }
      ]
    });
    expect(formatAdminAnswerSummary(personalityMcq)).toEqual({ text: 'التعبير اللفظي', tone: 'muted' });

    const gridQ = makeQuestion({
      section: 1,
      questionType: 'memory_grid',
      gridConfig: { rows: 2, cols: 3, correctCellIndex: 1 }
    });
    expect(formatAdminAnswerSummary(gridQ)).toEqual({ text: 'المربع رقم 2', tone: 'ok' });
  });

  it('adds, updates, removes, collects, and sanitizes personality trait impacts', () => {
    let opts: QuestionOption[] = [{ key: 'a', label: 'نعم', isCorrect: false, traitImpacts: [] }];
    opts = addOptionTraitImpact(opts, 0);
    opts = updateOptionTraitImpact(opts, 0, 0, 'traitName', ' التعبير اللفظي ');
    opts = updateOptionTraitImpact(opts, 0, 0, 'traitValue', ' مرن ');
    opts = updateOptionTraitImpact(opts, 0, 0, 'priority', 'fallback');
    opts = addOptionTraitImpact(opts, 0);

    const sanitized = sanitizeOptionsForPayload(opts);
    expect(sanitized[0].traitImpacts).toEqual([
      { traitName: 'التعبير اللفظي', traitValue: 'مرن', priority: 'fallback' }
    ]);

    const traits = collectKnownTraitNames([makeQuestion({ section: 4, options: sanitized })]);
    expect(traits).toEqual(['التعبير اللفظي']);

    const removed = removeOptionTraitImpact(sanitized, 0, 0);
    expect(removed[0].traitImpacts).toEqual([]);
  });
});
