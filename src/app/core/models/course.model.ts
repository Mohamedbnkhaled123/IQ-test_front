import { PaymentRecord } from './payment.model';

export interface CoursesPublicConfig {
  visible: boolean;
}

export interface CourseSummary {
  _id: string;
  slug: string;
  title: string;
  description: string;
  coverImageUrl: string;
  price: number;
  order: number;
  lectureCount: number;
  freeLectureCount: number;
  isEnrolled: boolean;
}

export interface LectureSummary {
  _id: string;
  courseId: string;
  title: string;
  description: string;
  durationLabel: string;
  order: number;
  isFree: boolean;
  canWatch: boolean;
}

export interface CourseDetailResponse {
  course: CourseSummary;
  lectures: LectureSummary[];
}

export interface WatermarkIdentity {
  name: string;
  phone: string;
}

export interface LecturePlaybackPayload {
  lectureId: string;
  courseId: string;
  title: string;
  videoProvider: 'youtube';
  youtubeVideoId: string;
  isFree: boolean;
  watermark: WatermarkIdentity | null;
}

export interface CourseGrantItem {
  _id: string;
  courseId: string;
  courseTitle?: string;
  userId?: string | null;
  nomineeName: string;
  nomineePhone: string;
  normalizedPhone: string;
  paymentId?: string | null;
  amountPaid: number;
  source: 'purchase' | 'manual_admin';
  status: 'available' | 'revoked';
  createdAt?: string;
}

export interface CoursePurchaseResponse {
  payment: PaymentRecord;
  grant: CourseGrantItem;
}

export interface AdminLectureItem {
  _id: string;
  courseId: string;
  title: string;
  description: string;
  videoProvider: 'youtube';
  youtubeVideoId: string;
  youtubeUrl: string;
  durationLabel: string;
  order: number;
  isFree: boolean;
  isActive: boolean;
}

export interface AdminCourseItem {
  _id: string;
  slug: string;
  title: string;
  description: string;
  coverImageUrl: string;
  price: number;
  order: number;
  isActive: boolean;
  lectures: AdminLectureItem[];
}

export interface AdminCoursesOverview {
  coursesSectionVisible: boolean;
  courses: AdminCourseItem[];
  grants: CourseGrantItem[];
}

export interface AdminCoursePayload {
  slug?: string;
  title: string;
  description: string;
  coverImageUrl: string;
  price: number;
  order: number;
  isActive: boolean;
}

export interface AdminLecturePayload {
  title: string;
  description: string;
  youtubeUrl: string;
  durationLabel: string;
  order: number;
  isFree: boolean;
  isActive: boolean;
}

export interface GrantCoursePayload {
  courseId: string;
  nomineeName: string;
  nomineePhone: string;
  amountPaid: number;
}
