import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { StudioPersonalization } from '../data/personalization';
import type { AppStrings } from '../i18n/strings';
import {
  drawRealisticUiSkinOnCanvas,
  drawSubtitleOnCanvas,
} from '../export/pngExport';
import {
  ChromeElementKind,
  DEFAULT_LIVE_UI_SKIN,
  DEVICE_20_9_SIDE_MARGIN,
  DEVICE_CUTOUT_RECT,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  OverlayVisualMode,
  PlatformMode,
  clampSafeRect,
  rectHeight,
  rectPixelHeight,
  rectPixelWidth,
  rectWidth,
  type DeviceVariant,
  type LiveUiSkinData,
  type NormalizedRect,
  type SafeZoneProfile,
  type UiSkinMode,
} from '../model/safeZoneProfiles';
import type { SubtitleStyleConfig } from '../model/subtitleEngine';

export interface SafeZoneCanvasOverlayProps {
  profile: SafeZoneProfile;
  allTargetProfiles?: SafeZoneProfile[];
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  showRuleOfThirds?: boolean;
  showSplit5050?: boolean;
  showDeviceCrop?: boolean;
  showDangerHeatmap?: boolean;
  wipeRightClipFraction?: number | null;
  personalization: StudioPersonalization;
  isFrameEditMode?: boolean;
  selectedChromeId?: string | null;
  onSelectChromeElement?: (id: string | null) => void;
  onUpdateSafeRect?: (rect: NormalizedRect) => void;
  onUpdateChromeRect?: (id: string, rect: NormalizedRect) => void;
  uiSkinMode?: UiSkinMode;
  liveSkinData?: LiveUiSkinData;
  deviceVariant?: DeviceVariant;
  isRtlLayout?: boolean;
  activeSubtitle?: {
    text: string;
    style: SubtitleStyleConfig;
    isColliding: boolean;
  } | null;
  strings: AppStrings;
  compact?: boolean;
}

interface AnimatedCoords {
  safeLeft: number;
  safeTop: number;
  safeRight: number;
  safeBottom: number;
  topDanger: number;
  bottomDanger: number;
  rightDanger: number;
  rightColTop: number;
  rightColBottom: number;
  leftMargin: number;
}

type EdgeKey = 'top' | 'bottom' | 'left' | 'right';

interface EdgeDragState {
  edge: EdgeKey;
  startClientX: number;
  startClientY: number;
  startRect: NormalizedRect;
  containerW: number;
  containerH: number;
}

interface ChromeDragState {
  id: string;
  startClientX: number;
  startClientY: number;
  startRect: NormalizedRect;
  containerW: number;
  containerH: number;
}

function profileToCoords(p: SafeZoneProfile): AnimatedCoords {
  return {
    safeLeft: p.safeRect.left,
    safeTop: p.safeRect.top,
    safeRight: p.safeRect.right,
    safeBottom: p.safeRect.bottom,
    topDanger: p.topDangerBottom,
    bottomDanger: p.bottomDangerTop,
    rightDanger: p.rightDangerLeft,
    rightColTop: p.rightColumnTop,
    rightColBottom: p.rightColumnBottom,
    leftMargin: p.leftMarginRight,
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `rgba(255, 77, 109, ${safeAlpha})`;
  }
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
}

