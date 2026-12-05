import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthApiService } from '../services/auth-api.service';

export const adminAuthGuard: CanActivateFn = () => {
  const authApi = inject(AuthApiService);
  const router = inject(Router);
  if (authApi.isAdminLoggedIn()) {
    return true;
  }
  return router.createUrlTree(['/admin/login']);
};
