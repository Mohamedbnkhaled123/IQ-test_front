import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthApiService } from '../services/auth-api.service';
import { CourseApiService } from '../services/course-api.service';
import { DashboardApiService } from '../services/dashboard-api.service';
import { ExamApiService } from '../services/exam-api.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authApi = inject(AuthApiService);
  const dashboardApi = inject(DashboardApiService);
  const examApi = inject(ExamApiService);
  const courseApi = inject(CourseApiService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        if (req.url.startsWith('/api/admin')) {
          authApi.logoutAdmin();
          void router.navigate(['/admin/login']);
        } else if (!req.url.startsWith('/api/auth')) {
          authApi.logoutUser();
          dashboardApi.clearCache();
          examApi.clearSession();
          courseApi.clearCoursesCache();
          const currentUrl = router.url;
          const returnUrl =
            currentUrl && currentUrl !== '/' && !currentUrl.startsWith('/iq-test')
              ? currentUrl
              : undefined;
          void router.navigate(['/iq-test'], {
            queryParams: returnUrl ? { returnUrl } : undefined
          });
        }
      }
      return throwError(() => err);
    })
  );
};
