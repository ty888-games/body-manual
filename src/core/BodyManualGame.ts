import { SoundEngine } from '../audio/SoundEngine';
import { ProgressStore } from './ProgressStore';
import { DISCLAIMER_TEXT, ER_CASES, ER_CASE_MAP, ORGANS, ORGAN_MAP, getMasteryTitle } from '../data/bodyData';
import { ErCaseGame } from '../minigames/ErCaseGame';
import { OrganAssemblyStage } from '../minigames/OrganAssembly';
import { OrganWorkGame } from '../minigames/OrganWorkGames';
import { platform } from '../platform/PlatformAdapter';
import {
  PALETTE,
  drawButton,
  drawCuteBodySilhouette,
  drawCuteOrgan,
  drawPaperBackground,
  drawWrappedText,
  fillRoundedRect,
} from '../renderers/drawUtils';
import { renderPosterToCanvas } from '../renderers/PosterRenderer';
import type { ErCaseId, OrganId, RankEntry, SafeRect } from '../types';

export type ScreenMode =
  | 'home'
  | 'organ_assembly'
  | 'organ_work'
  | 'organ_card'
  | 'organ_chat'
  | 'er_hub'
  | 'er_play'
  | 'er_result'
  | 'poster'
  | 'leaderboard';

interface HitRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HostHooks {
  onScreenChange?: (mode: ScreenMode, organId: OrganId | null) => void;
  onStatusToast?: (msg: string) => void;
}

/**
 * 《活体身体说明书》核心 Canvas 2D 游戏控制器
 * 100% 统一驱动 Web H5、小红书小工具、抖音小站详情页。
 */
export class BodyManualGame {
  readonly progress = new ProgressStore();
  readonly sound = new SoundEngine();

  private mode: ScreenMode = 'home';
  private activeOrgan: OrganId = 'heart';
  private activeEr: ErCaseId = 'earstone';
  private lastScore = 0;
  private time = 0;
  private font = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

  private assemblyStage: OrganAssemblyStage | null = null;
  private workGame: OrganWorkGame | null = null;
  private erGame: ErCaseGame | null = null;

  private chatMessages: Array<{ from: 'organ' | 'user'; text: string }> = [];
  private chatLoading = false;

  private rankEntries: RankEntry[] = [];
  private myRankText = '加载中…';
  private rankIsLive = false;

  private hits: HitRect[] = [];
  private box: SafeRect = { left: 0, top: 0, right: 720, bottom: 1280 };
  private hooks: HostHooks;
  private toastMsg = '';
  private toastTimer = 0;

  constructor(hooks: HostHooks = {}) {
    this.hooks = hooks;
  }

  setFont(fontFamily: string): void {
    this.font = fontFamily;
  }

  getMode(): ScreenMode {
    return this.mode;
  }

  getActiveOrgan(): OrganId {
    return this.activeOrgan;
  }

  async boot(): Promise<void> {
    await this.progress.load();
    this.sound.syncFromStorage();
    const launchCase = platform.getLaunchCaseFromUrl();
    if (launchCase && launchCase in ER_CASE_MAP) {
      this.startErCase(launchCase as ErCaseId);
    }
  }

  showCanvasToast(msg: string): void {
    this.toastMsg = msg;
    this.toastTimer = 2.6;
    this.hooks.onStatusToast?.(msg);
  }

  setLayout(box: SafeRect): void {
    this.box = box;
    this.assemblyStage?.layout(box);
    this.workGame?.layout(box);
    this.erGame?.layout(box);
  }

  private setMode(next: ScreenMode): void {
    this.mode = next;
    this.hits = [];
    this.hooks.onScreenChange?.(next, this.activeOrgan);
  }

  startOrganAssembly(id: OrganId): void {
    this.activeOrgan = id;
    this.assemblyStage = new OrganAssemblyStage(id, this.sound);
    this.assemblyStage.layout(this.box);
    this.setMode('organ_assembly');
  }

  startOrganWork(id: OrganId): void {
    this.activeOrgan = id;
    this.workGame = new OrganWorkGame(id, this.sound);
    this.workGame.layout(this.box);
    this.setMode('organ_work');
  }

  openOrganCard(id: OrganId): void {
    this.activeOrgan = id;
    this.lastScore = this.progress.getOrganScore(id) || 90;
    this.setMode('organ_card');
  }

