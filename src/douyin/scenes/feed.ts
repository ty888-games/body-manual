import { PALETTE, drawCuteOrgan, fillRoundedRect } from '../../renderers/drawUtils';
import type { OrganId } from '../../types';
import type { DouyinHostApp, DouyinScene } from '../types';

const TAP_SLOP = 22;
const TAP_TIME = 750;
const ENTRY_MIN_WIDTH = 132;

const FEED_HOOKS: Array<{ organ: OrganId; hook: string; reveal: string }> = [
  {
    organ: 'heart',
    hook: '心跳指令不是大脑发的？点我找发电机！',
    reveal: '⚡ 找到了！右心房「窦房结」自带电路自主发电！',
  },
  {
    organ: 'lung',
    hook: '左肺和右肺居然不一样大？点我揭秘！',
    reveal: '🎈 右肺 3 叶、左肺 2 叶，特意给心脏让座！',
  },
  {
    organ: 'kidney',
    hook: '一对肾脏一天过滤多少水？点我看看！',
    reveal: '💧 每天过滤 180 升（≈9.5桶大桶水），99% 重吸收！',
  },
];

/**
 * 抖音小站 Feed 沉浸流场景（严格遵守仅独立单击、零弹窗、安全区居中避让规范）
 */
export function createScene(): DouyinScene {
  let app: DouyinHostApp | null = null;
  let press: {
    id: number;
    x: number;
    y: number;
    time: number;
    moved: boolean;
    hit: 'target' | 'entry';
    target: { x: number; y: number; r: number };
    entry: { left: number; top: number; width: number; height: number } | null;
  } | null = null;
  let pulse = 0;
  let animTime = 0;
  let hookIdx = 0;
  let revealed = false;
  let ripples: Array<{ x: number; y: number; t: number }> = [];

  function metrics() {
    const host = app!;
    const safe = host.safe || host.box!;
    const safeW = safe.right - safe.left;
    const safeH = safe.bottom - safe.top;
    const titleY = safe.top + safeH * 0.1;
    const subY = safe.top + safeH * 0.19;
    const headerBand = host.centeredBand(safe.top, subY + 60);
    const k = Math.min(1, headerBand.width / 520, safeH / 640);

    const entry = host.selfDrawnDetail
      ? (() => {
          const eBox = host.placeCenteredHitbox({
            width: Math.min(420, safeW - 24),
            height: 92,
            preferredY: safe.bottom - 68,
            hardMinWidth: ENTRY_MIN_WIDTH,
            minHeight: 88,
            bottomGap: 32,
          });
          return { left: eBox.x, top: eBox.y, width: eBox.width, height: eBox.height };
        })()
      : null;

    const playBottomGap = entry ? Math.max(24, safe.bottom - entry.top + 16) : 24;
    const r = Math.max(76, Math.min(126 * k, safeW * 0.34));
    const hit = host.placeCenteredHitbox({
      width: r * 2,
      height: r * 2,
      preferredY: safe.top + safeH * 0.54,
      hardMinWidth: 140,
      minHeight: 140,
      bottomGap: playBottomGap,
    });
    return {
      headerBand,
      titleY,
      subY,
      k,
      target: { x: hit.cx, y: hit.cy, r: Math.min(hit.width, hit.height) / 2 },
      entry,
    };
  }

  function hitTarget(p: { x: number; y: number }, target: { x: number; y: number; r: number }) {
    return Math.hypot(p.x - target.x, p.y - target.y) <= target.r;
  }

  function hitEntry(
    p: { x: number; y: number },
    entry: { left: number; top: number; width: number; height: number } | null,
  ) {
    return (
      Boolean(entry) &&
      p.x >= entry!.left &&
      p.x <= entry!.left + entry!.width &&
      p.y >= entry!.top &&
      p.y <= entry!.top + entry!.height
    );
  }

  return {
    mount(hostApp) {
      app = hostApp;
      press = null;
      pulse = 0;
      ripples = [];
    },
    unmount() {
      press = null;
      ripples = [];
      app = null;
    },
    cancelPress() {
      press = null;
    },
    update(dt) {
      animTime += dt;
      if (pulse > 0) pulse = Math.max(0, pulse - dt * 3.8);
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].t += dt;
        if (ripples[i].t >= 0.5) ripples.splice(i, 1);
      }
      return true;
    },
    onPointer(type, p, e) {
      if (!app || !app.box) return;
      if (type === 'pointerdown') {
        const m = metrics();
        const hit = hitEntry(p, m.entry) ? 'entry' : hitTarget(p, m.target) ? 'target' : null;
        if (hit) {
          press = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            time: e.timeStamp,
            moved: false,
            hit,
            target: m.target,
            entry: m.entry,
          };
          app.invalidate();
        }
        return;
      }
      if (!press || e.pointerId !== press.id) return;
      if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) {
        press.moved = true;
      }
      let action: string | undefined;
      if (type === 'pointerup' && !press.moved && e.timeStamp - press.time <= TAP_TIME) {
        if (press.hit === 'entry' && hitEntry(p, press.entry)) {
          action = 'enter-detail';
        } else if (press.hit === 'target' && hitTarget(p, press.target)) {
          app.store.addScore(1);
          pulse = 1;
          if (revealed) {
            hookIdx = (hookIdx + 1) % FEED_HOOKS.length;
            revealed = false;
          } else {
            revealed = true;
          }
          ripples.push({ x: press.target.x, y: press.target.y, t: 0 });
          if (ripples.length > 8) ripples.shift();
          app.vibrate();
        }
      }
      if (type === 'pointerup' || type === 'pointercancel') {
        press = null;
        app.invalidate();
      }
      return action;
    },
    render(ctx) {
      if (!app) return;
      // 暖奶油纸感全屏底色（不透明分段填充，杜绝安卓残影）
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const cw = app.canvas.width;
      const ch = app.canvas.height;
      ctx.fillStyle = '#F7EFE2';
      ctx.fillRect(0, 0, cw, Math.floor(ch * 0.28));
      ctx.fillStyle = '#FAF6EE';
      ctx.fillRect(0, Math.floor(ch * 0.28), cw, ch - Math.floor(ch * 0.28));
      if (!app.box) return;

      const { headerBand, titleY, subY, k, target, entry } = metrics();
      const cur = FEED_HOOKS[hookIdx];
      const font = app.font;
      app.applyDesignTransform(ctx);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // 标题
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `900 ${Math.round(48 * k)}px ${font}`;
      app.drawFittedText(ctx, '活体身体说明书', headerBand.cx, titleY, headerBand.width - 20, 62, {
        fontSize: Math.round(48 * k),
        minFontSize: 28,
        fontFamily: font,
        maxLines: 1,
      });

      // 反常识钩子气泡
      const bubW = Math.min(headerBand.width - 24, 560);
      const bubH = 92;
      fillRoundedRect(
        ctx,
        headerBand.cx - bubW / 2,
        subY - bubH / 2 + 12,
        bubW,
        bubH,
        24,
        revealed ? '#EEF8F2' : '#FFFDF8',
        revealed ? PALETTE.mint : PALETTE.coral,
        3,
      );
      ctx.fillStyle = revealed ? '#2D6A4F' : PALETTE.ink;
      app.drawFittedText(
        ctx,
        revealed ? cur.reveal : cur.hook,
        headerBand.cx,
        subY + 12,
        bubW - 36,
        bubH - 18,
        {
          fontSize: Math.round(26 * k),
          minFontSize: 18,
          fontFamily: font,
          lineHeight: 1.25,
          maxLines: 2,
        },
      );

      // 点击波纹
      for (const rp of ripples) {
        const p = Math.min(1, rp.t / 0.5);
        ctx.strokeStyle = `rgba(238, 108, 108, ${(1 - p).toFixed(2)})`;
        ctx.lineWidth = 6 * (1 - p) + 2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, target.r + p * 64, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 靶标圆底 + Q版器官
      const pressed = press?.hit === 'target' && !press.moved;
      const scale = pressed ? 0.92 : 1 + pulse * 0.14;
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.r * 0.98, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF8';
      ctx.fill();
      ctx.strokeStyle = '#E5D8C3';
      ctx.lineWidth = 4;
      ctx.stroke();

      drawCuteOrgan(ctx, cur.organ, target.x, target.y, target.r * 0.72, {
        lit: true,
        time: animTime,
        mood: revealed ? 'wink' : 'happy',
        scaleX: scale,
        scaleY: scale,
      });

      ctx.fillStyle = PALETTE.inkSoft;
      ctx.font = `700 ${Math.round(22 * k)}px ${font}`;
      ctx.fillText(
        revealed ? '再点一下看下一个器官冷知识！' : '点一下 Q 版器官，激活真相',
        target.x,
        target.y + target.r + 32,
      );

      // 主题自绘详情入口按钮（进入完整 6 大器官 + 急诊游乐场）
      if (entry) {
        const entryPressed = press?.hit === 'entry' && !press.moved;
        const dy = entryPressed ? 3 : 0;
        if (!entryPressed) {
          fillRoundedRect(ctx, entry.left, entry.top + 6, entry.width, entry.height, 26, 'rgba(61,46,42,0.18)');
        }
        fillRoundedRect(
          ctx,
          entry.left,
          entry.top + dy,
          entry.width,
          entry.height,
          26,
          entryPressed ? '#D95656' : PALETTE.coral,
          PALETTE.ink,
          3.5,
        );
        ctx.fillStyle = '#FFFFFF';
        app.drawFittedText(
          ctx,
          '组装我的活体说明书 →',
          entry.left + entry.width / 2,
          entry.top + dy + entry.height / 2,
          entry.width - 28,
          entry.height - 16,
          {
            fontSize: 30,
            minFontSize: 20,
            fontFamily: font,
            lineHeight: 1.15,
            maxLines: 2,
          },
        );
      }
    },
  };
}
