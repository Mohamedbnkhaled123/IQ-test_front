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

  it('populates form strictly from API settings without hardcoded values', () => {
    loadSettingsSpy.mockReturnValue(
      of({
        success: true,
        data: {
          examTitle: 'اختبار الذكاء وتحليل الشخصية للبالغين',
          baseExamPrice: 300,
          retakeMultiplier: 2,
          iqScaleMin: 70,
          iqScaleMax: 145,
          iqBands: { lowMax: 89, averageMax: 115 }
        }
      })
    );
    const fixture = TestBed.createComponent(SettingsPaymentsComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;
    expect(comp.settingsLoaded()).toBe(true);
    expect(comp.settingsForm.controls.baseExamPrice.value).toBe(300);
    expect(host.querySelector('form')).toBeTruthy();
  });
});
