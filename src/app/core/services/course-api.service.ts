import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import {
  CourseDetailResponse,
  CoursePurchaseResponse,
  CourseSummary,
  CoursesPublicConfig,
  LecturePlaybackPayload
} from '../models/course.model';
import { ApiResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class CourseApiService {
  private readonly http = inject(HttpClient);
  private readonly visibleSignal = signal<boolean>(false);
  private readonly configLoadedSignal = signal<boolean>(false);
  private readonly coursesSignal = signal<CourseSummary[]>([]);

  readonly sectionVisible = this.visibleSignal.asReadonly();
  readonly configLoaded = this.configLoadedSignal.asReadonly();
  readonly courses = this.coursesSignal.asReadonly();

  private inFlightConfig$: Observable<boolean> | null = null;

  loadConfig(force = false): Observable<boolean> {
    if (this.configLoadedSignal() && !force) {
      return of(this.visibleSignal());
    }
    if (this.inFlightConfig$ && !force) {
      return this.inFlightConfig$;
    }
    const req$ = this.http.get<ApiResponse<CoursesPublicConfig>>('/api/courses/config').pipe(
      map((res) => Boolean(res.success && res.data?.visible)),
      tap((visible) => {
        this.visibleSignal.set(visible);
        this.configLoadedSignal.set(true);
      }),
      catchError(() => {
        this.visibleSignal.set(false);
        return of(false);
      }),
      finalize(() => {
        if (this.inFlightConfig$ === req$) {
          this.inFlightConfig$ = null;
        }
      }),
      shareReplay(1)
    );
    this.inFlightConfig$ = req$;
    return req$;
  }

  setSectionVisibleLocal(visible: boolean): void {
    this.visibleSignal.set(Boolean(visible));
    this.configLoadedSignal.set(true);
    if (!visible) {
      this.coursesSignal.set([]);
    }
  }

  clearCoursesCache(): void {
    this.coursesSignal.set([]);
  }

  loadCourses(): Observable<ApiResponse<CourseSummary[]>> {
    return this.http.get<ApiResponse<CourseSummary[]>>('/api/courses').pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.coursesSignal.set(res.data);
        }
      })
    );
  }

  loadCourseBySlug(slug: string): Observable<ApiResponse<CourseDetailResponse>> {
    return this.http.get<ApiResponse<CourseDetailResponse>>(
      `/api/courses/${encodeURIComponent(slug)}`
    );
  }

  requestLecturePlayback(
    courseId: string,
    lectureId: string
  ): Observable<ApiResponse<LecturePlaybackPayload>> {
    return this.http.post<ApiResponse<LecturePlaybackPayload>>(
      `/api/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}/playback`,
      {}
    );
  }

  purchaseCourse(
    courseId: string,
    receiptFile: File
  ): Observable<ApiResponse<CoursePurchaseResponse>> {
    const formData = new FormData();
    formData.append('receipt', receiptFile);
    return this.http.post<ApiResponse<CoursePurchaseResponse>>(
      `/api/courses/${encodeURIComponent(courseId)}/purchase`,
      formData
    );
  }
}
