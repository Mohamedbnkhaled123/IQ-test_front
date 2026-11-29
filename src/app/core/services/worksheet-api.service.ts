import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { ApiResponse } from '../models/user.model';
import { WorksheetFilterParams, WorksheetItem } from '../models/worksheet.model';

@Injectable({ providedIn: 'root' })
export class WorksheetApiService {
  private readonly http = inject(HttpClient);
  private readonly itemsSignal = signal<WorksheetItem[]>([]);

  readonly worksheets = this.itemsSignal.asReadonly();

  loadWorksheets(filters: WorksheetFilterParams = {}): Observable<ApiResponse<WorksheetItem[]>> {
    let params = new HttpParams();
    if (filters.ageGroup) params = params.set('ageGroup', filters.ageGroup);
    if (filters.difficulty) params = params.set('difficulty', filters.difficulty);
    if (filters.exerciseCategory) params = params.set('exerciseCategory', filters.exerciseCategory);
    if (filters.bundleType) params = params.set('bundleType', filters.bundleType);

    return this.http.get<ApiResponse<WorksheetItem[]>>('/api/worksheets', { params }).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.itemsSignal.set(res.data);
        }
      })
    );
  }
}
