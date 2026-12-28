import { ORGAN_MAP } from '../data/bodyData';
import type { SoundEngine } from '../audio/SoundEngine';
import {
  PALETTE,
  clamp,
  drawButton,
  drawCuteOrgan,
  drawWrappedText,
  fillRoundedRect,
} from '../renderers/drawUtils';
import type { OrganId, SafeRect } from '../types';

export interface MiniGameResult {
  score: number;
  summary: string;
}

interface FloatingMsg {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface ItemOrb {
  id: number;
  x: number;
  y: number;
  vy: number;
  kind: 'a' | 'b';
  label: string;
  color: string;
  r: number;
  handled?: boolean;
}

/**
 * Step 2：6 大器官专属开工微游戏统一调度器
 * 每个器官都有独特且极易上手的单手触控体验，并紧扣对应生理机制。
 */
export class OrganWorkGame {
  readonly organId: OrganId;
  private sound: SoundEngine;
  private time = 0;
  private score = 60;
  private progress = 0;
  private targetGoal = 8;
  private finished = false;
  private finishDelay = 0;
  private arena = { x: 0, y: 0, w: 0, h: 0 };
  private backBtn = { x: 0, y: 0, w: 108, h: 52 };
  private floats: FloatingMsg[] = [];
  private nextId = 1;

  // --- Heart state ---
  private beatPhase = 0; // 0..1 周期，0.72..0.92 为完美泵血区
  private heartPulse = 0;
  private beatLocked = false;

  // --- Lung state ---
  private inhaling = false;
  private lungExpand = 0;
  private lungItems: ItemOrb[] = [];
  private lungSpawnCd = 0.4;

  // --- Liver / Stomach / Kidney items ---
  private conveyorItems: ItemOrb[] = [];
  private spawnCd = 0.5;
  private leftBtn = { x: 0, y: 0, w: 0, h: 0 };
  private rightBtn = { x: 0, y: 0, w: 0, h: 0 };
  private mucusShield = 100;

  // --- Eye state ---
  private eyeTargetFocus = 0.78; // 0.2 远景扁晶状体 .. 0.85 近景凸晶状体
  private eyeUserFocus = 0.35;
  private eyeHoldTime = 0;
  private eyeDryness = 0; // 0..100
  private eyeBlinkAnim = 0;
  private eyeSliderRect = { x: 0, y: 0, w: 0, h: 0 };
  private eyeDragging = false;
  private eyeTargetIsNear = true;

  constructor(organId: OrganId, sound: SoundEngine) {
    this.organId = organId;
    this.sound = sound;
    switch (organId) {
      case 'heart':
        this.targetGoal = 7;
        break;
      case 'lung':
        this.targetGoal = 8;
        break;
      case 'liver':
        this.targetGoal = 9;
        break;
      case 'stomach':
        this.targetGoal = 8;
        break;
      case 'kidney':
        this.targetGoal = 9;
        break;
      case 'eye':
        this.targetGoal = 5;
        this.eyeTargetIsNear = true;
        this.eyeTargetFocus = 0.8;
        this.eyeUserFocus = 0.25;
        break;
    }
  }

  layout(box: SafeRect): void {
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    this.backBtn = { x: box.left + 12, y: box.top + 12, w: 108, h: 52 };
    this.arena = {
      x: box.left + 16,
      y: box.top + 158,
      w: w - 32,
      h: Math.max(380, h - 176),
    };

    const btnY = this.arena.y + this.arena.h - 102;
    const gap = 18;
    const bw = (this.arena.w - gap) / 2;
    this.leftBtn = { x: this.arena.x, y: btnY, w: bw, h: 86 };
    this.rightBtn = { x: this.arena.x + bw + gap, y: btnY, w: bw, h: 86 };

    this.eyeSliderRect = {
      x: this.arena.x + 22,
      y: this.arena.y + this.arena.h - 190,
      w: this.arena.w - 44,
      h: 58,
    };
  }

  private addFloat(x: number, y: number, text: string, color: string): void {
    this.floats.push({ x, y, text, color, life: 0.95 });
    if (this.floats.length > 16) this.floats.shift();
  }

  private bumpProgress(deltaScore: number, msg: string, x: number, y: number): void {
    this.progress = Math.min(this.targetGoal, this.progress + 1);
    this.score = clamp(this.score + deltaScore, 10, 100);
    this.addFloat(x, y, msg, '#2D8A68');
    if (this.progress >= this.targetGoal && !this.finished) {
      this.finished = true;
      this.finishDelay = 0.75;
      this.sound.playWin();
    }
  }

