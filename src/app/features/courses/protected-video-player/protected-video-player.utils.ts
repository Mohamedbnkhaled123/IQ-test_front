import { WatermarkIdentity } from '../../../core/models/course.model';
import {
  YoutubePlayerEvent,
  YoutubePlayerOptions
} from '../../../core/services/youtube-api.service';

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export function formatVideoTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function getActiveFullscreenElement(): Element | null {
  const doc = document as WebkitFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export async function enterNativeFullscreen(shell: HTMLElement): Promise<boolean> {
  const target = shell as WebkitFullscreenElement;
  try {
    if (typeof target.requestFullscreen === 'function') {
      await target.requestFullscreen();
      return true;
    }
    if (typeof target.webkitRequestFullscreen === 'function') {
      await target.webkitRequestFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function exitNativeFullscreen(): Promise<void> {
  const doc = document as WebkitFullscreenDocument;
  try {
    if (typeof doc.exitFullscreen === 'function' && doc.fullscreenElement) {
      await doc.exitFullscreen();
    } else if (typeof doc.webkitExitFullscreen === 'function' && doc.webkitFullscreenElement) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore browser rejection when already exited
  }
}

export function isWatermarkIntact(shell: HTMLElement, watermark: WatermarkIdentity): boolean {
  const wmEl = shell.querySelector<HTMLElement>('[data-watermark-guard]');
  if (!wmEl) return false;
  const style = window.getComputedStyle(wmEl);
  const opacity = Number.parseFloat(style.opacity || '1');
  if (style.display === 'none' || style.visibility === 'hidden' || opacity < 0.08) {
    return false;
  }
  const text = (wmEl.textContent || '').trim();
  return !watermark.phone || text.includes(watermark.phone);
}

export function createWatermarkObserver(shell: HTMLElement, onChange: () => void): MutationObserver {
  const observer = new MutationObserver(onChange);
  observer.observe(shell, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'hidden']
  });
  return observer;
}

export function buildYoutubePlayerOptions(
  videoId: string,
  callbacks: {
    onReady: (ev: YoutubePlayerEvent) => void;
    onStateChange: (ev: YoutubePlayerEvent) => void;
    onError: () => void;
  }
): YoutubePlayerOptions {
  return {
    host: 'https://www.youtube-nocookie.com',
    videoId,
    width: '100%',
    height: '100%',
    playerVars: {
      controls: 0,
      rel: 0,
      modestbranding: 1,
      disablekb: 1,
      fs: 0,
      iv_load_policy: 3,
      playsinline: 1,
      enablejsapi: 1,
      origin: window.location.origin
    },
    events: callbacks
  };
}
