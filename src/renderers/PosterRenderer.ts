import { DISCLAIMER_TEXT, ORGANS, getMasteryTitle } from '../data/bodyData';
import type { ProgressStore } from '../core/ProgressStore';
import { PALETTE, drawCuteOrgan, drawPaperBackground, drawWrappedText, fillRoundedRect } from './drawUtils';

/**
 * 生成 3:4 杂志手账风《我的身体了解度体检单》高清 PNG（900×1200）
 * 兼用于：Web 下载、小红书一键保存相册/发笔记晒证、抖音画布内截屏展示。
 */
export function renderPosterToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: ProgressStore,
  font = 'sans-serif',
): void {
  drawPaperBackground(ctx, w, h);

  // 顶部手账装饰条
  fillRoundedRect(ctx, 44, 42, w - 88, 134, 28, '#FFFDF8', PALETTE.ink, 3.5);
  fillRoundedRect(ctx, 68, 66, 176, 36, 18, PALETTE.coral);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 20px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('健康说明书 · 认证', 156, 84);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 44px ${font}`;
  ctx.textAlign = 'left';
  ctx.fillText('我的身体了解度体检单', 68, 138);

  const litCount = progress.getLitCount();
  const erCount = progress.getErCompletedCount();
  const totalScore = progress.getTotalScore();
  const title = getMasteryTitle(litCount, progress.getTotalErScore());

  // 称号与得分卡
  fillRoundedRect(ctx, 44, 198, w - 88, 224, 28, '#FFF6E6', '#E5C697', 3);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `700 22px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText('本次解剖科普称号', w / 2, 238);

  ctx.fillStyle = '#C94E4E';
  ctx.font = `900 46px ${font}`;
  ctx.fillText(title, w / 2, 296);

  // 三格指标
  const stats = [
    { label: '点亮器官', val: `${litCount} / 6`, color: PALETTE.coral },
    { label: '急诊排雷', val: `${erCount} / 6`, color: PALETTE.lavender },
    { label: '养护总分', val: `${totalScore}`, color: PALETTE.mint },
  ];
  const sw = (w - 136) / 3;
  stats.forEach((st, idx) => {
    const sx = 68 + idx * (sw + 24);
    fillRoundedRect(ctx, sx, 336, sw, 68, 18, '#FFFFFF', '#E5D8C3', 2);
    ctx.fillStyle = st.color;
    ctx.font = `900 28px ${font}`;
    ctx.fillText(st.val, sx + sw / 2, 359);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 18px ${font}`;
    ctx.fillText(st.label, sx + sw / 2, 386);
  });

  // 六大 Q 版器官贴纸展柜
  fillRoundedRect(ctx, 44, 446, w - 88, 444, 28, '#FFFDF8', PALETTE.cardBorder, 3);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 28px ${font}`;
  ctx.textAlign = 'left';
  ctx.fillText('活体器官图鉴点亮记录', 74, 488);

  const cols = 3;
  const cellW = (w - 148) / cols;
  const cellH = 176;
  ORGANS.forEach((org, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = 74 + col * cellW + cellW / 2;
    const cy = 524 + row * cellH;
    const lit = progress.isOrganLit(org.id);
    fillRoundedRect(
      ctx,
      cx - cellW / 2 + 10,
      cy,
      cellW - 20,
      cellH - 16,
      22,
      lit ? '#FFF9F0' : '#F4EFE7',
      lit ? org.color : '#DFD4C4',
      2.5,
    );
    drawCuteOrgan(ctx, org.id, cx, cy + 70, 40, { lit, time: 0.4, mood: lit ? 'happy' : 'calm' });
    ctx.fillStyle = lit ? PALETTE.ink : PALETTE.inkMute;
    ctx.font = `800 22px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText(org.name, cx, cy + 132);
    ctx.fillStyle = lit ? '#2D8A68' : PALETTE.inkMute;
    ctx.font = `700 16px ${font}`;
    ctx.fillText(lit ? `已点亮 · ${progress.getOrganScore(org.id)}分` : '待解锁', cx, cy + 154);
  });

  // 反常识金句卡片
  const featured = ORGANS.find((o) => progress.isOrganLit(o.id)) || ORGANS[0];
  fillRoundedRect(ctx, 44, 912, w - 88, 174, 26, '#EEF8F2', PALETTE.mint, 2.5);
  ctx.fillStyle = '#2D6A4F';
  ctx.font = `800 22px ${font}`;
  ctx.textAlign = 'left';
  ctx.fillText(`💡 今日最反常识冷知识 · ${featured.name}`, 72, 948);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 25px ${font}`;
  drawWrappedText(ctx, featured.headlineFact, 72, 982, w - 144, 34, 2);

  // 底部免责与角标
  ctx.fillStyle = PALETTE.inkMute;
  ctx.font = `600 17px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText('《活体身体说明书》· Q 版人体解剖科普游乐场', w / 2, h - 68);
  ctx.fillText(DISCLAIMER_TEXT, w / 2, h - 38);
}

export function generatePosterDataUrl(progress: ProgressStore): string {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  renderPosterToCanvas(ctx, 900, 1200, progress, '"PingFang SC", "Microsoft YaHei", sans-serif');
  return canvas.toDataURL('image/png');
}