  private penMiss(msg: string, x: number, y: number): void {
    this.score = clamp(this.score - 6, 20, 100);
    this.sound.playMiss();
    this.addFloat(x, y, msg, '#D9534F');
  }

  update(dt: number): MiniGameResult | null {
    this.time += dt;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].y -= dt * 62;
      this.floats[i].life -= dt;
      if (this.floats[i].life <= 0) this.floats.splice(i, 1);
    }

    if (this.finished) {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0) {
        return {
          score: Math.round(this.score),
          summary: ORGAN_MAP[this.organId].headlineFact,
        };
      }
      return null;
    }

    const cx = this.arena.x + this.arena.w / 2;
    const cy = this.arena.y + this.arena.h * 0.42;

    switch (this.organId) {
      case 'heart': {
        this.beatPhase += dt * 0.78;
        if (this.heartPulse > 0) this.heartPulse = Math.max(0, this.heartPulse - dt * 3.5);
        if (this.beatPhase >= 1) {
          this.beatPhase -= 1;
          this.beatLocked = false;
          this.sound.playSpark();
        }
        break;
      }

      case 'lung': {
        const targetExp = this.inhaling ? 1 : 0;
        this.lungExpand += (targetExp - this.lungExpand) * Math.min(1, dt * 8);
        this.lungSpawnCd -= dt;
        if (this.lungSpawnCd <= 0) {
          this.lungSpawnCd = 0.95;
          const isSmoke = Math.random() < 0.34;
          this.lungItems.push({
            id: this.nextId++,
            x: cx + (Math.random() - 0.5) * (this.arena.w * 0.55),
            y: this.arena.y + 34,
            vy: 135 + Math.random() * 45,
            kind: isSmoke ? 'b' : 'a',
            label: isSmoke ? '烟雾' : 'O₂',
            color: isSmoke ? '#8B8589' : '#56B9E8',
            r: isSmoke ? 32 : 30,
          });
        }
        const lungY = cy + 28;
        for (let i = this.lungItems.length - 1; i >= 0; i--) {
          const it = this.lungItems[i];
          if (this.inhaling && it.y < lungY + 30) {
            it.x += (cx - it.x) * Math.min(1, dt * 4.2);
            it.y += (it.vy + 140) * dt;
          } else {
            it.y += it.vy * dt;
          }
          if (Math.hypot(it.x - cx, it.y - lungY) < 76 + this.lungExpand * 18) {
            if (this.inhaling) {
              if (it.kind === 'a') {
                this.sound.playGood();
                this.bumpProgress(6, '+氧气进肺泡！', it.x, it.y - 20);
              } else {
                this.penMiss('咳咳！别吸烟雾～', it.x, it.y - 20);
              }
              this.lungItems.splice(i, 1);
              continue;
            }
          }
          if (it.y > this.arena.y + this.arena.h - 110) {
            this.lungItems.splice(i, 1);
          }
        }
        break;
      }

      case 'liver':
      case 'stomach': {
        this.spawnCd -= dt;
        if (this.spawnCd <= 0 && this.conveyorItems.length < 3) {
          this.spawnCd = 1.25;
          const isB = Math.random() < 0.45;
          if (this.organId === 'liver') {
            this.conveyorItems.push({
              id: this.nextId++,
              x: cx + (Math.random() - 0.5) * 90,
              y: this.arena.y + 42,
              vy: 112,
              kind: isB ? 'b' : 'a',
              label: isB ? '酒精' : '葡萄糖',
              color: isB ? '#D96B6B' : '#F2B857',
              r: 36,
            });
          } else {
            this.conveyorItems.push({
              id: this.nextId++,
              x: cx + (Math.random() - 0.5) * 80,
              y: this.arena.y + 42,
              vy: 105,
              kind: isB ? 'b' : 'a',
              label: isB ? '油脂' : '肉蛋白',
              color: isB ? '#E8A838' : '#E07A5F',
              r: 36,
            });
          }
        }
        for (let i = this.conveyorItems.length - 1; i >= 0; i--) {
          const it = this.conveyorItems[i];
          it.y += it.vy * dt;
          if (it.y > this.leftBtn.y - 24) {
            this.conveyorItems.splice(i, 1);
            this.mucusShield = Math.max(40, this.mucusShield - 8);
            this.penMiss('漏掉一个！', it.x, this.leftBtn.y - 44);
          }
        }
        break;
      }

      case 'kidney': {
        this.spawnCd -= dt;
        if (this.spawnCd <= 0 && this.conveyorItems.length < 5) {
          this.spawnCd = 0.85;
          const isWaste = Math.random() < 0.42;
          this.conveyorItems.push({
            id: this.nextId++,
            x: this.arena.x + 68 + Math.random() * (this.arena.w - 136),
            y: this.arena.y + 40,
            vy: 122 + Math.random() * 32,
            kind: isWaste ? 'b' : 'a',
            label: isWaste ? '废物' : '红细胞',
            color: isWaste ? '#E8C547' : '#E65F6B',
            r: 34,
          });
        }
        const filterY = this.arena.y + this.arena.h - 115;
        for (let i = this.conveyorItems.length - 1; i >= 0; i--) {
          const it = this.conveyorItems[i];
          it.y += it.vy * dt;
          if (it.y >= filterY) {
            if (it.kind === 'b') {
              this.sound.playGood();
              this.bumpProgress(5, '废物排出 ✓', it.x, filterY - 24);
            } else {
              this.penMiss('红细胞溜走啦！', it.x, filterY - 24);
            }
            this.conveyorItems.splice(i, 1);
          }
        }
        break;
      }

      case 'eye': {
        if (this.eyeBlinkAnim > 0) this.eyeBlinkAnim = Math.max(0, this.eyeBlinkAnim - dt * 3.5);
        this.eyeDryness = Math.min(100, this.eyeDryness + dt * 11.5);
        const diff = Math.abs(this.eyeUserFocus - this.eyeTargetFocus);
        if (diff <= 0.1 && this.eyeDryness < 85) {
          this.eyeHoldTime += dt;
          if (this.eyeHoldTime >= 0.55) {
            this.eyeHoldTime = 0;
            this.sound.playGood();
            this.bumpProgress(8, this.eyeTargetIsNear ? '看清近处 ✓' : '远眺成功 ✓', cx, cy - 40);
            this.eyeTargetIsNear = !this.eyeTargetIsNear;
            this.eyeTargetFocus = this.eyeTargetIsNear ? 0.78 + Math.random() * 0.1 : 0.16 + Math.random() * 0.12;
          }
        } else {
          this.eyeHoldTime = Math.max(0, this.eyeHoldTime - dt * 1.5);
        }
        break;
      }
    }

    return null;
  }

  private handleSortChoice(choice: 'a' | 'b'): void {
    if (this.conveyorItems.length === 0) return;
    // 取最靠下的那一个
    let lowestIdx = 0;
    for (let i = 1; i < this.conveyorItems.length; i++) {
      if (this.conveyorItems[i].y > this.conveyorItems[lowestIdx].y) lowestIdx = i;
    }
    const it = this.conveyorItems[lowestIdx];
    this.conveyorItems.splice(lowestIdx, 1);

    if (it.kind === choice) {
      this.sound.playGood();
      const msg =
        this.organId === 'liver'
          ? choice === 'a'
            ? '存入糖原仓！'
            : '拦截酒精成功！'
          : choice === 'a'
            ? '胃酸分解 ✓'
            : '胆汁乳化 ✓';
      this.bumpProgress(5, msg, it.x, it.y);
    } else {
      const tip =
        this.organId === 'liver'
          ? it.kind === 'b'
            ? '酒精要拦截哦！'
            : '葡萄糖请存糖原仓！'
          : it.kind === 'b'
            ? '油脂需要胆汁乳化！'
            : '肉蛋白需要胃酸！';
      this.penMiss(tip, it.x, it.y);
    }
  }

  onPointer(type: 'down' | 'move' | 'up', x: number, y: number): 'back' | null {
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
      if (this.finished) return null;

      switch (this.organId) {
        case 'heart': {
          if (y > this.arena.y && !this.beatLocked) {
            this.beatLocked = true;
            this.heartPulse = 1;
            const cx = this.arena.x + this.arena.w / 2;
            const cy = this.arena.y + this.arena.h * 0.45;
            if (this.beatPhase >= 0.62 && this.beatPhase <= 0.96) {
              this.sound.playHeartbeat();
              this.bumpProgress(6, '噗通！精准泵血', cx, cy - 72);
            } else {
              this.penMiss('等电流过房室结再点～', cx, cy - 72);
            }
          }
          break;
        }

        case 'lung': {
          if (y > this.arena.y) {
            this.inhaling = true;
            this.sound.playBreathe(true);
          }
          break;
        }

        case 'liver':
        case 'stomach': {
          if (
            x >= this.leftBtn.x &&
            x <= this.leftBtn.x + this.leftBtn.w &&
            y >= this.leftBtn.y &&
            y <= this.leftBtn.y + this.leftBtn.h
          ) {
            this.handleSortChoice('a');
          } else if (
            x >= this.rightBtn.x &&
            x <= this.rightBtn.x + this.rightBtn.w &&
            y >= this.rightBtn.y &&
            y <= this.rightBtn.y + this.rightBtn.h
          ) {
            this.handleSortChoice('b');
          }
          break;
        }

        case 'kidney': {
          for (let i = this.conveyorItems.length - 1; i >= 0; i--) {
            const it = this.conveyorItems[i];
            if (Math.hypot(x - it.x, y - it.y) <= it.r + 22) {
              if (it.kind === 'a') {
                this.sound.playGood();
                this.bumpProgress(5, '重吸收保留 ✓', it.x, it.y);
              } else {
                this.penMiss('黄色的废物让它流走！', it.x, it.y);
              }
              this.conveyorItems.splice(i, 1);
              break;
            }
          }
          break;
        }

        case 'eye': {
          // 眨眼按钮
          if (
            x >= this.rightBtn.x - 40 &&
            x <= this.rightBtn.x + this.rightBtn.w &&
            y >= this.rightBtn.y &&
            y <= this.rightBtn.y + this.rightBtn.h
          ) {
            this.eyeDryness = Math.max(0, this.eyeDryness - 65);
            this.eyeBlinkAnim = 1;
            this.sound.playSnap();
            this.addFloat(this.rightBtn.x + 60, this.rightBtn.y - 16, '眨眼铺泪膜 💧', '#5FA8D3');
          } else if (
            y >= this.eyeSliderRect.y - 24 &&
            y <= this.eyeSliderRect.y + this.eyeSliderRect.h + 24
          ) {
            this.eyeDragging = true;
            this.eyeUserFocus = clamp((x - this.eyeSliderRect.x) / this.eyeSliderRect.w, 0.05, 0.95);
          }
          break;
        }
      }
      return null;
    }

    if (type === 'move') {
      if (this.organId === 'eye' && this.eyeDragging) {
        this.eyeUserFocus = clamp((x - this.eyeSliderRect.x) / this.eyeSliderRect.w, 0.05, 0.95);
      }
      return null;
    }

    if (type === 'up') {
      if (this.organId === 'lung' && this.inhaling) {
        this.inhaling = false;
        this.sound.playBreathe(false);
      }
      this.eyeDragging = false;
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
    ctx.font = `800 30px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Step 2 · ${spec.gameTitle}`, cx + 28, this.backBtn.y + 26);

    // 进度条 + 规则
    const barX = box.left + 16;
    const barY = box.top + 74;
    const barW = w - 32;
    fillRoundedRect(ctx, barX, barY, barW, 74, 18, PALETTE.card, PALETTE.cardBorder, 2.5);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 20px ${font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, spec.gameRule, barX + 16, barY + 10, barW - 140, 24, 2);

    // 右侧完成进度胶囊
    fillRoundedRect(ctx, barX + barW - 118, barY + 16, 104, 42, 16, spec.color);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 22px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${this.progress} / ${this.targetGoal}`, barX + barW - 66, barY + 38);

    // 玩法主场地卡片
    fillRoundedRect(
      ctx,
      this.arena.x,
      this.arena.y,
      this.arena.w,
      this.arena.h,
      28,
      PALETTE.card,
      PALETTE.cardBorder,
      3,
    );

    const acx = this.arena.x + this.arena.w / 2;
    const acy = this.arena.y + this.arena.h * 0.43;

    switch (this.organId) {
      case 'heart': {
        // 窦房结 → 房室结 电路指示
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText('⚡ 窦房结发电 → 房室结延时 0.1s → 心室泵血', acx, this.arena.y + 38);

        // 靶圈
        const ringR = 138;
        ctx.strokeStyle = 'rgba(107, 184, 168, 0.35)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(acx, acy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // 收缩电波圈（从大缩到靶圈）
        const waveR = ringR + (0.8 - this.beatPhase) * 140;
        const inZone = this.beatPhase >= 0.62 && this.beatPhase <= 0.96;
        ctx.strokeStyle = inZone ? '#FFD166' : '#EE6C6C';
        ctx.lineWidth = inZone ? 10 : 6;
        ctx.beginPath();
        ctx.arc(acx, acy, Math.max(40, waveR), 0, Math.PI * 2);
        ctx.stroke();

        const pScale = 1 + this.heartPulse * 0.22;
        drawCuteOrgan(ctx, 'heart', acx, acy, 92, {
          lit: true,
          time: this.time,
          scaleX: pScale,
          scaleY: pScale,
          mood: inZone ? 'wink' : 'happy',
        });

        drawButton(
          ctx,
          acx - 180,
          this.arena.y + this.arena.h - 110,
          360,
          84,
          inZone ? '⚡ 就是现在！点我泵血！' : '等待电流到达泵血圈…',
          {
            bg: inZone ? '#EE6C6C' : '#E7D8C5',
            fg: inZone ? '#FFFFFF' : PALETTE.inkSoft,
            border: PALETTE.ink,
            fontSize: 26,
            fontFamily: font,
          },
        );
        break;
      }

      case 'lung': {
        const lungY = acy + 28;
        // 底部膈肌弧线
        ctx.strokeStyle = '#C96A5B';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.arena.x + 56, lungY + 128 + this.lungExpand * 26);
        ctx.quadraticCurveTo(acx, lungY + 95 + this.lungExpand * 46, this.arena.x + this.arena.w - 56, lungY + 128 + this.lungExpand * 26);
        ctx.stroke();

        const lScale = 1 + this.lungExpand * 0.22;
        drawCuteOrgan(ctx, 'lung', acx, lungY, 108, {
          lit: true,
          time: this.time,
          scaleX: lScale,
          scaleY: lScale,
          mood: this.inhaling ? 'wink' : 'happy',
        });

        for (const it of this.lungItems) {
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fillStyle = it.color;
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 20px ${font}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.label, it.x, it.y);
        }

        drawButton(
          ctx,
          acx - 190,
          this.arena.y + this.arena.h - 102,
          380,
          82,
          this.inhaling ? '吸气中…松手呼气躲烟雾！' : '👆 按住屏幕深吸一口氧气',
          {
            bg: this.inhaling ? '#56B9E8' : '#F4A6A6',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 25,
            fontFamily: font,
            pressed: this.inhaling,
          },
        );
        break;
      }

      case 'liver':
      case 'stomach': {
        // 传送通道底色
        fillRoundedRect(
          ctx,
          acx - 120,
          this.arena.y + 18,
          240,
          this.leftBtn.y - this.arena.y - 34,
          28,
          '#F7F0E4',
          '#E2D3BC',
          2,
        );

        drawCuteOrgan(ctx, this.organId, acx, this.leftBtn.y - 96, 78, {
          lit: true,
          time: this.time,
        });

        for (const it of this.conveyorItems) {
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fillStyle = it.color;
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 20px ${font}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.label, it.x, it.y);
        }

        drawButton(
          ctx,
          this.leftBtn.x,
          this.leftBtn.y,
          this.leftBtn.w,
          this.leftBtn.h,
          this.organId === 'liver' ? '🍬 存进糖原仓' : '🧪 滴入胃酸',
          {
            bg: this.organId === 'liver' ? '#F2B857' : '#E07A5F',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 24,
            fontFamily: font,
          },
        );
        drawButton(
          ctx,
          this.rightBtn.x,
          this.rightBtn.y,
          this.rightBtn.w,
          this.rightBtn.h,
          this.organId === 'liver' ? '🛡️ 拦截酒精' : '💚 派胆汁乳化',
          {
            bg: this.organId === 'liver' ? '#C96A5B' : '#7BC49D',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 24,
            fontFamily: font,
          },
        );
        break;
      }

      case 'kidney': {
        const filterY = this.arena.y + this.arena.h - 115;
        // 顶部计量
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(`已质检血浆：${this.progress * 20} / 180 升（99% 重吸收！）`, acx, this.arena.y + 32);

        // 肾小球筛网线
        ctx.save();
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = '#B86B86';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(this.arena.x + 24, filterY);
        ctx.lineTo(this.arena.x + this.arena.w - 24, filterY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        ctx.fillStyle = PALETTE.inkMute;
        ctx.font = `700 21px ${font}`;
        ctx.fillText('▲ 点红细胞留体内   ｜   ▼ 黄废物自然流走排尿', acx, filterY + 46);

        for (const it of this.conveyorItems) {
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
          ctx.fillStyle = it.color;
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = it.kind === 'b' ? PALETTE.ink : '#FFFFFF';
          ctx.font = `800 19px ${font}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.label, it.x, it.y);
        }
        break;
      }

      case 'eye': {
        const diff = Math.abs(this.eyeUserFocus - this.eyeTargetFocus);
        const clear = diff <= 0.1 && this.eyeDryness < 85;
        const targetLabel = this.eyeTargetIsNear ? '📖 正在看近处书本（晶状体调凸→）' : '🌲 正在看远处大树（←晶状体调扁）';

        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 24px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(targetLabel, acx, this.arena.y + 42);

        // 模拟清晰度卡片
        const viewBoxY = this.arena.y + 74;
        fillRoundedRect(ctx, this.arena.x + 30, viewBoxY, this.arena.w - 60, 150, 22, '#EAF4FA', '#B8D8EA', 2.5);

        // 画 Q 版眼球晶状体凸度变化
        const lensThick = 14 + this.eyeUserFocus * 24;
        ctx.fillStyle = 'rgba(95, 168, 211, 0.35)';
        ctx.strokeStyle = '#3B7EA8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(acx - 70, viewBoxY + 75, lensThick, 50, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 光线聚焦示意
        const focusShift = (this.eyeUserFocus - this.eyeTargetFocus) * 140;
        const retinaX = acx + 120;
        ctx.strokeStyle = clear ? '#2D8A68' : '#F2B857';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(this.arena.x + 56, viewBoxY + 42);
        ctx.lineTo(acx - 70, viewBoxY + 42);
        ctx.lineTo(retinaX - focusShift, viewBoxY + 75);
        ctx.moveTo(this.arena.x + 56, viewBoxY + 108);
        ctx.lineTo(acx - 70, viewBoxY + 108);
        ctx.lineTo(retinaX - focusShift, viewBoxY + 75);
        ctx.stroke();

        // 视网膜竖弧
        ctx.strokeStyle = '#EE6C6C';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(retinaX - 36, viewBoxY + 75, 52, -0.75, 0.75);
        ctx.stroke();

        ctx.fillStyle = clear ? '#2D8A68' : PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.fillText(
          this.eyeDryness >= 85 ? '眼睛太干糊掉啦！快点眨眼！' : clear ? '✨ 焦距对准视网膜！保持一下…' : '拖动下方滑块调晶状体凸度',
          acx,
          viewBoxY + 178,
        );

        // 干涩度条
        const dryY = viewBoxY + 210;
        fillRoundedRect(ctx, this.arena.x + 30, dryY, this.arena.w - 60, 26, 13, '#EFE7D8');
        fillRoundedRect(
          ctx,
          this.arena.x + 30,
          dryY,
          Math.max(20, ((this.arena.w - 60) * this.eyeDryness) / 100),
          26,
          13,
          this.eyeDryness > 70 ? '#EE6C6C' : '#5FA8D3',
        );
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `700 18px ${font}`;
        ctx.fillText(`眼表干涩度 ${Math.round(this.eyeDryness)}%`, acx, dryY + 13);

        // 调焦滑块轨道
        const sr = this.eyeSliderRect;
        fillRoundedRect(ctx, sr.x, sr.y + 16, sr.w, 24, 12, '#E4D8C5');
        // 目标区浅绿提示带
        const targetPx = sr.x + this.eyeTargetFocus * sr.w;
        fillRoundedRect(ctx, targetPx - 28, sr.y + 14, 56, 28, 12, 'rgba(107, 184, 168, 0.45)');
        const knobX = sr.x + this.eyeUserFocus * sr.w;
        ctx.beginPath();
        ctx.arc(knobX, sr.y + 28, 26, 0, Math.PI * 2);
        ctx.fillStyle = '#5FA8D3';
        ctx.fill();
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.stroke();

        // 眨眼大按钮
        drawButton(
          ctx,
          this.rightBtn.x - 40,
          this.rightBtn.y,
          this.rightBtn.w + 40,
          this.rightBtn.h,
          this.eyeBlinkAnim > 0.2 ? '💧 泪膜已铺满！' : '👁️ 点我眨眼补泪膜',
          {
            bg: this.eyeDryness > 65 ? '#EE6C6C' : '#5FA8D3',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font,
          },
        );
        break;
      }
    }

    // 浮动提示文字
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = `800 26px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
