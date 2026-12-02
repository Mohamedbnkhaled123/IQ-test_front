import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { LecturePlaybackPayload } from '../../../core/models/course.model';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { CourseApiService } from '../../../core/services/course-api.service';
import {
  YoutubeApiService,
  YoutubeNamespace,
  YoutubePlayerInstance,
  YoutubePlayerOptions
} from '../../../core/services/youtube-api.service';
import { CourseDetailPageComponent } from '../course-detail-page/course-detail-page.component';
import { ProtectedVideoPlayerComponent } from './protected-video-player.component';

function createFakeYoutube(): {
  yt: YoutubeNamespace;
  instances: Array<{ player: YoutubePlayerInstance; opts: YoutubePlayerOptions; pauseCount: number; destroyCount: number; loadedIds: string[] }>;
} {
  const instances: Array<{
    player: YoutubePlayerInstance;
    opts: YoutubePlayerOptions;
    pauseCount: number;
    destroyCount: number;
    loadedIds: string[];
  }> = [];

  class FakePlayer implements YoutubePlayerInstance {
    readonly loadedIds: string[] = [];
    pauseCount = 0;
    destroyCount = 0;

    constructor(el: HTMLElement | string, opts: YoutubePlayerOptions) {
      if (el instanceof HTMLElement && el.parentElement) {
        // Mimic real YouTube IFrame API replacing hostEl with a plain <iframe> without _ngcontent
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${opts.videoId}`;
        el.parentElement.replaceChild(iframe, el);
      }
      instances.push({
        player: this,
        opts,
        get pauseCount() {
          return self.pauseCount;
        },
        get destroyCount() {
          return self.destroyCount;
        },
        loadedIds: this.loadedIds
      });
      const self = this;
      opts.events?.onReady?.({ target: this });
    }

    playVideo(): void {}
    pauseVideo(): void {
      this.pauseCount += 1;
    }
    seekTo(): void {}
    getCurrentTime(): number {
      return 12;
    }
    getDuration(): number {
      return 120;
    }
    getPlayerState(): number {
      return 1;
    }
    setVolume(): void {}
    getVolume(): number {
      return 80;
    }
    mute(): void {}
    unMute(): void {}
    isMuted(): boolean {
      return false;
    }
    setPlaybackRate(): void {}
    loadVideoById(videoId: string): void {
      this.loadedIds.push(videoId);
    }
    destroy(): void {
      this.destroyCount += 1;
    }
  }

  return {
    yt: {
      Player: FakePlayer,
      PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 }
    },
    instances
  };
}

describe('Courses Protected Player & Detail Page', () => {
  afterEach(() => {
    document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]').forEach((s) => s.remove());
  });

  it('keeps outer .yt-host wrapper intact when YouTube replaces inner hostEl with an iframe', async () => {
    const fake = createFakeYoutube();
    await TestBed.configureTestingModule({
      imports: [ProtectedVideoPlayerComponent],
      providers: [{ provide: YoutubeApiService, useValue: { load: () => Promise.resolve(fake.yt) } }]
    }).compileComponents();

    const fixture = TestBed.createComponent(ProtectedVideoPlayerComponent);
    const payload: LecturePlaybackPayload = {
      lectureId: 'l1',
      courseId: 'c1',
      title: 'مقدمة',
      videoProvider: 'youtube',
      youtubeVideoId: 'FreeVideo01',
      isFree: true,
      watermark: null
    };
    fixture.componentRef.setInput('playback', payload);
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    const hostWrapper = fixture.nativeElement.querySelector('.yt-host') as HTMLElement | null;
    expect(hostWrapper).not.toBeNull();
    expect(hostWrapper?.querySelector('iframe')).not.toBeNull();
    expect(fake.instances.length).toBe(1);
    expect(fake.instances[0].opts.host).toBe('https://www.youtube-nocookie.com');
    fixture.destroy();
    expect(fake.instances[0].destroyCount).toBe(1);
  });

  it('switches free -> paid without false tamper lock, and locks + pauses when watermark is deleted', async () => {
    const fake = createFakeYoutube();
    await TestBed.configureTestingModule({
      imports: [ProtectedVideoPlayerComponent],
      providers: [{ provide: YoutubeApiService, useValue: { load: () => Promise.resolve(fake.yt) } }]
    }).compileComponents();

    const fixture = TestBed.createComponent(ProtectedVideoPlayerComponent);
    fixture.componentRef.setInput('playback', {
      lectureId: 'l1',
      courseId: 'c1',
      title: 'مجانية',
      videoProvider: 'youtube',
      youtubeVideoId: 'FreeVideo01',
      isFree: true,
      watermark: null
    } satisfies LecturePlaybackPayload);
    fixture.detectChanges();
    await Promise.resolve();

    // Switch to paid lecture with watermark
    fixture.componentRef.setInput('playback', {
      lectureId: 'l2',
      courseId: 'c1',
      title: 'مدفوعة',
      videoProvider: 'youtube',
      youtubeVideoId: 'PaidVideo02',
      isFree: false,
      watermark: { name: 'أحمد محمود', phone: '01099887766' }
    } satisfies LecturePlaybackPayload);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 40));
    fixture.detectChanges();

    expect(fixture.componentInstance.watermarkTampered()).toBe(false);
    expect(fake.instances[0].loadedIds).toContain('PaidVideo02');

    // Simulate DevTools deleting the watermark element
    const wmEl = fixture.nativeElement.querySelector('[data-watermark-guard]') as HTMLElement | null;
    expect(wmEl).not.toBeNull();
    wmEl?.remove();
    await new Promise((r) => setTimeout(r, 20));
    fixture.detectChanges();

    expect(fixture.componentInstance.watermarkTampered()).toBe(true);
    expect(fake.instances[0].pauseCount).toBeGreaterThanOrEqual(1);
    fixture.destroy();
  });

  it('cancels pending YouTube mount on destroy and falls back to pseudo-fullscreen + Escape exit', async () => {
    const fake = createFakeYoutube();
    let resolveApi!: (yt: YoutubeNamespace) => void;
    const pendingLoad = new Promise<YoutubeNamespace>((resolve) => {
      resolveApi = resolve;
    });

    await TestBed.configureTestingModule({
      imports: [ProtectedVideoPlayerComponent],
      providers: [{ provide: YoutubeApiService, useValue: { load: () => pendingLoad } }]
    }).compileComponents();

    const fixture = TestBed.createComponent(ProtectedVideoPlayerComponent);
    fixture.componentRef.setInput('playback', {
      lectureId: 'l1',
      courseId: 'c1',
      title: 'تجربة',
      videoProvider: 'youtube',
      youtubeVideoId: 'TestVid0001',
      isFree: true,
      watermark: null
    } satisfies LecturePlaybackPayload);
    fixture.detectChanges();

    // Toggle fullscreen when native requestFullscreen is unavailable in jsdom -> pseudo-fullscreen
    await fixture.componentInstance.toggleFullscreen();
    expect(fixture.componentInstance.isPseudoFullscreen()).toBe(true);
    expect(fixture.componentInstance.isFullscreen()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(fixture.componentInstance.isPseudoFullscreen()).toBe(false);

    // Destroy before YouTube API finishes loading -> must not construct a player
    fixture.destroy();
    resolveApi(fake.yt);
    await Promise.resolve();
    expect(fake.instances.length).toBe(0);
  });

  it('removes failed script tag on YoutubeApiService error so retry injects fresh script', async () => {
    const service = new YoutubeApiService();
    const first = service.load();
    const script1 = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    expect(script1).not.toBeNull();
    script1?.onerror?.(new Event('error'));
    await expect(first).rejects.toThrow();
    expect(document.querySelector('script[src="https://www.youtube.com/iframe_api"]')).toBeNull();

    const second = service.load();
    const script2 = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    expect(script2).not.toBeNull();
    const fake = createFakeYoutube();
    (window as unknown as { YT?: YoutubeNamespace; onYouTubeIframeAPIReady?: () => void }).YT = fake.yt;
    (window as unknown as { onYouTubeIframeAPIReady?: () => void }).onYouTubeIframeAPIReady?.();
    await expect(second).resolves.toBe(fake.yt);
    delete (window as unknown as { YT?: YoutubeNamespace }).YT;
  });

  it('preserves subscription success banner and ignores stale playback responses in CourseDetailPageComponent', async () => {
    const playback1$ = new Subject<{ success: boolean; data: LecturePlaybackPayload }>();
    const playback2$ = new Subject<{ success: boolean; data: LecturePlaybackPayload }>();
    let callCount = 0;

    const mockCourseApi = {
      loadCourseBySlug: () =>
        of({
          success: true,
          data: {
            course: {
              _id: 'c1',
              slug: 'demo',
              title: 'كورس تجريبي',
              description: '',
              coverImageUrl: '',
              price: 300,
              order: 1,
              lectureCount: 2,
              freeLectureCount: 2,
              isEnrolled: true
            },
            lectures: [
              { _id: 'l1', courseId: 'c1', title: '1', description: '', durationLabel: '', order: 1, isFree: true, canWatch: true },
              { _id: 'l2', courseId: 'c1', title: '2', description: '', durationLabel: '', order: 2, isFree: true, canWatch: true }
            ]
          }
        }),
      requestLecturePlayback: (_cid: string, lid: string) => {
        callCount += 1;
        return lid === 'l1' ? playback1$.asObservable() : playback2$.asObservable();
      },
      setSectionVisibleLocal: () => {}
    };

    await TestBed.configureTestingModule({
      imports: [CourseDetailPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ slug: 'demo' })) } },
        { provide: CourseApiService, useValue: mockCourseApi },
        { provide: AuthApiService, useValue: { isUserLoggedIn: () => true } },
        { provide: YoutubeApiService, useValue: { load: () => new Promise(() => {}) } }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(CourseDetailPageComponent);
    fixture.detectChanges();

    // Rapid switch from l1 (auto-selected) to l2 before l1 resolves
    const comp = fixture.componentInstance;
    comp.selectLecture(comp.lectures()[1]);
    playback2$.next({
      success: true,
      data: { lectureId: 'l2', courseId: 'c1', title: '2', videoProvider: 'youtube', youtubeVideoId: 'Vid00000002', isFree: true, watermark: null }
    });
    // Now stale l1 arrives late -> must be ignored!
    playback1$.next({
      success: true,
      data: { lectureId: 'l1', courseId: 'c1', title: '1', videoProvider: 'youtube', youtubeVideoId: 'Vid00000001', isFree: true, watermark: null }
    });
    expect(comp.activePlayback()?.youtubeVideoId).toBe('Vid00000002');
    expect(callCount).toBe(2);

    // Subscription success banner must remain visible after reload
    comp.onSubscribed();
    expect(comp.successMessage()).toContain('تم تفعيل اشتراكك');
    fixture.destroy();
  });
});
