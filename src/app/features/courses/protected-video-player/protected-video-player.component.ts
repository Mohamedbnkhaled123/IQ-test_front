import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { LecturePlaybackPayload } from '../../../core/models/course.model';
import {
  YoutubeApiService,
  YoutubePlayerEvent,
  YoutubePlayerInstance
} from '../../../core/services/youtube-api.service';
import {
  buildYoutubePlayerOptions,
  createWatermarkObserver,
  enterNativeFullscreen,
  exitNativeFullscreen,
  formatVideoTime,
  getActiveFullscreenElement,
  isWatermarkIntact
} from './protected-video-player.utils';

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

@Component({
  selector: 'app-protected-video-player',
  templateUrl: './protected-video-player.component.html',
  styleUrl: './protected-video-player.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProtectedVideoPlayerComponent implements AfterViewInit {
  private readonly youtubeApi = inject(YoutubeApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly playback = input.required<LecturePlaybackPayload>();

  private readonly playerShell = viewChild<ElementRef<HTMLDivElement>>('playerShell');
  private readonly ytHost = viewChild<ElementRef<HTMLDivElement>>('ytHost');

  readonly rates = PLAYBACK_RATES;
  readonly isReady = signal<boolean>(false);
  readonly isPlaying = signal<boolean>(false);
  readonly isMuted = signal<boolean>(false);
  readonly isNativeFullscreen = signal<boolean>(false);
  readonly isPseudoFullscreen = signal<boolean>(false);
  readonly currentTime = signal<number>(0);
  readonly duration = signal<number>(0);
  readonly volume = signal<number>(100);
  readonly playbackRate = signal<number>(1);
  readonly playerError = signal<string>('');
  readonly watermarkTampered = signal<boolean>(false);
  readonly watermarkTop = signal<number>(18);
  readonly watermarkStart = signal<number>(14);

  readonly watermark = computed(() => this.playback().watermark);
  readonly isFullscreen = computed(() => this.isNativeFullscreen() || this.isPseudoFullscreen());
  readonly formattedCurrent = computed(() => formatVideoTime(this.currentTime()));
  readonly formattedDuration = computed(() => formatVideoTime(this.duration()));

  private player: YoutubePlayerInstance | null = null;
  private activeVideoId = '';
  private pendingVideoId: string | null = null;
  private mounting = false;
  private destroyed = false;
  private viewReady = false;
  private progressTimer: number | null = null;
  private watermarkTimer: number | null = null;
  private watermarkArmFrame: number | null = null;
  private watermarkGuardArmed = false;
  private tamperObserver: MutationObserver | null = null;

  private readonly onFullscreenChange = () => {
    const shell = this.playerShell()?.nativeElement;
    this.isNativeFullscreen.set(Boolean(shell && getActiveFullscreenElement() === shell));
  };

  private readonly onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.isPseudoFullscreen()) {
      this.isPseudoFullscreen.set(false);
    }
  };

  constructor() {
    effect(() => {
      const next = this.playback();
      if (this.viewReady) void this.syncVideo(next.youtubeVideoId, Boolean(next.watermark));
    });

    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.onFullscreenChange);
    document.addEventListener('keydown', this.onDocumentKeydown);
    this.destroyRef.onDestroy(() => this.teardown());
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    const current = this.playback();
    void this.syncVideo(current.youtubeVideoId, Boolean(current.watermark));
  }

  preventContext(event: Event): void {
    event.preventDefault();
  }

  onShieldSpace(event: Event): void {
    event.preventDefault();
    this.togglePlay();
  }

  togglePlay(): void {
    if (!this.player || !this.isReady() || this.watermarkTampered()) return;
    if (this.isPlaying()) this.player.pauseVideo();
    else this.player.playVideo();
  }

  seekBy(deltaSeconds: number): void {
    if (!this.player || !this.isReady() || this.watermarkTampered()) return;
    const target = Math.max(0, Math.min(this.duration() || 0, this.currentTime() + deltaSeconds));
    this.player.seekTo(target, true);
    this.currentTime.set(target);
  }

  onSeekInput(event: Event): void {
    if (!this.player || !this.isReady() || this.watermarkTampered()) return;
    const value = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(value)) {
      this.player.seekTo(value, true);
      this.currentTime.set(value);
    }
  }

  toggleMute(): void {
    if (!this.player || !this.isReady()) return;
    if (this.isMuted()) {
      this.player.unMute();
      this.isMuted.set(false);
    } else {
      this.player.mute();
      this.isMuted.set(true);
    }
  }

  onVolumeInput(event: Event): void {
    if (!this.player || !this.isReady()) return;
    const val = Number((event.target as HTMLInputElement).value);
    if (Number.isNaN(val)) return;
    this.volume.set(val);
    this.player.setVolume(val);
    if (val === 0) {
      this.player.mute();
      this.isMuted.set(true);
    } else if (this.isMuted()) {
      this.player.unMute();
      this.isMuted.set(false);
    }
  }

  setRate(rate: number): void {
    if (!this.player || !this.isReady()) return;
    this.playbackRate.set(rate);
    this.player.setPlaybackRate(rate);
  }

  async toggleFullscreen(): Promise<void> {
    const shell = this.playerShell()?.nativeElement;
    if (!shell) return;
    if (this.isPseudoFullscreen()) {
      this.isPseudoFullscreen.set(false);
      return;
    }
    if (getActiveFullscreenElement() === shell) {
      await exitNativeFullscreen();
      return;
    }
    if (!(await enterNativeFullscreen(shell)) && !this.destroyed) {
      this.isPseudoFullscreen.set(true);
    }
  }

  private async syncVideo(videoId: string, hasWatermark: boolean): Promise<void> {
    this.playerError.set('');
    this.watermarkTampered.set(false);
    this.setupWatermarkGuard(hasWatermark);

    if (this.player && this.isReady()) {
      if (this.activeVideoId !== videoId) {
        this.activeVideoId = videoId;
        this.pendingVideoId = null;
        this.currentTime.set(0);
        this.duration.set(0);
        this.player.loadVideoById(videoId);
      }
      return;
    }

    this.pendingVideoId = videoId;
    if (!this.mounting && !this.player) await this.mountPlayer(videoId);
  }

  private async mountPlayer(videoId: string): Promise<void> {
    const hostEl = this.ytHost()?.nativeElement;
    if (!hostEl || this.destroyed) return;
    this.mounting = true;
    try {
      const yt = await this.youtubeApi.load();
      if (this.destroyed) return;
      const targetId = this.pendingVideoId || videoId;
      this.activeVideoId = targetId;
      const opts = buildYoutubePlayerOptions(targetId, {
        onReady: (ev) => this.handleReady(ev),
        onStateChange: (ev) => this.handleStateChange(ev),
        onError: () => this.playerError.set('تعذر تشغيل هذا الفيديو حالياً، يرجى المحاولة لاحقاً.')
      });
      this.player = new yt.Player(hostEl, opts);
    } catch (err: unknown) {
      if (!this.destroyed) {
        this.playerError.set(err instanceof Error ? err.message : 'تعذر تحميل مشغّل الفيديو');
      }
    } finally {
      this.mounting = false;
    }
  }

  private handleReady(event: YoutubePlayerEvent): void {
    if (this.destroyed) {
      event.target.destroy();
      return;
    }
    this.isReady.set(true);
    this.duration.set(event.target.getDuration() || 0);
    this.volume.set(event.target.getVolume() ?? 100);
    if (this.pendingVideoId && this.pendingVideoId !== this.activeVideoId) {
      this.activeVideoId = this.pendingVideoId;
      event.target.loadVideoById(this.activeVideoId);
    }
    this.pendingVideoId = null;
    this.startProgressPolling();
  }

  private handleStateChange(event: YoutubePlayerEvent): void {
    if (this.destroyed) return;
    this.isPlaying.set(event.data === 1);
    const dur = this.player?.getDuration() || 0;
    if (dur > 0) this.duration.set(dur);
  }

  private startProgressPolling(): void {
    if (this.progressTimer !== null) window.clearInterval(this.progressTimer);
    this.progressTimer = window.setInterval(() => {
      if (!this.player || !this.isReady() || this.destroyed) return;
      this.currentTime.set(this.player.getCurrentTime() || 0);
      const dur = this.player.getDuration() || 0;
      if (dur > 0) this.duration.set(dur);
      if (this.watermarkGuardArmed && this.watermark()) this.verifyWatermarkIntegrity();
    }, 500);
  }

  private setupWatermarkGuard(enabled: boolean): void {
    this.stopWatermarkGuard();
    if (!enabled) return;
    this.randomizeWatermark();
    this.watermarkTimer = window.setInterval(() => this.randomizeWatermark(), 7000);
    this.watermarkArmFrame = window.requestAnimationFrame(() => {
      this.watermarkArmFrame = null;
      const shell = this.playerShell()?.nativeElement;
      if (this.destroyed || !this.watermark() || !shell) return;
      this.watermarkGuardArmed = true;
      this.tamperObserver = createWatermarkObserver(shell, () => this.verifyWatermarkIntegrity());
      this.verifyWatermarkIntegrity();
    });
  }

  private verifyWatermarkIntegrity(): void {
    const shell = this.playerShell()?.nativeElement;
    const wm = this.watermark();
    if (this.destroyed || !this.watermarkGuardArmed || !shell || !wm) return;
    if (!isWatermarkIntact(shell, wm)) {
      this.watermarkTampered.set(true);
      if (this.player && this.isReady()) this.player.pauseVideo();
      this.isPlaying.set(false);
    }
  }

  private randomizeWatermark(): void {
    this.watermarkTop.set(12 + Math.floor(Math.random() * 62));
    this.watermarkStart.set(8 + Math.floor(Math.random() * 54));
  }

  private stopWatermarkGuard(): void {
    this.watermarkGuardArmed = false;
    if (this.watermarkArmFrame !== null) window.cancelAnimationFrame(this.watermarkArmFrame);
    if (this.watermarkTimer !== null) window.clearInterval(this.watermarkTimer);
    this.tamperObserver?.disconnect();
    this.watermarkArmFrame = null;
    this.watermarkTimer = null;
    this.tamperObserver = null;
  }

  private teardown(): void {
    this.destroyed = true;
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.onFullscreenChange);
    document.removeEventListener('keydown', this.onDocumentKeydown);
    if (this.progressTimer !== null) window.clearInterval(this.progressTimer);
    this.progressTimer = null;
    this.stopWatermarkGuard();
    this.player?.destroy();
    this.player = null;
  }
}
