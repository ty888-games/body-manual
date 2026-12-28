import './styles/main.css';
import { BodyManualGame, type ScreenMode } from './core/BodyManualGame';
import { ORGAN_MAP, getMasteryTitle } from './data/bodyData';
import { platform } from './platform/PlatformAdapter';
import { generatePosterDataUrl } from './renderers/PosterRenderer';
import type { OrganId } from './types';

const DESIGN_W = 720;
const DESIGN_H = 1280;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const overlayRoot = document.getElementById('overlay-root') as HTMLDivElement;
const ctx = canvas.getContext('2d')!;

const view = { dpr: 1, scale: 1, ox: 0, oy: 0 };
let latestPosterDataUrl = '';

const game = new BodyManualGame({
  onScreenChange(mode, organId) {
    renderPlatformOverlay(mode, organId);
  },
});

function computeLayout(): void {
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.max(1, Math.round(window.innerWidth * view.dpr));
  const ch = Math.max(1, Math.round(window.innerHeight * view.dpr));
  if (canvas.width !== cw) canvas.width = cw;
  if (canvas.height !== ch) canvas.height = ch;

  view.scale = Math.min(cw / DESIGN_W, ch / DESIGN_H);
  view.ox = (cw - DESIGN_W * view.scale) / 2;
  view.oy = (ch - DESIGN_H * view.scale) / 2;

  const topInset = (platform.getSafeTopPx() * view.dpr) / view.scale;
  const botInset = (platform.getSafeBottomPx() * view.dpr) / view.scale;
  const visibleLeft = Math.max(0, -view.ox / view.scale);
  const visibleRight = Math.min(DESIGN_W, (cw - view.ox) / view.scale);
  const visibleTop = Math.max(topInset, -view.oy / view.scale);
  const visibleBottom = Math.min(DESIGN_H - botInset, (ch - view.oy) / view.scale);

  game.setLayout({
    left: visibleLeft,
    top: visibleTop,
    right: visibleRight,
    bottom: visibleBottom,
  });
}

function toDesignPoint(e: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
  const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
  return {
    x: (nx * canvas.width - view.ox) / view.scale,
    y: (ny * canvas.height - view.oy) / view.scale,
  };
}

/**
 * Web & 小红书端原生功能浮层：
 * - 体检单页：遵守小红书 JS-MEDIA-001 预写临时文件 + click 顶层直调 saveImageToPhotosAlbum，
 *   并按平台提供「一键发笔记晒证」「赞赏作者」「分享挑战」等专属按钮。
 * - 器官对话页：小红书端若支持官方免费 AI（window.xhs.AI），展示自由提问输入框。
 */
function renderPlatformOverlay(mode: ScreenMode, organId: OrganId | null): void {
  overlayRoot.innerHTML = '';

  if (mode === 'poster') {
    latestPosterDataUrl = generatePosterDataUrl(game.progress);
    platform.preparePosterTempFile(latestPosterDataUrl);

    const bar = document.createElement('div');
    bar.className = 'overlay-bar';

    const row = document.createElement('div');
    row.className = 'overlay-row';

    const saveBtn = document.createElement('button');
    saveBtn.className = 'cozy-btn';
    saveBtn.textContent = platform.isXhs ? '📥 保存体检单到相册' : '📥 下载 PNG 体检单';
    platform.bindSavePosterButton(
      saveBtn,
      () => latestPosterDataUrl,
      '活体身体说明书-体检单.png',
      (msg) => game.showCanvasToast(msg),
    );
    row.appendChild(saveBtn);

    if (platform.isXhs) {
      const noteBtn = document.createElement('button');
      noteBtn.className = 'cozy-btn mint';
      noteBtn.textContent = '📝 一键发笔记晒证';
      noteBtn.addEventListener('click', async () => {
        const title = `我拿到了「${getMasteryTitle(game.progress.getLitCount(), game.progress.getTotalErScore())}」！`;
        const content = `玩了《活体身体说明书》Q 版人体科普小工具，点亮 ${game.progress.getLitCount()}/6 个器官，原来心跳不是大脑发的指令！#身体说明书 #人体冷知识`;
        const msg = await platform.postNoteWithPoster(title, content, latestPosterDataUrl);
        game.showCanvasToast(msg);
      });
      row.appendChild(noteBtn);
    } else {
      const shareBtn = document.createElement('button');
      shareBtn.className = 'cozy-btn sky';
      shareBtn.textContent = '🔗 分享给朋友测测';
      shareBtn.addEventListener('click', async () => {
        const msg = await platform.shareChallenge();
        game.showCanvasToast(msg);
      });
      row.appendChild(shareBtn);
    }

    bar.appendChild(row);

    // 小红书专属：图鉴点满后的温和赞赏与右上角关注引导
    if (platform.isXhs) {
      const row2 = document.createElement('div');
      row2.className = 'overlay-row';
      if (platform.supportsReward) {
        const rewardBtn = document.createElement('button');
        rewardBtn.className = 'cozy-btn gold';
        rewardBtn.textContent = '☕ 请器官们喝杯温水（赞赏作者）';
        rewardBtn.addEventListener('click', async () => {
          const msg = await platform.rewardAuthor();
          if (msg) game.showCanvasToast(msg);
        });
        row2.appendChild(rewardBtn);
      }
      if (row2.children.length > 0) bar.appendChild(row2);

      const note = document.createElement('div');
      note.className = 'overlay-note';
      note.textContent = '喜欢这套身体说明书？点右上角可关注作者追更下一批器官～';
      bar.appendChild(note);
    }

    overlayRoot.appendChild(bar);
    return;
  }

  if (mode === 'organ_chat' && organId && platform.supportsAiChat) {
    const spec = ORGAN_MAP[organId];
    const bar = document.createElement('div');
    bar.className = 'overlay-bar';

    const wrap = document.createElement('div');
    wrap.className = 'ai-input-wrap';

    const input = document.createElement('input');
    input.className = 'ai-input';
    input.type = 'text';
    input.maxLength = 60;
    input.placeholder = `用小红书官方 AI 向 Q 版${spec.name}自由提问…`;

    const sendBtn = document.createElement('button');
    sendBtn.className = 'ai-send';
    sendBtn.textContent = '发送';

    const triggerSend = () => {
      const q = input.value.trim();
      if (!q) return;
      input.value = '';
      void game.sendChatQuestion(q);
    };

    sendBtn.addEventListener('click', triggerSend);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') triggerSend();
    });

    wrap.appendChild(input);
    wrap.appendChild(sendBtn);
    bar.appendChild(wrap);
    overlayRoot.appendChild(bar);
  }
}

let activePointerId: number | null = null;
canvas.addEventListener('pointerdown', (e) => {
  activePointerId = e.pointerId;
  const pt = toDesignPoint(e);
  game.onPointer('down', pt.x, pt.y);
});
canvas.addEventListener('pointermove', (e) => {
  if (activePointerId !== null && e.pointerId !== activePointerId) return;
  const pt = toDesignPoint(e);
  game.onPointer('move', pt.x, pt.y);
});
const endPointer = (e: PointerEvent) => {
  if (activePointerId !== null && e.pointerId !== activePointerId) return;
  activePointerId = null;
  const pt = toDesignPoint(e);
  game.onPointer('up', pt.x, pt.y);
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
window.addEventListener('resize', computeLayout);
document.addEventListener('visibilitychange', () => {
  game.sound.setPaused(document.hidden);
});

let last = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  game.render(ctx, DESIGN_W, DESIGN_H);

  requestAnimationFrame(loop);
}

computeLayout();
game.boot().then(() => {
  computeLayout();
  requestAnimationFrame(loop);
});
