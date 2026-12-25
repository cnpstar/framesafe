import { useEffect, useRef } from 'react';
import type { AppStrings } from '../i18n/strings';
import {
  ChromeElementKind,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  OverlayVisualMode,
  PlatformMode,
  rectPixelHeight,
  rectPixelWidth,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';

interface SafeZoneCanvasOverlayProps {
  profile: SafeZoneProfile;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  strings: AppStrings;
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

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function SafeZoneCanvasOverlay({
  profile,
  showUiSimulation,
  visualMode,
  showFeed45Guide,
  showGrid34Guide,
  showCenterAxis,
  strings,
}: SafeZoneCanvasOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentRef = useRef<AnimatedCoords>(profileToCoords(profile));
  const targetRef = useRef<AnimatedCoords>(profileToCoords(profile));
  const propsRef = useRef({
    profile,
    showUiSimulation,
    visualMode,
    showFeed45Guide,
    showGrid34Guide,
    showCenterAxis,
  });

  propsRef.current = {
    profile,
    showUiSimulation,
    visualMode,
    showFeed45Guide,
    showGrid34Guide,
    showCenterAxis,
  };
  targetRef.current = profileToCoords(profile);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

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

      // 1. Danger / occlusion zones
      if (!isOutlineOnly) {
        ctx.fillStyle = isHighContrast ? 'rgba(255, 77, 109, 0.44)' : 'rgba(255, 77, 109, 0.26)';
        ctx.fillRect(0, 0, w, c.topDanger * h);
        ctx.fillRect(0, c.bottomDanger * h, w, (1 - c.bottomDanger) * h);
        ctx.fillRect(
          c.rightDanger * w,
          c.rightColTop * h,
          (1 - c.rightDanger) * w,
          Math.max(0, c.rightColBottom - c.rightColTop) * h,
        );
        ctx.fillRect(
          0,
          c.topDanger * h,
          c.leftMargin * w,
          Math.max(0, c.bottomDanger - c.topDanger) * h,
        );
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 77, 109, 0.8)';
        ctx.lineWidth = isHighContrast ? 2.2 : 1.4;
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
        ctx.restore();
      }

      // 2. Translucent UI Chrome simulation
      if (p.showUiSimulation) {
        const ghostFill = isHighContrast ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.30)';
        const ghostStroke = isHighContrast ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.50)';
        const ctaFill = isHighContrast ? 'rgba(255, 77, 109, 0.72)' : 'rgba(255, 77, 109, 0.52)';

        for (const elem of p.profile.chromeElements) {
          const left = elem.rect.left * w;
          const top = elem.rect.top * h;
          const elemW = (elem.rect.right - elem.rect.left) * w;
          const elemH = (elem.rect.bottom - elem.rect.top) * h;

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
              ctx.strokeStyle = ghostStroke;
              ctx.lineWidth = 1;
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
              drawRoundedRectPath(ctx, left, top, elemW, elemH, 6);
              ctx.fillStyle = ctaFill;
              ctx.fill();
              ctx.strokeStyle = ghostStroke;
              ctx.lineWidth = 1;
              ctx.stroke();
              break;
            }
            case ChromeElementKind.TOP_PILL:
            case ChromeElementKind.SUBSCRIBE_PILL:
            case ChromeElementKind.CAPTION_LINE: {
              drawRoundedRectPath(ctx, left, top, elemW, elemH, elemH / 2);
              ctx.fillStyle = ghostFill;
              ctx.fill();
              break;
            }
          }
          ctx.restore();
        }
      }

      // 3. Optional 4:5 Feed crop guide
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
        ctx.lineWidth = isHighContrast ? 1.8 : 1.3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(w, topY);
        ctx.moveTo(0, bottomY);
        ctx.lineTo(w, bottomY);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Optional 3:4 Profile grid crop guide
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
        ctx.lineWidth = isHighContrast ? 1.8 : 1.3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(w, topY);
        ctx.moveTo(0, bottomY);
        ctx.lineTo(w, bottomY);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Optional vertical center alignment axis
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
        ctx.lineWidth = isHighContrast ? 1.6 : 1.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(centerX, 0);
        ctx.lineTo(centerX, h);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Safe zone box + studio viewfinder corner brackets
      const boxLeft = c.safeLeft * w;
      const boxTop = c.safeTop * h;
      const boxW = Math.max(0, c.safeRight - c.safeLeft) * w;
      const boxH = Math.max(0, c.safeBottom - c.safeTop) * h;

      if (isHighContrast) {
        ctx.save();
        ctx.strokeStyle = 'rgba(11, 12, 14, 0.85)';
        ctx.lineWidth = 4.2;
        ctx.strokeRect(boxLeft, boxTop, boxW, boxH);
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = '#00E5B0';
      ctx.lineWidth = isHighContrast ? 2.2 : 1.6;
      ctx.strokeRect(boxLeft, boxTop, boxW, boxH);

      const bracket = Math.min(boxW, boxH) * 0.08;
      ctx.lineWidth = isHighContrast ? 3.4 : 2.6;
      ctx.lineCap = 'square';
      const boxRight = boxLeft + boxW;
      const boxBottom = boxTop + boxH;

      ctx.beginPath();
      ctx.moveTo(boxLeft, boxTop);
      ctx.lineTo(boxLeft + bracket, boxTop);
      ctx.moveTo(boxLeft, boxTop);
      ctx.lineTo(boxLeft, boxTop + bracket);

      ctx.moveTo(boxRight - bracket, boxTop);
      ctx.lineTo(boxRight, boxTop);
      ctx.moveTo(boxRight, boxTop);
      ctx.lineTo(boxRight, boxTop + bracket);

      ctx.moveTo(boxLeft, boxBottom - bracket);
      ctx.lineTo(boxLeft, boxBottom);
      ctx.moveTo(boxLeft, boxBottom);
      ctx.lineTo(boxLeft + bracket, boxBottom);

      ctx.moveTo(boxRight - bracket, boxBottom);
      ctx.lineTo(boxRight, boxBottom);
      ctx.moveTo(boxRight, boxBottom - bracket);
      ctx.lineTo(boxRight, boxBottom);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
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
    };
  }, [profile, showUiSimulation, visualMode, showFeed45Guide, showGrid34Guide, showCenterAxis]);

  const safeW = rectPixelWidth(profile.safeRect);
  const safeH = rectPixelHeight(profile.safeRect);
  const safeLabel =
    profile.mode === PlatformMode.COMMON_ALL
      ? strings.labelCommonSafeZone(safeW, safeH)
      : strings.labelSafeZoneBox(safeW, safeH);

  const cropBadgeParts: string[] = [];
  if (showFeed45Guide) cropBadgeParts.push(strings.labelFeed45);
  if (showGrid34Guide) cropBadgeParts.push(strings.labelGrid34);
  const cropBadge = cropBadgeParts.join(' • ');

  return (
    <div className="pointer-events-none absolute inset-0">
      <canvas ref={canvasRef} className="h-full w-full block" />

      {/* Top-left safe-box pixel readout chip */}
      <div className="absolute top-2.5 left-2.5 rounded-md bg-[#0B0C0E]/82 px-2 py-0.5 font-mono text-[10px] tracking-wide text-[#00E5B0]">
        {safeLabel}
      </div>

      {/* Optional 4:5 / 3:4 corner badge */}
      {cropBadge && (
        <div className="absolute top-2.5 right-2.5 rounded-md bg-[#0B0C0E]/82 px-2 py-0.5 font-mono text-[10px] tracking-wide text-[#FFB703]">
          {cropBadge}
        </div>
      )}
    </div>
  );
}