function lineThicknessScale(thickness: StudioPersonalization['lineThickness']): number {
  if (thickness === 'thin') return 0.72;
  if (thickness === 'bold') return 1.48;
  return 1.0;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawDangerBands(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c: {
    topDanger: number;
    bottomDanger: number;
    rightDanger: number;
    rightColTop: number;
    rightColBottom: number;
    leftMargin: number;
  },
): void {
  const topY = Math.max(0, Math.min(1, c.topDanger));
  const bottomY = Math.max(topY, Math.min(1, c.bottomDanger));
  const rightTop = Math.max(topY, Math.min(bottomY, c.rightColTop));
  const rightBottom = Math.max(rightTop, Math.min(bottomY, c.rightColBottom));
  const rightX = Math.max(0, Math.min(1, c.rightDanger));
  const leftX = Math.max(0, Math.min(rightX, c.leftMargin));

  ctx.fillRect(0, 0, w, topY * h);
  ctx.fillRect(0, bottomY * h, w, (1 - bottomY) * h);
  ctx.fillRect(rightX * w, rightTop * h, (1 - rightX) * w, Math.max(0, rightBottom - rightTop) * h);
  ctx.fillRect(0, topY * h, leftX * w, Math.max(0, bottomY - topY) * h);
}

function formatInsetValue(
  px: number,
  norm: number,
  unitMode: StudioPersonalization['unitMode'],
): string {
  const pct = Math.round(norm * 100);
  if (unitMode === 'pct') return `${pct}%`;
  if (unitMode === 'both') return `${px}px · ${pct}%`;
  return `${px}px`;
}

function clampUnit(value: number, min: number, max: number): number {
  if (min > max) return min;
  return Math.max(min, Math.min(max, value));
}

export function SafeZoneCanvasOverlay({
  profile,
  allTargetProfiles = [],
  showUiSimulation,
  visualMode,
  showFeed45Guide,
  showGrid34Guide,
  showCenterAxis,
  showRuleOfThirds = false,
  showSplit5050 = false,
  showDeviceCrop = false,
  showDangerHeatmap = false,
  wipeRightClipFraction = null,
  personalization,
  isFrameEditMode = false,
  selectedChromeId = null,
  onSelectChromeElement,
  onUpdateSafeRect,
  onUpdateChromeRect,
  uiSkinMode = 'wireframe',
  liveSkinData,
  deviceVariant = 'STANDARD_9_16',
  isRtlLayout = false,
  activeSubtitle = null,
  strings,
  compact = false,
}: SafeZoneCanvasOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hatchCacheRef = useRef<{ key: string; pattern: CanvasPattern | null }>({
    key: '',
    pattern: null,
  });

  const currentRef = useRef<AnimatedCoords>(profileToCoords(profile));
  const targetRef = useRef<AnimatedCoords>(profileToCoords(profile));
  const isDraggingHandleRef = useRef(false);
  const edgeDragRef = useRef<EdgeDragState | null>(null);
  const chromeDragRef = useRef<ChromeDragState | null>(null);
  const drawFnRef = useRef<(() => void) | null>(null);

  const [activeDragEdge, setActiveDragEdge] = useState<EdgeKey | null>(null);
  const [activeDragChromeId, setActiveDragChromeId] = useState<string | null>(null);

  const propsRef = useRef({
    profile,
    allTargetProfiles,
    showUiSimulation,
    visualMode,
    showFeed45Guide,
    showGrid34Guide,
    showCenterAxis,
    showRuleOfThirds,
    showSplit5050,
    showDeviceCrop,
    showDangerHeatmap,
    personalization,
    isFrameEditMode,
    selectedChromeId,
    uiSkinMode,
    liveSkinData,
    deviceVariant,
    isRtlLayout,
    activeSubtitle,
    compact,
  });

  propsRef.current = {
    profile,
    allTargetProfiles,
    showUiSimulation,
    visualMode,
    showFeed45Guide,
    showGrid34Guide,
    showCenterAxis,
    showRuleOfThirds,
    showSplit5050,
    showDeviceCrop,
    showDangerHeatmap,
    personalization,
    isFrameEditMode,
    selectedChromeId,
    uiSkinMode,
    liveSkinData,
    deviceVariant,
    isRtlLayout,
    activeSubtitle,
    compact,
  };
  targetRef.current = profileToCoords(profile);

  if (isDraggingHandleRef.current) {
    currentRef.current = profileToCoords(profile);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const getHatchPattern = (colorHex: string, alpha: number, isCompact: boolean): CanvasPattern | null => {
      const size = isCompact ? 10 : 14;
      const key = `${colorHex}|${alpha.toFixed(2)}|${size}`;
      if (hatchCacheRef.current.key === key) {
        return hatchCacheRef.current.pattern;
      }
      const offscreen = document.createElement('canvas');
      offscreen.width = size;
      offscreen.height = size;
      const pctx = offscreen.getContext('2d');
      if (!pctx) return null;

      pctx.fillStyle = hexToRgba(colorHex, Math.min(0.65, alpha * 0.34));
      pctx.fillRect(0, 0, size, size);

      pctx.strokeStyle = hexToRgba(colorHex, Math.min(0.95, alpha * 1.45));
      pctx.lineWidth = isCompact ? 1.2 : 1.8;
      pctx.beginPath();
      pctx.moveTo(-size / 2, size / 2);
      pctx.lineTo(size / 2, -size / 2);
      pctx.moveTo(0, size);
      pctx.lineTo(size, 0);
      pctx.moveTo(size / 2, size * 1.5);
      pctx.lineTo(size * 1.5, size / 2);
      pctx.stroke();

      const pattern = ctx.createPattern(offscreen, 'repeat');
      hatchCacheRef.current = { key, pattern };
      return pattern;
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const c = currentRef.current;
      const p = propsRef.current;
      const isOutlineOnly = p.visualMode === OverlayVisualMode.OUTLINE_ONLY;
      const isHighContrast = p.visualMode === OverlayVisualMode.HIGH_CONTRAST;
      const thick = lineThicknessScale(p.personalization.lineThickness);
      const accentHex = p.personalization.safeAccentColor || '#00E5B0';
      const dangerHex = p.personalization.dangerTintColor || '#FF4D6D';
      const baseOpacity = Math.max(0.1, Math.min(0.7, p.personalization.dangerOpacity));
      const effectiveDangerAlpha = isHighContrast
        ? Math.min(0.78, baseOpacity + 0.18)
        : baseOpacity;

      // 1. Optional multi-platform danger heatmap (overlapping translucent zones)
      if (p.showDangerHeatmap && p.allTargetProfiles.length > 0) {
        const layerAlpha = isOutlineOnly
          ? Math.min(0.14, 0.28 / p.allTargetProfiles.length)
          : Math.min(0.24, 0.44 / p.allTargetProfiles.length);
        ctx.save();
        ctx.fillStyle = hexToRgba(dangerHex, isHighContrast ? layerAlpha * 1.25 : layerAlpha);
        for (const tp of p.allTargetProfiles) {
          drawDangerBands(ctx, w, h, {
            topDanger: tp.topDangerBottom,
            bottomDanger: tp.bottomDangerTop,
            rightDanger: tp.rightDangerLeft,
            rightColTop: tp.rightColumnTop,
            rightColBottom: tp.rightColumnBottom,
            leftMargin: tp.leftMarginRight,
          });
        }
        ctx.restore();
      }

      // 2. Primary danger / occlusion zones
      if (!isOutlineOnly) {
        ctx.save();
        if (p.personalization.dangerPattern === 'hatch') {
          const hatch = getHatchPattern(dangerHex, effectiveDangerAlpha, p.compact);
          ctx.fillStyle = hatch ?? hexToRgba(dangerHex, effectiveDangerAlpha);
        } else {
          ctx.fillStyle = hexToRgba(dangerHex, effectiveDangerAlpha);
        }
        drawDangerBands(ctx, w, h, c);
        ctx.restore();

        if (isHighContrast || (p.isFrameEditMode && !p.compact)) {
          ctx.save();
          ctx.strokeStyle = hexToRgba(dangerHex, 0.7);
          ctx.lineWidth = Math.max(1, 1.1 * thick);
          ctx.beginPath();
          ctx.moveTo(0, c.topDanger * h);
          ctx.lineTo(w, c.topDanger * h);
          ctx.moveTo(0, c.bottomDanger * h);
          ctx.lineTo(w, c.bottomDanger * h);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.strokeStyle = hexToRgba(dangerHex, isHighContrast ? 0.92 : 0.8);
        ctx.lineWidth = (isHighContrast ? 2.1 : 1.4) * thick;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(0, c.topDanger * h);
        ctx.lineTo(w, c.topDanger * h);
        ctx.moveTo(0, c.bottomDanger * h);
        ctx.lineTo(w, c.bottomDanger * h);
        ctx.stroke();
        ctx.strokeRect(
          c.rightDanger * w,
          c.rightColTop * h,
          (1 - c.rightDanger) * w,
          Math.max(0, c.rightColBottom - c.rightColTop) * h,
        );
        ctx.beginPath();
        ctx.moveTo(c.leftMargin * w, c.topDanger * h);
        ctx.lineTo(c.leftMargin * w, c.bottomDanger * h);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Optional 20:9 device side crop + pill cutout
      if (p.showDeviceCrop) {
        const cropW = DEVICE_20_9_SIDE_MARGIN * w;
        ctx.save();
        ctx.fillStyle = 'rgba(11, 12, 14, 0.36)';
        ctx.fillRect(0, 0, cropW, h);
        ctx.fillRect(w - cropW, 0, cropW, h);

        ctx.strokeStyle = 'rgba(255, 183, 3, 0.85)';
        ctx.lineWidth = (isHighContrast ? 1.8 : 1.2) * thick;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(cropW, 0);
        ctx.lineTo(cropW, h);
        ctx.moveTo(w - cropW, 0);
        ctx.lineTo(w - cropW, h);
        ctx.stroke();

        // Top pill cutout
        const cutLeft = DEVICE_CUTOUT_RECT.left * w;
        const cutTop = DEVICE_CUTOUT_RECT.top * h;
        const cutW = (DEVICE_CUTOUT_RECT.right - DEVICE_CUTOUT_RECT.left) * w;
        const cutH = (DEVICE_CUTOUT_RECT.bottom - DEVICE_CUTOUT_RECT.top) * h;
        ctx.setLineDash([]);
        drawRoundedRectPath(ctx, cutLeft, cutTop, cutW, cutH, cutH / 2);
        ctx.fillStyle = 'rgba(11, 12, 14, 0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(155, 163, 176, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Subtle lens circle
        ctx.beginPath();
        ctx.arc(cutLeft + cutW - cutH * 0.72, cutTop + cutH / 2, cutH * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.fill();
        ctx.restore();
      }

      // 4. UI Chrome simulation (realistic app skin or wireframe silhouettes)
      if (p.showUiSimulation) {
        if (p.uiSkinMode === 'realistic') {
          drawRealisticUiSkinOnCanvas(
            ctx,
            w,
            h,
            p.profile,
            p.liveSkinData ?? DEFAULT_LIVE_UI_SKIN,
            Boolean(p.isRtlLayout),
            isHighContrast,
          );
        } else {
          const ghostFill = isHighContrast ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.28)';
          const ghostStroke = isHighContrast ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.48)';
          const ctaFill = isHighContrast
            ? hexToRgba(dangerHex, 0.74)
            : hexToRgba(dangerHex, 0.54);

          for (const elem of p.profile.chromeElements) {
            if (elem.visible === false) continue;
            const left = elem.rect.left * w;
            const top = elem.rect.top * h;
            const elemW = Math.max(0, elem.rect.right - elem.rect.left) * w;
            const elemH = Math.max(0, elem.rect.bottom - elem.rect.top) * h;
            const isSelected = p.selectedChromeId === elem.id && p.isFrameEditMode && !p.compact;

            ctx.save();
            switch (elem.kind) {
              case ChromeElementKind.ACTION_CIRCLE:
              case ChromeElementKind.AVATAR_CIRCLE:
              case ChromeElementKind.AUDIO_DISC:
              case ChromeElementKind.TOP_ICON_CIRCLE: {
                const radius = Math.min(elemW, elemH) / 2;
                const cx = left + elemW / 2;
                const cy = top + elemH / 2;
                ctx.beginPath();
                ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                ctx.fillStyle = ghostFill;
                ctx.fill();
                ctx.strokeStyle = isSelected ? '#7DD3FC' : ghostStroke;
                ctx.lineWidth = isSelected ? 2 : 1;
                ctx.stroke();
                if (elem.kind === ChromeElementKind.AUDIO_DISC) {
                  ctx.beginPath();
                  ctx.arc(cx, cy, radius * 0.32, 0, Math.PI * 2);
                  ctx.fillStyle = 'rgba(11, 12, 14, 0.65)';
                  ctx.fill();
                }
                break;
              }
              case ChromeElementKind.CTA_BANNER: {
                drawRoundedRectPath(ctx, left, top, elemW, elemH, p.compact ? 3 : 6);
                ctx.fillStyle = ctaFill;
                ctx.fill();
                ctx.strokeStyle = isSelected ? '#7DD3FC' : ghostStroke;
                ctx.lineWidth = isSelected ? 2 : 1;
                ctx.stroke();
                break;
              }
              case ChromeElementKind.TOP_PILL:
              case ChromeElementKind.SUBSCRIBE_PILL:
              case ChromeElementKind.CAPTION_LINE: {
                drawRoundedRectPath(ctx, left, top, elemW, elemH, elemH / 2);
                ctx.fillStyle = ghostFill;
                ctx.fill();
                if (isSelected) {
                  ctx.strokeStyle = '#7DD3FC';
                  ctx.lineWidth = 2;
                  ctx.stroke();
                }
                break;
              }
            }
            ctx.restore();
          }
        }
      }

      // 5. Rule of Thirds (3×3 grid)
      if (p.showRuleOfThirds) {
        if (isHighContrast) {
          ctx.save();
          ctx.strokeStyle = 'rgba(11, 12, 14, 0.6)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(w / 3, 0);
          ctx.lineTo(w / 3, h);
          ctx.moveTo((2 * w) / 3, 0);
          ctx.lineTo((2 * w) / 3, h);
          ctx.moveTo(0, h / 3);
          ctx.lineTo(w, h / 3);
          ctx.moveTo(0, (2 * h) / 3);
          ctx.lineTo(w, (2 * h) / 3);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = isHighContrast
          ? 'rgba(244, 246, 249, 0.56)'
          : 'rgba(244, 246, 249, 0.28)';
        ctx.lineWidth = (isHighContrast ? 1.25 : 1) * thick;
        ctx.beginPath();
        ctx.moveTo(w / 3, 0);
        ctx.lineTo(w / 3, h);
        ctx.moveTo((2 * w) / 3, 0);
        ctx.lineTo((2 * w) / 3, h);
        ctx.moveTo(0, h / 3);
        ctx.lineTo(w, h / 3);
        ctx.moveTo(0, (2 * h) / 3);
        ctx.lineTo(w, (2 * h) / 3);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Optional 50/50 Split Screen horizontal divider
      if (p.showSplit5050) {
        const midY = h / 2;
        if (isHighContrast) {
          ctx.save();
          ctx.strokeStyle = 'rgba(11, 12, 14, 0.8)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, midY);
          ctx.lineTo(w, midY);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
        ctx.lineWidth = (isHighContrast ? 1.7 : 1.25) * thick;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(w, midY);
        ctx.stroke();
        if (!p.compact) {
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(11, 12, 14, 0.78)';
          drawRoundedRectPath(ctx, 8, midY - 10, 42, 20, 4);
          ctx.fill();
          ctx.fillStyle = '#7DD3FC';
          ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          ctx.fillText('50/50', 29, midY);
        }
        ctx.restore();
      }

      // 7. Optional 4:5 Feed crop guide
      if (p.showFeed45Guide) {
        const topY = FEED_4_5_RECT.top * h;
        const bottomY = FEED_4_5_RECT.bottom * h;
        if (isHighContrast) {
          ctx.save();
          ctx.strokeStyle = 'rgba(11, 12, 14, 0.8)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, topY);
          ctx.lineTo(w, topY);
          ctx.moveTo(0, bottomY);
          ctx.lineTo(w, bottomY);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = '#FFB703';
        ctx.lineWidth = (isHighContrast ? 1.8 : 1.3) * thick;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(w, topY);
        ctx.moveTo(0, bottomY);
        ctx.lineTo(w, bottomY);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Optional 3:4 Profile grid crop guide
      if (p.showGrid34Guide) {
        const topY = GRID_3_4_RECT.top * h;
        const bottomY = GRID_3_4_RECT.bottom * h;
        if (isHighContrast) {
          ctx.save();
          ctx.strokeStyle = 'rgba(11, 12, 14, 0.8)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, topY);
          ctx.lineTo(w, topY);
          ctx.moveTo(0, bottomY);
          ctx.lineTo(w, bottomY);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 183, 3, 0.85)';
        ctx.lineWidth = (isHighContrast ? 1.8 : 1.3) * thick;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(w, topY);
        ctx.moveTo(0, bottomY);
        ctx.lineTo(w, bottomY);
        ctx.stroke();
        ctx.restore();
      }

      // 9. Optional vertical center alignment axis
      if (p.showCenterAxis) {
        const centerX = w / 2;
        if (isHighContrast) {
          ctx.save();
          ctx.strokeStyle = 'rgba(11, 12, 14, 0.8)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(centerX, 0);
          ctx.lineTo(centerX, h);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
        ctx.lineWidth = (isHighContrast ? 1.6 : 1.2) * thick;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(centerX, 0);
        ctx.lineTo(centerX, h);
        ctx.stroke();
        ctx.restore();
      }

      // 10. Safe zone box respecting personalization.bracketStyle & lineThickness
      const boxLeft = c.safeLeft * w;
      const boxTop = c.safeTop * h;
      const boxW = Math.max(0, c.safeRight - c.safeLeft) * w;
      const boxH = Math.max(0, c.safeBottom - c.safeTop) * h;
      const boxRight = boxLeft + boxW;
      const boxBottom = boxTop + boxH;
      const bracketLen = Math.min(boxW, boxH) * (p.compact ? 0.14 : 0.085);
      const baseLineW = (isHighContrast ? 2.2 : 1.55) * thick;
      const bracketLineW = (isHighContrast ? 3.4 : 2.6) * thick;
      const bracketStyle = p.personalization.bracketStyle;

      const drawCorners = () => {
        ctx.beginPath();
        ctx.moveTo(boxLeft, boxTop);
        ctx.lineTo(boxLeft + bracketLen, boxTop);
        ctx.moveTo(boxLeft, boxTop);
        ctx.lineTo(boxLeft, boxTop + bracketLen);

        ctx.moveTo(boxRight - bracketLen, boxTop);
        ctx.lineTo(boxRight, boxTop);
        ctx.moveTo(boxRight, boxTop);
        ctx.lineTo(boxRight, boxTop + bracketLen);

        ctx.moveTo(boxLeft, boxBottom - bracketLen);
        ctx.lineTo(boxLeft, boxBottom);
        ctx.moveTo(boxLeft, boxBottom);
        ctx.lineTo(boxLeft + bracketLen, boxBottom);

        ctx.moveTo(boxRight - bracketLen, boxBottom);
        ctx.lineTo(boxRight, boxBottom);
        ctx.moveTo(boxRight, boxBottom - bracketLen);
        ctx.lineTo(boxRight, boxBottom);
        ctx.stroke();
      };

      const drawCrosshairMarks = () => {
        const cx = boxLeft + boxW / 2;
        const cy = boxTop + boxH / 2;
        const crossArm = p.compact ? 6 : 10;
        const edgeTick = p.compact ? 5 : 8;
        ctx.beginPath();
        // Center crosshair
        ctx.moveTo(cx - crossArm, cy);
        ctx.lineTo(cx + crossArm, cy);
        ctx.moveTo(cx, cy - crossArm);
        ctx.lineTo(cx, cy + crossArm);
        // Edge midpoint ticks
        ctx.moveTo(cx, boxTop - edgeTick / 2);
        ctx.lineTo(cx, boxTop + edgeTick);
        ctx.moveTo(cx, boxBottom - edgeTick);
        ctx.lineTo(cx, boxBottom + edgeTick / 2);
        ctx.moveTo(boxLeft - edgeTick / 2, cy);
        ctx.lineTo(boxLeft + edgeTick, cy);
        ctx.moveTo(boxRight - edgeTick, cy);
        ctx.lineTo(boxRight + edgeTick / 2, cy);
        ctx.stroke();
      };

      if (isHighContrast && bracketStyle !== 'corners') {
        ctx.save();
        ctx.strokeStyle = 'rgba(11, 12, 14, 0.85)';
        ctx.lineWidth = baseLineW + 2.4;
        ctx.strokeRect(boxLeft, boxTop, boxW, boxH);
        ctx.restore();
      }

      if (bracketStyle === 'full') {
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = baseLineW * 1.15;
        ctx.strokeRect(boxLeft, boxTop, boxW, boxH);
        ctx.restore();
      } else if (bracketStyle === 'corners') {
        if (isHighContrast) {
          ctx.save();
          ctx.strokeStyle = 'rgba(11, 12, 14, 0.82)';
          ctx.lineWidth = bracketLineW + 2.4;
          ctx.lineCap = 'square';
          drawCorners();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = bracketLineW;
        ctx.lineCap = 'square';
        drawCorners();
        ctx.restore();
      } else if (bracketStyle === 'crosshair') {
        ctx.save();
        ctx.strokeStyle = hexToRgba(accentHex, isHighContrast ? 0.62 : 0.44);
        ctx.lineWidth = Math.max(1, baseLineW * 0.85);
        ctx.strokeRect(boxLeft, boxTop, boxW, boxH);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = bracketLineW;
        ctx.lineCap = 'square';
        drawCorners();
        ctx.lineWidth = Math.max(1, baseLineW * 0.95);
        drawCrosshairMarks();
        ctx.restore();
      } else {
        // Default: 'viewfinder'
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = baseLineW;
        ctx.strokeRect(boxLeft, boxTop, boxW, boxH);
        ctx.lineWidth = bracketLineW;
        ctx.lineCap = 'square';
        drawCorners();
        ctx.restore();
      }

      // Subtle dashed inner highlight when frame edit mode is active
      if (p.isFrameEditMode && !p.compact) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(accentHex, 0.42);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(boxLeft + 2, boxTop + 2, Math.max(0, boxW - 4), Math.max(0, boxH - 4));
        ctx.restore();
      }

      // 11. Active subtitle overlay (synced with SRT/VTT scrubber)
      if (p.activeSubtitle && p.activeSubtitle.text.trim().length > 0) {
        drawSubtitleOnCanvas(
          ctx,
          w,
          h,
          p.activeSubtitle.text,
          p.activeSubtitle.style,
          p.activeSubtitle.isColliding,
        );
      }

      // 12. Device variant hardware overlays (Dynamic Island / Punch-Hole + 20:9 crop guides)
      if (p.deviceVariant === 'IPHONE_19_5_9') {
        ctx.save();
        const diW = w * 0.29;
        const diH = Math.max(p.compact ? 6 : 16, h * 0.031);
        const diX = (w - diW) / 2;
        const diY = Math.max(p.compact ? 3 : 8, h * 0.012);
        drawRoundedRectPath(ctx, diX, diY, diW, diH, diH / 2);
        ctx.fillStyle = 'rgba(11, 12, 14, 0.96)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = p.compact ? 0.7 : 1;
        ctx.stroke();

        // Front camera lens dot inside Dynamic Island
        const lensR = diH * 0.24;
        const lensCx = diX + diW - diH * 0.56;
        const lensCy = diY + diH / 2;
        ctx.beginPath();
        ctx.arc(lensCx, lensCy, lensR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(20, 26, 38, 0.96)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(lensCx, lensCy, lensR * 0.52, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
        ctx.fill();

        // Home indicator bar at bottom center
        const barW = w * 0.35;
        const barH = Math.max(p.compact ? 2 : 4, h * 0.0055);
        const barX = (w - barW) / 2;
        const barY = h - barH - Math.max(p.compact ? 3 : 8, h * 0.011);
        drawRoundedRectPath(ctx, barX, barY, barW, barH, barH / 2);
        ctx.fillStyle = 'rgba(11, 12, 14, 0.35)';
        ctx.fill();
        drawRoundedRectPath(ctx, barX + 0.5, barY + 0.5, Math.max(1, barW - 1), Math.max(1, barH - 1), barH / 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.fill();
        ctx.restore();
      } else if (p.deviceVariant === 'ANDROID_20_9') {
        const cropW = 0.045 * w;
        ctx.save();
        if (!p.showDeviceCrop) {
          ctx.fillStyle = 'rgba(11, 12, 14, 0.26)';
          ctx.fillRect(0, 0, cropW, h);
          ctx.fillRect(w - cropW, 0, cropW, h);
        }
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.56)';
        ctx.lineWidth = Math.max(0.8, 1.1 * thick);
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(cropW, 0);
        ctx.lineTo(cropW, h);
        ctx.moveTo(w - cropW, 0);
        ctx.lineTo(w - cropW, h);
        ctx.stroke();
        ctx.setLineDash([]);

        // Punch-hole camera dot at top center
        const holeR = Math.max(p.compact ? 2.2 : 5, w * 0.014);
        const holeCx = w / 2;
        const holeCy = Math.max(holeR + (p.compact ? 2 : 6), h * 0.022);
        ctx.beginPath();
        ctx.arc(holeCx, holeCy, holeR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(11, 12, 14, 0.95)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = p.compact ? 0.7 : 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(holeCx, holeCy, holeR * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.4)';
        ctx.fill();

        // Bottom gesture pill
        const gpW = w * 0.28;
        const gpH = Math.max(p.compact ? 1.8 : 3.5, h * 0.0048);
        const gpX = (w - gpW) / 2;
        const gpY = h - gpH - Math.max(p.compact ? 3 : 8, h * 0.01);
        drawRoundedRectPath(ctx, gpX, gpY, gpW, gpH, gpH / 2);
        ctx.fillStyle = 'rgba(11, 12, 14, 0.32)';
        ctx.fill();
        drawRoundedRectPath(ctx, gpX + 0.5, gpY + 0.5, Math.max(1, gpW - 1), Math.max(1, gpH - 1), gpH / 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fill();
        ctx.restore();
      }

      // 13. Subtle watermark stamp
      const wmText = p.personalization.watermarkText.trim();
      if (p.personalization.watermarkEnabled && wmText && !p.compact) {
        ctx.save();
        ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
        const metrics = ctx.measureText(wmText);
        const pillW = Math.min(w - 24, metrics.width + 16);
        const pillH = 20;
        const px = Math.max(8, boxRight - pillW - 6);
        const py = Math.max(8, boxBottom - pillH - 6);
        drawRoundedRectPath(ctx, px, py, pillW, pillH, 5);
        ctx.fillStyle = 'rgba(11, 12, 14, 0.56)';
        ctx.fill();
        ctx.fillStyle = 'rgba(244, 246, 249, 0.72)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wmText, px + pillW / 2, py + pillH / 2, pillW - 8);
        ctx.restore();
      }

      ctx.restore();
    };

    drawFnRef.current = draw;

    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;

      if (isDraggingHandleRef.current) {
        currentRef.current = { ...tgt };
        draw();
        return;
      }

      let needsMore = false;
      const alpha = 0.24;

      (Object.keys(cur) as Array<keyof AnimatedCoords>).forEach((key) => {
        const diff = tgt[key] - cur[key];
        if (Math.abs(diff) > 0.0005) {
          cur[key] += diff * alpha;
          needsMore = true;
        } else {
          cur[key] = tgt[key];
        }
      });

      draw();

      if (needsMore) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    const observer = new ResizeObserver(() => {
      draw();
    });
    observer.observe(canvas);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      drawFnRef.current = null;
    };
  }, [
    profile,
    allTargetProfiles,
    showUiSimulation,
    visualMode,
    showFeed45Guide,
    showGrid34Guide,
    showCenterAxis,
    showRuleOfThirds,
    showSplit5050,
    showDeviceCrop,
    showDangerHeatmap,
    personalization,
    isFrameEditMode,
    selectedChromeId,
    uiSkinMode,
    liveSkinData,
    deviceVariant,
    isRtlLayout,
    activeSubtitle,
    compact,
  ]);

  const handleEdgePointerDown = (edge: EdgeKey) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isFrameEditMode || compact || !onUpdateSafeRect) return;
    const container = containerRef.current;
    if (!container) return;
    e.stopPropagation();
    e.preventDefault();
    const bounds = container.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;

    edgeDragRef.current = {
      edge,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startRect: { ...profile.safeRect },
      containerW: bounds.width,
      containerH: bounds.height,
    };
    isDraggingHandleRef.current = true;
    setActiveDragEdge(edge);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleEdgePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = edgeDragRef.current;
    if (!drag || !onUpdateSafeRect) return;
    e.stopPropagation();
    const dx = (e.clientX - drag.startClientX) / drag.containerW;
    const dy = (e.clientY - drag.startClientY) / drag.containerH;

    const candidate: NormalizedRect = { ...drag.startRect };
    if (drag.edge === 'top') candidate.top = drag.startRect.top + dy;
    if (drag.edge === 'bottom') candidate.bottom = drag.startRect.bottom + dy;
    if (drag.edge === 'left') candidate.left = drag.startRect.left + dx;
    if (drag.edge === 'right') candidate.right = drag.startRect.right + dx;

    const clamped = clampSafeRect(candidate);
    targetRef.current = {
      ...targetRef.current,
      safeLeft: clamped.left,
      safeTop: clamped.top,
      safeRight: clamped.right,
      safeBottom: clamped.bottom,
      topDanger: clamped.top,
      bottomDanger: clamped.bottom,
      rightDanger: clamped.right,
      leftMargin: clamped.left,
      rightColBottom: clamped.bottom,
    };
    currentRef.current = { ...targetRef.current };
    drawFnRef.current?.();
    onUpdateSafeRect(clamped);
  };

  const handleEdgePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!edgeDragRef.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    edgeDragRef.current = null;
    isDraggingHandleRef.current = false;
    setActiveDragEdge(null);
  };

  const handleChromePointerDown =
    (id: string, rect: NormalizedRect) => (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isFrameEditMode || compact || !showUiSimulation) return;
      const container = containerRef.current;
      if (!container) return;
      e.stopPropagation();
      e.preventDefault();
      onSelectChromeElement?.(id);
      if (!onUpdateChromeRect) return;

      const bounds = container.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;

      chromeDragRef.current = {
        id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startRect: { ...rect },
        containerW: bounds.width,
        containerH: bounds.height,
      };
      setActiveDragChromeId(id);
      e.currentTarget.setPointerCapture(e.pointerId);
    };

  const handleChromePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = chromeDragRef.current;
    if (!drag || !onUpdateChromeRect) return;
    e.stopPropagation();
    const dx = (e.clientX - drag.startClientX) / drag.containerW;
    const dy = (e.clientY - drag.startClientY) / drag.containerH;
    const elemW = Math.max(0.02, drag.startRect.right - drag.startRect.left);
    const elemH = Math.max(0.01, drag.startRect.bottom - drag.startRect.top);
    const left = clampUnit(drag.startRect.left + dx, 0, Math.max(0, 1 - elemW));
    const top = clampUnit(drag.startRect.top + dy, 0, Math.max(0, 1 - elemH));
    onUpdateChromeRect(drag.id, {
      left,
      top,
      right: left + elemW,
      bottom: top + elemH,
    });
  };

  const handleChromePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!chromeDragRef.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    chromeDragRef.current = null;
    setActiveDragChromeId(null);
  };

  const s = strings as unknown as Record<string, string | undefined>;
  const safeW = rectPixelWidth(profile.safeRect);
  const safeH = rectPixelHeight(profile.safeRect);
  const safeWPct = Math.round(rectWidth(profile.safeRect) * 100);
  const safeHPct = Math.round(rectHeight(profile.safeRect) * 100);

  let safeLabel: string;
  if (personalization.unitMode === 'pct') {
    const prefix =
      profile.mode === PlatformMode.COMMON_ALL
        ? (s.labelCommonShort ?? 'COMMON SAFE')
        : (s.labelSafeShort ?? 'SAFE ZONE');
    safeLabel = `${prefix} • ${safeWPct}×${safeHPct}%`;
  } else if (personalization.unitMode === 'both') {
    const base =
      profile.mode === PlatformMode.COMMON_ALL
        ? strings.labelCommonSafeZone(safeW, safeH)
        : strings.labelSafeZoneBox(safeW, safeH);
    safeLabel = `${base} (${safeWPct}×${safeHPct}%)`;
  } else {
    safeLabel =
      profile.mode === PlatformMode.COMMON_ALL
        ? strings.labelCommonSafeZone(safeW, safeH)
        : strings.labelSafeZoneBox(safeW, safeH);
  }

  const cropBadgeParts: string[] = [];
  if (showFeed45Guide) cropBadgeParts.push(strings.labelFeed45);
  if (showGrid34Guide) cropBadgeParts.push(strings.labelGrid34);
  if (showDeviceCrop) cropBadgeParts.push('20:9');
  const cropBadge = cropBadgeParts.join(' • ');

  const deviceBadge =
    deviceVariant === 'IPHONE_19_5_9'
      ? (s.badgeDeviceIphone ?? 'iPhone 19.5:9')
      : deviceVariant === 'ANDROID_20_9'
        ? (s.badgeDeviceAndroid ?? 'Android 20:9')
        : deviceVariant === 'EXPANDED_CAPTION'
          ? (s.badgeDevice3Line ?? '3-Line')
          : deviceVariant === 'CLEAN_MODE'
            ? (s.badgeDeviceClean ?? 'Clean')
            : null;

  const clampedWipe =
    wipeRightClipFraction !== null && wipeRightClipFraction !== undefined
      ? Math.max(0, Math.min(1, wipeRightClipFraction))
      : null;

  const r = profile.safeRect;
  const midX = (r.left + r.right) / 2;
  const midY = (r.top + r.bottom) / 2;
  const topPx = Math.round(r.top * EXPORT_HEIGHT);
  const bottomPx = Math.round((1 - r.bottom) * EXPORT_HEIGHT);
  const leftPx = Math.round(r.left * EXPORT_WIDTH);
  const rightPx = Math.round((1 - r.right) * EXPORT_WIDTH);
  const accentHex = personalization.safeAccentColor || '#00E5B0';

  const canEditFrame = isFrameEditMode && !compact;

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0"
      style={
        clampedWipe !== null
          ? { clipPath: `inset(0 ${(1 - clampedWipe) * 100}% 0 0)` }
          : undefined
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top-left safe-box readout chip + non-default variant / RTL / CUSTOMIZED pills */}
      {!compact ? (
        <div className="absolute top-2 left-2 right-2 flex flex-wrap items-center gap-1 sm:top-2.5 sm:left-2.5 sm:right-2.5 sm:gap-1.5">
          <div
            className="max-w-full shrink-0 whitespace-nowrap rounded-md border border-[#2D323E]/70 bg-[#0B0C0E]/82 px-1.5 py-0.5 font-mono text-[9px] leading-tight tracking-tight backdrop-blur-[2px] sm:px-2 sm:text-[10px] sm:tracking-wide"
            style={{ color: accentHex }}
          >
            <span className="sm:hidden">
              {personalization.unitMode === 'pct'
                ? `${safeWPct}×${safeHPct}%`
                : `${safeW}×${safeH}px`}
            </span>
            <span className="hidden sm:inline">{safeLabel}</span>
          </div>
          {deviceBadge && (
            <div className="shrink-0 whitespace-nowrap rounded-md border border-[#7DD3FC]/40 bg-[#0B0C0E]/82 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-[#7DD3FC] backdrop-blur-[2px]">
              {deviceBadge}
            </div>
          )}
          {isRtlLayout && (
            <div className="shrink-0 whitespace-nowrap rounded-md border border-[#7DD3FC]/45 bg-[#7DD3FC]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-[#7DD3FC] backdrop-blur-[2px]">
              {s.labelRtl ?? 'RTL'}
            </div>
          )}
          {profile.isCustomized && (
            <div className="shrink-0 whitespace-nowrap rounded-md border border-[#FFB703]/45 bg-[#FFB703]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-[#FFB703] backdrop-blur-[2px]">
              {s.badgeCustomized ?? 'CUSTOMIZED'}
            </div>
          )}
          {cropBadge && (
            <div className="ml-auto shrink-0 whitespace-nowrap rounded-md border border-[#FFB703]/30 bg-[#0B0C0E]/82 px-2 py-0.5 font-mono text-[10px] tracking-wide text-[#FFB703] backdrop-blur-[2px]">
              {cropBadge}
            </div>
          )}
        </div>
      ) : (
        <div
          className="absolute top-1.5 left-1.5 rounded bg-[#0B0C0E]/82 px-1.5 py-0.5 font-mono text-[9px] leading-none tracking-tight"
          style={{ color: accentHex }}
        >
          {personalization.unitMode === 'pct'
            ? `${safeWPct}×${safeHPct}%`
            : `${safeW}×${safeH}`}
        </div>
      )}

      {/* Interactive draggable UI chrome bounding boxes (Frame Edit Mode) */}
      {canEditFrame && showUiSimulation && (
        <div className="pointer-events-none absolute inset-0 z-10">
          {profile.chromeElements.map((elem) => {
            if (elem.visible === false) return null;
            const isSelected = selectedChromeId === elem.id;
            const isDraggingThis = activeDragChromeId === elem.id;
            return (
              <div
                key={elem.id}
                role="button"
                tabIndex={-1}
                aria-label={elem.label || elem.kind}
                onPointerDown={handleChromePointerDown(elem.id, elem.rect)}
                onPointerMove={handleChromePointerMove}
                onPointerUp={handleChromePointerUp}
                onPointerCancel={handleChromePointerUp}
                className={`pointer-events-auto absolute touch-none rounded transition-colors ${
                  isDraggingThis
                    ? 'cursor-grabbing border border-[#7DD3FC] bg-[#7DD3FC]/15'
                    : isSelected
                      ? 'cursor-grab border border-[#7DD3FC] bg-[#7DD3FC]/10'
                      : 'cursor-grab border border-dashed border-[#F4F6F9]/35 hover:border-[#7DD3FC]/80 hover:bg-[#7DD3FC]/10'
                }`}
                style={{
                  left: `${elem.rect.left * 100}%`,
                  top: `${elem.rect.top * 100}%`,
                  width: `${Math.max(0.02, elem.rect.right - elem.rect.left) * 100}%`,
                  height: `${Math.max(0.015, elem.rect.bottom - elem.rect.top) * 100}%`,
                }}
              >
                {isSelected && (
                  <div className="pointer-events-none absolute -top-4.5 right-0 whitespace-nowrap rounded bg-[#0B0C0E]/90 px-1 py-0.5 font-mono text-[8px] font-medium uppercase tracking-wide text-[#7DD3FC] border border-[#7DD3FC]/40">
                    {elem.label || elem.kind.replace(/_/g, ' ')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Direct Frame Edit Mode: 4 edge drag handles */}
      {canEditFrame && onUpdateSafeRect && (
        <div className="pointer-events-none absolute inset-0 z-20">
          {/* TOP handle */}
          <div
            onPointerDown={handleEdgePointerDown('top')}
            onPointerMove={handleEdgePointerMove}
            onPointerUp={handleEdgePointerUp}
            onPointerCancel={handleEdgePointerUp}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-ns-resize touch-none px-4 py-2 group"
            style={{ left: `${midX * 100}%`, top: `${r.top * 100}%` }}
            title="Drag to adjust Top safe edge"
          >
            <div className="relative flex flex-col items-center">
              <div
                className={`h-1.5 w-11 rounded-full border border-[#0B0C0E] shadow-md transition-transform ${
                  activeDragEdge === 'top' ? 'scale-110' : 'group-hover:scale-105'
                }`}
                style={{ backgroundColor: activeDragEdge === 'top' ? '#FFB703' : accentHex }}
              />
              <span
                className={`pointer-events-none absolute -top-5 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide shadow ${
                  activeDragEdge === 'top'
                    ? 'border-[#FFB703]/60 bg-[#0B0C0E]/95 text-[#FFB703]'
                    : 'border-[#2D323E] bg-[#0B0C0E]/88 text-[#F4F6F9]'
                }`}
              >
                {`${s.edgeTop ?? 'TOP'} ${formatInsetValue(topPx, r.top, personalization.unitMode)}`}
              </span>
            </div>
          </div>

          {/* BOTTOM handle */}
          <div
            onPointerDown={handleEdgePointerDown('bottom')}
            onPointerMove={handleEdgePointerMove}
            onPointerUp={handleEdgePointerUp}
            onPointerCancel={handleEdgePointerUp}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-ns-resize touch-none px-4 py-2 group"
            style={{ left: `${midX * 100}%`, top: `${r.bottom * 100}%` }}
            title="Drag to adjust Bottom safe edge"
          >
            <div className="relative flex flex-col items-center">
              <div
                className={`h-1.5 w-11 rounded-full border border-[#0B0C0E] shadow-md transition-transform ${
                  activeDragEdge === 'bottom' ? 'scale-110' : 'group-hover:scale-105'
                }`}
                style={{ backgroundColor: activeDragEdge === 'bottom' ? '#FFB703' : accentHex }}
              />
              <span
                className={`pointer-events-none absolute top-3 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide shadow ${
                  activeDragEdge === 'bottom'
                    ? 'border-[#FFB703]/60 bg-[#0B0C0E]/95 text-[#FFB703]'
                    : 'border-[#2D323E] bg-[#0B0C0E]/88 text-[#F4F6F9]'
                }`}
              >
                {`${s.edgeBottom ?? 'BTM'} ${formatInsetValue(bottomPx, 1 - r.bottom, personalization.unitMode)}`}
              </span>
            </div>
          </div>

          {/* LEFT handle */}
          <div
            onPointerDown={handleEdgePointerDown('left')}
            onPointerMove={handleEdgePointerMove}
            onPointerUp={handleEdgePointerUp}
            onPointerCancel={handleEdgePointerUp}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none px-2 py-4 group"
            style={{ left: `${r.left * 100}%`, top: `${midY * 100}%` }}
            title="Drag to adjust Left safe edge"
          >
            <div className="relative flex items-center">
              <div
                className={`h-10 w-1.5 rounded-full border border-[#0B0C0E] shadow-md transition-transform ${
                  activeDragEdge === 'left' ? 'scale-110' : 'group-hover:scale-105'
                }`}
                style={{ backgroundColor: activeDragEdge === 'left' ? '#FFB703' : accentHex }}
              />
              <span
                className={`pointer-events-none absolute left-3 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide shadow ${
                  activeDragEdge === 'left'
                    ? 'border-[#FFB703]/60 bg-[#0B0C0E]/95 text-[#FFB703]'
                    : 'border-[#2D323E] bg-[#0B0C0E]/88 text-[#F4F6F9]'
                }`}
              >
                {`${s.edgeLeft ?? 'L'} ${formatInsetValue(leftPx, r.left, personalization.unitMode)}`}
              </span>
            </div>
          </div>

          {/* RIGHT handle */}
          <div
            onPointerDown={handleEdgePointerDown('right')}
            onPointerMove={handleEdgePointerMove}
            onPointerUp={handleEdgePointerUp}
            onPointerCancel={handleEdgePointerUp}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none px-2 py-4 group"
            style={{ left: `${r.right * 100}%`, top: `${midY * 100}%` }}
            title="Drag to adjust Right safe edge"
          >
            <div className="relative flex items-center">
              <div
                className={`h-10 w-1.5 rounded-full border border-[#0B0C0E] shadow-md transition-transform ${
                  activeDragEdge === 'right' ? 'scale-110' : 'group-hover:scale-105'
                }`}
                style={{ backgroundColor: activeDragEdge === 'right' ? '#FFB703' : accentHex }}
              />
              <span
                className={`pointer-events-none absolute right-3 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide shadow ${
                  activeDragEdge === 'right'
                    ? 'border-[#FFB703]/60 bg-[#0B0C0E]/95 text-[#FFB703]'
                    : 'border-[#2D323E] bg-[#0B0C0E]/88 text-[#F4F6F9]'
                }`}
              >
                {`${s.edgeRight ?? 'R'} ${formatInsetValue(rightPx, 1 - r.right, personalization.unitMode)}`}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
