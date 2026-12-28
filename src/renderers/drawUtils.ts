import type { OrganId } from '../types';

export const PALETTE = {
  paper: '#FAF6EE',
  paperWarm: '#F4EDE0',
  grid: '#EAE1D0',
  ink: '#3D2E2A',
  inkSoft: '#6E5B54',
  inkMute: '#9C8A81',
  card: '#FFFDF8',
  cardBorder: '#E5D8C3',
  coral: '#EE6C6C',
  mint: '#6BB8A8',
  gold: '#F2B857',
  sky: '#5FA8D3',
  lavender: '#9B89D9',
  creamShadow: 'rgba(61, 46, 42, 0.09)',
};

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 2.5,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function drawPaperBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, w, h);

  // 柔和顶部暖光带（避免每帧 createLinearGradient，兼容抖音低端机性能规范）
  ctx.fillStyle = '#F7EFE2';
  ctx.fillRect(0, 0, w, Math.floor(h * 0.18));

  // 细手账方格
  const step = 36;
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = step; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4,
): number {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';
  for (const ch of chars) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      continue;
    }
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);

  const count = Math.min(lines.length, maxLines);
  for (let i = 0; i < count; i++) {
    let line = lines[i];
    if (i === count - 1 && lines.length > maxLines && line.length > 1) {
      line = line.slice(0, -1) + '…';
    }
    ctx.fillText(line, x, y + i * lineHeight);
  }
  return count;
}

export function drawButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  opts: {
    bg?: string;
    fg?: string;
    border?: string;
    fontSize?: number;
    fontFamily?: string;
    pressed?: boolean;
    radius?: number;
    shadow?: boolean;
  } = {},
): void {
  const {
    bg = PALETTE.coral,
    fg = '#FFFFFF',
    border = PALETTE.ink,
    fontSize = 26,
    fontFamily = 'sans-serif',
    pressed = false,
    radius = 22,
    shadow = true,
  } = opts;
  const dy = pressed ? 3 : 0;

  if (shadow && !pressed) {
    fillRoundedRect(ctx, x, y + 5, w, h, radius, 'rgba(61,46,42,0.16)');
  }
  fillRoundedRect(ctx, x, y + dy, w, h, radius, bg, border, 3);

  // 顶部柔光条
  ctx.save();
  ctx.globalAlpha = 0.22;
  fillRoundedRect(ctx, x + 12, y + dy + 6, w - 24, Math.max(6, h * 0.18), radius / 2, '#FFFFFF');
  ctx.restore();

  ctx.fillStyle = fg;
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + dy + h / 2 + 1);
}

