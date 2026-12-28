import { platform } from '../platform/PlatformAdapter';

interface PooledTrack {
  play(restart?: boolean): void;
  pause(): void;
}

interface DyAudioCtx {
  src: string;
  loop: boolean;
  volume: number;
  seek?: (pos: number) => void;
  play: () => void;
  pause: () => void;
}

interface DyAudioGlobal {
  createInnerAudioContext?: () => DyAudioCtx;
  onAudioInterruptionBegin?: (fn: () => void) => void;
  onAudioInterruptionEnd?: (fn: () => void) => void;
}

const SFX_PATHS: Record<string, string> = {
  click: 'assets/audio/click.mp3',
  snap: 'assets/audio/snap.mp3',
  beat: 'assets/audio/beat.mp3',
  good: 'assets/audio/good.mp3',
  miss: 'assets/audio/miss.mp3',
  win: 'assets/audio/win.mp3',
};

function getDy(): DyAudioGlobal | null {
  const w = window as unknown as { dy?: DyAudioGlobal };
  return w.dy ?? null;
}

function createSlot(src: string, loop: boolean, volume: number): PooledTrack {
  const dyApi = getDy();
  if (dyApi && typeof dyApi.createInnerAudioContext === 'function') {
    try {
      const ctx = dyApi.createInnerAudioContext();
      ctx.src = src;
      ctx.loop = loop;
      ctx.volume = volume;
      return {
        play(restart = true) {
          try {
            if (restart && typeof ctx.seek === 'function') ctx.seek(0);
            ctx.play();
          } catch {
            // 忽略
          }
        },
        pause() {
          try {
            ctx.pause();
          } catch {
            // 忽略
          }
        },
      };
    } catch {
      // 回退 HTML Audio
    }
  }
  if (typeof Audio === 'function') {
    try {
      const el = new Audio(src);
      el.loop = loop;
      el.volume = volume;
      el.preload = 'auto';
      return {
        play(restart = true) {
          try {
            if (restart) el.pause();
            const p = el.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // 忽略
          }
        },
        pause() {
          try {
            el.pause();
          } catch {
            // 忽略
          }
        },
      };
    } catch {
      // 忽略
    }
  }
  return { play() {}, pause() {} };
}

/**
 * 抖音小站离线 MP3 对象池化音效引擎（零 Web Audio API，固定 2 槽位复播池）
 */
export class SoundEngine {
  private enabled = true;
  private paused = false;
  private initialized = false;
  private pools: Record<string, PooledTrack[]> = {};
  private poolIdx: Record<string, number> = {};

  constructor() {
    this.syncFromStorage();
  }

  syncFromStorage(): void {
    const saved = platform.storageGet('body_manual_sound');
    if (saved === '0') this.enabled = false;
    else if (saved === '1') this.enabled = true;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    platform.storageSet('body_manual_sound', this.enabled ? '1' : '0');
    if (this.enabled) {
      this.unlock();
      this.playClick();
    }
    return this.enabled;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  private ensureInit(): void {
    if (this.initialized) return;
    this.initialized = true;
    for (const key of Object.keys(SFX_PATHS)) {
      const vol = key === 'click' ? 0.55 : 0.78;
      this.pools[key] = [
        createSlot(SFX_PATHS[key], false, vol),
        createSlot(SFX_PATHS[key], false, vol),
      ];
      this.poolIdx[key] = 0;
    }
    const dyApi = getDy();
    if (dyApi?.onAudioInterruptionBegin) {
      dyApi.onAudioInterruptionBegin(() => {
        this.paused = true;
      });
    }
    if (dyApi?.onAudioInterruptionEnd) {
      dyApi.onAudioInterruptionEnd(() => {
        this.paused = false;
      });
    }
  }

  private playPool(key: string): void {
    if (!this.enabled || this.paused) return;
    this.ensureInit();
    const list = this.pools[key];
    if (!list || list.length === 0) return;
    const idx = this.poolIdx[key] % list.length;
    this.poolIdx[key] = idx + 1;
    list[idx].play(true);
  }

  unlock(): void {
    this.ensureInit();
  }

  vibrate(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    if (!this.enabled) return;
    platform.vibrate(type);
  }

  playClick(): void { this.playPool('click'); }
  playSnap(): void { this.playPool('snap'); this.vibrate('medium'); }
  playHeartbeat(): void { this.playPool('beat'); this.vibrate('light'); }
  playSpark(): void { this.playPool('click'); }
  playGood(): void { this.playPool('good'); }
  playMiss(): void { this.playPool('miss'); this.vibrate('light'); }
  playBreathe(_inhale: boolean): void { this.playPool('click'); }
  playWin(): void { this.playPool('win'); this.vibrate('medium'); }
}
