import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthApiService } from '../services/auth-api.service';

export const userAuthGuard: CanActivateFn = (_route, state) => {
  const authApi = inject(AuthApiService);
  const router = inject(Router);
  if (authApi.isUserLoggedIn()) {
    return true;
  }
  return router.createUrlTree(['/iq-test'], {
    queryParams: state.url && state.url !== '/dashboard' ? { returnUrl: state.url } : undefined
  });
};
