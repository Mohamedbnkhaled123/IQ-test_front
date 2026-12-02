import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  inject,
  viewChild
} from '@angular/core';

interface NeuralNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface RipplePulse {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

interface PointerFocal {
  x: number;
  y: number;
  strength: number;
  holding: boolean;
}

@Component({
  selector: 'app-neural-backdrop',
  templateUrl: './neural-backdrop.component.html',
  styleUrl: './neural-backdrop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NeuralBackdropComponent implements AfterViewInit {
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('neuralCanvas');

  private ctx: CanvasRenderingContext2D | null = null;
  private width = 0;
  private height = 0;
  private rafId = 0;
  private nodes: NeuralNode[] = [];
  private ripples: RipplePulse[] = [];
  private focal: PointerFocal = { x: -999, y: -999, strength: 0, holding: false };

  ngAfterViewInit(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) return;

    this.ngZone.runOutsideAngular(() => {
      this.resizeCanvas(canvas);
      this.seedNodes();
      const cleanupEvents = this.bindWindowEvents(canvas);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (reduced) {
        this.renderFrame(false);
      } else {
        this.startLoop();
      }

      this.destroyRef.onDestroy(() => {
        if (this.rafId) cancelAnimationFrame(this.rafId);
        cleanupEvents();
      });
    });
  }

  private resizeCanvas(canvas: HTMLCanvasElement): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = Math.floor(this.width * dpr);
    canvas.height = Math.floor(this.height * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private seedNodes(): void {
    const count = this.width < 768 ? 22 : 38;
    this.nodes = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vx: (Math.random() - 0.5) * 0.34,
      vy: (Math.random() - 0.5) * 0.34,
      r: 1.3 + Math.random() * 1.4
    }));
  }

  private bindWindowEvents(canvas: HTMLCanvasElement): () => void {
    const onResize = (): void => {
      this.resizeCanvas(canvas);
      this.seedNodes();
    };
    const onPointerDown = (ev: PointerEvent): void => {
      this.focal = { x: ev.clientX, y: ev.clientY, strength: 1, holding: true };
      this.ripples.push({ x: ev.clientX, y: ev.clientY, radius: 10, alpha: 0.55 });
      if (this.ripples.length > 4) this.ripples.shift();
    };
    const onPointerMove = (ev: PointerEvent): void => {
      if (ev.pointerType === 'mouse' || this.focal.holding) {
        this.focal.x = ev.clientX;
        this.focal.y = ev.clientY;
        this.focal.strength = 1;
      }
    };
    const onPointerUp = (): void => {
      this.focal.holding = false;
    };
    const onMouseLeave = (): void => {
      if (!this.focal.holding) this.focal.strength = 0;
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }

  private startLoop(): void {
    const step = (): void => {
      if (!document.hidden) {
        this.renderFrame(true);
      }
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  private renderFrame(animate: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const rgb = isLight ? '180, 83, 9' : '229, 169, 59';
    const dotAlpha = isLight ? 0.34 : 0.44;
    const linkMax = this.width < 768 ? 115 : 140;

    if (animate) this.advancePhysics();
    this.drawNodesAndLinks(ctx, rgb, dotAlpha, linkMax);
    this.drawFocalLinks(ctx, rgb);
    this.drawRipples(ctx, rgb, animate);
  }

  private advancePhysics(): void {
    for (const node of this.nodes) {
      node.x += node.vx;
      node.y += node.vy;
      if (node.x < 0 || node.x > this.width) node.vx *= -1;
      if (node.y < 0 || node.y > this.height) node.vy *= -1;
    }
    if (!this.focal.holding && this.focal.strength > 0) {
      this.focal.strength = Math.max(0, this.focal.strength - 0.012);
    }
  }

  private drawNodesAndLinks(
    ctx: CanvasRenderingContext2D,
    rgb: string,
    dotAlpha: number,
    linkMax: number
  ): void {
    for (let i = 0; i < this.nodes.length; i += 1) {
      const a = this.nodes[i];
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb}, ${dotAlpha})`;
      ctx.fill();

      for (let j = i + 1; j < this.nodes.length; j += 1) {
        const b = this.nodes[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < linkMax) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(${rgb}, ${(1 - dist / linkMax) * 0.16})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  }

  private drawFocalLinks(ctx: CanvasRenderingContext2D, rgb: string): void {
    if (this.focal.strength <= 0.02) return;
    const radius = this.width < 768 ? 155 : 180;
    for (const node of this.nodes) {
      const dist = Math.hypot(node.x - this.focal.x, node.y - this.focal.y);
      if (dist < radius) {
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(this.focal.x, this.focal.y);
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - dist / radius) * 0.34 * this.focal.strength})`;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }
    }
    if (this.focal.holding) {
      ctx.beginPath();
      ctx.arc(this.focal.x, this.focal.y, 18, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rgb}, ${0.35 * this.focal.strength})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  private drawRipples(ctx: CanvasRenderingContext2D, rgb: string, animate: boolean): void {
    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      const rip = this.ripples[i];
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rgb}, ${rip.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (animate) {
        rip.radius += 2.6;
        rip.alpha *= 0.94;
        if (rip.alpha < 0.02) this.ripples.splice(i, 1);
      }
    }
  }
}
