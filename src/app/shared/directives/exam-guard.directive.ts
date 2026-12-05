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
    if (!win) {
      return;
    }

    const onBlockClipboard = (e: Event): void => {
      if (!this.guardEnabled()) return;
      e.preventDefault();
      e.stopPropagation();
      this.violation.emit('نسخ أو قص محتوى الأسئلة غير مسموح أثناء الاختبار.');
    };

    const onContextMenu = (e: MouseEvent): void => {
      if (!this.guardEnabled()) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const onDragStart = (e: DragEvent): void => {
      if (!this.guardEnabled()) return;
      e.preventDefault();
    };

    const onSelectStart = (e: Event): void => {
      if (!this.guardEnabled()) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent): void => {
      if (!this.guardEnabled()) return;
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        this.triggerScreenshotCurtain('تم رصد محاولة التقاط الشاشة. تصوير الأسئلة غير مسموح.');
        return;
      }

      if (e.metaKey && e.shiftKey && ['s', '3', '4', '5'].includes(key)) {
        e.preventDefault();
        this.triggerScreenshotCurtain('التقاط لقطة شاشة غير مسموح أثناء جلسة الاختبار.');
        return;
      }

      if (e.key === 'F12' || (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key))) {
        e.preventDefault();
        this.violation.emit('فتح أدوات المطور غير مسموح أثناء الاختبار.');
        return;
      }

      if (ctrlOrMeta && ['c', 'x', 'a', 's', 'p', 'u'].includes(key)) {
        const target = e.target as HTMLElement | null;
        const isTypingInput =
          target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
        if (isTypingInput && key === 'a') {
          return;
        }
        e.preventDefault();
        if (key === 'p' || key === 's') {
          this.triggerScreenshotCurtain('طباعة أو حفظ صفحة الاختبار غير مسموح.');
        } else {
          this.violation.emit('نسخ محتوى الأسئلة غير مسموح أثناء الاختبار.');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent): void => {
      if (!this.guardEnabled()) return;
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        this.triggerScreenshotCurtain('تم رصد محاولة التقاط الشاشة. تصوير الأسئلة غير مسموح.');
      }
    };

    const onVisibilityChange = (): void => {
      if (!this.guardEnabled()) return;
      if (this.doc.hidden) {
        this.clearReleaseTimer();
        this.maskChange.emit(true);
      } else {
        this.maskChange.emit(false);
      }
    };

    const isCoarsePointer = (): boolean =>
      Boolean(win.matchMedia?.('(pointer: coarse)').matches);

    const onWindowBlur = (): void => {
      if (!this.guardEnabled()) return;
      const activeTag = this.doc.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || isCoarsePointer()) {
        return;
      }
      this.clearReleaseTimer();
      this.maskChange.emit(true);
    };

    const onWindowFocus = (): void => {
      if (!this.guardEnabled()) return;
      if (!this.releaseTimer) {
        this.maskChange.emit(false);
      }
    };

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
    });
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
