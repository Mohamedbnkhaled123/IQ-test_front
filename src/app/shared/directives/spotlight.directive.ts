import { DestroyRef, Directive, ElementRef, HostListener, inject } from '@angular/core';

@Directive({
  selector: '[appSpotlight]',
  host: {
    class: 'spotlight-card'
  }
})
export class SpotlightDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private holding = false;
  private clearTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.clearTimer) clearTimeout(this.clearTimer);
    });
  }

  @HostListener('pointerdown', ['$event'])
  onPointerDown(ev: PointerEvent): void {
    this.holding = true;
    this.cancelClear();
    this.applyCoordinates(ev);
    this.host.nativeElement.classList.add('is-spot-active');
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(ev: PointerEvent): void {
    if (ev.pointerType === 'mouse' || this.holding) {
      this.cancelClear();
      this.applyCoordinates(ev);
      this.host.nativeElement.classList.add('is-spot-active');
    }
  }

  @HostListener('pointerup')
  @HostListener('pointercancel')
  onPointerEnd(): void {
    this.holding = false;
    this.cancelClear();
    this.clearTimer = setTimeout(() => {
      this.host.nativeElement.classList.remove('is-spot-active');
    }, 340);
  }

  @HostListener('pointerleave', ['$event'])
  onPointerLeave(ev: PointerEvent): void {
    if (ev.pointerType === 'mouse') {
      this.holding = false;
      this.cancelClear();
      this.host.nativeElement.classList.remove('is-spot-active');
    }
  }

  private applyCoordinates(ev: PointerEvent): void {
    const el = this.host.nativeElement;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${ev.clientX - rect.left}px`);
    el.style.setProperty('--my', `${ev.clientY - rect.top}px`);
  }

  private cancelClear(): void {
    if (this.clearTimer) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
  }
}
