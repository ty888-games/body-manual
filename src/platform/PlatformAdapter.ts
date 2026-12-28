import type { PlatformId, RankEntry } from '../types';

interface XhsMiniToolApi {
  setStorage?: (opts: { key: string; data: string; encrypt?: boolean }) => Promise<{ errMsg?: string }>;
  getStorage?: (opts: { key: string; encrypt?: boolean }) => Promise<{ data: string | null; errMsg?: string }>;
  updateCloudStorage?: (opts: { key: string; data: string }) => Promise<unknown>;
  queryCloudStorage?: (opts: { key: string }) => Promise<{ data?: string | null }>;
  writeTempFile?: (opts: { data: string }) => Promise<{ filePath: string; errMsg?: string }>;
  saveImageToPhotosAlbum?: (opts: { filePath: string }) => Promise<{ errMsg?: string }>;
  postNote?: (opts: {
    title?: string;
    content?: string;
    images?: string[];
    imagePaths?: string[];
  }) => Promise<unknown>;
  share?: (opts: { title?: string; content?: string }) => Promise<unknown>;
  submitScore?: (opts: { score: number; rankId?: string }) => Promise<unknown>;
  getRankList?: (opts?: { rankId?: string; limit?: number }) => Promise<{
    list?: Array<{ rank?: number; nickname?: string; nickName?: string; score?: number; isSelf?: boolean }>;
    data?: Array<{ rank?: number; nickname?: string; nickName?: string; score?: number; isSelf?: boolean }>;
  }>;
  getMyRank?: (opts?: { rankId?: string }) => Promise<{ rank?: number; score?: number; nickname?: string }>;
  rewardAuthor?: () => Promise<unknown>;
  setCloseRetentionEnabled?: (opts: { enabled: boolean }) => Promise<unknown>;
  vibrateShort?: (opts?: { type?: 'heavy' | 'medium' | 'light' }) => Promise<unknown>;
  vibrateLong?: () => Promise<unknown>;
  getWindowInfo?: () => Promise<{
    safeArea?: { top?: number; bottom?: number; left?: number; right?: number };
    statusBarHeight?: number;
  }>;
}

interface XhsAiModel {
  generateText: (opts: {
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    temperature?: number;
    max_output_tokens?: number;
  }) => Promise<{
    choices?: Array<{ message?: { content?: string } }>;
    text?: string;
  }>;
}

interface XhsGlobal {
  miniTool?: XhsMiniToolApi;
  AI?: {
    createModel?: (modelName: string) => XhsAiModel;
  };
}

interface DyGlobal {
  loadArchive?: () => Promise<{ ok: boolean; exist?: boolean; archive?: string; message?: string }>;
  saveArchive?: (data: string) => Promise<{ ok: boolean; message?: string }>;
  vibrateShort?: (opts?: { type?: 'heavy' | 'medium' | 'light' }) => void;
  vibrateLong?: (opts?: Record<string, never>) => void;
}

const BUILD_PLATFORM: PlatformId =
  import.meta.env.VITE_PLATFORM === 'xhs'
    ? 'xhs'
    : import.meta.env.VITE_PLATFORM === 'douyin'
      ? 'douyin'
      : 'web';

const XHS_AI_MODEL = 'DeepSeek-V4.1-Flash-1017';

function getXhs(): XhsGlobal | null {
  const w = window as unknown as { xhs?: XhsGlobal };
  return w.xhs ?? null;
}

function getXhsMiniTool(): XhsMiniToolApi | null {
  return getXhs()?.miniTool ?? null;
}

function getDyGlobal(): DyGlobal | null {
  const w = window as unknown as { dy?: DyGlobal };
  return w.dy ?? null;
}

class PlatformAdapter {
  readonly id: PlatformId = BUILD_PLATFORM;
  private memoryStore = new Map<string, string>();
  private storageReady = false;
  private dyArchiveLoaded = false;
  private dyArchiveTimer: number | null = null;
  private dyLastVibrateAt = 0;
  private preparedPosterPath: string | null = null;
  private preparedPosterSource: string | null = null;
  private safeTopPx = 0;
  private safeBottomPx = 0;

  get isXhs(): boolean {
    return BUILD_PLATFORM === 'xhs';
  }

  get isDouyin(): boolean {
    return BUILD_PLATFORM === 'douyin';
  }

  get isWeb(): boolean {
    return BUILD_PLATFORM === 'web';
  }

  get supportsAiChat(): boolean {
    return BUILD_PLATFORM === 'xhs' && Boolean(getXhs()?.AI?.createModel);
  }

