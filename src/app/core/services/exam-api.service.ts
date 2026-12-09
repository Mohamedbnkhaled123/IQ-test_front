import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';
import {
  ExamAnswerPayload,
  ExamResult,
  ExamSectionSummary,
  SaveProgressPayload,
  SaveProgressResponse,
  StartExamResponse,
  SubmitExamResponse
} from '../models/exam.model';
import { ApiResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class ExamApiService {
  private readonly http = inject(HttpClient);
  private readonly activeSessionSignal = signal<StartExamResponse | null>(null);
  private readonly sectionSummariesSignal = signal<Record<number, ExamSectionSummary>>({});

  readonly activeSession = this.activeSessionSignal.asReadonly();
  readonly sectionSummaries = this.sectionSummariesSignal.asReadonly();

  loadPublicSummary(): Observable<Record<number, ExamSectionSummary>> {
    return this.http.get<ApiResponse<ExamSectionSummary[]>>('/api/exam/summary').pipe(
      map((res) => {
        const mapped: Record<number, ExamSectionSummary> = {};
        for (const item of res.data ?? []) {
          mapped[item.section] = item;
        }
        return mapped;
      }),
      tap((mapped) => this.sectionSummariesSignal.set(mapped)),
      catchError(() => of(this.sectionSummariesSignal()))
    );
  }

  startExam(): Observable<ApiResponse<StartExamResponse>> {
    return this.http.post<ApiResponse<StartExamResponse>>('/api/exam/start', {}).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.activeSessionSignal.set(res.data);
        }
      })
    );
  }

  saveProgress(
    attemptId: string,
    payload: SaveProgressPayload
  ): Observable<ApiResponse<SaveProgressResponse>> {
    return this.http.patch<ApiResponse<SaveProgressResponse>>(
      `/api/exam/${attemptId}/progress`,
      payload
    );
  }

  submitExam(
    attemptId: string,
    answers: ExamAnswerPayload[]
  ): Observable<ApiResponse<SubmitExamResponse>> {
    return this.http
      .post<ApiResponse<SubmitExamResponse>>(`/api/exam/${attemptId}/submit`, { answers })
      .pipe(
        tap(() => {
          this.activeSessionSignal.set(null);
        })
      );
  }

  getResult(attemptId: string): Observable<ApiResponse<ExamResult>> {
    return this.http.get<ApiResponse<ExamResult>>(`/api/exam/${attemptId}/result`);
  }

  clearSession(): void {
    this.activeSessionSignal.set(null);
  }
}
