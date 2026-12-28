import { ER_CASE_MAP } from '../data/bodyData';
import type { SoundEngine } from '../audio/SoundEngine';
import {
  PALETTE,
  clamp,
  drawButton,
  drawWrappedText,
  fillRoundedRect,
} from '../renderers/drawUtils';
import type { ErCaseId, SafeRect } from '../types';

export interface ErResult {
  caseId: ErCaseId;
  score: number;
}

interface AbdomenNode {
  id: string;
  label: string;
  note: string;
  rx: number;
  ry: number;
  color: string;
  found: boolean;
}

interface AcidBubble {
  x: number;
  y: number;
  vy: number;
  r: number;
}

/**
 * 6 大【身体急诊室】互动排障病例引擎
 */
export class ErCaseGame {
  readonly caseId: ErCaseId;
  private sound: SoundEngine;
  private time = 0;
  private score = 80;
  private finished = false;
  private finishDelay = 0;
  private arena = { x: 0, y: 0, w: 0, h: 0 };
  private backBtn = { x: 0, y: 0, w: 108, h: 52 };
  private leftBtn = { x: 0, y: 0, w: 0, h: 0 };
  private rightBtn = { x: 0, y: 0, w: 0, h: 0 };

  // 1. earstone_maze: 半规管圆弧角 0..PI*1.35，目标是滚到 angle >= 4.05（椭圆囊）
  private stoneAngle = 0.45;
  private stoneVel = 0;
  private canalTilt = 0; // -1..1
  private tiltDir = 0;

  // 2. abdomen_scan: 透视放大镜扫 4 个邻居
  private lensX = 0;
  private lensY = 0;
  private lensDragging = false;
  private lensInit = false;
  private abdomenNodes: AbdomenNode[] = [
    { id: 'liver', label: '肝脏', note: '藏在右侧肋弓下', rx: 0.36, ry: 0.44, color: '#C96A5B', found: false },
    { id: 'gall', label: '胆囊', note: '紧贴肝脏下方，胆绞痛常在这里', rx: 0.44, ry: 0.6, color: '#6BB8A8', found: false },
    { id: 'stomach', label: '胃/十二指肠', note: '挨在中线偏左，也会牵涉痛', rx: 0.68, ry: 0.52, color: '#F2B872', found: false },
    { id: 'lung', label: '右肺底/肋间神经', note: '上方胸膜与神经痛也像肝区闷', rx: 0.48, ry: 0.25, color: '#F4A6A6', found: false },
  ];

  // 3. reflux_valve
  private acidBubbles: AcidBubble[] = [];
  private acidBlocked = 0;
  private acidSpawnCd = 0.4;
  private valveShieldTimer = 0;
  private refluxQuizStage = false;

  // 4. nerve_breathe
  private holdingBreath = false;
  private breathPhase = 0; // 0..1 吸满到 1 再松手回到 0 算 1 轮
  private breathCycles = 0;
  private peakedBreath = false;

  // 5. eye_rescue
  private tearPct = 20;
  private farDistance = 0.1; // 拉到 >= 0.85 代表远眺 6 米
  private eyeSliderDragging = false;
  private eyeSlider = { x: 0, y: 0, w: 0, h: 0 };

  // 6. stone_flush
  private waterLevel = 0; // 0..100
  private flushDrops: Array<{ x: number; y: number; vy: number }> = [];

  constructor(caseId: ErCaseId, sound: SoundEngine) {
    this.caseId = caseId;
    this.sound = sound;
  }

  layout(box: SafeRect): void {
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    this.backBtn = { x: box.left + 12, y: box.top + 12, w: 108, h: 52 };
    this.arena = {
      x: box.left + 16,
      y: box.top + 188,
      w: w - 32,
      h: Math.max(360, h - 206),
    };

    const btnY = this.arena.y + this.arena.h - 100;
    const gap = 16;
    const bw = (this.arena.w - gap) / 2;
    this.leftBtn = { x: this.arena.x, y: btnY, w: bw, h: 84 };
    this.rightBtn = { x: this.arena.x + bw + gap, y: btnY, w: bw, h: 84 };
    this.eyeSlider = {
      x: this.arena.x + 28,
      y: this.arena.y + this.arena.h - 190,
      w: this.arena.w - 56,
      h: 52,
    };
    if (!this.lensInit) {
      this.lensX = this.arena.x + this.arena.w * 0.5;
      this.lensY = this.arena.y + this.arena.h * 0.5;
      this.lensInit = true;
    }
  }