  openOrganChat(id: OrganId): void {
    this.activeOrgan = id;
    const spec = ORGAN_MAP[id];
    this.chatMessages = [
      { from: 'organ', text: `嗨！我是你的${spec.name}～${spec.quote}` },
    ];
    this.chatLoading = false;
    this.setMode('organ_chat');
  }

  async sendChatQuestion(question: string, presetAnswer?: string): Promise<void> {
    if (this.chatLoading) return;
    const cleanQ = question.trim();
    if (!cleanQ) return;
    this.sound.playClick();
    this.chatMessages.push({ from: 'user', text: cleanQ });
    if (this.chatMessages.length > 6) this.chatMessages.splice(0, this.chatMessages.length - 6);

    if (presetAnswer && !platform.supportsAiChat) {
      this.chatMessages.push({ from: 'organ', text: presetAnswer });
      this.sound.playGood();
      return;
    }

    if (platform.supportsAiChat) {
      this.chatLoading = true;
      const spec = ORGAN_MAP[this.activeOrgan];
      const aiReply = await platform.askOrganAi(spec.aiSystemPrompt, cleanQ);
      this.chatLoading = false;
      const finalReply = aiReply || presetAnswer || spec.presetQAs[0].answer;
      this.chatMessages.push({ from: 'organ', text: finalReply });
      this.sound.playGood();
      return;
    }

    const spec = ORGAN_MAP[this.activeOrgan];
    this.chatMessages.push({ from: 'organ', text: presetAnswer || spec.presetQAs[0].answer });
    this.sound.playGood();
  }

  openErHub(): void {
    this.setMode('er_hub');
  }

  startErCase(id: ErCaseId): void {
    this.activeEr = id;
    this.erGame = new ErCaseGame(id, this.sound);
    this.erGame.layout(this.box);
    this.setMode('er_play');
  }

  openPoster(): void {
    this.setMode('poster');
  }

  async openLeaderboard(): Promise<void> {
    this.setMode('leaderboard');
    this.myRankText = '正在读取排行榜…';
    const res = await platform.fetchLeaderboard(this.progress.getTotalScore());
    this.rankEntries = res.entries;
    this.myRankText = res.myRankText;
    this.rankIsLive = res.isLive;
  }

  goHome(): void {
    this.assemblyStage = null;
    this.workGame = null;
    this.erGame = null;
    this.setMode('home');
  }

  update(dt: number): void {
    this.time += dt;
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);

