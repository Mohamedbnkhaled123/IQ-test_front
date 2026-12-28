import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AdminApiService } from '../../../core/services/admin-api.service';
import { SettingsPaymentsComponent } from './settings-payments.component';

describe('SettingsPaymentsComponent', () => {
  const loadSettingsSpy = vi.fn();
  const updateSettingsSpy = vi.fn();

  beforeEach(async () => {
    loadSettingsSpy.mockReset();
    updateSettingsSpy.mockReset();

    await TestBed.configureTestingModule({
      imports: [SettingsPaymentsComponent],
      providers: [
        {
          provide: AdminApiService,
          useValue: {
            loadSettings: loadSettingsSpy,
            updateSettings: updateSettingsSpy
          }
        }
      ]
    }).compileComponents();
  });

  it('shows no hardcoded form defaults when loading settings from DB fails', () => {
    loadSettingsSpy.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: { message: 'فشل الخادم' } }))
    );
    const fixture = TestBed.createComponent(SettingsPaymentsComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;
    expect(comp.loadingSettings()).toBe(false);
    expect(comp.settingsLoaded()).toBe(false);
    expect(comp.settingsForm.controls.baseExamPrice.value).toBeNull();
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain('فشل الخادم');
  });

  it('populates form and dynamic iqLevels strictly from API settings without hardcoded values', () => {
    loadSettingsSpy.mockReturnValue(
      of({
        success: true,
        data: {
          examTitle: 'اختبار الذكاء وتحليل الشخصية للبالغين',
          baseExamPrice: 300,
          retakeMultiplier: 2,
          iqScaleMin: 0,
          iqScaleMax: 30,
          iqLevels: [
            { min: 0, max: 5, label: 'منخفض جداً' },
            { min: 6, max: 10, label: 'منخفض' },
            { min: 11, max: 17, label: 'متوسط' },
            { min: 18, max: 23, label: 'فوق المتوسط' },
            { min: 24, max: 27, label: 'عالي' },
            { min: 28, max: 30, label: 'عالي جداً' }
          ]
        }
      })
    );
    const fixture = TestBed.createComponent(SettingsPaymentsComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;
    expect(comp.settingsLoaded()).toBe(true);
    expect(comp.settingsForm.controls.baseExamPrice.value).toBe(300);
    expect(comp.settingsForm.controls.iqScaleMax.value).toBe(30);
    expect(comp.iqLevels().length).toBe(6);
    expect(host.querySelector('form')).toBeTruthy();
  });
});
