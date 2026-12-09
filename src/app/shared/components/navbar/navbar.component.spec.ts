import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { vi } from 'vitest';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import { DashboardApiService } from '../../../core/services/dashboard-api.service';
import { ExamApiService } from '../../../core/services/exam-api.service';
import { ThemeService } from '../../../core/services/theme.service';
import { NavbarComponent } from './navbar.component';

describe('NavbarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthApiService,
          useValue: {
            currentUser: signal(null),
            isUserLoggedIn: signal(false),
            isAdminLoggedIn: signal(false),
            logoutUser: vi.fn(),
            logoutAdmin: vi.fn()
          }
        },
        {
          provide: CourseApiService,
          useValue: {
            sectionVisible: signal(false),
            loadConfig: () => of(false),
            clearCoursesCache: vi.fn()
          }
        },
        { provide: DashboardApiService, useValue: { clearCache: vi.fn() } },
        { provide: ExamApiService, useValue: { clearSession: vi.fn() } },
        { provide: ThemeService, useValue: { isDark: signal(false), toggleTheme: vi.fn() } }
      ]
    }).compileComponents();
  });

  it('hides navbar on downward scroll past 80px and shows it again on upward scroll', () => {
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    const scrollSpy = vi.spyOn(window, 'scrollY', 'get');
    scrollSpy.mockReturnValue(0);

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    const header = (fixture.nativeElement as HTMLElement).querySelector('header.navbar') as HTMLElement;

    expect(comp.isHidden()).toBe(false);
    expect(header.classList.contains('navbar--hidden')).toBe(false);

    // Scroll down past 80px
    scrollSpy.mockReturnValue(150);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(comp.isHidden()).toBe(true);
    expect(header.classList.contains('navbar--hidden')).toBe(true);

    // Scroll up by > 12px
    scrollSpy.mockReturnValue(110);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(comp.isHidden()).toBe(false);
    expect(header.classList.contains('navbar--hidden')).toBe(false);

    // Scroll deep down, then simulate route navigation resetting scroll to 0
    scrollSpy.mockReturnValue(400);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(comp.isHidden()).toBe(true);

    const router = TestBed.inject(Router);
    scrollSpy.mockReturnValue(0);
    (router.events as unknown as Subject<NavigationEnd>).next(new NavigationEnd(1, '/worksheets', '/worksheets'));
    fixture.detectChanges();
    expect(comp.isHidden()).toBe(false);

    // Downward scroll past 80px on new page must immediately hide (lastScrollY was reset)
    scrollSpy.mockReturnValue(120);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(comp.isHidden()).toBe(true);

    rafSpy.mockRestore();
    scrollSpy.mockRestore();
  });
});
