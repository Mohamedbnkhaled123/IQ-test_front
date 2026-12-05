import { Injectable } from '@angular/core';

export interface YoutubePlayerVars {
  controls?: number;
  rel?: number;
  modestbranding?: number;
  disablekb?: number;
  fs?: number;
  iv_load_policy?: number;
  playsinline?: number;
  enablejsapi?: number;
  origin?: string;
}

export interface YoutubePlayerEvent {
  target: YoutubePlayerInstance;
  data?: number;
}

export interface YoutubePlayerOptions {
  host?: string;
  videoId: string;
  width?: string | number;
  height?: string | number;
  playerVars?: YoutubePlayerVars;
  events?: {
    onReady?: (event: YoutubePlayerEvent) => void;
    onStateChange?: (event: YoutubePlayerEvent) => void;
    onError?: (event: YoutubePlayerEvent) => void;
  };
}

export interface YoutubePlayerInstance {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setVolume(volume: number): void;
  getVolume(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setPlaybackRate(rate: number): void;
  loadVideoById(videoId: string): void;
  destroy(): void;
}

export interface YoutubeNamespace {
  Player: new (element: HTMLElement | string, options: YoutubePlayerOptions) => YoutubePlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

interface YoutubeWindow extends Window {
  YT?: YoutubeNamespace;
  onYouTubeIframeAPIReady?: () => void;
}

@Injectable({ providedIn: 'root' })
export class YoutubeApiService {
  private loadPromise: Promise<YoutubeNamespace> | null = null;

  load(): Promise<YoutubeNamespace> {
    if (this.loadPromise) {
      return this.loadPromise;
    }

    const win = window as YoutubeWindow;
    if (win.YT && typeof win.YT.Player === 'function') {
      this.loadPromise = Promise.resolve(win.YT);
      return this.loadPromise;
    }

    this.loadPromise = new Promise<YoutubeNamespace>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        this.loadPromise = null;
        reject(new Error('انتهت مهلة تحميل مشغّل الفيديو، يرجى المحاولة مجدداً'));
      }, 12000);

      const safeResolve = (yt: YoutubeNamespace): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(yt);
      };
      const safeReject = (err: Error): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.loadPromise = null;
        reject(err);
      };

      this.registerReadyCallback(win, safeResolve, safeReject);
      this.injectScript(safeReject);
    });

    return this.loadPromise;
  }

  private registerReadyCallback(
    win: YoutubeWindow,
    resolve: (yt: YoutubeNamespace) => void,
    reject: (err: Error) => void
  ): void {
    const previousCallback = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      if (typeof previousCallback === 'function') {
        previousCallback();
      }
      if (win.YT && typeof win.YT.Player === 'function') {
        resolve(win.YT);
      } else {
        this.loadPromise = null;
        reject(new Error('YouTube IFrame API failed to initialize'));
      }
    };
  }

  private injectScript(reject: (err: Error) => void): void {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (existing) {
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      script.remove();
      this.loadPromise = null;
      reject(new Error('تعذر تحميل مشغّل الفيديو، يرجى التحقق من الاتصال بالإنترنت'));
    };
    document.head.appendChild(script);
  }
}