    if (this.mode === 'organ_assembly' && this.assemblyStage) {
      this.assemblyStage.update(dt);
    } else if (this.mode === 'organ_work' && this.workGame) {
      const res = this.workGame.update(dt);
      if (res) {
        this.lastScore = res.score;
        this.progress.recordOrganComplete(this.activeOrgan, res.score);
        this.workGame = null;
        this.setMode('organ_card');
      }
    } else if (this.mode === 'er_play' && this.erGame) {
      const res = this.erGame.update(dt);
      if (res) {
        this.lastScore = res.score;
        this.progress.recordErComplete(res.caseId, res.score);
        this.erGame = null;
        this.setMode('er_result');
      }
    }
  }

  onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    this.sound.unlock();

    if (this.mode === 'organ_assembly' && this.assemblyStage) {
      const act = this.assemblyStage.onPointer(type, x, y);
      if (act === 'back') this.goHome();
      else if (act === 'next') this.startOrganWork(this.activeOrgan);
      return;
    }

    if (this.mode === 'organ_work' && this.workGame) {
      const act = this.workGame.onPointer(type, x, y);
      if (act === 'back') this.goHome();
      return;
    }

    if (this.mode === 'er_play' && this.erGame) {
      const act = this.erGame.onPointer(type, x, y);
      if (act === 'back') this.openErHub();
      return;
    }

    if (type !== 'down') return;

    // 通用画布按钮命中检测
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        this.handleHit(h.id);
        return;
      }
    }
  }

  private handleHit(id: string): void {
    if (id === 'toggle_sound') {
      const on = this.sound.toggle();
      this.showCanvasToast(on ? '音效已开启' : '已静音');
      return;
    }
    if (id === 'go_home') {
      this.sound.playClick();
      this.goHome();
      return;
    }
    if (id === 'open_er') {
      this.sound.playClick();
      this.openErHub();
      return;
    }
    if (id === 'open_poster') {
      this.sound.playClick();
      this.openPoster();
      return;
    }
    if (id === 'open_rank') {
      this.sound.playClick();
      void this.openLeaderboard();
      return;
    }
    if (id.startsWith('organ:')) {
      this.sound.playClick();
      const orgId = id.slice(6) as OrganId;
      if (this.progress.isOrganLit(orgId)) {
        this.openOrganCard(orgId);
      } else {
        this.startOrganAssembly(orgId);
      }
      return;
    }
    if (id === 'replay_organ') {
      this.sound.playClick();
      this.startOrganAssembly(this.activeOrgan);
      return;
    }
    if (id === 'open_chat') {
      this.sound.playClick();
      this.openOrganChat(this.activeOrgan);
      return;
    }
    if (id === 'back_organ_card') {
      this.sound.playClick();
      this.setMode('organ_card');
      return;
    }
    if (id.startsWith('qa:')) {
      const idx = Number(id.slice(3));
      const spec = ORGAN_MAP[this.activeOrgan];
      const qa = spec.presetQAs[idx];
      if (qa) {
        void this.sendChatQuestion(qa.question, qa.answer);
      }
      return;
    }
    if (id.startsWith('er:')) {
      this.sound.playClick();
      const cid = id.slice(3) as ErCaseId;
      this.startErCase(cid);
      return;
    }
    if (id === 'next_er') {
      this.sound.playClick();
      const curIdx = ER_CASES.findIndex((c) => c.id === this.activeEr);
      const next = ER_CASES[(curIdx + 1) % ER_CASES.length];
      this.startErCase(next.id);
      return;
    }
    if (id === 'douyin_screenshot_tip') {
      this.sound.playGood();
      this.showCanvasToast('已就绪！直接系统截屏即可发评论区晒证～');
    }
  }

  private addHit(id: string, x: number, y: number, w: number, h: number): void {
    this.hits.push({ id, x, y, w, h });
  }

  render(ctx: CanvasRenderingContext2D, fullW: number, fullH: number): void {
    drawPaperBackground(ctx, fullW, fullH);
    this.hits = [];

    if (this.mode === 'organ_assembly' && this.assemblyStage) {
      this.assemblyStage.render(ctx, this.box, this.font);
    } else if (this.mode === 'organ_work' && this.workGame) {
      this.workGame.render(ctx, this.box, this.font);
    } else if (this.mode === 'er_play' && this.erGame) {
      this.erGame.render(ctx, this.box, this.font);
    } else if (this.mode === 'home') {
      this.renderHome(ctx);
    } else if (this.mode === 'organ_card') {
      this.renderOrganCard(ctx);
    } else if (this.mode === 'organ_chat') {
      this.renderOrganChat(ctx);
    } else if (this.mode === 'er_hub') {
      this.renderErHub(ctx);
    } else if (this.mode === 'er_result') {
      this.renderErResult(ctx);
    } else if (this.mode === 'poster') {
      this.renderPosterScreen(ctx);
    } else if (this.mode === 'leaderboard') {
      this.renderLeaderboard(ctx);
    }

    // 轻画布内浮条（不用原生 Toast，三端安全）
    if (this.toastTimer > 0 && this.toastMsg) {
      const w = this.box.right - this.box.left;
      const cx = this.box.left + w / 2;
      const tw = Math.min(w - 40, Math.max(260, this.toastMsg.length * 24 + 48));
      const ty = this.box.top + 86;
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.toastTimer * 1.5);
      fillRoundedRect(ctx, cx - tw / 2, ty, tw, 52, 26, 'rgba(61, 46, 42, 0.9)');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 21px ${this.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.toastMsg, cx, ty + 26);
      ctx.restore();
    }
  }

  private renderHome(ctx: CanvasRenderingContext2D): void {
    const b = this.box;
    const w = b.right - b.left;
    const h = b.bottom - b.top;
    const cx = b.left + w / 2;

    // 顶部标题与进度
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 36px ${this.font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('活体身体说明书', b.left + 18, b.top + 36);

    const litCount = this.progress.getLitCount();
    const badgeText = `已点亮 ${litCount}/6 · ${this.progress.getTotalScore()}分`;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    ctx.fillText(badgeText, b.left + 18, b.top + 70);

    // 右上角声音按钮（纯文字确保各端字体清晰一致）
    const sndX = b.right - 114;
    const sndY = b.top + 14;
    drawButton(ctx, sndX, sndY, 100, 50, this.sound.isEnabled() ? '音效 开' : '已静音', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 20,
      fontFamily: this.font,
      radius: 16,
      shadow: false,
    });
    this.addHit('toggle_sound', sndX, sndY, 100, 50);

    // 温和引导横幅
    const tipY = b.top + 96;
    fillRoundedRect(ctx, b.left + 16, tipY, w - 32, 54, 16, '#FFF7E8', '#E9CFA3', 2);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      litCount >= 6
        ? '6 大器官全部点亮啦！去生成体检单或挑战身体急诊吧'
        : '点击人体或下方任意器官：拼装归位 + 玩专属开工小游戏',
      cx,
      tipY + 27,
    );

    // 主舞台：Q版人体标本台
    const bottomPad = platform.isDouyin ? 42 : 12;
    const footerH = 198 + bottomPad;
    const bodyTop = tipY + 62;
    const bodyAvailH = Math.max(300, b.bottom - footerH - bodyTop);
    const bodyH = Math.min(bodyAvailH, 580);
    const bodyW = Math.min(w * 0.86, bodyH * 0.72);
    const bodyX = cx - bodyW / 2;
    const bodyY = bodyTop + (bodyAvailH - bodyH) * 0.35;

    drawCuteBodySilhouette(ctx, bodyX, bodyY, bodyW, bodyH, this.time);

    // 在人体上按解剖相对位置绘制 6 大可点击器官（先画肺再画心脏，让心脏自然浮在左肺心切迹前）
    const renderOrder: OrganId[] = ['lung', 'liver', 'stomach', 'kidney', 'heart', 'eye'];
    for (const id of renderOrder) {
      const org = ORGAN_MAP[id];
      const ox = bodyX + org.bodyX * bodyW;
      const oy = bodyY + org.bodyY * bodyH;
      const lit = this.progress.isOrganLit(id);
      const r = org.radius * (bodyW / 440);

      if (!lit) {
        const pulse = 1 + Math.sin(this.time * 3.4 + org.name.length) * 0.08;
        ctx.save();
        ctx.beginPath();
        ctx.arc(ox, oy, (r + 6) * pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(242, 184, 87, 0.16)';
        ctx.fill();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = org.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      drawCuteOrgan(ctx, id, ox, oy, r * 1.05, { lit, time: this.time });
      this.addHit(`organ:${id}`, ox - Math.max(36, r), oy - Math.max(36, r), Math.max(72, r * 2), Math.max(72, r * 2));
    }

    // 快捷器官胶囊选择排（防拇指误触，一眼看出哪些已点亮）
    const chipRowY = b.bottom - 188 - bottomPad;
    const chipGap = 8;
    const chipW = (w - 32 - chipGap * 5) / 6;
    ORGANS.forEach((org, idx) => {
      const x = b.left + 16 + idx * (chipW + chipGap);
      const lit = this.progress.isOrganLit(org.id);
      fillRoundedRect(
        ctx,
        x,
        chipRowY,
        chipW,
        74,
        16,
        lit ? '#FFF9EE' : PALETTE.card,
        lit ? org.color : PALETTE.cardBorder,
        lit ? 3 : 2,
      );
      drawCuteOrgan(ctx, org.id, x + chipW / 2, chipRowY + 28, 19, { lit, time: this.time });
      ctx.fillStyle = lit ? PALETTE.ink : PALETTE.inkMute;
      ctx.font = `800 17px ${this.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shortName = org.id === 'stomach' ? '胃肠' : org.name;
      ctx.fillText(lit ? `${shortName}✓` : shortName, x + chipW / 2, chipRowY + 58);
      this.addHit(`organ:${org.id}`, x, chipRowY, chipW, 74);
    });

    // 底部主功能区（抖音端抬高并内缩避让宿主右下角静音按钮）
    const navY = b.bottom - 98 - bottomPad;
    const navPadX = platform.isDouyin ? 28 : 16;
    const navGap = 12;
    const showRank = !platform.isDouyin;
    const btnCount = showRank ? 3 : 2;
    const navW = (w - navPadX * 2 - navGap * (btnCount - 1)) / btnCount;

    const erDone = this.progress.getErCompletedCount();
    drawButton(ctx, b.left + navPadX, navY, navW, 80, `身体急诊室 ${erDone}/6`, {
      bg: PALETTE.lavender,
      fg: '#FFFFFF',
      border: PALETTE.ink,
      fontSize: showRank ? 21 : 24,
      fontFamily: this.font,
      radius: 20,
    });
    this.addHit('open_er', b.left + navPadX, navY, navW, 80);

    const posterX = b.left + navPadX + navW + navGap;
    drawButton(ctx, posterX, navY, navW, 80, '生成体检单', {
      bg: PALETTE.coral,
      fg: '#FFFFFF',
      border: PALETTE.ink,
      fontSize: showRank ? 21 : 24,
      fontFamily: this.font,
      radius: 20,
    });
    this.addHit('open_poster', posterX, navY, navW, 80);

    if (showRank) {
      const rankX = posterX + navW + navGap;
      drawButton(ctx, rankX, navY, navW, 80, platform.isXhs ? '小红书排行' : '我的记录', {
        bg: PALETTE.gold,
        fg: PALETTE.ink,
        border: PALETTE.ink,
        fontSize: 21,
        fontFamily: this.font,
        radius: 20,
      });
      this.addHit('open_rank', rankX, navY, navW, 80);
    }

    // 底部细小科普角标
    ctx.fillStyle = PALETTE.inkMute;
    ctx.font = `600 14px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.fillText('健康说明书 · 仅供知识科普，不作个体医疗诊断建议', cx, b.bottom - 10);
  }

  private renderOrganCard(ctx: CanvasRenderingContext2D): void {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    const spec = ORGAN_MAP[this.activeOrgan];

    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, '← 主舞台', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false,
    });
    this.addHit('go_home', b.left + 14, b.top + 12, 112, 52);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 30px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✨ ${spec.name} · 说明书已点亮`, cx + 36, b.top + 38);

    // 顶部主卡片
    const cardX = b.left + 18;
    const cardW = w - 36;
    const cardY = b.top + 78;
    fillRoundedRect(ctx, cardX, cardY, cardW, 210, 26, '#FFFDF8', spec.color, 3.5);
    drawCuteOrgan(ctx, spec.id, cardX + 90, cardY + 105, 62, { lit: true, time: this.time, mood: 'wink' });

    ctx.fillStyle = spec.color;
    ctx.font = `800 20px ${this.font}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${spec.system} · 得分 ${this.progress.getOrganScore(spec.id) || this.lastScore}`, cardX + 172, cardY + 42);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 32px ${this.font}`;
    ctx.fillText(spec.nickname, cardX + 172, cardY + 84);

    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    drawWrappedText(ctx, `“${spec.quote}”`, cardX + 172, cardY + 114, cardW - 190, 28, 3);

    // 3 条结构与机制要点
    const kpY = cardY + 228;
    fillRoundedRect(ctx, cardX, kpY, cardW, 332, 24, PALETTE.card, PALETTE.cardBorder, 2.5);
    ctx.fillStyle = '#C94E4E';
    ctx.font = `800 22px ${this.font}`;
    ctx.textAlign = 'left';
    ctx.fillText('📖 核心解剖与运转真相', cardX + 22, kpY + 32);

    spec.keyPoints.forEach((pt, idx) => {
      const py = kpY + 66 + idx * 66;
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.arc(cardX + 32, py + 12, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `600 20px ${this.font}`;
      drawWrappedText(ctx, pt, cardX + 52, py, cardW - 74, 26, 2);
    });

    // 护体小贴士
    const careY = kpY + 266;
    fillRoundedRect(ctx, cardX + 16, careY, cardW - 32, 54, 14, '#EEF8F2');
    ctx.fillStyle = '#2D6A4F';
    ctx.font = `700 18px ${this.font}`;
    drawWrappedText(ctx, `💚 养护建议：${spec.careTip}`, cardX + 28, careY + 10, cardW - 56, 22, 2);

    // 底部按钮：和器官聊两句 + 再玩一次
    const btnY = b.bottom - 104;
    const gap = 14;
    const bw = (cardW - gap) / 2;
    drawButton(
      ctx,
      cardX,
      btnY,
      bw,
      82,
      platform.supportsAiChat ? '💬 和它 AI 聊两句' : '💬 问它冷知识',
      {
        bg: PALETTE.sky,
        fg: '#FFFFFF',
        border: PALETTE.ink,
        fontSize: 23,
        fontFamily: this.font,
      },
    );
    this.addHit('open_chat', cardX, btnY, bw, 82);

    drawButton(ctx, cardX + bw + gap, btnY, bw, 82, '🔄 再玩一次', {
      bg: spec.color,
      fg: '#FFFFFF',
      border: PALETTE.ink,
      fontSize: 23,
      fontFamily: this.font,
    });
    this.addHit('replay_organ', cardX + bw + gap, btnY, bw, 82);
  }

  private renderOrganChat(ctx: CanvasRenderingContext2D): void {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    const spec = ORGAN_MAP[this.activeOrgan];

    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, '← 返回', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false,
    });
    this.addHit('back_organ_card', b.left + 14, b.top + 12, 112, 52);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 28px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      platform.supportsAiChat ? `✨ 和 Q 版${spec.name} AI 对话` : `💬 问问 Q 版${spec.name}`,
      cx + 30,
      b.top + 38,
    );

    // 对话气泡区
    const chatX = b.left + 16;
    const chatW = w - 32;
    const chatY = b.top + 76;
    const presetReserve = platform.supportsAiChat ? 290 : 250;
    const chatH = Math.max(240, b.bottom - chatY - presetReserve);
    fillRoundedRect(ctx, chatX, chatY, chatW, chatH, 24, PALETTE.card, PALETTE.cardBorder, 2.5);

    let cursorY = chatY + 20;
    for (const msg of this.chatMessages) {
      const isUser = msg.from === 'user';
      const maxBubbleW = chatW - 96;
      const linesEst = Math.max(1, Math.min(4, Math.ceil((msg.text.length * 21) / (maxBubbleW - 32))));
      const bh = linesEst * 28 + 24;
      if (cursorY + bh > chatY + chatH - 16) break;
      const bx = isUser ? chatX + chatW - maxBubbleW - 18 : chatX + 18;
      fillRoundedRect(
        ctx,
        bx,
        cursorY,
        maxBubbleW,
        bh,
        18,
        isUser ? '#E8F3FA' : '#FFF4E2',
        isUser ? '#A7CEE8' : '#E8CFA6',
        2,
      );
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `600 20px ${this.font}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      drawWrappedText(ctx, msg.text, bx + 16, cursorY + 12, maxBubbleW - 32, 28, 4);
      cursorY += bh + 12;
    }

    if (this.chatLoading) {
      ctx.fillStyle = PALETTE.inkMute;
      ctx.font = `700 20px ${this.font}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${spec.name}正在认真思考回答中…`, cx, chatY + chatH - 28);
    }

    // 预设好奇提问气泡（三端都能一键点，抖音零自由输入完美合规）
    const qaStartY = chatY + chatH + 14;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 19px ${this.font}`;
    ctx.textAlign = 'left';
    ctx.fillText('点一个大家最好奇的问题：', chatX + 4, qaStartY);

    spec.presetQAs.forEach((qa, idx) => {
      const qy = qaStartY + 28 + idx * 66;
      drawButton(ctx, chatX, qy, chatW, 56, `Q：${qa.question}`, {
        bg: '#FFFDF8',
        fg: PALETTE.ink,
        border: spec.color,
        fontSize: 20,
        fontFamily: this.font,
        radius: 16,
        shadow: false,
      });
      this.addHit(`qa:${idx}`, chatX, qy, chatW, 56);
    });
  }

  private renderErHub(ctx: CanvasRenderingContext2D): void {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;

    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, '← 主舞台', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false,
    });
    this.addHit('go_home', b.left + 14, b.top + 12, 112, 52);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 32px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚑 身体急诊室', cx + 28, b.top + 38);

    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 20px ${this.font}`;
    ctx.fillText(
      `已排雷 ${this.progress.getErCompletedCount()}/6 · 急诊总分 ${this.progress.getTotalErScore()}`,
      cx,
      b.top + 82,
    );

    const listX = b.left + 16;
    const listW = w - 32;
    const startY = b.top + 108;
    const availH = b.bottom - startY - 24;
    const rowH = Math.min(134, Math.floor((availH - 5 * 12) / 6));

    ER_CASES.forEach((c, idx) => {
      const y = startY + idx * (rowH + 12);
      const best = this.progress.getErScore(c.id);
      fillRoundedRect(
        ctx,
        listX,
        y,
        listW,
        rowH,
        22,
        best > 0 ? '#F4FBF7' : PALETTE.card,
        best > 0 ? PALETTE.mint : PALETTE.cardBorder,
        2.5,
      );

      fillRoundedRect(ctx, listX + 16, y + 18, 96, 32, 12, c.color);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 16px ${this.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.tag, listX + 64, y + 34);

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 25px ${this.font}`;
      ctx.textAlign = 'left';
      ctx.fillText(c.title, listX + 124, y + 34);

      ctx.fillStyle = PALETTE.inkSoft;
      ctx.font = `600 18px ${this.font}`;
      ctx.textBaseline = 'top';
      drawWrappedText(ctx, c.symptom, listX + 18, y + 60, listW - 140, 24, 2);

      // 右侧按钮标签
      const badgeX = listX + listW - 114;
      fillRoundedRect(
        ctx,
        badgeX,
        y + rowH / 2 - 24,
        98,
        48,
        16,
        best > 0 ? '#6BB8A8' : c.color,
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 19px ${this.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(best > 0 ? `${best}分` : '接诊 →', badgeX + 49, y + rowH / 2);

      this.addHit(`er:${c.id}`, listX, y, listW, rowH);
    });
  }

  private renderErResult(ctx: CanvasRenderingContext2D): void {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;
    const spec = ER_CASE_MAP[this.activeEr];

    const cardX = b.left + 18;
    const cardW = w - 36;
    const cardY = b.top + 48;

    fillRoundedRect(ctx, cardX, cardY, cardW, 560, 28, PALETTE.card, spec.color, 3.5);

    fillRoundedRect(ctx, cx - 96, cardY + 28, 192, 42, 20, '#EEF8F2', PALETTE.mint, 2);
    ctx.fillStyle = '#2D6A4F';
    ctx.font = `800 22px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✅ 急诊处置 +${this.lastScore} 分`, cx, cardY + 49);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 32px ${this.font}`;
    ctx.fillText(spec.truthTitle, cx, cardY + 112);

    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 22px ${this.font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, spec.truthSummary, cardX + 28, cardY + 152, cardW - 56, 34, 6);

    fillRoundedRect(ctx, cardX + 24, cardY + 372, cardW - 48, 108, 18, '#FFF7E8', '#E9CFA3', 2);
    ctx.fillStyle = '#9E6126';
    ctx.font = `700 20px ${this.font}`;
    drawWrappedText(ctx, `🩺 实用提醒：${spec.careNote}`, cardX + 40, cardY + 388, cardW - 80, 28, 3);

    ctx.fillStyle = PALETTE.inkMute;
    ctx.font = `600 16px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.fillText(DISCLAIMER_TEXT, cx, cardY + 518);

    const btnY = b.bottom - 104;
    const gap = 14;
    const bw = (cardW - gap) / 2;
    drawButton(ctx, cardX, btnY, bw, 82, '← 急诊列表', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.ink,
      fontSize: 23,
      fontFamily: this.font,
    });
    this.addHit('open_er', cardX, btnY, bw, 82);

    drawButton(ctx, cardX + bw + gap, btnY, bw, 82, '下一位患者 →', {
      bg: spec.color,
      fg: '#FFFFFF',
      border: PALETTE.ink,
      fontSize: 23,
      fontFamily: this.font,
    });
    this.addHit('next_er', cardX + bw + gap, btnY, bw, 82);
  }

  private renderPosterScreen(ctx: CanvasRenderingContext2D): void {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;

    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, '← 主舞台', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false,
    });
    this.addHit('go_home', b.left + 14, b.top + 12, 112, 52);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 28px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('📋 我的身体了解度体检单', cx + 34, b.top + 38);

    // 保持 3:4 比例直接把体检单画进画布（抖音清爽截屏，Web/XHS 底部叠原生保存/发笔记按钮）
    const bottomReserve = platform.isDouyin ? 104 : 158;
    const availH = Math.max(360, b.bottom - (b.top + 78) - bottomReserve);
    const availW = w - 36;
    const scale = Math.min(availW / 900, availH / 1200);
    const pw = 900 * scale;
    const ph = 1200 * scale;
    const px = cx - pw / 2;
    const py = b.top + 78 + (availH - ph) / 2;

    ctx.save();
    fillRoundedRect(ctx, px - 4, py - 4, pw + 8, ph + 8, 22, '#FFFFFF', PALETTE.ink, 3);
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    renderPosterToCanvas(ctx, 900, 1200, this.progress, this.font);
    ctx.restore();

    if (platform.isDouyin) {
      drawButton(ctx, b.left + 24, b.bottom - 94, w - 48, 76, '📸 截屏晒到抖音评论区吧！', {
        bg: PALETTE.coral,
        fg: '#FFFFFF',
        border: PALETTE.ink,
        fontSize: 24,
        fontFamily: this.font,
      });
      this.addHit('douyin_screenshot_tip', b.left + 24, b.bottom - 94, w - 48, 76);
    }
  }

  private renderLeaderboard(ctx: CanvasRenderingContext2D): void {
    const b = this.box;
    const w = b.right - b.left;
    const cx = b.left + w / 2;

    drawButton(ctx, b.left + 14, b.top + 12, 112, 52, '← 主舞台', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 21,
      fontFamily: this.font,
      radius: 16,
      shadow: false,
    });
    this.addHit('go_home', b.left + 14, b.top + 12, 112, 52);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 30px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(platform.isXhs ? '🏆 小红书养护排行榜' : '🏆 我的身体探索记录', cx + 30, b.top + 38);

    const cardX = b.left + 18;
    const cardW = w - 36;
    fillRoundedRect(ctx, cardX, b.top + 82, cardW, 116, 22, '#FFF7E8', '#E5C697', 2.5);
    ctx.fillStyle = '#C94E4E';
    ctx.font = `900 28px ${this.font}`;
    ctx.fillText(getMasteryTitle(this.progress.getLitCount(), this.progress.getTotalErScore()), cx, b.top + 122);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `700 21px ${this.font}`;
    ctx.fillText(this.myRankText, cx, b.top + 166);

    const listY = b.top + 216;
    const listH = Math.max(300, b.bottom - listY - 116);
    fillRoundedRect(ctx, cardX, listY, cardW, listH, 24, PALETTE.card, PALETTE.cardBorder, 2.5);

    this.rankEntries.slice(0, 8).forEach((entry, idx) => {
      const ry = listY + 24 + idx * 58;
      fillRoundedRect(
        ctx,
        cardX + 16,
        ry,
        cardW - 32,
        48,
        14,
        entry.isMe ? '#EEF8F2' : '#FAF6EE',
        entry.isMe ? PALETTE.mint : undefined,
        2,
      );
      ctx.fillStyle = entry.rank <= 3 ? '#C94E4E' : PALETTE.inkSoft;
      ctx.font = `900 22px ${this.font}`;
      ctx.textAlign = 'left';
      ctx.fillText(`#${entry.rank}`, cardX + 34, ry + 24);

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 21px ${this.font}`;
      ctx.fillText(entry.nickname, cardX + 94, ry + 24);

      ctx.fillStyle = '#2D6A4F';
      ctx.font = `800 22px ${this.font}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${entry.score} 分`, cardX + cardW - 32, ry + 24);
    });

    if (!this.rankIsLive && platform.isXhs) {
      ctx.fillStyle = PALETTE.inkMute;
      ctx.font = `600 18px ${this.font}`;
      ctx.textAlign = 'center';
      ctx.fillText('在小红书 App 内打开并开启排行榜能力即可查看全站排名', cx, listY + listH - 28);
    }

    drawButton(ctx, cardX, b.bottom - 94, cardW, 76, '🚑 去急诊室冲更高分 →', {
      bg: PALETTE.lavender,
      fg: '#FFFFFF',
      border: PALETTE.ink,
      fontSize: 24,
      fontFamily: this.font,
    });
    this.addHit('open_er', cardX, b.bottom - 94, cardW, 76);
  }
}
