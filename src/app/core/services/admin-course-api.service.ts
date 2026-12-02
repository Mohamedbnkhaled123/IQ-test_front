import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import {
  AdminCourseItem,
  AdminCoursePayload,
  AdminCoursesOverview,
  AdminLectureItem,
  AdminLecturePayload,
  CourseGrantItem,
  GrantCoursePayload
} from '../models/course.model';
import { ApiResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AdminCourseApiService {
  private readonly http = inject(HttpClient);
  private readonly overviewSignal = signal<AdminCoursesOverview | null>(null);

  readonly overview = this.overviewSignal.asReadonly();

  loadOverview(): Observable<ApiResponse<AdminCoursesOverview>> {
    return this.http.get<ApiResponse<AdminCoursesOverview>>('/api/admin/courses').pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.overviewSignal.set(res.data);
        }
      })
    );
  }

  setVisibility(visible: boolean): Observable<ApiResponse<{ coursesSectionVisible: boolean }>> {
    return this.http
      .patch<ApiResponse<{ coursesSectionVisible: boolean }>>('/api/admin/courses/visibility', {
        visible
      })
      .pipe(
        tap((res) => {
          const current = this.overviewSignal();
          if (res.success && res.data && current) {
            this.overviewSignal.set({
              ...current,
              coursesSectionVisible: res.data.coursesSectionVisible
            });
          }
        })
      );
  }

  createCourse(payload: AdminCoursePayload): Observable<ApiResponse<AdminCourseItem>> {
    return this.http.post<ApiResponse<AdminCourseItem>>('/api/admin/courses', payload);
  }

  updateCourse(
    id: string,
    payload: Partial<AdminCoursePayload>
  ): Observable<ApiResponse<AdminCourseItem>> {
    return this.http.put<ApiResponse<AdminCourseItem>>(`/api/admin/courses/${id}`, payload);
  }

  deleteCourse(id: string): Observable<ApiResponse<{ deletedId: string }>> {
    return this.http.delete<ApiResponse<{ deletedId: string }>>(`/api/admin/courses/${id}`);
  }

  createLecture(
    courseId: string,
    payload: AdminLecturePayload
  ): Observable<ApiResponse<AdminLectureItem>> {
    return this.http.post<ApiResponse<AdminLectureItem>>(
      `/api/admin/courses/${courseId}/lectures`,
      payload
    );
  }

  updateLecture(
    lectureId: string,
    payload: Partial<AdminLecturePayload>
  ): Observable<ApiResponse<AdminLectureItem>> {
    return this.http.put<ApiResponse<AdminLectureItem>>(
      `/api/admin/courses/lectures/${lectureId}`,
      payload
    );
  }

  deleteLecture(lectureId: string): Observable<ApiResponse<{ deletedId: string }>> {
    return this.http.delete<ApiResponse<{ deletedId: string }>>(
      `/api/admin/courses/lectures/${lectureId}`
    );
  }

  grantCourseAccess(payload: GrantCoursePayload): Observable<ApiResponse<CourseGrantItem>> {
    return this.http.post<ApiResponse<CourseGrantItem>>('/api/admin/courses/grants', payload);
  }

  revokeGrant(grantId: string): Observable<ApiResponse<CourseGrantItem>> {
    return this.http.delete<ApiResponse<CourseGrantItem>>(`/api/admin/courses/grants/${grantId}`);
  }
}