  private complete(finalScore: number): void {
    if (this.finished) return;
    this.finished = true;
    this.score = clamp(Math.round(finalScore), 60, 100);
    this.finishDelay = 0.7;
    this.sound.playWin();
  }

  update(dt: number): ErResult | null {
    this.time += dt;
    if (this.finished) {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0) {
        return { caseId: this.caseId, score: this.score };
      }
      return null;
    }

    const spec = ER_CASE_MAP[this.caseId];
    switch (spec.mechanic) {
      case 'earstone_maze': {
        this.canalTilt += (this.tiltDir - this.canalTilt) * Math.min(1, dt * 6);
        // 往右倾推动耳石沿半规管前进（带温和重力与阻尼，手感像玻璃珠滚槽）
        const force = this.canalTilt * 3.1 + Math.sin(this.stoneAngle * 1.4) * 0.45;
        this.stoneVel = (this.stoneVel + force * dt) * Math.pow(0.28, dt);
        this.stoneAngle = clamp(this.stoneAngle + this.stoneVel * dt, 0.2, 4.25);
        if (this.stoneAngle >= 4.08) {
          this.complete(96);
        }
        break;
      }

      case 'abdomen_scan': {
        let foundCount = 0;
        for (const n of this.abdomenNodes) {
          const nx = this.arena.x + n.rx * this.arena.w;
          const ny = this.arena.y + 40 + n.ry * (this.arena.h - 120);
          if (!n.found && Math.hypot(this.lensX - nx, this.lensY - ny) <= 68) {
            n.found = true;
            this.sound.playSnap();
          }
          if (n.found) foundCount++;
        }
        if (foundCount >= this.abdomenNodes.length) {
          this.complete(95);
        }
        break;
      }

      case 'reflux_valve': {
        if (this.valveShieldTimer > 0) this.valveShieldTimer = Math.max(0, this.valveShieldTimer - dt);
        if (!this.refluxQuizStage) {
          this.acidSpawnCd -= dt;
          if (this.acidSpawnCd <= 0 && this.acidBubbles.length < 3) {
            this.acidSpawnCd = 0.85;
            this.acidBubbles.push({
              x: this.arena.x + this.arena.w / 2 + (Math.random() - 0.5) * 90,
              y: this.arena.y + this.arena.h - 140,
              vy: 120 + Math.random() * 45,
              r: 26,
            });
          }
          const valveY = this.arena.y + this.arena.h * 0.44;
          for (let i = this.acidBubbles.length - 1; i >= 0; i--) {
            const b = this.acidBubbles[i];
            b.y -= b.vy * dt;
            if (b.y <= valveY + 26 && b.y >= valveY - 26 && this.valveShieldTimer > 0) {
              this.acidBubbles.splice(i, 1);
              this.acidBlocked++;
              this.sound.playGood();
              if (this.acidBlocked >= 6) {
                this.refluxQuizStage = true;
                this.acidBubbles = [];
              }
              continue;
            }
            if (b.y < this.arena.y + 40) {
              this.acidBubbles.splice(i, 1);
              this.score = Math.max(60, this.score - 5);
              this.sound.playMiss();
            }
          }
        }
        break;
      }

      case 'nerve_breathe': {
        if (this.holdingBreath) {
          this.breathPhase = Math.min(1, this.breathPhase + dt * 0.52);
          if (this.breathPhase >= 0.94 && !this.peakedBreath) {
            this.peakedBreath = true;
            this.sound.playGood();
          }
        } else {
          this.breathPhase = Math.max(0, this.breathPhase - dt * 0.52);
          if (this.peakedBreath && this.breathPhase <= 0.12) {
            this.peakedBreath = false;
            this.breathCycles++;
            this.sound.playSnap();
            if (this.breathCycles >= 3) {
              this.complete(98);
            }
          }
        }
        break;
      }

      case 'eye_rescue': {
        if (this.tearPct >= 100 && this.farDistance >= 0.85) {
          this.complete(96);
        }
        break;
      }

      case 'stone_flush': {
        for (let i = this.flushDrops.length - 1; i >= 0; i--) {
          this.flushDrops[i].y += this.flushDrops[i].vy * dt;
          if (this.flushDrops[i].y > this.arena.y + this.arena.h - 110) {
            this.flushDrops.splice(i, 1);
          }
        }
        if (this.waterLevel >= 100) {
          this.complete(95);
        }
        break;
      }
    }
    return null;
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

