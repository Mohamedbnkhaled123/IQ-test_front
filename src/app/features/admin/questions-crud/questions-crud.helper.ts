import {
  AdminQuestion,
  QuestionOption,
  QuestionType,
  TraitImpact,
  TraitPriority
} from '../../../core/models/question.model';

export interface AnswerSummaryBadge {
  text: string;
  tone: 'ok' | 'warn' | 'muted';
}

export function cloneOptions(options: QuestionOption[]): QuestionOption[] {
  return (options || []).map((opt) => ({
    ...opt,
    traitImpacts: (opt.traitImpacts || []).map((t) => ({ ...t }))
  }));
}

export function collectKnownTraitNames(questions: AdminQuestion[]): string[] {
  const seen = new Set<string>();
  for (const q of questions || []) {
    if (q.section !== 4) continue;
    for (const opt of q.options || []) {
      for (const impact of opt.traitImpacts || []) {
        const name = impact.traitName?.trim();
        if (name) seen.add(name);
      }
    }
  }
  return Array.from(seen);
}

export function addOptionTraitImpact(options: QuestionOption[], optionIndex: number): QuestionOption[] {
  return options.map((opt, idx) => {
    if (idx !== optionIndex) return opt;
    const nextImpacts: TraitImpact[] = [
      ...(opt.traitImpacts || []),
      { traitName: '', traitValue: '', priority: 'primary' }
    ];
    return { ...opt, traitImpacts: nextImpacts };
  });
}

export function updateOptionTraitImpact(
  options: QuestionOption[],
  optionIndex: number,
  impactIndex: number,
  field: 'traitName' | 'traitValue' | 'priority',
  value: string
): QuestionOption[] {
  return options.map((opt, idx) => {
    if (idx !== optionIndex) return opt;
    const nextImpacts = (opt.traitImpacts || []).map((impact, tIdx) => {
      if (tIdx !== impactIndex) return impact;
      if (field === 'priority') {
        return { ...impact, priority: (value === 'fallback' ? 'fallback' : 'primary') as TraitPriority };
      }
      return { ...impact, [field]: value };
    });
    return { ...opt, traitImpacts: nextImpacts };
  });
}

export function removeOptionTraitImpact(
  options: QuestionOption[],
  optionIndex: number,
  impactIndex: number
): QuestionOption[] {
  return options.map((opt, idx) => {
    if (idx !== optionIndex) return opt;
    return {
      ...opt,
      traitImpacts: (opt.traitImpacts || []).filter((_, tIdx) => tIdx !== impactIndex)
    };
  });
}

export function sanitizeOptionsForPayload(options: QuestionOption[]): QuestionOption[] {
  return options
    .filter((o) => o.key.trim() && o.label.trim())
    .map((o) => ({
      ...o,
      key: o.key.trim(),
      label: o.label.trim(),
      traitImpacts: (o.traitImpacts || [])
        .map((t) => ({
          traitName: t.traitName.trim(),
          traitValue: t.traitValue.trim(),
          priority: t.priority === 'fallback' ? ('fallback' as TraitPriority) : ('primary' as TraitPriority)
        }))
        .filter((t) => t.traitName.length > 0 && t.traitValue.length > 0)
    }));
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
      const traits = new Set<string>();
      for (const opt of q.options || []) {
        for (const t of opt.traitImpacts || []) {
          if (t.traitName?.trim()) traits.add(t.traitName.trim());
        }
      }
      return traits.size > 0
        ? { text: Array.from(traits).join(' · '), tone: 'muted' }
        : { text: 'غير مربوط بصفة', tone: 'warn' };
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