/** 软萌豆豆眼 + 小腮红 + 心情表情 */
export function drawKawaiiFace(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  mood: 'happy' | 'calm' | 'tired' | 'wink' = 'happy',
  blink = false,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 腮红
  ctx.fillStyle = 'rgba(255, 130, 145, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-18, 5, 7, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(18, 5, 7, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = PALETTE.ink;
  ctx.fillStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';

  // 左眼
  if (blink || mood === 'tired') {
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.quadraticCurveTo(-11, mood === 'tired' ? 2 : -6, -6, -2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-11, -3, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-12.5, -4.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 右眼
  ctx.fillStyle = PALETTE.ink;
  if (blink || mood === 'wink' || mood === 'tired') {
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.quadraticCurveTo(11, mood === 'tired' ? 2 : -6, 16, -2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(11, -3, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(9.5, -4.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 嘴巴
  ctx.beginPath();
  if (mood === 'happy' || mood === 'wink') {
    ctx.arc(0, 3, 6.2, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (mood === 'tired') {
    ctx.arc(0, 9, 5, 1.2 * Math.PI, 1.8 * Math.PI);
  } else {
    ctx.moveTo(-4, 5);
    ctx.quadraticCurveTo(0, 7.5, 4, 5);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制 Q 版半透明人体手账标本轮廓（暖柔肤米色 + 胸廓肋骨线 + 膈肌提示）
 */
export function drawCuteBodySilhouette(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  time: number,
): void {
  ctx.save();
  ctx.translate(bx, by);
  const cx = bw * 0.5;
  const breath = Math.sin(time * 2.2) * 2.5;

  // 底部柔影
  ctx.fillStyle = 'rgba(130, 108, 92, 0.11)';
  ctx.beginPath();
  ctx.ellipse(cx, bh * 0.94, bw * 0.34, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // 头部轮廓
  const headR = bw * 0.165;
  const headY = bh * 0.135;
  ctx.fillStyle = '#FBE8D3';
  ctx.strokeStyle = '#C9AF96';
  ctx.lineWidth = 3;

  // 脖子
  fillRoundedRect(ctx, cx - bw * 0.055, headY + headR * 0.72, bw * 0.11, bh * 0.085, 12, '#F7DEC3', '#C9AF96', 2.5);

  // 躯干（温柔胶囊葫芦形，给器官充足空间）
  ctx.beginPath();
  const topY = bh * 0.235;
  const botY = bh * 0.88;
  const shoulderW = bw * 0.37 + breath * 0.4;
  const waistW = bw * 0.31;
  const hipW = bw * 0.35;
  ctx.moveTo(cx - bw * 0.14, topY);
  ctx.quadraticCurveTo(cx - shoulderW, topY + bh * 0.03, cx - shoulderW, topY + bh * 0.14);
  ctx.bezierCurveTo(
    cx - shoulderW,
    topY + bh * 0.32,
    cx - waistW,
    topY + bh * 0.4,
    cx - waistW,
    topY + bh * 0.48,
  );
  ctx.bezierCurveTo(
    cx - waistW,
    topY + bh * 0.56,
    cx - hipW,
    botY - bh * 0.08,
    cx - hipW * 0.78,
    botY,
  );
  ctx.quadraticCurveTo(cx, botY + 24, cx + hipW * 0.78, botY);
  ctx.bezierCurveTo(
    cx + hipW,
    botY - bh * 0.08,
    cx + waistW,
    topY + bh * 0.56,
    cx + waistW,
    topY + bh * 0.48,
  );
  ctx.bezierCurveTo(
    cx + waistW,
    topY + bh * 0.4,
    cx + shoulderW,
    topY + bh * 0.32,
    cx + shoulderW,
    topY + bh * 0.14,
  );
  ctx.quadraticCurveTo(cx + shoulderW, topY + bh * 0.03, cx + bw * 0.14, topY);
  ctx.closePath();
  ctx.fillStyle = '#FDF2E4';
  ctx.fill();
  ctx.strokeStyle = '#C9AF96';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // 内腔透视窗口（浅暖玻璃质感）
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, bh * 0.53, bw * 0.275 + breath * 0.3, bh * 0.275, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 250, 244, 0.85)';
  ctx.fill();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = 'rgba(181, 152, 126, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 轻柔肋弓虚线（帮助玩家建立“胸腔/腹腔 + 肋弓下是肝脏”的解剖空间感）
  ctx.save();
  ctx.strokeStyle = 'rgba(181, 152, 126, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const ry = bh * (0.295 + i * 0.038);
    const rw = bw * (0.2 + i * 0.015) + breath * 0.2;
    ctx.beginPath();
    ctx.arc(cx, ry, rw, Math.PI * 0.15, Math.PI * 0.38);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, ry, rw, Math.PI * 0.62, Math.PI * 0.85);
    ctx.stroke();
  }
  // 膈肌虚线弧
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(201, 106, 91, 0.3)';
  ctx.beginPath();
  ctx.moveTo(cx - bw * 0.24, bh * 0.445);
  ctx.quadraticCurveTo(cx, bh * 0.415 - breath * 0.5, cx + bw * 0.24, bh * 0.445);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 头部圆润脸蛋 + 可爱小耳朵
  ctx.fillStyle = '#FBE8D3';
  ctx.strokeStyle = '#C9AF96';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx - headR * 0.96, headY + 4, headR * 0.24, 0, Math.PI * 2);
  ctx.arc(cx + headR * 0.96, headY + 4, headR * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 柔和刘海小发梢
  ctx.fillStyle = '#6E5B54';
  ctx.beginPath();
  ctx.arc(cx, headY - headR * 0.28, headR * 0.92, Math.PI * 1.08, Math.PI * 1.92);
  ctx.quadraticCurveTo(cx + headR * 0.2, headY - headR * 0.45, cx, headY - headR * 0.62);
  ctx.quadraticCurveTo(cx - headR * 0.25, headY - headR * 0.42, cx - headR * 0.88, headY - headR * 0.35);
  ctx.closePath();
  ctx.fill();

  // 微笑嘴角与淡淡腮红 + 自然双眼底纹
  ctx.fillStyle = 'rgba(244, 152, 156, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx - headR * 0.52, headY + headR * 0.3, 10, 5.5, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + headR * 0.52, headY + headR * 0.3, 10, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 左眼自然可爱豆豆眼（右眼留作「眼睛」器官点击与点亮位，避免单眼独眼龙观感）
  ctx.fillStyle = '#5B463F';
  ctx.beginPath();
  ctx.arc(cx - headR * 0.36, headY + headR * 0.04, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx - headR * 0.36 - 2, headY + headR * 0.04 - 2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#8F7366';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, headY + headR * 0.32, 8.5, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  // 小手臂提示
  ctx.strokeStyle = '#C9AF96';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - shoulderW + 4, topY + bh * 0.14);
  ctx.quadraticCurveTo(cx - bw * 0.46, topY + bh * 0.34, cx - bw * 0.41, topY + bh * 0.5);
  ctx.moveTo(cx + shoulderW - 4, topY + bh * 0.14);
  ctx.quadraticCurveTo(cx + bw * 0.46, topY + bh * 0.34, cx + bw * 0.41, topY + bh * 0.5);
  ctx.stroke();

  ctx.restore();
}

/**
 * 绘制 6 大软萌 Q 版器官（保留科学轮廓特征 + 治愈果冻高光 + 表情动画）
 */
export function drawCuteOrgan(
  ctx: CanvasRenderingContext2D,
  id: OrganId,
  x: number,
  y: number,
  size: number,
  opts: {
    lit?: boolean;
    time?: number;
    mood?: 'happy' | 'calm' | 'tired' | 'wink';
    scaleX?: number;
    scaleY?: number;
    ghost?: boolean;
  } = {},
): void {
  const {
    lit = true,
    time = 0,
    mood = 'happy',
    scaleX = 1,
    scaleY = 1,
    ghost = false,
  } = opts;

  ctx.save();
  ctx.translate(x, y);

  // 活体呼吸/跳动微动效
  let animSx = scaleX;
  let animSy = scaleY;
  if (lit && !ghost) {
    if (id === 'heart') {
      const beat = Math.pow(Math.max(0, Math.sin(time * 5.2)), 6) * 0.12;
      animSx *= 1 + beat;
      animSy *= 1 + beat * 0.8;
    } else if (id === 'lung') {
      const br = Math.sin(time * 2.4) * 0.06;
      animSx *= 1 + br;
      animSy *= 1 + br * 0.7;
    } else {
      const bob = Math.sin(time * 2.6 + id.length) * 0.025;
      animSx *= 1 + bob;
      animSy *= 1 - bob;
    }
  }
  ctx.scale((size / 50) * animSx, (size / 50) * animSy);

  if (ghost) {
    ctx.globalAlpha = 0.28;
  } else if (!lit) {
    ctx.globalAlpha = 0.42;
  }

  const strokeColor = ghost ? '#B8A695' : PALETTE.ink;
  const blink = !ghost && lit && Math.sin(time * 1.3 + id.charCodeAt(0)) > 0.96;

  switch (id) {
    case 'heart': {
      // 上方血管小烟囱（蓝腔静脉 + 红主动脉弓）
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = strokeColor;
      ctx.fillStyle = ghost ? '#D8CEC2' : '#73A6D9';
      fillRoundedRect(ctx, -20, -44, 13, 22, 6, ctx.fillStyle, strokeColor, 3);
      ctx.fillStyle = ghost ? '#D8CEC2' : '#E05353';
      ctx.beginPath();
      ctx.arc(5, -34, 13, Math.PI, 0);
      ctx.lineTo(18, -16);
      ctx.lineTo(5, -16);
      ctx.lineTo(5, -28);
      ctx.lineTo(-8, -28);
      ctx.lineTo(-8, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 心肌主体（微向右下倾斜的圆润心脏）
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.bezierCurveTo(-34, -34, -44, 4, -22, 26);
      ctx.quadraticCurveTo(-4, 42, 12, 42);
      ctx.quadraticCurveTo(36, 36, 36, 4);
      ctx.bezierCurveTo(36, -24, 14, -30, 0, -24);
      ctx.closePath();
      ctx.fillStyle = ghost ? '#E4D9CC' : '#EE6C6C';
      ctx.fill();
      ctx.stroke();

      if (!ghost) {
        // 果冻高光
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.ellipse(-18, -8, 6, 12, -0.3, 0, Math.PI * 2);
        ctx.fill();
        // 右上角“窦房结”小电珠
        const glow = 0.55 + 0.45 * Math.sin(time * 6);
        ctx.fillStyle = `rgba(255, 221, 102, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(-18, -18, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF5C0';
        ctx.beginPath();
        ctx.arc(-18, -18, 3.5, 0, Math.PI * 2);
        ctx.fill();

        if (lit) drawKawaiiFace(ctx, 2, 10, 0.85, mood, blink);
      }
      break;
    }

    case 'lung': {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      // 气管小树干
      fillRoundedRect(ctx, -6, -42, 12, 26, 5, ghost ? '#DDD3C7' : '#E8D5C4', strokeColor, 2.8);

      // 画面左侧（人体右肺：3 叶，略大）
      ctx.beginPath();
      ctx.moveTo(-8, -22);
      ctx.bezierCurveTo(-34, -26, -46, -2, -42, 26);
      ctx.quadraticCurveTo(-36, 40, -14, 34);
      ctx.quadraticCurveTo(-6, 20, -8, -22);
      ctx.closePath();
      ctx.fillStyle = ghost ? '#E4D9CC' : '#F4A6A6';
      ctx.fill();
      ctx.stroke();

      // 右肺 3 叶分隔柔线
      if (!ghost) {
        ctx.strokeStyle = 'rgba(138, 68, 68, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-40, -2);
        ctx.quadraticCurveTo(-24, 2, -11, -5);
        ctx.moveTo(-39, 16);
        ctx.quadraticCurveTo(-24, 18, -12, 12);
        ctx.stroke();
      }

      // 画面右侧（人体左肺：2 叶，内侧留出给心脏让位的弧度）
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8, -22);
      ctx.bezierCurveTo(34, -26, 44, -4, 40, 24);
      ctx.quadraticCurveTo(32, 38, 16, 30);
      ctx.quadraticCurveTo(18, 12, 8, -22);
      ctx.closePath();
      ctx.fillStyle = ghost ? '#E4D9CC' : '#F6B4B4';
      ctx.fill();
      ctx.stroke();

      // 左肺 2 叶分隔线
      if (!ghost) {
        ctx.strokeStyle = 'rgba(138, 68, 68, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(39, 6);
        ctx.quadraticCurveTo(26, 10, 15, 2);
        ctx.stroke();

        // 高光
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.ellipse(-28, -10, 5, 9, -0.25, 0, Math.PI * 2);
        ctx.ellipse(26, -10, 5, 9, 0.25, 0, Math.PI * 2);
        ctx.fill();

        if (lit) {
          drawKawaiiFace(ctx, -24, 14, 0.56, mood, blink);
          drawKawaiiFace(ctx, 25, 13, 0.54, mood, blink);
        }
      }
      break;
    }

    case 'liver': {
      // 小胆囊（薄荷绿小水滴藏在右下缘）
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.8;
      ctx.fillStyle = ghost ? '#D8CEC2' : '#7BC49D';
      ctx.beginPath();
      ctx.ellipse(-8, 22, 11, 7, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 肝脏主轮廓（左大右尖的经典柔和楔形，对应解剖右叶大、左叶延至中线）
      ctx.beginPath();
      ctx.moveTo(-38, 16);
      ctx.bezierCurveTo(-44, -18, -18, -32, 16, -24);
      ctx.bezierCurveTo(38, -19, 46, -8, 38, 0);
      ctx.bezierCurveTo(24, 10, 6, 8, -10, 22);
      ctx.quadraticCurveTo(-30, 32, -38, 16);
      ctx.closePath();
      ctx.fillStyle = ghost ? '#E4D9CC' : '#C96A5B';
      ctx.fill();
      ctx.stroke();

      if (!ghost) {
        // 镰状韧带浅分界
        ctx.strokeStyle = 'rgba(255, 232, 214, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(4, -24);
        ctx.quadraticCurveTo(2, -6, 6, 6);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(-20, -12, 10, 5, -0.35, 0, Math.PI * 2);
        ctx.fill();

        if (lit) drawKawaiiFace(ctx, -12, 1, 0.78, mood, blink);
      }
      break;
    }

    case 'stomach': {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;

      // C 形十二指肠接力管
      ctx.beginPath();
      ctx.arc(-22, 16, 15, Math.PI * 0.2, Math.PI * 1.35);
      ctx.strokeStyle = ghost ? '#D4C8BA' : '#E39A5C';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-22, 16, 21.5, Math.PI * 0.25, Math.PI * 1.3);
      ctx.stroke();

      // J 形软糯胃袋
      ctx.beginPath();
      ctx.moveTo(-4, -36);
      ctx.bezierCurveTo(-18, -36, -12, -12, -16, -2);
      ctx.bezierCurveTo(-24, 18, -10, 36, 14, 34);
      ctx.bezierCurveTo(38, 32, 42, 4, 30, -16);
      ctx.bezierCurveTo(20, -32, 8, -28, 6, -36);
      ctx.closePath();
      ctx.fillStyle = ghost ? '#E4D9CC' : '#F2B872';
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.stroke();

      if (!ghost) {
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.ellipse(20, -6, 6, 11, 0.35, 0, Math.PI * 2);
        ctx.fill();
        if (lit) drawKawaiiFace(ctx, 10, 8, 0.78, mood, blink);
      }
      break;
    }

    case 'kidney': {
      // 左右输尿管细线
      if (!ghost) {
        ctx.strokeStyle = '#E0B99A';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, 8);
        ctx.quadraticCurveTo(-8, 28, -8, 42);
        ctx.moveTo(14, 2);
        ctx.quadraticCurveTo(8, 26, 8, 42);
        ctx.stroke();
      }

      const drawBean = (bx: number, by: number, flip: number) => {
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(flip, 1);
        ctx.beginPath();
        ctx.moveTo(-4, -24);
        ctx.bezierCurveTo(-24, -24, -26, 24, -4, 24);
        ctx.bezierCurveTo(10, 24, 12, 10, 5, 4);
        ctx.bezierCurveTo(1, 1, 1, -1, 5, -4);
        ctx.bezierCurveTo(12, -10, 10, -24, -4, -24);
        ctx.closePath();
        ctx.fillStyle = ghost ? '#E4D9CC' : '#B86B86';
        ctx.fill();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        if (!ghost) {
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.beginPath();
          ctx.ellipse(-11, -9, 4, 8, -0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      // 画面左侧是人体右肾（略低 5px！致敬解剖彩蛋）
      drawBean(-22, 4, 1);
      // 画面右侧是人体左肾（略高）
      drawBean(22, -2, -1);

      if (!ghost && lit) {
        drawKawaiiFace(ctx, -26, 6, 0.48, mood, blink);
        drawKawaiiFace(ctx, 26, 0, 0.48, mood, blink);
      }
      break;
    }

    case 'eye': {
      // 巩膜（圆润眼白）
      ctx.beginPath();
      ctx.ellipse(0, 0, 38, 28, 0, 0, Math.PI * 2);
      ctx.fillStyle = ghost ? '#E4D9CC' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      if (!ghost) {
        // 晴空蓝虹膜
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#5FA8D3';
        ctx.fill();
        ctx.strokeStyle = '#3B7EA8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 瞳孔
        const pupilR = 8.5 + Math.sin(time * 2.5) * 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, pupilR, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.ink;
        ctx.fill();

        // 亮晶晶双高光
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-6, -6, 4.5, 0, Math.PI * 2);
        ctx.arc(6, 5, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // 眨眼柔帘
        if (blink) {
          ctx.fillStyle = '#FBE8D3';
          ctx.beginPath();
          ctx.ellipse(0, 0, 38, 28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-28, 2);
          ctx.quadraticCurveTo(0, 14, 28, 2);
          ctx.stroke();
        }
      }
      break;
    }
  }

  ctx.restore();
}