      const mech = ER_CASE_MAP[this.caseId].mechanic;
      if (mech === 'earstone_maze') {
        if (
          x >= this.leftBtn.x &&
          x <= this.leftBtn.x + this.leftBtn.w &&
          y >= this.leftBtn.y &&
          y <= this.leftBtn.y + this.leftBtn.h
        ) {
          this.tiltDir = -1;
          this.sound.playClick();
        } else if (
          x >= this.rightBtn.x &&
          x <= this.rightBtn.x + this.rightBtn.w &&
          y >= this.rightBtn.y &&
          y <= this.rightBtn.y + this.rightBtn.h
        ) {
          this.tiltDir = 1;
          this.sound.playClick();
        }
      } else if (mech === 'abdomen_scan') {
        if (y >= this.arena.y && y <= this.arena.y + this.arena.h) {
          this.lensDragging = true;
          this.lensX = x;
          this.lensY = y;
        }
      } else if (mech === 'reflux_valve') {
        if (!this.refluxQuizStage) {
          this.valveShieldTimer = 0.42;
          this.sound.playClick();
        } else {
          if (
            x >= this.leftBtn.x &&
            x <= this.leftBtn.x + this.leftBtn.w &&
            y >= this.leftBtn.y &&
            y <= this.leftBtn.y + this.leftBtn.h
          ) {
            this.complete(this.score + 18);
          } else if (
            x >= this.rightBtn.x &&
            x <= this.rightBtn.x + this.rightBtn.w &&
            y >= this.rightBtn.y &&
            y <= this.rightBtn.y + this.rightBtn.h
          ) {
            this.score = Math.max(60, this.score - 8);
            this.sound.playMiss();
          }
        }
      } else if (mech === 'nerve_breathe') {
        if (y >= this.arena.y) {
          this.holdingBreath = true;
          this.sound.playBreathe(true);
        }
      } else if (mech === 'eye_rescue') {
        if (y >= this.eyeSlider.y - 24 && y <= this.eyeSlider.y + this.eyeSlider.h + 24) {
          this.eyeSliderDragging = true;
          this.farDistance = clamp((x - this.eyeSlider.x) / this.eyeSlider.w, 0, 1);
        } else if (y >= this.leftBtn.y - 10) {
          this.tearPct = Math.min(100, this.tearPct + 20);
          this.sound.playSnap();
        }
      } else if (mech === 'stone_flush') {
        if (y >= this.arena.y) {
          this.waterLevel = Math.min(100, this.waterLevel + 15);
          this.sound.playGood();
          for (let i = 0; i < 4; i++) {
            this.flushDrops.push({
              x: this.arena.x + this.arena.w / 2 + (Math.random() - 0.5) * 60,
              y: this.arena.y + 44,
              vy: 240 + Math.random() * 80,
            });
          }
        }
      }
      return null;
    }

    if (type === 'move') {
      if (this.lensDragging) {
        this.lensX = clamp(x, this.arena.x + 40, this.arena.x + this.arena.w - 40);
        this.lensY = clamp(y, this.arena.y + 40, this.arena.y + this.arena.h - 40);
      }
      if (this.eyeSliderDragging) {
        this.farDistance = clamp((x - this.eyeSlider.x) / this.eyeSlider.w, 0, 1);
      }
      return null;
    }

    if (type === 'up') {
      this.tiltDir = 0;
      this.lensDragging = false;
      this.eyeSliderDragging = false;
      if (this.holdingBreath) {
        this.holdingBreath = false;
        this.sound.playBreathe(false);
      }
    }
    return null;
  }

  render(ctx: CanvasRenderingContext2D, box: SafeRect, font: string): void {
    const spec = ER_CASE_MAP[this.caseId];
    const w = box.right - box.left;
    const cx = box.left + w / 2;

    drawButton(ctx, this.backBtn.x, this.backBtn.y, this.backBtn.w, this.backBtn.h, '← 急诊列表', {
      bg: PALETTE.card,
      fg: PALETTE.ink,
      border: PALETTE.cardBorder,
      fontSize: 20,
      fontFamily: font,
      radius: 16,
      shadow: false,
    });

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 30px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`急诊 · ${spec.title}`, cx + 36, this.backBtn.y + 26);

    // 患者主诉卡片
    const cardX = box.left + 16;
    const cardY = box.top + 74;
    const cardW = w - 32;
    fillRoundedRect(ctx, cardX, cardY, cardW, 102, 20, '#FFF8EC', spec.color, 2.5);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 20px ${font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, spec.symptom, cardX + 18, cardY + 12, cardW - 36, 26, 2);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `600 18px ${font}`;
    drawWrappedText(ctx, `操作：${spec.instruction}`, cardX + 18, cardY + 68, cardW - 36, 22, 1);

    // 主场地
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
    const acy = this.arena.y + this.arena.h * 0.42;

    switch (spec.mechanic) {
      case 'earstone_maze': {
        ctx.save();
        ctx.translate(acx, acy);
        ctx.rotate(this.canalTilt * 0.35);

        const r = Math.min(this.arena.w * 0.34, 150);
        // 半规管圆弧通道
        ctx.strokeStyle = '#E5DCF6';
        ctx.lineWidth = 42;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0.15, 4.25);
        ctx.stroke();

        ctx.strokeStyle = '#9B89D9';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 21, 0.15, 4.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r - 21, 0.15, 4.25);
        ctx.stroke();

        // 目标：椭圆囊绿色小窝
        const goalX = Math.cos(4.2) * r;
        const goalY = Math.sin(4.2) * r;
        ctx.fillStyle = '#6BB8A8';
        ctx.beginPath();
        ctx.arc(goalX, goalY, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 16px ${font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('椭圆囊', goalX, goalY);

        // 碳酸钙 Q 版耳石颗粒
        const sx = Math.cos(this.stoneAngle) * r;
        const sy = Math.sin(this.stoneAngle) * r;
        ctx.fillStyle = '#FFFDF7';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F2B857';
        ctx.beginPath();
        ctx.arc(sx - 4, sy - 4, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const pct = Math.round(((this.stoneAngle - 0.2) / 3.88) * 100);
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(`耳石复位进度：${clamp(pct, 0, 100)}%`, acx, this.leftBtn.y - 28);

        drawButton(ctx, this.leftBtn.x, this.leftBtn.y, this.leftBtn.w, this.leftBtn.h, '↺ 往左轻转', {
          bg: '#EDE5FA',
          fg: PALETTE.ink,
          border: PALETTE.ink,
          fontSize: 25,
          fontFamily: font,
          pressed: this.tiltDir < 0,
        });
        drawButton(ctx, this.rightBtn.x, this.rightBtn.y, this.rightBtn.w, this.rightBtn.h, '↻ 顺势送回椭圆囊', {
          bg: '#9B89D9',
          fg: '#FFFFFF',
          border: PALETTE.ink,
          fontSize: 24,
          fontFamily: font,
          pressed: this.tiltDir > 0,
        });
        break;
      }

      case 'abdomen_scan': {
        // 柔和右上腹示意底图
        fillRoundedRect(
          ctx,
          this.arena.x + 24,
          this.arena.y + 30,
          this.arena.w - 48,
          this.arena.h - 108,
          24,
          '#FDF1E4',
          '#DEC8B1',
          2.5,
        );

        let foundCount = 0;
        for (const n of this.abdomenNodes) {
          const nx = this.arena.x + n.rx * this.arena.w;
          const ny = this.arena.y + 40 + n.ry * (this.arena.h - 120);
          if (n.found) foundCount++;
          ctx.beginPath();
          ctx.arc(nx, ny, 44, 0, Math.PI * 2);
          ctx.fillStyle = n.found ? n.color : 'rgba(180, 160, 145, 0.26)';
          ctx.fill();
          ctx.strokeStyle = n.found ? PALETTE.ink : '#C5B3A0';
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.fillStyle = n.found ? '#FFFFFF' : PALETTE.inkMute;
          ctx.font = `800 18px ${font}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(n.found ? n.label : '?', nx, ny);
          if (n.found) {
            ctx.fillStyle = PALETTE.inkSoft;
            ctx.font = `600 16px ${font}`;
            ctx.fillText(n.note, nx, ny + 58);
          }
        }

        // X光透视镜
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.lensX, this.lensY, 64, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(95, 168, 211, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#5FA8D3';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(this.lensX + 46, this.lensY + 46);
        ctx.lineTo(this.lensX + 80, this.lensY + 80);
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = PALETTE.ink;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(`👆 拖动透视镜，已辨认右上腹邻居：${foundCount} / 4`, acx, this.arena.y + this.arena.h - 36);
        break;
      }

      case 'reflux_valve': {
        const valveY = this.arena.y + this.arena.h * 0.44;
        // 食道与胃简图
        fillRoundedRect(ctx, acx - 58, this.arena.y + 34, 116, valveY - this.arena.y - 34, 24, '#FCE4D6', '#D8A38E', 2.5);
        fillRoundedRect(ctx, acx - 130, valveY + 12, 260, 170, 60, '#F7D29C', '#D8A38E', 2.5);

        // 下食管括约肌小阀门
        const closed = this.valveShieldTimer > 0;
        fillRoundedRect(
          ctx,
          acx - 74,
          valveY - 14,
          148,
          28,
          14,
          closed ? '#6BB8A8' : '#E8C5B0',
          PALETTE.ink,
          3,
        );
        ctx.fillStyle = closed ? '#FFFFFF' : PALETTE.ink;
        ctx.font = `800 18px ${font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(closed ? '阀门已锁紧！' : '食道括约肌阀门', acx, valveY);

        for (const b of this.acidBubbles) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fillStyle = '#F2B857';
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = PALETTE.ink;
          ctx.font = `800 16px ${font}`;
          ctx.fillText('胃酸', b.x, b.y);
        }

        if (!this.refluxQuizStage) {
          ctx.fillStyle = PALETTE.inkSoft;
          ctx.font = `700 22px ${font}`;
          ctx.fillText(`已挡住胃酸反流：${this.acidBlocked} / 6`, acx, this.leftBtn.y - 26);
          drawButton(
            ctx,
            this.arena.x + 24,
            this.leftBtn.y,
            this.arena.w - 48,
            84,
            '🛡️ 点击锁紧阀门，挡住上涌胃酸！',
            {
              bg: '#F2B872',
              fg: PALETTE.ink,
              border: PALETTE.ink,
              fontSize: 25,
              fontFamily: font,
              pressed: closed,
            },
          );
        } else {
          ctx.fillStyle = PALETTE.ink;
          ctx.font = `800 24px ${font}`;
          ctx.fillText('最后一步：吃太饱后哪个动作更护食道？', acx, this.leftBtn.y - 30);
          drawButton(ctx, this.leftBtn.x, this.leftBtn.y, this.leftBtn.w, this.leftBtn.h, '🚶 保持直立慢走', {
            bg: '#6BB8A8',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font,
          });
          drawButton(ctx, this.rightBtn.x, this.rightBtn.y, this.rightBtn.w, this.rightBtn.h, '🛌 立刻平躺刷剧', {
            bg: '#E8A598',
            fg: PALETTE.ink,
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font,
          });
        }
        break;
      }

      case 'nerve_breathe': {
        const calmRatio = clamp((this.breathCycles + this.breathPhase * 0.5) / 3, 0, 1);
        const r = 74 + this.breathPhase * 78;
        ctx.beginPath();
        ctx.arc(acx, acy, r, 0, Math.PI * 2);
        ctx.fillStyle = calmRatio > 0.6 ? 'rgba(107, 184, 168, 0.32)' : 'rgba(238, 108, 108, 0.24)';
        ctx.fill();
        ctx.strokeStyle = calmRatio > 0.6 ? '#6BB8A8' : '#EE6C6C';
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 28px ${font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          this.peakedBreath ? '松手，慢慢呼气～' : this.holdingBreath ? '稳稳深吸气…' : '按住光环开始深呼吸',
          acx,
          acy,
        );
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.fillText(`自主神经安抚轮次：${this.breathCycles} / 3`, acx, acy + 135);

        drawButton(
          ctx,
          this.arena.x + 24,
          this.leftBtn.y,
          this.arena.w - 48,
          84,
          this.holdingBreath ? '吸气中…满格后松手呼气' : '🌬️ 长按屏幕缓慢吸气',
          {
            bg: '#6BB8A8',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 25,
            fontFamily: font,
            pressed: this.holdingBreath,
          },
        );
        break;
      }

      case 'eye_rescue': {
        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 24px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(`1. 眼表泪膜湿润度：${Math.round(this.tearPct)}%`, acx, this.arena.y + 48);

        fillRoundedRect(ctx, this.arena.x + 36, this.arena.y + 78, this.arena.w - 72, 32, 16, '#EFE7D8');
        fillRoundedRect(
          ctx,
          this.arena.x + 36,
          this.arena.y + 78,
          ((this.arena.w - 72) * this.tearPct) / 100,
          32,
          16,
          '#5FA8D3',
        );

        ctx.fillStyle = PALETTE.ink;
        ctx.font = `800 24px ${font}`;
        ctx.fillText(
          `2. 远眺放松睫状肌：${(this.farDistance * 6).toFixed(1)} 米 / 6.0 米`,
          acx,
          this.eyeSlider.y - 36,
        );

        fillRoundedRect(ctx, this.eyeSlider.x, this.eyeSlider.y + 14, this.eyeSlider.w, 24, 12, '#E4D8C5');
        fillRoundedRect(
          ctx,
          this.eyeSlider.x,
          this.eyeSlider.y + 14,
          this.eyeSlider.w * this.farDistance,
          24,
          12,
          '#6BB8A8',
        );
        const kx = this.eyeSlider.x + this.eyeSlider.w * this.farDistance;
        ctx.beginPath();
        ctx.arc(kx, this.eyeSlider.y + 26, 26, 0, Math.PI * 2);
        ctx.fillStyle = '#6BB8A8';
        ctx.fill();
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.stroke();

        drawButton(
          ctx,
          this.arena.x + 24,
          this.leftBtn.y,
          this.arena.w - 48,
          84,
          this.tearPct >= 100 ? '💧 泪膜已满！快把上方滑块拉到 6 米外' : '👁️ 连点眨眼雨刷，铺满泪膜！',
          {
            bg: '#5FA8D3',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 23,
            fontFamily: font,
          },
        );
        break;
      }

      case 'stone_flush': {
        // 输尿管通道
        fillRoundedRect(ctx, acx - 56, this.arena.y + 34, 112, this.leftBtn.y - this.arena.y - 68, 36, '#F7ECEC', '#D8B4C0', 3);

        // 水柱动画
        for (const d of this.flushDrops) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#6DC6F0';
          ctx.fill();
        }

        // 小结晶随水位往下被冲走
        const stoneY = this.arena.y + 110 + (this.waterLevel / 100) * (this.leftBtn.y - this.arena.y - 220);
        const stoneScale = Math.max(0.45, 1 - this.waterLevel / 140);
        ctx.save();
        ctx.translate(acx, stoneY);
        ctx.scale(stoneScale, stoneScale);
        ctx.fillStyle = '#D9B06A';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-22, -8);
        ctx.lineTo(-6, -24);
        ctx.lineTo(18, -14);
        ctx.lineTo(24, 10);
        ctx.lineTo(4, 22);
        ctx.lineTo(-18, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = PALETTE.inkSoft;
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(`尿液稀释冲刷进度：${this.waterLevel}%`, acx, this.leftBtn.y - 24);

        drawButton(
          ctx,
          this.arena.x + 24,
          this.leftBtn.y,
          this.arena.w - 48,
          84,
          '💧 点击喝口温水，稀释并冲走结晶！',
          {
            bg: '#5FA8D3',
            fg: '#FFFFFF',
            border: PALETTE.ink,
            fontSize: 25,
            fontFamily: font,
          },
        );
        break;
      }
    }
  }
}
