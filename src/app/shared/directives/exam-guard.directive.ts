import {
  DestroyRef,
  Directive,
  DOCUMENT,
  OnInit,
  inject,
  input,
  output
} from '@angular/core';

@Directive({
  selector: '[appExamGuard]'
})
export class ExamGuardDirective implements OnInit {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly guardEnabled = input<boolean>(true, { alias: 'appExamGuard' });
  readonly maskChange = output<boolean>();
  readonly violation = output<string>();

  private releaseTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    const win = this.doc.defaultView;
    if (!win) return;

    const onBlockClipboard = (e: Event): void => this.handleBlockClipboard(e);
    const onContextMenu = (e: MouseEvent): void => this.handlePreventIfActive(e, true);
    const onDragStart = (e: DragEvent): void => this.handlePreventIfActive(e, false);
    const onSelectStart = (e: Event): void => this.handleSelectStart(e);
    const onKeyDown = (e: KeyboardEvent): void => this.handleKeyDown(e);
    const onKeyUp = (e: KeyboardEvent): void => this.handleKeyUp(e);
    const onVisibilityChange = (): void => this.handleVisibilityChange();
    const onWindowBlur = (): void => this.handleWindowBlur(win);
    const onWindowFocus = (): void => this.handleWindowFocus();
    const onHideImmediate = (): void => this.handleHideImmediate();

    this.doc.addEventListener('copy', onBlockClipboard, true);
    this.doc.addEventListener('cut', onBlockClipboard, true);
    this.doc.addEventListener('contextmenu', onContextMenu, true);
    this.doc.addEventListener('dragstart', onDragStart, true);
    this.doc.addEventListener('selectstart', onSelectStart, true);
    this.doc.addEventListener('visibilitychange', onVisibilityChange);
    win.addEventListener('keydown', onKeyDown, true);
    win.addEventListener('keyup', onKeyUp, true);
    win.addEventListener('blur', onWindowBlur);
    win.addEventListener('focus', onWindowFocus);
    win.addEventListener('pagehide', onHideImmediate);
    win.addEventListener('beforeprint', onHideImmediate);

    this.destroyRef.onDestroy(() => {
      this.clearReleaseTimer();
      this.doc.removeEventListener('copy', onBlockClipboard, true);
      this.doc.removeEventListener('cut', onBlockClipboard, true);
      this.doc.removeEventListener('contextmenu', onContextMenu, true);
      this.doc.removeEventListener('dragstart', onDragStart, true);
      this.doc.removeEventListener('selectstart', onSelectStart, true);
      this.doc.removeEventListener('visibilitychange', onVisibilityChange);
      win.removeEventListener('keydown', onKeyDown, true);
      win.removeEventListener('keyup', onKeyUp, true);
      win.removeEventListener('blur', onWindowBlur);
      win.removeEventListener('focus', onWindowFocus);
      win.removeEventListener('pagehide', onHideImmediate);
      win.removeEventListener('beforeprint', onHideImmediate);
    });
  }

  private handleBlockClipboard(e: Event): void {
    if (!this.guardEnabled()) return;
    e.preventDefault();
    e.stopPropagation();
    this.violation.emit('نسخ أو قص محتوى الأسئلة غير مسموح أثناء الاختبار.');
  }

  private handlePreventIfActive(e: Event, stopProp: boolean): void {
    if (!this.guardEnabled()) return;
    e.preventDefault();
    if (stopProp) e.stopPropagation();
  }

  private handleSelectStart(e: Event): void {
    if (!this.guardEnabled()) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    e.preventDefault();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.guardEnabled()) return;
    const key = e.key.toLowerCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;
    if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
      e.preventDefault();
      this.triggerScreenshotCurtain('تم رصد محاولة التقاط الشاشة. تصوير الأسئلة غير مسموح.');
      return;
    }
    if (
      (e.metaKey && e.shiftKey && ['s', 'r', '3', '4', '5'].includes(key)) ||
      (e.ctrlKey && e.shiftKey && ['s', 'r'].includes(key))
    ) {
      e.preventDefault();
      this.triggerScreenshotCurtain('التقاط لقطة شاشة أو تسجيلها غير مسموح أثناء جلسة الاختبار.');
      return;
    }
    if (e.key === 'F12' || (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key))) {
      e.preventDefault();
      this.violation.emit('فتح أدوات المطور غير مسموح أثناء الاختبار.');
      return;
    }
    if (ctrlOrMeta && ['c', 'x', 'a', 's', 'p', 'u'].includes(key)) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && key === 'a') return;
      e.preventDefault();
      if (key === 'p' || key === 's') {
        this.triggerScreenshotCurtain('طباعة أو حفظ صفحة الاختبار غير مسموح.');
      } else {
        this.violation.emit('نسخ محتوى الأسئلة غير مسموح أثناء الاختبار.');
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    if (!this.guardEnabled()) return;
    if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
      this.triggerScreenshotCurtain('تم رصد محاولة التقاط الشاشة. تصوير الأسئلة غير مسموح.');
    }
  }

  private handleVisibilityChange(): void {
    if (!this.guardEnabled()) return;
    if (this.doc.hidden) {
      this.clearReleaseTimer();
      this.maskChange.emit(true);
    } else {
      this.maskChange.emit(false);
    }
  }

  private handleWindowBlur(win: Window): void {
    if (!this.guardEnabled()) return;
    const activeTag = this.doc.activeElement?.tagName;
    const isCoarse = Boolean(win.matchMedia?.('(pointer: coarse)').matches);
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || isCoarse) return;
    this.clearReleaseTimer();
    this.maskChange.emit(true);
  }

  private handleWindowFocus(): void {
    if (!this.guardEnabled() || this.releaseTimer) return;
    this.maskChange.emit(false);
  }

  private handleHideImmediate(): void {
    if (!this.guardEnabled()) return;
    this.clearReleaseTimer();
    this.maskChange.emit(true);
  }

  private triggerScreenshotCurtain(message: string): void {
    this.maskChange.emit(true);
    this.violation.emit(message);
    this.tryClearClipboard();
    this.clearReleaseTimer();
    this.releaseTimer = setTimeout(() => {
      this.releaseTimer = null;
      if (!this.doc.hidden) {
        this.maskChange.emit(false);
      }
    }, 2400);
  }

  private tryClearClipboard(): void {
    const nav = this.doc.defaultView?.navigator;
    if (nav?.clipboard?.writeText) {
      nav.clipboard.writeText('').catch(() => {
        // Ignore clipboard permission errors on restricted browsers.
      });
    }
  }

  private clearReleaseTimer(): void {
    if (this.releaseTimer !== null) {
      clearTimeout(this.releaseTimer);
      this.releaseTimer = null;
    }
  }
}
