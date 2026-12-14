import { AdminQuestion, QuestionOption, QuestionType } from '../../../core/models/question.model';

export interface AnswerSummaryBadge {
  text: string;
  tone: 'ok' | 'warn' | 'muted';
}

export function selectCorrectMcqOption(
  options: QuestionOption[],
  selectedIndex: number
): QuestionOption[] {
  return options.map((opt, idx) => ({
    ...opt,
    isCorrect: idx === selectedIndex
  }));
}

export function hasMissingCorrectOption(
  section: number,
  questionType: QuestionType,
  options: QuestionOption[]
): boolean {
  if (questionType !== 'mcq' || section === 4) return false;
  const validOptions = options.filter((o) => o.key.trim() && o.label.trim());
  if (validOptions.length === 0) return true;
  return !validOptions.some((o) => Boolean(o.isCorrect));
}

export function formatAdminAnswerSummary(q: AdminQuestion): AnswerSummaryBadge {
  if (q.questionType === 'memory_preview') {
    return { text: 'شاشة عرض فقط (بدون درجة)', tone: 'muted' };
  }
  if (q.questionType === 'canvas_connect') {
    return { text: 'توصيل جميع الألوان بدون تقاطع', tone: 'ok' };
  }
  if (q.questionType === 'memory_grid') {
    const idx = q.gridConfig?.correctCellIndex;
    return idx === null || idx === undefined
      ? { text: 'لم يُحدد المربع الصحيح', tone: 'warn' }
      : { text: `المربع رقم ${Number(idx) + 1}`, tone: 'ok' };
  }
  if (q.questionType === 'mcq') {
    if (q.section === 4) {
      return { text: 'تحليل شخصية (حسب الخيار)', tone: 'muted' };
    }
    const correct = (q.options || []).filter((o) => Boolean(o.isCorrect));
    if (correct.length === 0) {
      return { text: 'غير محددة', tone: 'warn' };
    }
    return {
      text: correct.map((o) => o.label || o.key).join(' / '),
      tone: 'ok'
    };
  }
  const accepted = (q.acceptedAnswers || []).filter((a) => a.trim().length > 0);
  if (accepted.length === 0) {
    return { text: 'لا توجد إجابات مقبولة', tone: 'warn' };
  }
  const preview = accepted.slice(0, 2).join(' / ');
  const extra = accepted.length > 2 ? ` (+${accepted.length - 2})` : '';
  return { text: `${preview}${extra}`, tone: 'ok' };
}
