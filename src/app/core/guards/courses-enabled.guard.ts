import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { CourseApiService } from '../services/course-api.service';

export const coursesEnabledGuard: CanActivateFn = () => {
  const courseApi = inject(CourseApiService);
  const router = inject(Router);

  return courseApi
    .loadConfig(true)
    .pipe(map((visible) => (visible ? true : router.createUrlTree(['/']))));
};