  get supportsLeaderboard(): boolean {
    return BUILD_PLATFORM === 'xhs';
  }

  get supportsPostNote(): boolean {
    return BUILD_PLATFORM === 'xhs' && typeof getXhsMiniTool()?.postNote === 'function';
  }

  get supportsReward(): boolean {
    return BUILD_PLATFORM === 'xhs' && typeof getXhsMiniTool()?.rewardAuthor === 'function';
  }

  getSafeTopPx(): number {
    return this.safeTopPx;
  }

  getSafeBottomPx(): number {
    return this.safeBottomPx;
  }

  getPlatformLabel(): string {
    if (BUILD_PLATFORM === 'xhs') return '小红书小工具';
    if (BUILD_PLATFORM === 'douyin') return '抖音小站';
    return '手机 H5 版';
  }

  /** 启动时预热存储与窗口安全区（Web / 小红书 / 抖音） */
  async init(keys: string[]): Promise<void> {
    if (this.storageReady) return;
    this.storageReady = true;

    if (BUILD_PLATFORM === 'xhs') {
      const miniTool = getXhsMiniTool();
      if (miniTool && typeof miniTool.getWindowInfo === 'function') {
        try {
          const info = await miniTool.getWindowInfo();
          if (info?.safeArea?.top) this.safeTopPx = Math.max(0, info.safeArea.top);
          else if (info?.statusBarHeight) this.safeTopPx = Math.max(0, info.statusBarHeight);
        } catch {
          // 忽略
        }
      }
      if (miniTool) {
        for (const k of keys) {
          let loaded: string | null = null;
          if (typeof miniTool.queryCloudStorage === 'function') {
            try {
              const cloud = await miniTool.queryCloudStorage({ key: k });
              if (cloud && typeof cloud.data === 'string' && cloud.data.length > 0) {
                loaded = cloud.data;
              }
            } catch {
              // 降级本地存储
            }
          }
          if (!loaded && typeof miniTool.getStorage === 'function') {
            try {
              const res = await miniTool.getStorage({ key: k });
              if (res && typeof res.data === 'string') loaded = res.data;
            } catch {
              // 忽略
            }
          }
          if (loaded !== null) this.memoryStore.set(k, loaded);
        }
      }
      return;
    }

    if (BUILD_PLATFORM === 'douyin') {
      const dyApi = getDyGlobal();
      if (!dyApi || typeof dyApi.loadArchive !== 'function') return;
      try {
        const res = await dyApi.loadArchive();
        if (res && res.ok) {
          this.dyArchiveLoaded = true;
          if (res.exist && typeof res.archive === 'string') {
            const parsed = JSON.parse(res.archive) as Record<string, unknown>;
            if (parsed && typeof parsed === 'object') {
              for (const k of Object.keys(parsed)) {
                const v = parsed[k];
                if (typeof v === 'string') this.memoryStore.set(k, v);
              }
            }
          }
        }
      } catch {
        // 读档失败时暂留内存，不覆盖云端进度
      }
      return;
    }

    if (BUILD_PLATFORM === 'web') {
      try {
        for (const k of keys) {
          const val = window.localStorage.getItem(k);
          if (val !== null) this.memoryStore.set(k, val);
        }
      } catch {
        // 隐私模式受限
      }
    }
  }

  storageGet(key: string): string | null {
    if (this.memoryStore.has(key)) return this.memoryStore.get(key) ?? null;
    if (BUILD_PLATFORM === 'web') {
      try {
        const val = window.localStorage.getItem(key);
        if (val !== null) this.memoryStore.set(key, val);
        return val;
      } catch {
        return null;
      }
    }
    return null;
  }

