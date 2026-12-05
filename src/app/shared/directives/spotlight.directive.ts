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
  private rafId: number | null = null;
  private pendingX = 0;
  private pendingY = 0;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelClear();
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    });
  }

  @HostListener('pointerdown', ['$event'])
  onPointerDown(ev: PointerEvent): void {
    this.holding = true;
    this.cancelClear();
    this.scheduleCoordinates(ev);
    this.host.nativeElement.classList.add('is-spot-active');
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(ev: PointerEvent): void {
    if (ev.pointerType === 'mouse' || this.holding) {
      this.cancelClear();
      this.scheduleCoordinates(ev);
      this.host.nativeElement.classList.add('is-spot-active');
    }
  }

  @HostListener('pointerup', ['$event'])
  @HostListener('pointercancel', ['$event'])
  onPointerEnd(ev: PointerEvent): void {
    this.holding = false;
    if (ev.pointerType === 'mouse') {
      return;
    }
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

  private scheduleCoordinates(ev: PointerEvent): void {
    this.pendingX = ev.clientX;
    this.pendingY = ev.clientY;
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      const el = this.host.nativeElement;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${this.pendingX - rect.left}px`);
      el.style.setProperty('--my', `${this.pendingY - rect.top}px`);
    });
  }

  private cancelClear(): void {
    if (this.clearTimer) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
  }
}
