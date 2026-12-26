import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { AlertTriangle, Pencil, Sparkles } from 'lucide-react';
import type { StudioPersonalization } from '../data/personalization';
import type { AppStrings } from '../i18n/strings';
import {
  applyDragWithSnap,
  applyResize,
  type BoxCollisionResult,
  type CollisionOptions,
  type CollisionType,
  type PlacementTestBox,
  type SnapDragResult,
} from '../model/collisionEngine';
import type { NormalizedRect, PlatformMode, SafeZoneProfile } from '../model/safeZoneProfiles';

export interface PlacementBoxesOverlayProps {
  boxes: PlacementTestBox[];
  selectedBoxId: string | null;
  collisionResults: Record<string, BoxCollisionResult>;
  multiPlatformMatrix?: Record<string, Record<PlatformMode, BoxCollisionResult>>;
  targetPlatforms: PlatformMode[];
  profile: SafeZoneProfile;
  collisionOptions: CollisionOptions;
  personalization: StudioPersonalization;
  onSelectBox: (id: string) => void;
  onUpdateBoxRect: (id: string, rect: NormalizedRect) => void;
  onUpdateBoxText: (id: string, text: string) => void;
  onAutoFixBox: (id: string) => void;
  strings: AppStrings;
  compact?: boolean;
}

interface BoxDragState {
  id: string;
  mode: 'move' | 'resize';
  startClientX: number;
  startClientY: number;
  startRect: NormalizedRect;
  containerW: number;
  containerH: number;
}

const COLLISION_LABELS: Record<CollisionType, string> = {
  TOP_BAR: 'TOP BAR',
  BOTTOM_CTA: 'BOTTOM CTA',
  BOTTOM_CAPTION: 'CAPTION',
  RIGHT_ACTION_RAIL: 'RIGHT RAIL',
  LEFT_MARGIN: 'LEFT MARGIN',
  FEED_4_5_CROP: '4:5 CROP',
  GRID_3_4_CROP: '3:4 CROP',
  DEVICE_CUTOUT: '20:9 CROP',
};

function formatCollisionLabel(type: CollisionType): string {
  return COLLISION_LABELS[type] ?? type.replace(/_/g, ' ');
}

function hexToRgba(hex: string, alpha: number): string {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `rgba(0, 229, 176, ${safeAlpha})`;
  }
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
}