  storageSet(key: string, value: string): void {
    this.memoryStore.set(key, value);
    if (BUILD_PLATFORM === 'xhs') {
      const miniTool = getXhsMiniTool();
      if (miniTool?.setStorage) {
        miniTool.setStorage({ key, data: value }).catch(() => {});
      }
      if (miniTool?.updateCloudStorage) {
        miniTool.updateCloudStorage({ key, data: value }).catch(() => {});
      }
      return;
    }
    if (BUILD_PLATFORM === 'web') {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // 忽略
      }
      return;
    }
    if (BUILD_PLATFORM === 'douyin') {
      if (!this.dyArchiveLoaded || this.dyArchiveTimer !== null) return;
      this.dyArchiveTimer = window.setTimeout(() => {
        this.dyArchiveTimer = null;
        const dyApi = getDyGlobal();
        if (!dyApi || typeof dyApi.saveArchive !== 'function') return;
        const snap: Record<string, string> = {};
        this.memoryStore.forEach((v, k) => {
          snap[k] = v;
        });
        dyApi.saveArchive(JSON.stringify(snap)).catch(() => {});
      }, 3200);
    }
  }

  vibrate(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    if (BUILD_PLATFORM === 'douyin') {
      const now = performance.now();
      if (now - this.dyLastVibrateAt < 75) return;
      this.dyLastVibrateAt = now;
      const dyApi = getDyGlobal();
      if (dyApi && typeof dyApi.vibrateShort === 'function') {
        try {
          dyApi.vibrateShort({ type });
        } catch {
          // 忽略
        }
      }
      return;
    }
    if (BUILD_PLATFORM === 'xhs') {
      const miniTool = getXhsMiniTool();
      if (miniTool?.vibrateShort) {
        miniTool.vibrateShort({ type }).catch(() => {});
      }
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(type === 'heavy' ? 36 : type === 'medium' ? 20 : 12);
      }
    } catch {
      // 忽略
    }
  }

  /**
   * 预写海报临时文件（遵守小红书 JS-MEDIA-001：严禁在 click 里先 await writeTempFile 再 saveImage）
   */
  preparePosterTempFile(dataUrl: string): void {
    this.preparedPosterPath = null;
    this.preparedPosterSource = dataUrl;
    if (BUILD_PLATFORM !== 'xhs') return;
    const miniTool = getXhsMiniTool();
    if (!miniTool || typeof miniTool.writeTempFile !== 'function') return;
    miniTool
      .writeTempFile({ data: dataUrl })
      .then((res) => {
        if (this.preparedPosterSource === dataUrl && res?.filePath) {
          this.preparedPosterPath = res.filePath;
        }
      })
      .catch(() => {});
  }

  /**
   * 绑定体检单保存按钮：小红书在 click 顶层同步直调 saveImageToPhotosAlbum
   */
  bindSavePosterButton(
    button: HTMLButtonElement,
    getDataUrl: () => string,
    filename: string,
    onStatus: (msg: string) => void,
  ): void {
    if (BUILD_PLATFORM === 'xhs') {
      button.addEventListener('click', () => {
        const miniTool = getXhsMiniTool();
        if (!miniTool || typeof miniTool.saveImageToPhotosAlbum !== 'function') {
          onStatus('请长按上方体检单图片保存至相册');
          return;
        }
        const filePath = this.preparedPosterPath || getDataUrl();
        miniTool
          .saveImageToPhotosAlbum({ filePath })
          .then(() => onStatus('体检单已保存到系统相册！'))
          .catch(() => onStatus('未获得相册权限，请长按图片保存'));
      });
      return;
    }

    if (BUILD_PLATFORM === 'web') {
      button.addEventListener('click', () => {
        try {
          const a = document.createElement('a');
          a.href = getDataUrl();
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          onStatus('已保存 PNG 体检单');
        } catch {
          onStatus('请长按或右键保存上方图片');
        }
      });
      return;
    }

    button.addEventListener('click', () => {
      onStatus('可直接截屏分享到评论区');
    });
  }

  /** 小红书一键带图发笔记晒体检单 */
  async postNoteWithPoster(title: string, content: string, fallbackDataUrl: string): Promise<string> {
    if (BUILD_PLATFORM !== 'xhs') return '仅小红书小工具支持一键发笔记';
    const miniTool = getXhsMiniTool();
    if (!miniTool || typeof miniTool.postNote !== 'function') {
      return '当前小红书版本暂不支持直发笔记，可先保存图片再发布';
    }
    try {
      const img = this.preparedPosterPath || fallbackDataUrl;
      await miniTool.postNote({
        title,
        content,
        images: [img],
        imagePaths: [img],
      });
      return '已唤起小红书笔记发布页！';
    } catch {
      return '已取消或暂不可用，可先保存图片发笔记';
    }
  }

  /** 小红书提交排行榜成绩（apiCloudStore） */
  async submitScore(score: number): Promise<void> {
    if (BUILD_PLATFORM !== 'xhs') return;
    const miniTool = getXhsMiniTool();
    if (!miniTool || typeof miniTool.submitScore !== 'function') return;
    try {
      await miniTool.submitScore({ score: Math.max(0, Math.round(score)) });
    } catch {
      // 未开通或低版本静默忽略
    }
  }

  /** 小红书读取排行榜 */
  async fetchLeaderboard(myBestScore: number): Promise<{ entries: RankEntry[]; myRankText: string; isLive: boolean }> {
    if (BUILD_PLATFORM === 'xhs') {
      const miniTool = getXhsMiniTool();
      if (miniTool && typeof miniTool.getRankList === 'function') {
        try {
          const res = await miniTool.getRankList({ limit: 10 });
          const raw = res?.list || res?.data || [];
          const entries: RankEntry[] = raw.map((item, idx) => ({
            rank: item.rank ?? idx + 1,
            nickname: item.nickname || item.nickName || `身体探索家 #${idx + 1}`,
            score: item.score ?? 0,
            isMe: Boolean(item.isSelf),
          }));
          let myRankText = myBestScore > 0 ? `我的最高分：${myBestScore} 分` : '完成急诊或器官挑战即可上榜';
          if (typeof miniTool.getMyRank === 'function') {
            try {
              const mine = await miniTool.getMyRank();
              if (mine && typeof mine.rank === 'number' && mine.rank > 0) {
                myRankText = `当前第 ${mine.rank} 名 · ${mine.score ?? myBestScore} 分`;
              }
            } catch {
              // 忽略
            }
          }
          if (entries.length > 0) {
            return { entries, myRankText, isLive: true };
          }
        } catch {
          // 降级本地展示
        }
      }
    }
    return {
      entries: [
        { rank: 1, nickname: '你（当前档案）', score: myBestScore, isMe: true },
      ],
      myRankText: myBestScore > 0 ? `本机最高养护分：${myBestScore} 分` : '快去点亮器官和急诊拿高分吧！',
      isLive: false,
    };
  }

  /** 小红书官方免费大模型：和 Q 版器官聊两句 */
  async askOrganAi(systemPrompt: string, userQuestion: string): Promise<string | null> {
    if (BUILD_PLATFORM !== 'xhs') return null;
    const ai = getXhs()?.AI;
    if (!ai || typeof ai.createModel !== 'function') return null;
    try {
      const model = ai.createModel(XHS_AI_MODEL);
      const res = await model.generateText({
        messages: [
          {
            role: 'system',
            content:
              systemPrompt +
              ' 要求：用可爱、温暖、第一人称的简体中文回复，控制在 90 字以内；科学严谨，不提供个体医疗诊断、处方或用药建议，遇到具体不适提醒咨询医生。',
          },
          { role: 'user', content: userQuestion },
        ],
        temperature: 0.65,
        max_output_tokens: 240,
      });
      const text = res?.choices?.[0]?.message?.content || res?.text || '';
      return text.trim() || null;
    } catch {
      return null;
    }
  }

  /** 小红书赞赏作者 */
  async rewardAuthor(): Promise<string> {
    if (BUILD_PLATFORM !== 'xhs') return '';
    const miniTool = getXhsMiniTool();
    if (!miniTool || typeof miniTool.rewardAuthor !== 'function') {
      return '感谢喜欢！点右上角可关注作者追更下一批器官～';
    }
    try {
      await miniTool.rewardAuthor();
      return '谢谢请器官们喝温水！';
    } catch {
      return '心意收到啦，记得多喝温水早点睡～';
    }
  }

  enableCloseRetention(enabled: boolean): void {
    if (BUILD_PLATFORM !== 'xhs') return;
    const miniTool = getXhsMiniTool();
    if (miniTool?.setCloseRetentionEnabled) {
      miniTool.setCloseRetentionEnabled({ enabled }).catch(() => {});
    }
  }

  /** Web/XHS 挑战链接分享 */
  async shareChallenge(caseId?: string): Promise<string> {
    if (BUILD_PLATFORM === 'xhs') {
      const miniTool = getXhsMiniTool();
      if (miniTool?.share) {
        try {
          await miniTool.share({
            title: '活体身体说明书 · 一起来拼装 Q 版器官！',
            content: '原来心跳不是大脑发的指令、肾脏每天洗 9 桶半水！你也来测测身体了解度～',
          });
          return '已唤起分享面板';
        } catch {
          return '可点击右上角分享给好友';
        }
      }
      return '可点击右上角分享给好友';
    }
    if (BUILD_PLATFORM === 'web') {
      try {
        const url = new URL(window.location.href);
        if (caseId) url.searchParams.set('case', caseId);
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url.toString());
          return '已复制挑战链接，发给朋友一起玩吧！';
        }
      } catch {
        // 忽略
      }
    }
    return '截图发给朋友一起挑战吧！';
  }

  getLaunchCaseFromUrl(): string | null {
    if (BUILD_PLATFORM !== 'web') return null;
    try {
      const p = new URLSearchParams(window.location.search).get('case');
      return p && p.length <= 32 ? p : null;
    } catch {
      return null;
    }
  }
}

export const platform = new PlatformAdapter();
