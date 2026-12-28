import { ORGAN_MAP } from '../data/bodyData';
import type { SoundEngine } from '../audio/SoundEngine';
import {
  PALETTE,
  drawButton,
  drawCuteBodySilhouette,
  drawCuteOrgan,
  drawWrappedText,
  fillRoundedRect,
} from '../renderers/drawUtils';
import type { OrganId, SafeRect } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
}

/**
 * Step 1：器官归位拼装解压模块
 * 拖拽软萌 Q 版器官到人体正确解剖位，支持磁吸果冻回弹与邻居提示。
 */
export class OrganAssemblyStage {
  private organId: OrganId;
  private sound: SoundEngine;
  private time = 0;
  private dragX = 0;
  private dragY = 0;
  private homeX = 0;
  private homeY = 0;
  private targetX = 0;
  private targetY = 0;
  private dragging = false;
  private snapped = false;
  private snapBounce = 0;
  private wrongShake = 0;
  private feedbackText = '';
  private particles: Particle[] = [];
  private bodyRect = { x: 0, y: 0, w: 0, h: 0 };
  private nextBtn = { x: 0, y: 0, w: 0, h: 0 };
  private backBtn = { x: 0, y: 0, w: 0, h: 0 };
  private initializedPos = false;

  constructor(organId: OrganId, sound: SoundEngine) {
    this.organId = organId;
    this.sound = sound;
    this.feedbackText = ORGAN_MAP[organId].locationHint;
  }

  layout(box: SafeRect): void {
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    const cx = box.left + w / 2;

    this.backBtn = { x: box.left + 12, y: box.top + 12, w: 108, h: 52 };

    const bodyH = Math.min(h * 0.56, 660);
    const bodyW = Math.min(w * 0.84, bodyH * 0.7);
    this.bodyRect = {
      x: cx - bodyW / 2,
      y: box.top + 168,
      w: bodyW,
      h: bodyH,
    };

    const spec = ORGAN_MAP[this.organId];
    this.targetX = this.bodyRect.x + spec.bodyX * this.bodyRect.w;
    this.targetY = this.bodyRect.y + spec.bodyY * this.bodyRect.h;

    this.homeX = cx;
    this.homeY = this.bodyRect.y + this.bodyRect.h + Math.max(82, (box.bottom - (this.bodyRect.y + this.bodyRect.h)) * 0.44);
    this.nextBtn = {
      x: cx - Math.min(220, w * 0.42),
      y: box.bottom - 96,
      w: Math.min(440, w * 0.84),
      h: 76,
    };

    if (!this.initializedPos) {
      this.dragX = this.homeX;
      this.dragY = this.homeY;
      this.initializedPos = true;
    } else if (this.snapped) {
      this.dragX = this.targetX;
      this.dragY = this.targetY;
    } else if (!this.dragging) {
      this.dragX = this.homeX;
      this.dragY = this.homeY;
    }
  }

