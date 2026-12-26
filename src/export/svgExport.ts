import {
  ChromeElementKind,
  DEVICE_20_9_SIDE_MARGIN,
  DEVICE_CUTOUT_RECT,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  OverlayVisualMode,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';
import {
  buildExportFileName,
  computeDangerBands,
  formatSafeZoneLabel,
  hexToRgba,
  resolveLineWidths,
  resolveOverlayStyle,
  resolveWatermarkLabel,
  type ExportOverlayConfig,
  type ExportResult,
  type ExportStrings,
} from './pngExport';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

function renderSvgPill(
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor: string,
  fontSize: number,
  scale: number,
  alignRight = false,
): string {
  const padH = 16 * scale;
  const padV = 10 * scale;
  const approxCharW = fontSize * 0.62;
  const pillW = Math.max(48 * scale, text.length * approxCharW + padH * 2);
  const pillH = fontSize * 1.15 + padV * 2;
  const drawX = alignRight ? x - pillW : x;
  const radius = 12 * scale;
  const textX = drawX + pillW / 2;
  const textY = y + pillH / 2 + fontSize * 0.34;
  return [
    `<rect x="${fmt(drawX)}" y="${fmt(y)}" width="${fmt(pillW)}" height="${fmt(pillH)}" rx="${fmt(radius)}" fill="${escapeXml(bgColor)}" />`,
    `<text x="${fmt(textX)}" y="${fmt(textY)}" fill="${escapeXml(textColor)}" font-family="JetBrains Mono, monospace" font-size="${fmt(fontSize)}" font-weight="600" text-anchor="middle">${escapeXml(text)}</text>`,
  ].join('');
}

function renderDangerRectsSvg(
  profile: SafeZoneProfile,
  w: number,
  h: number,
  fill: string,
  isOutline: boolean,
  strokeColor: string,
  strokeWidth: number,
  scale: number,
): string {
  const b = computeDangerBands(profile, w, h);
  if (isOutline) {
    const parts: string[] = [];
    const dash = `${fmt(14 * scale)},${fmt(10 * scale)}`;
    parts.push(
      `<line x1="0" y1="${fmt(b.topH)}" x2="${fmt(w)}" y2="${fmt(b.topH)}" stroke="${escapeXml(strokeColor)}" stroke-width="${fmt(strokeWidth)}" stroke-dasharray="${dash}" />`,
    );
    parts.push(
      `<line x1="0" y1="${fmt(b.bottomY)}" x2="${fmt(w)}" y2="${fmt(b.bottomY)}" stroke="${escapeXml(strokeColor)}" stroke-width="${fmt(strokeWidth)}" stroke-dasharray="${dash}" />`,
    );
    if (b.rawRightBottomY > b.rawRightTopY && w - b.rightX > 0) {
      parts.push(
        `<rect x="${fmt(b.rightX)}" y="${fmt(b.rawRightTopY)}" width="${fmt(w - b.rightX)}" height="${fmt(b.rawRightBottomY - b.rawRightTopY)}" fill="none" stroke="${escapeXml(strokeColor)}" stroke-width="${fmt(strokeWidth)}" stroke-dasharray="${dash}" />`,
      );
    }
    return parts.join('\n    ');
  }

  const rects: string[] = [
    `<rect x="0" y="0" width="${fmt(w)}" height="${fmt(b.topH)}" fill="${escapeXml(fill)}" />`,
    `<rect x="0" y="${fmt(b.bottomY)}" width="${fmt(w)}" height="${fmt(Math.max(0, h - b.bottomY))}" fill="${escapeXml(fill)}" />`,
  ];
  if (b.rightH > 0 && w - b.rightX > 0) {
    rects.push(
      `<rect x="${fmt(b.rightX)}" y="${fmt(b.rightY)}" width="${fmt(w - b.rightX)}" height="${fmt(b.rightH)}" fill="${escapeXml(fill)}" />`,
    );
  }
  if (b.leftW > 0 && b.leftH > 0) {
    rects.push(
      `<rect x="0" y="${fmt(b.leftY)}" width="${fmt(b.leftW)}" height="${fmt(b.leftH)}" fill="${escapeXml(fill)}" />`,
    );
  }
  return rects.join('\n    ');
}

export function generateSvgTemplate(
  config: ExportOverlayConfig,
  strings: ExportStrings,
  width = config.width && config.width > 0 ? Math.round(config.width) : EXPORT_WIDTH,
  height = config.height && config.height > 0 ? Math.round(config.height) : EXPORT_HEIGHT,
): string {
  const { profile, visualMode } = config;
  const scale = width / EXPORT_WIDTH;
  const isOutlineOnly = visualMode === OverlayVisualMode.OUTLINE_ONLY;
  const isHighContrast = visualMode === OverlayVisualMode.HIGH_CONTRAST;
  const style = resolveOverlayStyle(config.personalization);
  const widths = resolveLineWidths(style.lineThickness, isHighContrast);
  const effectiveDangerOpacity = isHighContrast
    ? Math.min(0.68, style.dangerOpacity + 0.16)
    : style.dangerOpacity;

  const useHeatmap = Boolean(
    config.showDangerHeatmap && config.allTargetProfiles && config.allTargetProfiles.length > 0,
  );
  const useHatch = !useHeatmap && !isOutlineOnly && style.dangerPattern === 'hatch';

  // <defs>
  const defsParts: string[] = [];
  if (useHatch) {
    const tile = fmt(18 * scale);
    const baseFill = hexToRgba(style.dangerTintColor, effectiveDangerOpacity * 0.42);
    const lineStroke = hexToRgba(style.dangerTintColor, Math.min(0.92, effectiveDangerOpacity * 1.85));
    const sw = fmt(Math.max(1.5, 2.5 * scale));
    defsParts.push(
      `<pattern id="framesafe-hatch" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`,
      `      <rect width="${tile}" height="${tile}" fill="${escapeXml(baseFill)}" />`,
      `      <line x1="0" y1="0" x2="0" y2="${tile}" stroke="${escapeXml(lineStroke)}" stroke-width="${sw}" />`,
      `    </pattern>`,
    );
  }

  // <g id="danger-zones">
  const dangerParts: string[] = [];
  if (useHeatmap && config.allTargetProfiles) {
    const targets = config.allTargetProfiles;
    const layerAlpha = Math.min(0.32, Math.max(0.08, (effectiveDangerOpacity * 1.45) / targets.length));
    const fill = hexToRgba(style.dangerTintColor, layerAlpha);
    const stroke = hexToRgba(style.dangerTintColor, isHighContrast ? 0.8 : 0.45);
    for (const target of targets) {
      dangerParts.push(
        renderDangerRectsSvg(target, width, height, fill, isOutlineOnly, stroke, widths.guide * 0.8 * scale, scale),
      );
    }
  } else {
    const fill = useHatch ? 'url(#framesafe-hatch)' : hexToRgba(style.dangerTintColor, effectiveDangerOpacity);
    const stroke = hexToRgba(style.dangerTintColor, isHighContrast ? 0.92 : 0.69);
    dangerParts.push(
      renderDangerRectsSvg(profile, width, height, fill, isOutlineOnly, stroke, widths.guide * scale, scale),
    );
  }

  // <g id="ui-chrome-simulation">
  const chromeParts: string[] = [];
  if (config.showUiSimulation) {
    const chromeFill = isHighContrast ? 'rgba(244, 246, 249, 0.53)' : 'rgba(244, 246, 249, 0.35)';
    const chromeStroke = isHighContrast ? 'rgba(255, 255, 255, 0.84)' : 'rgba(255, 255, 255, 0.57)';
    const ctaFill = hexToRgba(style.dangerTintColor, isHighContrast ? 0.78 : 0.56);
    const sw = fmt(Math.max(1.2, 3 * scale));

    for (const elem of profile.chromeElements) {
      if (elem.visible === false) continue;
      const rx = elem.rect.left * width;
      const ry = elem.rect.top * height;
      const rw = (elem.rect.right - elem.rect.left) * width;
      const rh = (elem.rect.bottom - elem.rect.top) * height;

      switch (elem.kind) {
        case ChromeElementKind.ACTION_CIRCLE:
        case ChromeElementKind.AVATAR_CIRCLE:
        case ChromeElementKind.AUDIO_DISC:
        case ChromeElementKind.TOP_ICON_CIRCLE: {
          const radius = Math.min(rw, rh) / 2;
          const cx = rx + rw / 2;
          const cy = ry + rh / 2;
          chromeParts.push(
            `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(radius)}" fill="${escapeXml(chromeFill)}" stroke="${escapeXml(chromeStroke)}" stroke-width="${sw}" />`,
          );
          if (elem.kind === ChromeElementKind.AUDIO_DISC) {
            chromeParts.push(
              `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(radius * 0.32)}" fill="rgba(11, 12, 14, 0.65)" />`,
            );
          }
          break;
        }
        case ChromeElementKind.CTA_BANNER: {
          const ctaText = elem.label && elem.label.trim() ? elem.label.toUpperCase() : strings.labelSponsoredCta;
          const fs = Math.max(10, 26 * scale);
          chromeParts.push(
            `<rect x="${fmt(rx)}" y="${fmt(ry)}" width="${fmt(rw)}" height="${fmt(rh)}" rx="${fmt(20 * scale)}" fill="${escapeXml(ctaFill)}" stroke="${escapeXml(chromeStroke)}" stroke-width="${sw}" />`,
          );
          chromeParts.push(
            `<text x="${fmt(rx + rw / 2)}" y="${fmt(ry + rh / 2 + fs * 0.34)}" fill="#FFFFFF" font-family="JetBrains Mono, monospace" font-size="${fmt(fs)}" font-weight="600" text-anchor="middle">${escapeXml(ctaText)}</text>`,
          );
          break;
        }
        case ChromeElementKind.TOP_PILL:
        case ChromeElementKind.SUBSCRIBE_PILL:
        case ChromeElementKind.CAPTION_LINE: {
          chromeParts.push(
            `<rect x="${fmt(rx)}" y="${fmt(ry)}" width="${fmt(rw)}" height="${fmt(rh)}" rx="${fmt(rh / 2)}" fill="${escapeXml(chromeFill)}" />`,
          );
          break;
        }
      }
    }
  }

  // <g id="guides">
  const guideParts: string[] = [];
  if (config.showRuleOfThirds) {
    const stroke = isHighContrast ? 'rgba(244, 246, 249, 0.62)' : 'rgba(244, 246, 249, 0.34)';
    const sw = fmt(Math.max(1, widths.guide * 0.6 * scale));
    const dash = `${fmt(12 * scale)},${fmt(10 * scale)}`;
    guideParts.push(
      `<line x1="${fmt(width / 3)}" y1="0" x2="${fmt(width / 3)}" y2="${fmt(height)}" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="${dash}" />`,
      `<line x1="${fmt((width * 2) / 3)}" y1="0" x2="${fmt((width * 2) / 3)}" y2="${fmt(height)}" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="${dash}" />`,
      `<line x1="0" y1="${fmt(height / 3)}" x2="${fmt(width)}" y2="${fmt(height / 3)}" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="${dash}" />`,
      `<line x1="0" y1="${fmt((height * 2) / 3)}" x2="${fmt(width)}" y2="${fmt((height * 2) / 3)}" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="${dash}" />`,
    );
  }

  if (config.showSplit5050) {
    const midY = height / 2;
    const sw = fmt(widths.guide * scale);
    if (isHighContrast) {
      guideParts.push(
        `<line x1="0" y1="${fmt(midY)}" x2="${fmt(width)}" y2="${fmt(midY)}" stroke="rgba(11, 12, 14, 0.78)" stroke-width="${fmt((widths.guide + 4) * scale)}" />`,
      );
    }
    guideParts.push(
      `<line x1="0" y1="${fmt(midY)}" x2="${fmt(width)}" y2="${fmt(midY)}" stroke="rgba(125, 211, 252, 0.9)" stroke-width="${sw}" stroke-dasharray="${fmt(20 * scale)},${fmt(12 * scale)}" />`,
      renderSvgPill('50/50 SPLIT', width - 20 * scale, midY - 52 * scale, 'rgba(11, 12, 14, 0.84)', '#7DD3FC', 20 * scale, scale, true),
    );
  }

  if (config.showDeviceCrop) {
    const sideW = DEVICE_20_9_SIDE_MARGIN * width;
    const dash = `${fmt(14 * scale)},${fmt(10 * scale)}`;
    guideParts.push(
      `<rect x="0" y="0" width="${fmt(sideW)}" height="${fmt(height)}" fill="rgba(11, 12, 14, 0.42)" />`,
      `<rect x="${fmt(width - sideW)}" y="0" width="${fmt(sideW)}" height="${fmt(height)}" fill="rgba(11, 12, 14, 0.42)" />`,
      `<line x1="${fmt(sideW)}" y1="0" x2="${fmt(sideW)}" y2="${fmt(height)}" stroke="rgba(244, 246, 249, 0.6)" stroke-width="${fmt(2.5 * scale)}" stroke-dasharray="${dash}" />`,
      `<line x1="${fmt(width - sideW)}" y1="0" x2="${fmt(width - sideW)}" y2="${fmt(height)}" stroke="rgba(244, 246, 249, 0.6)" stroke-width="${fmt(2.5 * scale)}" stroke-dasharray="${dash}" />`,
    );
    const cx = DEVICE_CUTOUT_RECT.left * width;
    const cy = DEVICE_CUTOUT_RECT.top * height;
    const cw = (DEVICE_CUTOUT_RECT.right - DEVICE_CUTOUT_RECT.left) * width;
    const ch = (DEVICE_CUTOUT_RECT.bottom - DEVICE_CUTOUT_RECT.top) * height;
    guideParts.push(
      `<rect x="${fmt(cx)}" y="${fmt(cy)}" width="${fmt(cw)}" height="${fmt(ch)}" rx="${fmt(ch / 2)}" fill="rgba(11, 12, 14, 0.88)" stroke="rgba(244, 246, 249, 0.52)" stroke-width="${fmt(2 * scale)}" />`,
    );
  }

  const pushCropGuide = (
    rect: { left: number; top: number; right: number; bottom: number },
    label: string,
    labelOnRight: boolean,
  ) => {
    const left = rect.left * width;
    const top = rect.top * height;
    const right = rect.right * width;
    const bottom = rect.bottom * height;
    const dash = `${fmt(22 * scale)},${fmt(14 * scale)}`;
    if (isHighContrast) {
      const hsw = fmt((widths.guide + 4) * scale);
      guideParts.push(
        `<line x1="${fmt(left)}" y1="${fmt(top)}" x2="${fmt(right)}" y2="${fmt(top)}" stroke="rgba(11, 12, 14, 0.78)" stroke-width="${hsw}" />`,
        `<line x1="${fmt(left)}" y1="${fmt(bottom)}" x2="${fmt(right)}" y2="${fmt(bottom)}" stroke="rgba(11, 12, 14, 0.78)" stroke-width="${hsw}" />`,
      );
    }
    const sw = fmt(widths.guide * scale);
    guideParts.push(
      `<line x1="${fmt(left)}" y1="${fmt(top)}" x2="${fmt(right)}" y2="${fmt(top)}" stroke="#FFB703" stroke-width="${sw}" stroke-dasharray="${dash}" />`,
      `<line x1="${fmt(left)}" y1="${fmt(bottom)}" x2="${fmt(right)}" y2="${fmt(bottom)}" stroke="#FFB703" stroke-width="${sw}" stroke-dasharray="${dash}" />`,
      renderSvgPill(
        label,
        labelOnRight ? right - 20 * scale : left + 20 * scale,
        top + 12 * scale,
        'rgba(11, 12, 14, 0.84)',
        '#FFB703',
        22 * scale,
        scale,
        labelOnRight,
      ),
    );
  };

  if (config.showFeed45Guide) {
    pushCropGuide(FEED_4_5_RECT, strings.labelFeed45, false);
  }
  if (config.showGrid34Guide) {
    pushCropGuide(GRID_3_4_RECT, strings.labelGrid34, true);
  }
  if (config.showCenterAxis) {
    const cx = width / 2;
    if (isHighContrast) {
      guideParts.push(
        `<line x1="${fmt(cx)}" y1="0" x2="${fmt(cx)}" y2="${fmt(height)}" stroke="rgba(11, 12, 14, 0.78)" stroke-width="${fmt((widths.guide + 4) * scale)}" />`,
      );
    }
    guideParts.push(
      `<line x1="${fmt(cx)}" y1="0" x2="${fmt(cx)}" y2="${fmt(height)}" stroke="rgba(125, 211, 252, 0.92)" stroke-width="${fmt(widths.guide * 0.85 * scale)}" stroke-dasharray="${fmt(18 * scale)},${fmt(12 * scale)}" />`,
    );
  }

  // <g id="safe-zone-box">
  const sx = profile.safeRect.left * width;
  const sy = profile.safeRect.top * height;
  const sw = (profile.safeRect.right - profile.safeRect.left) * width;
  const sh = (profile.safeRect.bottom - profile.safeRect.top) * height;
  const sr = sx + sw;
  const sb = sy + sh;
  const borderW = widths.border * scale;
  const bracketW = widths.bracket * scale;
  const len = Math.min(44 * scale, sw * 0.4, sh * 0.4);
  const drawBox = style.bracketStyle !== 'corners';
  const drawBrackets = style.bracketStyle === 'viewfinder' || style.bracketStyle === 'corners';
  const drawCrosshair = style.bracketStyle === 'crosshair';

  const safeParts: string[] = [];
  const buildBracketPath = () =>
    [
      `M ${fmt(sx)} ${fmt(sy + len)} V ${fmt(sy)} H ${fmt(sx + len)}`,
      `M ${fmt(sr - len)} ${fmt(sy)} H ${fmt(sr)} V ${fmt(sy + len)}`,
      `M ${fmt(sx)} ${fmt(sb - len)} V ${fmt(sb)} H ${fmt(sx + len)}`,
      `M ${fmt(sr - len)} ${fmt(sb)} H ${fmt(sr)} V ${fmt(sb - len)}`,
    ].join(' ');
  const buildCrosshairPath = () => {
    const t = 20 * scale;
    const cx = sx + sw / 2;
    const cy = sy + sh / 2;
    return [
      `M ${fmt(cx)} ${fmt(sy - t * 0.5)} V ${fmt(sy + t)}`,
      `M ${fmt(cx)} ${fmt(sb - t)} V ${fmt(sb + t * 0.5)}`,
      `M ${fmt(sx - t * 0.5)} ${fmt(cy)} H ${fmt(sx + t)}`,
      `M ${fmt(sr - t)} ${fmt(cy)} H ${fmt(sr + t * 0.5)}`,
      `M ${fmt(cx - t * 0.9)} ${fmt(cy)} H ${fmt(cx + t * 0.9)}`,
      `M ${fmt(cx)} ${fmt(cy - t * 0.9)} V ${fmt(cy + t * 0.9)}`,
    ].join(' ');
  };

  if (isHighContrast) {
    if (drawBox) {
      safeParts.push(
        `<rect x="${fmt(sx)}" y="${fmt(sy)}" width="${fmt(sw)}" height="${fmt(sh)}" fill="none" stroke="rgba(11, 12, 14, 0.86)" stroke-width="${fmt(borderW + 5 * scale)}" />`,
      );
    }
    if (drawBrackets) {
      safeParts.push(
        `<path d="${buildBracketPath()}" fill="none" stroke="rgba(11, 12, 14, 0.86)" stroke-width="${fmt(bracketW + 5 * scale)}" stroke-linecap="square" />`,
      );
    }
    if (drawCrosshair) {
      safeParts.push(
        `<path d="${buildCrosshairPath()}" fill="none" stroke="rgba(11, 12, 14, 0.86)" stroke-width="${fmt(borderW + 4 * scale)}" stroke-linecap="square" />`,
      );
    }
  }
  const accent = escapeXml(style.safeAccentColor);
  if (drawBox) {
    safeParts.push(
      `<rect x="${fmt(sx)}" y="${fmt(sy)}" width="${fmt(sw)}" height="${fmt(sh)}" fill="none" stroke="${accent}" stroke-width="${fmt(borderW)}" />`,
    );
  }
  if (drawBrackets) {
    safeParts.push(
      `<path d="${buildBracketPath()}" fill="none" stroke="${accent}" stroke-width="${fmt(bracketW)}" stroke-linecap="square" />`,
    );
  }
  if (drawCrosshair) {
    safeParts.push(
      `<path d="${buildCrosshairPath()}" fill="none" stroke="${accent}" stroke-width="${fmt(borderW * 0.85)}" stroke-linecap="square" />`,
    );
  }

  // <g id="placement-boxes">
  const boxParts: string[] = [];
  if (config.placementBoxes && config.placementBoxes.length > 0) {
    for (const box of config.placementBoxes) {
      const bx = box.rect.left * width;
      const by = box.rect.top * height;
      const bw = Math.max(10, (box.rect.right - box.rect.left) * width);
      const bh = Math.max(10, (box.rect.bottom - box.rect.top) * height);
      const result = config.collisionResults?.[box.id];
      const isSafe = result ? result.isSafe : true;
      const boxColor = isSafe ? style.safeAccentColor : style.dangerTintColor;
      const fill = box.hasBackdrop
        ? isHighContrast
          ? 'rgba(11, 12, 14, 0.86)'
          : 'rgba(11, 12, 14, 0.72)'
        : hexToRgba(boxColor, 0.14);
      const dashAttr = isSafe ? '' : ` stroke-dasharray="${fmt(10 * scale)},${fmt(6 * scale)}"`;
      const fs = Math.max(10, Math.round(30 * Math.max(0.5, box.fontSizeScale || 1) * scale));
      const textVal = escapeXml(box.text || box.kind);
      boxParts.push(
        `<rect x="${fmt(bx)}" y="${fmt(by)}" width="${fmt(bw)}" height="${fmt(bh)}" rx="${fmt(12 * scale)}" fill="${escapeXml(fill)}" stroke="${escapeXml(boxColor)}" stroke-width="${fmt(3.5 * scale)}"${dashAttr} />`,
      );
      boxParts.push(
        `<text x="${fmt(bx + bw / 2)}" y="${fmt(by + bh / 2 + fs * 0.34)}" fill="#F4F6F9" font-family="Inter, JetBrains Mono, sans-serif" font-size="${fmt(fs)}" font-weight="700" text-anchor="middle">${textVal}</text>`,
      );
    }
  }

  // <g id="labels">
  const labelParts: string[] = [];
  const safeLabel = formatSafeZoneLabel(profile, strings, style.unitMode);
  labelParts.push(
    renderSvgPill(safeLabel, sx + 16 * scale, sy + 18 * scale, 'rgba(11, 12, 14, 0.84)', style.safeAccentColor, 24 * scale, scale),
  );
  const watermarkLabel = resolveWatermarkLabel(config, strings, style);
  if (watermarkLabel) {
    labelParts.push(
      renderSvgPill(watermarkLabel, 24 * scale, 24 * scale, 'rgba(11, 12, 14, 0.78)', '#F4F6F9', 22 * scale, scale),
    );
  }

  const sections = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  ];
  if (defsParts.length > 0) {
    sections.push(`  <defs>\n    ${defsParts.join('\n')}\n  </defs>`);
  }
  sections.push(
    `  <g id="danger-zones">\n    ${dangerParts.join('\n    ')}\n  </g>`,
    `  <g id="ui-chrome-simulation">${chromeParts.length ? '\n    ' + chromeParts.join('\n    ') + '\n  ' : ''}</g>`,
    `  <g id="guides">${guideParts.length ? '\n    ' + guideParts.join('\n    ') + '\n  ' : ''}</g>`,
    `  <g id="safe-zone-box">\n    ${safeParts.join('\n    ')}\n  </g>`,
    `  <g id="placement-boxes">${boxParts.length ? '\n    ' + boxParts.join('\n    ') + '\n  ' : ''}</g>`,
    `  <g id="labels">\n    ${labelParts.join('\n    ')}\n  </g>`,
    `</svg>`,
  );

  return sections.join('\n');
}

export function exportSvgTemplate(config: ExportOverlayConfig, strings: ExportStrings): ExportResult {
  const width = config.width && config.width > 0 ? Math.round(config.width) : EXPORT_WIDTH;
  const height = config.height && config.height > 0 ? Math.round(config.height) : EXPORT_HEIGHT;
  const svg = generateSvgTemplate(config, strings, width, height);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const fileName = buildExportFileName(config.profile.mode, 'svg', undefined, width, height);
  const objectUrl = URL.createObjectURL(blob);

  return {
    fileName,
    blob,
    objectUrl,
    isTransparentTemplate: true,
    mimeType: 'image/svg+xml',
    sizeBytes: blob.size,
    format: 'svg',
  };
}
