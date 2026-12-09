import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { DashboardData } from '../../../core/models/exam.model';
import { PaymentInfo } from '../../../core/models/payment.model';
import { DashboardApiService } from '../../../core/services/dashboard-api.service';
import { PaymentApiService } from '../../../core/services/payment-api.service';
import { PaymentPageComponent } from './payment-page.component';

describe('PaymentPageComponent', () => {
  const paymentInfoSig = signal<PaymentInfo | null>(null);
  const dashboardSig = signal<DashboardData | null>(null);
  const loadPaymentInfoSpy = vi.fn();
  const loadDashboardSpy = vi.fn();

  beforeEach(async () => {
    paymentInfoSig.set(null);
    dashboardSig.set(null);
    loadPaymentInfoSpy.mockReset();
    loadDashboardSpy.mockReset();

    await TestBed.configureTestingModule({
      imports: [PaymentPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: PaymentApiService,
          useValue: {
            paymentInfo: paymentInfoSig.asReadonly(),
            loadPaymentInfo: loadPaymentInfoSpy,
            verifySelfPayment: vi.fn()
          }
        },
        {
          provide: DashboardApiService,
          useValue: {
            dashboard: dashboardSig.asReadonly(),
            loadDashboard: loadDashboardSpy
          }
        }
      ]
    }).compileComponents();
  });

  it('displays placeholder and disables submit with zero hardcoded price fallback on API failure', () => {
    loadPaymentInfoSpy.mockReturnValue(throwError(() => ({ status: 500, error: { message: 'تعذر التحميل' } })));
    const fixture = TestBed.createComponent(PaymentPageComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;
    expect(comp.requiredAmount()).toBeNull();
    const submitBtn = host.querySelector('.pay-actions button.btn-primary') as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);
    expect(host.querySelector('.amount-box strong')?.textContent?.trim()).toBe('—');
  });

  it('renders dynamic price directly from API paymentInfo', () => {
    loadPaymentInfoSpy.mockImplementation(() => {
      paymentInfoSig.set({
        instapayPhone: '01000000000',
        instapayHandle: 'handle@instapay',
        whatsappNumber: '201000000000',
        baseExamPrice: 300,
        retakeMultiplier: 2,
        retakePrice: 600
      });
      return of({ success: true, data: paymentInfoSig() });
    });
    loadDashboardSpy.mockReturnValue(of({ success: true, data: null }));

    const fixture = TestBed.createComponent(PaymentPageComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;
    expect(comp.requiredAmount()).toBe(300);
    expect(host.querySelector('.amount-box strong')?.textContent?.trim()).toBe('300 ج.م');
  });
});
