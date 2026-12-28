import type { SafeRect } from '../types';

export interface DouyinHostApp {
  title: string;
  W: number;
  H: number;
  canvas: HTMLCanvasElement;
  selfDrawnDetail: boolean;
  dpr: number;
  font: string;
  box: SafeRect | null;
  safe: SafeRect;
  store: {
    score: number;
    best: number;
    addScore: (delta: number) => void;
    recordBest: (val: number) => void;
  };
  centeredBand: (yTop: number, yBottom: number) => { left: number; top: number; right: number; width: number; cx: number };
  placeCenteredHitbox: (spec: {
    width: number;
    height: number;
    preferredY: number;
    hardMinWidth?: number;
    minHeight?: number;
    bottomGap?: number;
  }) => { x: number; y: number; width: number; height: number; cx: number; cy: number };
  drawFittedText: (
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    cy: number,
    maxWidth: number,
    maxHeight: number,
    opts?: { fontSize?: number; minFontSize?: number; fontFamily?: string; lineHeight?: number; maxLines?: number },
  ) => void;
  invalidate: () => void;
  applyDesignTransform: (ctx: CanvasRenderingContext2D) => void;
  vibrate: () => void;
}

export interface DouyinScene {
  mount: (hostApp: DouyinHostApp) => void;
  unmount: () => void;
  onLayout?: (sizeChanged: boolean) => void;
  cancelPress?: () => void;
  update?: (dt: number) => boolean | void;
  onPointer: (type: string, p: { x: number; y: number }, e: PointerEvent) => string | void;
  render: (ctx: CanvasRenderingContext2D) => void;
}
