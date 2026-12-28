import { BodyManualGame } from '../../core/BodyManualGame';
import type { DouyinHostApp, DouyinScene } from '../types';

/**
 * 抖音小站详情页场景：承载完整的 6 大器官拼装 + 6 大专属开工微游戏 + 6 大急诊室 + 体检单截屏
 */
export function createScene(): DouyinScene {
  let app: DouyinHostApp | null = null;
  let game: BodyManualGame | null = null;
  let activePointerId: number | null = null;

  function syncLayout() {
    if (!app || !app.box || !game) return;
    game.setFont(app.font);
    game.setLayout(app.box);
  }

  return {
    mount(hostApp) {
      app = hostApp;
      activePointerId = null;
      game = new BodyManualGame();
      syncLayout();
      void game.boot().then(() => {
        syncLayout();
        app?.invalidate();
      });
    },
    unmount() {
      activePointerId = null;
      game?.sound.setPaused(true);
      game = null;
      app = null;
    },
    cancelPress() {
      activePointerId = null;
    },
    onLayout() {
      activePointerId = null;
      syncLayout();
    },
    update(dt) {
      if (!game || !app) return false;
      game.setFont(app.font);
      game.update(dt);
      const total = game.progress.getTotalScore();
      if (total > app.store.best) {
        app.store.recordBest(total);
      }
      return true;
    },
    onPointer(type, p, e) {
      if (!game || !app || !app.box) return;
      if (type === 'pointerdown') {
        activePointerId = e.pointerId;
        game.onPointer('down', p.x, p.y);
        app.invalidate();
        return;
      }
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      if (type === 'pointermove') {
        game.onPointer('move', p.x, p.y);
        app.invalidate();
      } else {
        activePointerId = null;
        game.onPointer('up', p.x, p.y);
        app.invalidate();
      }
    },
    render(ctx) {
      if (!app || !game) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#FAF6EE';
      ctx.fillRect(0, 0, app.canvas.width, app.canvas.height);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      game.render(ctx, app.W, app.H);
    },
  };
}
