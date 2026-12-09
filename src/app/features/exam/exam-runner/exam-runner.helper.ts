import { ExamAnswerPayload, StartExamResponse } from '../../../core/models/exam.model';
import { StudentQuestion } from '../../../core/models/question.model';

export interface QuestionInputState {
  textAnswer: string;
  selectedOptionKey: string;
  selectedCellIndex: number | null;
  canvasSolved: boolean;
}

export interface SessionResumePlan {
  startIndex: number;
  showIntro: boolean;
  autoSubmit: boolean;
  initialSeconds?: number;
  savedAnswers: ExamAnswerPayload[];
}

export function hasAnswerForQuestion(
  question: StudentQuestion | null,
  state: QuestionInputState
): boolean {
  if (!question) return false;
  switch (question.questionType) {
    case 'mcq':
      return state.selectedOptionKey.length > 0;
    case 'memory_grid':
      return state.selectedCellIndex !== null;
    case 'canvas_connect':
      return state.canvasSolved;
    case 'memory_preview':
      return false;
    default:
      return state.textAnswer.trim().length > 0;
  }
}

export function buildAnswerPayload(
  question: StudentQuestion,
  state: QuestionInputState
): ExamAnswerPayload {
  if (question.questionType === 'mcq') {
    return {
      questionId: question._id,
      selectedOptionKey: state.selectedOptionKey || undefined
    };
  }
  if (question.questionType === 'memory_grid') {
    return {
      questionId: question._id,
      selectedCellIndex: state.selectedCellIndex ?? undefined
    };
  }
  if (question.questionType === 'canvas_connect') {
    return { questionId: question._id, solved: state.canvasSolved };
  }
  return { questionId: question._id, answer: state.textAnswer.trim() };
}

export function upsertAnswerList(
  answers: ExamAnswerPayload[],
  payload: ExamAnswerPayload
): ExamAnswerPayload[] {
  const next = [...answers];
  const idx = next.findIndex((item) => item.questionId === payload.questionId);
  if (idx >= 0) {
    next[idx] = payload;
  } else {
    next.push(payload);
  }
  return next;
}

export function buildSessionResumePlan(data: StartExamResponse): SessionResumePlan {
  const savedAnswers = Array.isArray(data.savedAnswers) ? [...data.savedAnswers] : [];
  const lastIndex = Math.max(0, data.questions.length - 1);
  if (data.resumed && data.readyToSubmit) {
    return { startIndex: lastIndex, showIntro: false, autoSubmit: true, savedAnswers };
  }
  const startIndex = data.resumed
    ? Math.max(0, Math.min(data.currentQuestionIndex ?? 0, lastIndex))
    : 0;
  if (data.resumed && data.questionStarted) {
    return {
      startIndex,
      showIntro: false,
      autoSubmit: false,
      initialSeconds: data.remainingSeconds ?? undefined,
      savedAnswers
    };
  }
  return { startIndex, showIntro: true, autoSubmit: false, savedAnswers };
}

export function computeTimerDuration(limitSeconds: number, customSeconds?: number): number {
  if (typeof customSeconds === 'number' && Number.isFinite(customSeconds)) {
    return Math.max(1, Math.min(customSeconds, limitSeconds));
  }
  return limitSeconds;
}

export function computeTimerPercent(question: StudentQuestion | null, secondsLeft: number): number {
  if (!question || question.timeLimitSeconds <= 0) return 0;
  return Math.max(0, Math.min(100, (secondsLeft / question.timeLimitSeconds) * 100));
}

export function computeModuleTotalSeconds(questions: StudentQuestion[]): number {
  return questions.reduce((sum, item) => sum + (Number(item.timeLimitSeconds) || 0), 0);
}

export class QuestionCountdown {
  private timerId: ReturnType<typeof setInterval> | null = null;

  start(durationSeconds: number, onTick: (remaining: number) => void, onExpire: () => void): void {
    this.stop();
    const deadline = Date.now() + durationSeconds * 1000;
    onTick(durationSeconds);
    this.timerId = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      onTick(remaining);
      if (remaining <= 0) {
        this.stop();
        onExpire();
      }
    }, 250);
  }

  stop(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
