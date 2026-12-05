import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import {
  AdminAuthResponse,
  AdminLoginPayload,
  ApiResponse,
  AuthConfig,
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  UserProfile
} from '../models/user.model';

const USER_TOKEN_KEY = 'iq_user_token';
const USER_PROFILE_KEY = 'iq_user_profile';
const ADMIN_TOKEN_KEY = 'iq_admin_token';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly userTokenSignal = signal<string | null>(this.readValidToken(USER_TOKEN_KEY));
  private readonly adminTokenSignal = signal<string | null>(this.readValidToken(ADMIN_TOKEN_KEY));
  private readonly userSignal = signal<UserProfile | null>(this.readUserProfile());

  readonly currentUser = this.userSignal.asReadonly();
  readonly isUserLoggedIn = computed(() => this.isJwtActive(this.userTokenSignal()));
  readonly isAdminLoggedIn = computed(() => this.isJwtActive(this.adminTokenSignal()));

  getAuthConfig(): Observable<AuthConfig> {
    return this.http.get<ApiResponse<AuthConfig>>('/api/auth/config').pipe(map((res) => res.data));
  }

  register(payload: RegisterPayload): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>('/api/auth/register', payload).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.saveUserSession(res.data);
        }
      })
    );
  }

  login(payload: LoginPayload): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>('/api/auth/login', payload).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.saveUserSession(res.data);
        }
      })
    );
  }

  adminLogin(payload: AdminLoginPayload): Observable<ApiResponse<AdminAuthResponse>> {
    return this.http.post<ApiResponse<AdminAuthResponse>>('/api/auth/admin/login', payload).pipe(
      tap((res) => {
        if (res.success && res.data?.token) {
          this.saveAdminSession(res.data.token);
        }
      })
    );
  }

  autoLoginAdmin(): Observable<AdminAuthResponse> {
    return this.http.post<ApiResponse<AdminAuthResponse>>('/api/auth/admin/login', {}).pipe(
      tap((res) => {
        if (res.success && res.data?.token) {
          this.saveAdminSession(res.data.token);
        }
      }),
      map((res) => res.data)
    );
  }

  setCurrentUser(user: UserProfile): void {
    this.userSignal.set(user);
    this.writeStorage(USER_PROFILE_KEY, JSON.stringify(user));
  }

  getUserToken(): string | null {
    const token = this.userTokenSignal();
    if (token && !this.isJwtActive(token)) {
      this.logoutUser();
      return null;
    }
    return token;
  }

  getAdminToken(): string | null {
    const token = this.adminTokenSignal();
    if (token && !this.isJwtActive(token)) {
      this.logoutAdmin();
      return null;
    }
    return token;
  }

  logoutUser(): void {
    this.removeStorage(USER_TOKEN_KEY);
    this.removeStorage(USER_PROFILE_KEY);
    this.userTokenSignal.set(null);
    this.userSignal.set(null);
  }

  logoutAdmin(): void {
    this.removeStorage(ADMIN_TOKEN_KEY);
    this.adminTokenSignal.set(null);
  }

  private saveAdminSession(token: string): void {
    this.writeStorage(ADMIN_TOKEN_KEY, token);
    this.adminTokenSignal.set(token);
  }

  private saveUserSession(auth: AuthResponse): void {
    this.writeStorage(USER_TOKEN_KEY, auth.token);
    this.writeStorage(USER_PROFILE_KEY, JSON.stringify(auth.user));
    this.userTokenSignal.set(auth.token);
    this.userSignal.set(auth.user);
  }

  private readValidToken(key: string): string | null {
    const token = this.readStorage(key);
    if (!token) return null;
    if (!this.isJwtActive(token)) {
      this.removeStorage(key);
      if (key === USER_TOKEN_KEY) {
        this.removeStorage(USER_PROFILE_KEY);
      }
      return null;
    }
    return token;
  }

  private isJwtActive(token: string | null): boolean {
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64)) as { exp?: number };
      if (typeof payload.exp === 'number') {
        return payload.exp * 1000 > Date.now() + 5000;
      }
      return true;
    } catch {
      return false;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota/privacy restrictions.
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage privacy restrictions.
    }
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private readUserProfile(): UserProfile | null {
    const raw = this.readStorage(USER_PROFILE_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }
}