export function PlacementBoxesOverlay({
  boxes,
  selectedBoxId,
  collisionResults,
  multiPlatformMatrix,
  targetPlatforms,
  profile,
  collisionOptions: _collisionOptions,
  personalization,
  onSelectBox,
  onUpdateBoxRect,
  onUpdateBoxText,
  onAutoFixBox,
  strings,
  compact = false,
}: PlacementBoxesOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<BoxDragState | null>(null);
  const [snapState, setSnapState] = useState<SnapDragResult | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [editingBoxId, setEditingBoxId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [containerWidth, setContainerWidth] = useState(compact ? 160 : 320);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setContainerWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const s = strings as unknown as Record<string, string | undefined>;
  const safeAccent = personalization.safeAccentColor || '#00E5B0';
  const dangerTint = personalization.dangerTintColor || '#FF4D6D';
  const platformShortMap = strings.platformShort as unknown as Record<string, string | undefined>;

  const startEditing = (box: PlacementTestBox) => {
    if (compact) return;
    onSelectBox(box.id);
    setEditingBoxId(box.id);
    setDraftText(box.text);
  };

  const commitEditing = (boxId: string) => {
    if (editingBoxId !== boxId) return;
    onUpdateBoxText(boxId, draftText);
    setEditingBoxId(null);
  };

  const cancelEditing = () => {
    setEditingBoxId(null);
  };

  const handleBoxPointerDown =
    (box: PlacementTestBox) => (e: ReactPointerEvent<HTMLDivElement>) => {
      if (compact || editingBoxId === box.id) return;
      const container = containerRef.current;
      if (!container) return;
      e.stopPropagation();
      onSelectBox(box.id);

      const bounds = container.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;

      dragRef.current = {
        id: box.id,
        mode: 'move',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startRect: { ...box.rect },
        containerW: bounds.width,
        containerH: bounds.height,
      };
      setActiveDragId(box.id);
      e.currentTarget.setPointerCapture(e.pointerId);
    };

  const handleResizePointerDown =
    (box: PlacementTestBox) => (e: ReactPointerEvent<HTMLDivElement>) => {
      if (compact) return;
      const container = containerRef.current;
      if (!container) return;
      e.stopPropagation();
      e.preventDefault();
      onSelectBox(box.id);

      const bounds = container.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;

      dragRef.current = {
        id: box.id,
        mode: 'resize',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startRect: { ...box.rect },
        containerW: bounds.width,
        containerH: bounds.height,
      };
      setActiveDragId(box.id);
      e.currentTarget.setPointerCapture(e.pointerId);
    };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.stopPropagation();

    const dx = (e.clientX - drag.startClientX) / drag.containerW;
    const dy = (e.clientY - drag.startClientY) / drag.containerH;

    if (drag.mode === 'move') {
      const snapped = applyDragWithSnap(drag.startRect, dx, dy, profile.safeRect);
      setSnapState(snapped);
      onUpdateBoxRect(drag.id, snapped.rect);
    } else {
      const resized = applyResize(drag.startRect, dx, dy);
      setSnapState(null);
      onUpdateBoxRect(drag.id, resized);
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setActiveDragId(null);
    setSnapState(null);
  };

  const isDraggingAny = activeDragId !== null && snapState !== null;

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
    >
      {/* Dynamic magnetic snap guide lines */}
      {!compact && isDraggingAny && snapState && (
        <div className="pointer-events-none absolute inset-0 z-10">
          {snapState.snappedCenterX && (
            <div className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 bg-[#7DD3FC] shadow-[0_0_8px_rgba(125,211,252,0.85)]" />
          )}
          {snapState.snappedCenterY && (
            <div className="absolute right-0 left-0 top-1/2 h-px -translate-y-1/2 bg-[#7DD3FC] shadow-[0_0_8px_rgba(125,211,252,0.85)]" />
          )}
          {snapState.snappedEdgeLeft && (
            <div
              className="absolute top-0 bottom-0 w-px bg-[#7DD3FC] shadow-[0_0_6px_rgba(125,211,252,0.8)]"
              style={{ left: `${profile.safeRect.left * 100}%` }}
            />
          )}
          {snapState.snappedEdgeRight && (
            <div
              className="absolute top-0 bottom-0 w-px bg-[#7DD3FC] shadow-[0_0_6px_rgba(125,211,252,0.8)]"
              style={{ left: `${profile.safeRect.right * 100}%` }}
            />
          )}
          {snapState.snappedEdgeTop && (
            <div
              className="absolute right-0 left-0 h-px bg-[#7DD3FC] shadow-[0_0_6px_rgba(125,211,252,0.8)]"
              style={{ top: `${profile.safeRect.top * 100}%` }}
            />
          )}
          {snapState.snappedEdgeBottom && (
            <div
              className="absolute right-0 left-0 h-px bg-[#7DD3FC] shadow-[0_0_6px_rgba(125,211,252,0.8)]"
              style={{ top: `${profile.safeRect.bottom * 100}%` }}
            />
          )}
        </div>
      )}

      {/* Draggable & resizable placement test boxes */}
      {boxes.map((box) => {
        const result = collisionResults[box.id];
        const isSafe = !result || result.isSafe;
        const isSelected = !compact && selectedBoxId === box.id;
        const isEditing = !compact && editingBoxId === box.id;
        const isDraggingThis = activeDragId === box.id;

        const borderColor = isSafe ? safeAccent : dangerTint;
        const widthPct = Math.max(0.05, box.rect.right - box.rect.left) * 100;
        const heightPct = Math.max(0.03, box.rect.bottom - box.rect.top) * 100;

        const fontSizePx = Math.max(
          compact ? 5.5 : 10,
          Math.min(compact ? 13 : 30, containerWidth * 0.048 * (box.fontSizeScale || 1)),
        );

        const placePillBelow = box.rect.top < 0.11;
        const alignPillRight = box.rect.left > 0.52;
        const firstCollision = result && !result.isSafe ? result.collisions[0] : null;
        const extraCollisionCount =
          result && result.collisions.length > 1 ? result.collisions.length - 1 : 0;

        const platformDots =
          !compact && isSelected && multiPlatformMatrix && targetPlatforms.length > 0
            ? targetPlatforms.map((pm) => {
                const res = multiPlatformMatrix[box.id]?.[pm];
                return {
                  mode: pm,
                  isSafe: res ? res.isSafe : true,
                  label: platformShortMap[pm] ?? pm.replace(/_/g, ' '),
                };
              })
            : [];

        return (
          <div
            key={box.id}
            onPointerDown={handleBoxPointerDown(box)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={(e) => {
              if (compact) return;
              e.stopPropagation();
              startEditing(box);
            }}
            className={`absolute flex items-center justify-center rounded-md transition-shadow ${
              compact ? 'pointer-events-none' : 'pointer-events-auto touch-none'
            } ${
              isEditing
                ? 'z-30 cursor-text'
                : isDraggingThis
                  ? 'z-30 cursor-grabbing'
                  : isSelected
                    ? 'z-20 cursor-grab'
                    : 'z-10 cursor-grab'
            }`}
            style={{
              left: `${box.rect.left * 100}%`,
              top: `${box.rect.top * 100}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              borderWidth: isSelected ? '2px' : compact ? '1px' : '1.5px',
              borderStyle: isSafe ? (isSelected ? 'solid' : 'dashed') : 'solid',
              borderColor: isSelected ? borderColor : hexToRgba(borderColor, isSafe ? 0.8 : 0.95),
              backgroundColor: box.hasBackdrop
                ? 'rgba(11, 12, 14, 0.72)'
                : isSafe
                  ? hexToRgba(safeAccent, isSelected ? 0.1 : 0.04)
                  : hexToRgba(dangerTint, 0.14),
              boxShadow: isSelected
                ? `0 0 0 1px rgba(11,12,14,0.6), 0 0 14px ${hexToRgba(borderColor, 0.35)}`
                : undefined,
            }}
          >
            {/* Box text or inline editor */}
            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    commitEditing(box.id);
                  } else if (e.key === 'Escape') {
                    cancelEditing();
                  }
                }}
                onBlur={() => commitEditing(box.id)}
                className="h-full w-full rounded bg-[#0B0C0E]/90 px-2 text-center font-sans font-bold text-[#F4F6F9] outline-none ring-1 ring-[#7DD3FC]"
                style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.18 }}
              />
            ) : (
              <div
                className={`pointer-events-none flex h-full w-full items-center justify-center overflow-hidden text-center font-sans font-bold leading-tight text-[#F4F6F9] ${
                  compact ? 'px-0.5 py-0.5' : 'px-2 py-1'
                }`}
                style={{
                  fontSize: `${fontSizePx}px`,
                  textShadow: box.hasBackdrop
                    ? 'none'
                    : '0 1px 4px rgba(0, 0, 0, 0.92), 0 0 2px rgba(0, 0, 0, 0.95)',
                  wordBreak: 'break-word',
                }}
              >
                {box.text || (compact ? '' : box.kind.replace(/_/g, ' '))}
              </div>
            )}

            {/* Selected box top-right controls: multi-platform status dots + inline edit pencil */}
            {!compact && isSelected && !isEditing && (
              <div className="absolute -top-5 right-0 flex items-center gap-1">
                {platformDots.length > 0 && (
                  <div className="flex items-center gap-1 rounded border border-[#2D323E] bg-[#0B0C0E]/92 px-1.5 py-0.5 backdrop-blur-sm">
                    {platformDots.map((dot) => (
                      <span
                        key={dot.mode}
                        title={`${dot.label}: ${dot.isSafe ? 'SAFE' : 'COLLIDE'}`}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: dot.isSafe ? safeAccent : dangerTint,
                        }}
                      />
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditing(box);
                  }}
                  title={s.actionEditText ?? 'Edit text'}
                  aria-label={s.actionEditText ?? 'Edit text'}
                  className="flex h-4 w-4 items-center justify-center rounded border border-[#2D323E] bg-[#0B0C0E]/92 text-[#9BA3B0] hover:border-[#7DD3FC] hover:text-[#F4F6F9] cursor-pointer"
                >
                  <Pencil className="h-2.5 w-2.5" />
                </button>
              </div>
            )}

            {/* Floating collision warning pill + 1-click Snap Safe button */}
            {!compact && !isSafe && firstCollision && (
              <div
                className={`absolute flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide shadow-lg backdrop-blur-sm ${
                  placePillBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                } ${alignPillRight ? 'right-0' : 'left-0'}`}
                style={{
                  borderColor: hexToRgba(dangerTint, 0.7),
                  backgroundColor: 'rgba(11, 12, 14, 0.94)',
                  color: dangerTint,
                  zIndex: 35,
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                <span>
                  {formatCollisionLabel(firstCollision)}
                  {extraCollisionCount > 0 ? ` +${extraCollisionCount}` : ''}
                </span>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAutoFixBox(box.id);
                  }}
                  className="ml-1 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide text-[#052019] transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: safeAccent }}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  {s.actionSnapSafe ?? 'SNAP SAFE'}
                </button>
              </div>
            )}

            {/* Dedicated bottom-right resize corner handle */}
            {!compact && isSelected && !isEditing && (
              <div
                onPointerDown={handleResizePointerDown(box)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                title={s.cdResizeBox ?? 'Drag corner to resize'}
                className="pointer-events-auto absolute -right-2 -bottom-2 flex h-5 w-5 cursor-nwse-resize touch-none items-center justify-center"
              >
                <div
                  className="h-3 w-3 rounded-[3px] border-2 border-[#0B0C0E] shadow"
                  style={{ backgroundColor: borderColor }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
