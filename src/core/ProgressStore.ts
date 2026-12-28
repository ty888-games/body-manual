import { platform } from '../platform/PlatformAdapter';
import type { ErCaseId, OrganId, SaveProgress } from '../types';

const SAVE_KEY = 'body_manual_progress_v1';

function createDefaultProgress(): SaveProgress {
  return {
    litOrgans: {
      heart: false,
      lung: false,
      liver: false,
      stomach: false,
      kidney: false,
      eye: false,
    },
    organBestScores: {},
    erBestScores: {},
    totalErScore: 0,
    bestTotalScore: 0,
    soundEnabled: true,
  };
}

export class ProgressStore {
  private data: SaveProgress = createDefaultProgress();
  private listeners = new Set<() => void>();

  async load(): Promise<void> {
    await platform.init([SAVE_KEY, 'body_manual_sound']);
    const raw = platform.storageGet(SAVE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<SaveProgress>;
        this.merge(parsed);
      } catch {
        // 损坏存档保持默认
      }
    }
    this.notify();
  }

  private merge(parsed: Partial<SaveProgress>): void {
    const def = createDefaultProgress();
    if (parsed.litOrgans && typeof parsed.litOrgans === 'object') {
      (Object.keys(def.litOrgans) as OrganId[]).forEach((k) => {
        if (parsed.litOrgans?.[k]) this.data.litOrgans[k] = true;
      });
    }
    if (parsed.organBestScores && typeof parsed.organBestScores === 'object') {
      for (const [k, v] of Object.entries(parsed.organBestScores)) {
        if (typeof v === 'number') {
          const id = k as OrganId;
          this.data.organBestScores[id] = Math.max(this.data.organBestScores[id] ?? 0, v);
        }
      }
    }
    if (parsed.erBestScores && typeof parsed.erBestScores === 'object') {
      for (const [k, v] of Object.entries(parsed.erBestScores)) {
        if (typeof v === 'number') {
          const id = k as ErCaseId;
          this.data.erBestScores[id] = Math.max(this.data.erBestScores[id] ?? 0, v);
        }
      }
    }
    this.recomputeTotals();
  }

  private recomputeTotals(): void {
    let erSum = 0;
    for (const v of Object.values(this.data.erBestScores)) {
      if (typeof v === 'number') erSum += v;
    }
    let organSum = 0;
    for (const v of Object.values(this.data.organBestScores)) {
      if (typeof v === 'number') organSum += v;
    }
    this.data.totalErScore = erSum;
    this.data.bestTotalScore = Math.max(this.data.bestTotalScore, erSum + organSum);
  }

  private persist(): void {
    this.recomputeTotals();
    platform.storageSet(SAVE_KEY, JSON.stringify(this.data));
    if (this.data.bestTotalScore > 0) {
      void platform.submitScore(this.data.bestTotalScore);
    }
    if (this.getLitCount() >= 6) {
      platform.enableCloseRetention(true);
    }
    this.notify();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  getSnapshot(): SaveProgress {
    return this.data;
  }

  isOrganLit(id: OrganId): boolean {
    return Boolean(this.data.litOrgans[id]);
  }

  getLitCount(): number {
    return (Object.values(this.data.litOrgans) as boolean[]).filter(Boolean).length;
  }

  getErCompletedCount(): number {
    return Object.values(this.data.erBestScores).filter((v) => typeof v === 'number' && v > 0).length;
  }

  getOrganScore(id: OrganId): number {
    return this.data.organBestScores[id] ?? 0;
  }

  getErScore(id: ErCaseId): number {
    return this.data.erBestScores[id] ?? 0;
  }

  getTotalScore(): number {
    return this.data.bestTotalScore;
  }

  getTotalErScore(): number {
    return this.data.totalErScore;
  }

  recordOrganComplete(id: OrganId, score: number): void {
    this.data.litOrgans[id] = true;
    const clamped = Math.max(10, Math.min(100, Math.round(score)));
    this.data.organBestScores[id] = Math.max(this.data.organBestScores[id] ?? 0, clamped);
    this.persist();
  }

  recordErComplete(id: ErCaseId, score: number): void {
    const clamped = Math.max(10, Math.min(100, Math.round(score)));
    this.data.erBestScores[id] = Math.max(this.data.erBestScores[id] ?? 0, clamped);
    this.persist();
  }
}
