import { StudentQuestion } from './question.model';
import { UserProfile } from './user.model';

export type GrantSource =
  | 'self_purchase'
  | 'user_purchase'
  | 'admin_complimentary'
  | 'manual_admin';

export type GrantStatus = 'available' | 'in_use' | 'consumed';

export interface ExamAnswerPayload {
  questionId: string;
  answer?: string;
  selectedOptionKey?: string;
  selectedCellIndex?: number;
  solved?: boolean;
}

export interface ExamSectionSummary {
  section: number;
  questionCount: number;
  totalSeconds: number;
}

export interface StartExamResponse {
  attemptId: string;
  grantId: string;
  startedAt: string;
  examTitle: string;
  resumed?: boolean;
  currentQuestionIndex?: number;
  remainingSeconds?: number | null;
  questionStarted?: boolean;
  readyToSubmit?: boolean;
  savedAnswers?: ExamAnswerPayload[];
  questions: StudentQuestion[];
}

export interface SaveProgressPayload {
  currentQuestionIndex: number;
  answer?: ExamAnswerPayload;
  questionStarted?: boolean;
}

export interface SaveProgressResponse {
  attemptId: string;
  currentQuestionIndex: number;
  currentQuestionStartedAt?: string | null;
}

export interface SubmitExamResponse {
  attemptId: string;
}

export interface SectionScore {
  earned: number;
  max: number;
  classification?: string;
}

export interface SectionScoresMap {
  section1: SectionScore;
  section2: SectionScore;
  section3: SectionScore;
}

export interface PersonalityTrait {
  traitName: string;
  traitValue: string;
}

export interface ResultAnswerReviewItem {
  questionId: string;
  section: number;
  sectionTitle: string;
  order: number;
  prompt: string;
  questionType: string;
  userAnswer: string;
  expectedAnswer: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
}

export interface ExamResult {
  attemptId: string;
  examineeName: string;
  attemptNumber: number;
  submittedAt: string;
  sectionScores: SectionScoresMap;
  rawScore: number;
  maxScore: number;
  iqScore: number;
  iqScaleMax?: number | null;
  iqClassification: string;
  personalityProfile: PersonalityTrait[];
  answerBreakdown?: ResultAnswerReviewItem[];
}

export interface GrantSummary {
  _id: string;
  nomineeName: string;
  nomineePhone: string;
  source: GrantSource;
  amountPaid: number;
  status: GrantStatus;
  attemptId?: string | null;
  attempt?: ExamResult | null;
  consumedAt?: string | null;
  createdAt: string;
}

export interface DashboardData {
  user: UserProfile;
  hasAvailableGrant: boolean;
  hasInProgressAttempt?: boolean;
  availableGrant: GrantSummary | null;
  nextAttemptPrice: number;
  baseExamPrice: number;
  retakePrice: number;
  myAttempts: ExamResult[];
  purchasedGrants: GrantSummary[];
}