  update(dt: number): void {
    this.time += dt;
    if (this.snapBounce > 0) this.snapBounce = Math.max(0, this.snapBounce - dt * 3.2);
    if (this.wrongShake > 0) this.wrongShake = Math.max(0, this.wrongShake - dt * 4);

    if (!this.dragging && !this.snapped) {
      this.dragX += (this.homeX - this.dragX) * Math.min(1, dt * 10);
      this.dragY += (this.homeY - this.dragY) * Math.min(1, dt * 10);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private spawnCelebration(x: number, y: number, color: string): void {
    const colors = [color, '#FFD166', '#7BD3EA', '#90BE6D', '#FFFFFF'];
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.25;
      const spd = 110 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        color: colors[i % colors.length],
        size: 6 + Math.random() * 6,
        life: 0.75 + Math.random() * 0.35,
      });
    }
  }

  onPointer(
    type: 'down' | 'move' | 'up',
    x: number,
    y: number,
  ): 'back' | 'next' | null {
    if (type === 'down') {
      if (
        x >= this.backBtn.x &&
        x <= this.backBtn.x + this.backBtn.w &&
        y >= this.backBtn.y &&
        y <= this.backBtn.y + this.backBtn.h
      ) {
        this.sound.playClick();
        return 'back';
      }
      if (
        this.snapped &&
        x >= this.nextBtn.x &&
        x <= this.nextBtn.x + this.nextBtn.w &&
        y >= this.nextBtn.y &&
        y <= this.nextBtn.y + this.nextBtn.h
      ) {
        this.sound.playClick();
        return 'next';
      }
      if (!this.snapped && Math.hypot(x - this.dragX, y - this.dragY) <= 78) {
        this.dragging = true;
        this.dragX = x;
        this.dragY = y;
        this.sound.playClick();
      }
      return null;
    }

    if (type === 'move' && this.dragging) {
      this.dragX = x;
      this.dragY = y;
      return null;
    }

    if (type === 'up' && this.dragging) {
      this.dragging = false;
      const dist = Math.hypot(this.dragX - this.targetX, this.dragY - this.targetY);
      if (dist <= 92) {
        this.snapped = true;
        this.dragX = this.targetX;
        this.dragY = this.targetY;
        this.snapBounce = 1;
        this.sound.playSnap();
        this.spawnCelebration(this.targetX, this.targetY, ORGAN_MAP[this.organId].color);
        this.feedbackText = `咔哒归位！「${ORGAN_MAP[this.organId].quote}」`;
      } else {
        this.wrongShake = 1;
        this.sound.playMiss();
        this.feedbackText = `再找找哦～提示：${ORGAN_MAP[this.organId].locationHint}`;
      }
    }
    return null;
  }

  render(ctx: CanvasRenderingContext2D, box: SafeRect, font: string): void {
    const spec = ORGAN_MAP[this.organId];
    const w = box.right - box.left;
    const cx = box.left + w / 2;

    // 顶栏
    drawButton(ctx, this.backBtn.x, this.backBtn.y, this.backBtn.w, this.backBtn.h, '← 返回', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 22,
      fontFamily: font,
      radius: 16,
      shadow: false,
    });

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 32px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Step 1 · 把「${spec.name}」送回家`, cx + 28, this.backBtn.y + 26);

    // 提示气泡卡
    const tipX = box.left + 16;
    const tipY = box.top + 76;
    const tipW = w - 32;
    fillRoundedRect(
      ctx,
      tipX,
      tipY,
      tipW,
      82,
      18,
      this.snapped ? '#EEF8F2' : PALETTE.card,
      this.snapped ? PALETTE.mint : PALETTE.cardBorder,
      2.5,
    );
    ctx.fillStyle = this.snapped ? '#2D6A4F' : PALETTE.inkSoft;
    ctx.font = `600 22px ${font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, this.feedbackText, tipX + 18, tipY + 14, tipW - 36, 28, 2);

    // Q版人体轮廓
    drawCuteBodySilhouette(
      ctx,
      this.bodyRect.x,
      this.bodyRect.y,
      this.bodyRect.w,
      this.bodyRect.h,
      this.time,
    );

    // 目标虚线轮廓 + 磁吸光圈
    if (!this.snapped) {
      const dist = Math.hypot(this.dragX - this.targetX, this.dragY - this.targetY);
      const near = this.dragging && dist <= 96;
      const pulse = 1 + Math.sin(this.time * 4) * 0.08;
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.targetX, this.targetY, (spec.radius + 10) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = near ? 'rgba(107, 184, 168, 0.28)' : 'rgba(242, 184, 87, 0.16)';
      ctx.fill();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = near ? PALETTE.mint : spec.color;
      ctx.lineWidth = near ? 4 : 2.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      drawCuteOrgan(ctx, this.organId, this.targetX, this.targetY, spec.radius * 0.96, {
        ghost: true,
        time: this.time,
      });

      // 底部托盘
      fillRoundedRect(
        ctx,
        cx - 170,
        this.homeY - 62,
        340,
        122,
        26,
        PALETTE.card,
        PALETTE.cardBorder,
        2.5,
      );
      ctx.fillStyle = PALETTE.inkMute;
      ctx.font = `600 20px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.dragging ? '松手即可放入！' : '👆 按住拖到人体正确位置', cx, this.homeY + 46);
    }

    // 邻居说明小标
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 20px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.neighborTag, cx, this.bodyRect.y + this.bodyRect.h + 14);

    // 正在拖拽/已归位的 Q 版器官
    const shakeX = this.wrongShake > 0 ? Math.sin(this.wrongShake * 24) * 10 : 0;
    const bounceScale = this.snapBounce > 0 ? 1 + Math.sin(this.snapBounce * Math.PI) * 0.24 : 1;
    const dragSx = this.dragging ? 1.12 : bounceScale;
    const dragSy = this.dragging ? 1.06 : 2 - bounceScale * 0.99 + (bounceScale - 1);

    if (this.dragging) {
      ctx.fillStyle = 'rgba(61, 46, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(this.dragX, this.dragY + spec.radius + 14, spec.radius * 0.72, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawCuteOrgan(ctx, this.organId, this.dragX + shakeX, this.dragY - (this.dragging ? 8 : 0), spec.radius * 1.12, {
      lit: true,
      time: this.time,
      mood: this.snapped ? 'wink' : this.wrongShake > 0 ? 'tired' : 'happy',
      scaleX: dragSx,
      scaleY: dragSy,
    });

    // 庆祝粒子
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 归位后展示进入 Step 2 按钮
    if (this.snapped) {
      drawButton(
        ctx,
        this.nextBtn.x,
        this.nextBtn.y,
        this.nextBtn.w,
        this.nextBtn.h,
        `Step 2 · 帮${spec.name}开工（${spec.gameTitle}）→`,
        {
          bg: spec.color,
          fg: '#FFFFFF',
          border: PALETTE.ink,
          fontSize: 25,
          fontFamily: font,
          radius: 24,
        },
      );
    }
  }
}
