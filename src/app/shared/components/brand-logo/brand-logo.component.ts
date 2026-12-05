import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextLogoId = 0;

@Component({
  selector: 'app-brand-logo',
  templateUrl: './brand-logo.component.html',
  styleUrl: './brand-logo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BrandLogoComponent {
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  private readonly uid = ++nextLogoId;

  readonly platinumGradId = `platinumGrad-${this.uid}`;
  readonly cyanGlowGradId = `cyanGlowGrad-${this.uid}`;
}
