import { platform } from '../platform/PlatformAdapter';

/**
 * 治愈系轻拟声音效引擎（Web & 小红书小工具）
 * 纯 Web Audio API 轻量程序化合成，零外部音频体积，柔和木琴/果冻/心跳/水滴音色。
 * 抖音小站构建通过 vite.douyin.config.ts alias 替换为 DouyinSoundEngine（离线 MP3 池）。
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private paused = false;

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
    if (this.ctx) {
      if (paused && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!paused && this.enabled && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  unlock(): void {
    if (!this.enabled || this.paused) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delay = 0,
    endFreq?: number,
  ): void {
    if (!this.enabled || this.paused) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  vibrate(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    if (!this.enabled) return;
    platform.vibrate(type);
  }

  playClick(): void {
    this.tone(540, 0.065, 'sine', 0.11, 0, 680);
  }

  playSnap(): void {
    this.tone(420, 0.09, 'triangle', 0.15, 0, 660);
    this.tone(840, 0.14, 'sine', 0.12, 0.05, 920);
    this.vibrate('medium');
  }

  playHeartbeat(): void {
    this.tone(110, 0.1, 'sine', 0.18, 0, 65);
    this.tone(95, 0.12, 'sine', 0.14, 0.13, 58);
    this.vibrate('light');
  }

  playSpark(): void {
    this.tone(760, 0.07, 'triangle', 0.12, 0, 1180);
  }

  playGood(): void {
    this.tone(587.33, 0.1, 'sine', 0.13, 0);
    this.tone(783.99, 0.14, 'sine', 0.14, 0.06);
  }

  playMiss(): void {
    this.tone(260, 0.13, 'triangle', 0.12, 0, 190);
    this.vibrate('light');
  }

  playBreathe(inhale: boolean): void {
    this.tone(inhale ? 320 : 440, 0.18, 'sine', 0.07, 0, inhale ? 460 : 280);
  }

  playWin(): void {
    this.tone(523.25, 0.14, 'sine', 0.14, 0);
    this.tone(659.25, 0.14, 'sine', 0.14, 0.09);
    this.tone(783.99, 0.16, 'sine', 0.15, 0.18);
    this.tone(1046.5, 0.28, 'triangle', 0.16, 0.27);
    this.vibrate('medium');
  }
}
