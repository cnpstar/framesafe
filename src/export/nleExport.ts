import type { StudioPersonalization } from '../data/personalization';
import type { PlacementTestBox } from '../model/collisionEngine';
import {
  rectPixelHeight,
  rectPixelWidth,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';
import { computeDangerBands, resolveOverlayStyle } from './pngExport';

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function hexToRgbUnit(hex: string, fallback: [number, number, number]): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16) / 255;
    const g = parseInt(cleaned[1] + cleaned[1], 16) / 255;
    const b = parseInt(cleaned[2] + cleaned[2], 16) / 255;
    return [round6(r), round6(g), round6(b)];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned) || /^[0-9a-fA-F]{8}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = parseInt(cleaned.slice(4, 6), 16) / 255;
    return [round6(r), round6(g), round6(b)];
  }
  return fallback;
}

function escapeXml(value: string): string {
  const sanitized = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  return sanitized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeLuaString(value: string): string {
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
  return `"${escaped}"`;
}

function sanitizeCommentLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeIdentifier(value: string): string {
  return value.replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'BOX';
}

function hexToPremierePproColor(hex?: string): number | null {
  if (!hex) return null;
  const cleaned = hex.trim().replace(/^#/, '');
  let rr: number;
  let gg: number;
  let bb: number;
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    rr = parseInt(cleaned[0] + cleaned[0], 16);
    gg = parseInt(cleaned[1] + cleaned[1], 16);
    bb = parseInt(cleaned[2] + cleaned[2], 16);
  } else if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    rr = parseInt(cleaned.slice(0, 2), 16);
    gg = parseInt(cleaned.slice(2, 4), 16);
    bb = parseInt(cleaned.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
    rr = parseInt(cleaned.slice(0, 2), 16);
    gg = parseInt(cleaned.slice(2, 4), 16);
    bb = parseInt(cleaned.slice(4, 6), 16);
  } else {
    return null;
  }
  return ((0xff << 24) | (rr << 16) | (gg << 8) | bb) >>> 0;
}

export function generateAfterEffectsJsx(
  profile: SafeZoneProfile,
  boxes: PlacementTestBox[],
  opts: { width: number; height: number; brandName: string; platformLabel: string },
): string {
  const width = Math.max(1, Math.round(opts.width));
  const height = Math.max(1, Math.round(opts.height));
  const scale = width / 1080;
  const bands = computeDangerBands(profile, width, height);

  const safeX = round2(profile.safeRect.left * width);
  const safeY = round2(profile.safeRect.top * height);
  const safeW = round2(rectPixelWidth(profile.safeRect, width));
  const safeH = round2(rectPixelHeight(profile.safeRect, height));
  const topH = round2(bands.topH);
  const bottomY = round2(bands.bottomY);
  const bottomH = round2(Math.max(0, height - bands.bottomY));
  const rightX = round2(bands.rightX);
  const rightY = round2(bands.rightY);
  const rightW = round2(Math.max(0, width - bands.rightX));
  const rightH = round2(bands.rightH);
  const leftW = round2(bands.leftW);
  const leftY = round2(bands.leftY);
  const leftH = round2(bands.leftH);
  const strokeW = round2(Math.max(1, 4 * scale));

  const compName = `${opts.brandName.trim() || 'FrameSafe'} - ${opts.platformLabel} (${width}x${height})`;
  const safeMeta = `${opts.brandName.trim() || 'FrameSafe'} | ${opts.platformLabel} | Safe ${safeW}x${safeH}px`;

  const boxCalls = boxes.map((box, i) => {
    const bx = box.rect.left * width;
    const by = box.rect.top * height;
    const bw = Math.max(0, (box.rect.right - box.rect.left) * width);
    const bh = Math.max(0, (box.rect.bottom - box.rect.top) * height);
    const cx = round2(bx + bw / 2);
    const cy = round2(by + bh / 2);
    const layerName = `FS_Ref_${sanitizeIdentifier(box.kind)}_${i}`;
    const comment = `${box.text || box.kind} (${Math.round(bw)}x${Math.round(bh)}px @ [${Math.round(bx)}, ${Math.round(by)}])`;
    return `    addRefNull(comp, ${JSON.stringify(layerName)}, ${cx}, ${cy}, ${JSON.stringify(comment)});`;
  });

  const leftLayerCall =
    leftW > 0 && leftH > 0
      ? `\n    addGuideRect(comp, "FS_Danger_Left", 0, ${leftY}, ${leftW}, ${leftH}, [1, 0.302, 0.427], 28, null, 0, 1, "FrameSafe Left Margin");`
      : '';

  return [
    `// FrameSafe Safe Zone Guide Script for Adobe After Effects`,
    `// Platform: ${sanitizeCommentLine(opts.platformLabel)} | Brand: ${sanitizeCommentLine(opts.brandName || 'FrameSafe')} | Canvas: ${width}x${height}`,
    `(function () {`,
    `  if (!app.project) {`,
    `    app.newProject();`,
    `  }`,
    ``,
    `  app.beginUndoGroup("FrameSafe Safe Zones");`,
    `  try {`,
    `    var compWidth = ${width};`,
    `    var compHeight = ${height};`,
    `    var compName = ${JSON.stringify(compName)};`,
    `    var comp = app.project.activeItem;`,
    `    if (!(comp && comp instanceof CompItem)) {`,
    `      comp = app.project.items.addComp(compName, compWidth, compHeight, 1, 30, 30);`,
    `    }`,
    ``,
    `    function addGuideRect(targetComp, name, x, y, w, h, fillRgb, fillOpacity, strokeRgb, strokeWidth, labelColor, comment) {`,
    `      if (w <= 0 || h <= 0) {`,
    `        return null;`,
    `      }`,
    `      var shapeLayer = targetComp.layers.addShape();`,
    `      shapeLayer.name = name;`,
    `      shapeLayer.guideLayer = true;`,
    `      shapeLayer.label = labelColor;`,
    `      shapeLayer.comment = comment || "";`,
    `      var contents = shapeLayer.property("ADBE Root Vectors Group");`,
    `      var group = contents.addProperty("ADBE Vector Group");`,
    `      group.name = name + "_Group";`,
    `      var vectors = group.property("ADBE Vectors Group");`,
    `      var rect = vectors.addProperty("ADBE Vector Shape - Rect");`,
    `      rect.property("ADBE Vector Rect Size").setValue([w, h]);`,
    `      rect.property("ADBE Vector Rect Position").setValue([0, 0]);`,
    `      if (fillRgb && fillOpacity > 0) {`,
    `        var fill = vectors.addProperty("ADBE Vector Graphic - Fill");`,
    `        fill.property("ADBE Vector Fill Color").setValue(fillRgb);`,
    `        fill.property("ADBE Vector Fill Opacity").setValue(fillOpacity);`,
    `      }`,
    `      if (strokeRgb && strokeWidth > 0) {`,
    `        var stroke = vectors.addProperty("ADBE Vector Graphic - Stroke");`,
    `        stroke.property("ADBE Vector Stroke Color").setValue(strokeRgb);`,
    `        stroke.property("ADBE Vector Stroke Width").setValue(strokeWidth);`,
    `      }`,
    `      shapeLayer.property("ADBE Transform Group").property("ADBE Position").setValue([x + w / 2, y + h / 2]);`,
    `      shapeLayer.locked = true;`,
    `      return shapeLayer;`,
    `    }`,
    ``,
    `    function addRefNull(targetComp, name, cx, cy, comment) {`,
    `      var nullLayer = targetComp.layers.addNull();`,
    `      nullLayer.name = name;`,
    `      nullLayer.guideLayer = true;`,
    `      nullLayer.label = 10;`,
    `      nullLayer.comment = comment || "";`,
    `      var xform = nullLayer.property("ADBE Transform Group");`,
    `      xform.property("ADBE Anchor Point").setValue([50, 50]);`,
    `      xform.property("ADBE Position").setValue([cx, cy]);`,
    `      return nullLayer;`,
    `    }`,
    ``,
    `    // Locked guide shape layers`,
    `    addGuideRect(comp, "FS_Danger_Top", 0, 0, compWidth, ${topH}, [1, 0.302, 0.427], 28, null, 0, 1, "FrameSafe Top Danger Zone");`,
    `    addGuideRect(comp, "FS_Danger_Bottom", 0, ${bottomY}, compWidth, ${bottomH}, [1, 0.302, 0.427], 28, null, 0, 1, "FrameSafe Bottom Danger Zone");`,
    `    addGuideRect(comp, "FS_Danger_Right", ${rightX}, ${rightY}, ${rightW}, ${rightH}, [1, 0.302, 0.427], 28, null, 0, 1, "FrameSafe Right Rail Danger Zone");${leftLayerCall}`,
    `    addGuideRect(comp, "FS_Safe_Zone_Box", ${safeX}, ${safeY}, ${safeW}, ${safeH}, null, 0, [0, 0.898, 0.69], ${strokeW}, 9, ${JSON.stringify(safeMeta)});`,
    boxCalls.length > 0 ? `\n    // Placement reference null layers\n${boxCalls.join('\n')}` : '',
    `  } finally {`,
    `    app.endUndoGroup();`,
    `  }`,
    `})();`,
    ``,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export function generateDaVinciFusionMacro(
  profile: SafeZoneProfile,
  opts: { width: number; height: number; platformLabel: string },
): string {
  const width = Math.max(1, Math.round(opts.width));
  const height = Math.max(1, Math.round(opts.height));
  const bands = computeDangerBands(profile, width, height);

  // Convert top-down normalized coordinates to Fusion bottom-up coordinates (Y=0 bottom, Y=1 top).
  const toFusionRect = (leftPx: number, topPx: number, rightPx: number, bottomPx: number) => {
    const l = Math.max(0, Math.min(1, leftPx / width));
    const r = Math.max(l, Math.min(1, rightPx / width));
    const t = Math.max(0, Math.min(1, topPx / height));
    const b = Math.max(t, Math.min(1, bottomPx / height));
    return {
      cx: round6((l + r) / 2),
      cy: round6(1 - (t + b) / 2),
      w: round6(r - l),
      h: round6(b - t),
    };
  };

  const topRect = toFusionRect(0, 0, width, bands.topH);
  const bottomRect = toFusionRect(0, bands.bottomY, width, height);
  const rightRect = toFusionRect(bands.rightX, bands.rightY, width, bands.rightY + bands.rightH);
  const leftRect = toFusionRect(0, bands.leftY, bands.leftW, bands.leftY + bands.leftH);
  const safeRect = toFusionRect(
    profile.safeRect.left * width,
    profile.safeRect.top * height,
    profile.safeRect.right * width,
    profile.safeRect.bottom * height,
  );

  const hasRight = rightRect.w > 0 && rightRect.h > 0;
  const hasLeft = leftRect.w > 0 && leftRect.h > 0;

  let dangerMaskTail = 'FS_DangerBottomMask';
  const extraMasks: string[] = [];

  if (hasRight) {
    extraMasks.push(`\t\t\t\tFS_DangerRightMask = RectangleMask {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tEffectMask = Input {
\t\t\t\t\t\t\tSourceOp = ${escapeLuaString(dangerMaskTail)},
\t\t\t\t\t\t\tSource = "Mask",
\t\t\t\t\t\t},
\t\t\t\t\t\tPaintMode = Input { Value = FuID { "Add" }, },
\t\t\t\t\t\tMaskWidth = Input { Value = ${width}, },
\t\t\t\t\t\tMaskHeight = Input { Value = ${height}, },
\t\t\t\t\t\tPixelAspect = Input { Value = { 1, 1 }, },
\t\t\t\t\t\tCenter = Input { Value = { ${rightRect.cx}, ${rightRect.cy} }, },
\t\t\t\t\t\tWidth = Input { Value = ${rightRect.w}, },
\t\t\t\t\t\tHeight = Input { Value = ${rightRect.h}, },
\t\t\t\t\t\tSolid = Input { Value = 1, },
\t\t\t\t\t},
\t\t\t\t},`);
    dangerMaskTail = 'FS_DangerRightMask';
  }

  if (hasLeft) {
    extraMasks.push(`\t\t\t\tFS_DangerLeftMask = RectangleMask {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tEffectMask = Input {
\t\t\t\t\t\t\tSourceOp = ${escapeLuaString(dangerMaskTail)},
\t\t\t\t\t\t\tSource = "Mask",
\t\t\t\t\t\t},
\t\t\t\t\t\tPaintMode = Input { Value = FuID { "Add" }, },
\t\t\t\t\t\tMaskWidth = Input { Value = ${width}, },
\t\t\t\t\t\tMaskHeight = Input { Value = ${height}, },
\t\t\t\t\t\tPixelAspect = Input { Value = { 1, 1 }, },
\t\t\t\t\t\tCenter = Input { Value = { ${leftRect.cx}, ${leftRect.cy} }, },
\t\t\t\t\t\tWidth = Input { Value = ${leftRect.w}, },
\t\t\t\t\t\tHeight = Input { Value = ${leftRect.h}, },
\t\t\t\t\t\tSolid = Input { Value = 1, },
\t\t\t\t\t},
\t\t\t\t},`);
    dangerMaskTail = 'FS_DangerLeftMask';
  }

  const commentText = `FrameSafe ${opts.platformLabel} (${width}x${height}) — Fusion Y=0 bottom, Y=1 top`;
  const borderWidth = round6(Math.max(0.002, 4 / width));

  return `{
\tTools = ordered() {
\t\tFrameSafeOverlay = MacroOperator {
\t\t\tInputs = ordered() {
\t\t\t\tMainInput1 = InstanceInput {
\t\t\t\t\tSourceOp = "FS_DangerMerge",
\t\t\t\t\tSource = "Background",
\t\t\t\t},
\t\t\t\tComments = InstanceInput {
\t\t\t\t\tSourceOp = "FS_SafeZoneBackground",
\t\t\t\t\tSource = "Comments",
\t\t\t\t},
\t\t\t},
\t\t\tOutputs = {
\t\t\t\tMainOutput1 = InstanceOutput {
\t\t\t\t\tSourceOp = "FS_SafeZoneMerge",
\t\t\t\t\tSource = "Output",
\t\t\t\t},
\t\t\t},
\t\t\tTools = ordered() {
\t\t\t\tFS_DangerTopMask = RectangleMask {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tMaskWidth = Input { Value = ${width}, },
\t\t\t\t\t\tMaskHeight = Input { Value = ${height}, },
\t\t\t\t\t\tPixelAspect = Input { Value = { 1, 1 }, },
\t\t\t\t\t\tCenter = Input { Value = { ${topRect.cx}, ${topRect.cy} }, },
\t\t\t\t\t\tWidth = Input { Value = ${topRect.w}, },
\t\t\t\t\t\tHeight = Input { Value = ${topRect.h}, },
\t\t\t\t\t\tSolid = Input { Value = 1, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFS_DangerBottomMask = RectangleMask {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tEffectMask = Input {
\t\t\t\t\t\t\tSourceOp = "FS_DangerTopMask",
\t\t\t\t\t\t\tSource = "Mask",
\t\t\t\t\t\t},
\t\t\t\t\t\tPaintMode = Input { Value = FuID { "Add" }, },
\t\t\t\t\t\tMaskWidth = Input { Value = ${width}, },
\t\t\t\t\t\tMaskHeight = Input { Value = ${height}, },
\t\t\t\t\t\tPixelAspect = Input { Value = { 1, 1 }, },
\t\t\t\t\t\tCenter = Input { Value = { ${bottomRect.cx}, ${bottomRect.cy} }, },
\t\t\t\t\t\tWidth = Input { Value = ${bottomRect.w}, },
\t\t\t\t\t\tHeight = Input { Value = ${bottomRect.h}, },
\t\t\t\t\t\tSolid = Input { Value = 1, },
\t\t\t\t\t},
\t\t\t\t},
${extraMasks.length > 0 ? extraMasks.join('\n') + '\n' : ''}\t\t\t\tFS_DangerBackground = Background {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tEffectMask = Input {
\t\t\t\t\t\t\tSourceOp = ${escapeLuaString(dangerMaskTail)},
\t\t\t\t\t\t\tSource = "Mask",
\t\t\t\t\t\t},
\t\t\t\t\t\tWidth = Input { Value = ${width}, },
\t\t\t\t\t\tHeight = Input { Value = ${height}, },
\t\t\t\t\t\tTopLeftRed = Input { Value = 1, },
\t\t\t\t\t\tTopLeftGreen = Input { Value = 0.302, },
\t\t\t\t\t\tTopLeftBlue = Input { Value = 0.427, },
\t\t\t\t\t\tTopLeftAlpha = Input { Value = 0.28, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFS_DangerMerge = Merge {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tForeground = Input {
\t\t\t\t\t\t\tSourceOp = "FS_DangerBackground",
\t\t\t\t\t\t\tSource = "Output",
\t\t\t\t\t\t},
\t\t\t\t\t\tPerformDepthMerge = Input { Value = 0, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFS_SafeZoneMask = RectangleMask {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tMaskWidth = Input { Value = ${width}, },
\t\t\t\t\t\tMaskHeight = Input { Value = ${height}, },
\t\t\t\t\t\tPixelAspect = Input { Value = { 1, 1 }, },
\t\t\t\t\t\tCenter = Input { Value = { ${safeRect.cx}, ${safeRect.cy} }, },
\t\t\t\t\t\tWidth = Input { Value = ${safeRect.w}, },
\t\t\t\t\t\tHeight = Input { Value = ${safeRect.h}, },
\t\t\t\t\t\tSolid = Input { Value = 0, },
\t\t\t\t\t\tBorderWidth = Input { Value = ${borderWidth}, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFS_SafeZoneBackground = Background {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tEffectMask = Input {
\t\t\t\t\t\t\tSourceOp = "FS_SafeZoneMask",
\t\t\t\t\t\t\tSource = "Mask",
\t\t\t\t\t\t},
\t\t\t\t\t\tWidth = Input { Value = ${width}, },
\t\t\t\t\t\tHeight = Input { Value = ${height}, },
\t\t\t\t\t\tTopLeftRed = Input { Value = 0, },
\t\t\t\t\t\tTopLeftGreen = Input { Value = 0.898, },
\t\t\t\t\t\tTopLeftBlue = Input { Value = 0.69, },
\t\t\t\t\t\tTopLeftAlpha = Input { Value = 1, },
\t\t\t\t\t\tComments = Input { Value = ${escapeLuaString(commentText)}, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t\tFS_SafeZoneMerge = Merge {
\t\t\t\t\tInputs = {
\t\t\t\t\t\tBackground = Input {
\t\t\t\t\t\t\tSourceOp = "FS_DangerMerge",
\t\t\t\t\t\t\tSource = "Output",
\t\t\t\t\t\t},
\t\t\t\t\t\tForeground = Input {
\t\t\t\t\t\t\tSourceOp = "FS_SafeZoneBackground",
\t\t\t\t\t\t\tSource = "Output",
\t\t\t\t\t\t},
\t\t\t\t\t\tPerformDepthMerge = Input { Value = 0, },
\t\t\t\t\t},
\t\t\t\t},
\t\t\t},
\t\t},
\t},
\tActiveTool = "FrameSafeOverlay",
}
`;
}

export function generatePremiereMarkerXml(
  profile: SafeZoneProfile,
  markers: Array<{ timeSec: number; name: string; comment: string; color?: string }>,
  opts: { fps?: number; width: number; height: number; platformLabel: string },
): string {
  const fpsRaw = opts.fps && Number.isFinite(opts.fps) && opts.fps > 0 ? opts.fps : 30;
  let timebase = Math.max(1, Math.round(fpsRaw));
  let ntsc: 'TRUE' | 'FALSE' = 'FALSE';
  if (Math.abs(fpsRaw - 29.97) < 0.05) {
    timebase = 30;
    ntsc = 'TRUE';
  } else if (Math.abs(fpsRaw - 23.976) < 0.05) {
    timebase = 24;
    ntsc = 'TRUE';
  } else if (Math.abs(fpsRaw - 59.94) < 0.05) {
    timebase = 60;
    ntsc = 'TRUE';
  }

  const width = Math.max(1, Math.round(opts.width));
  const height = Math.max(1, Math.round(opts.height));
  const safeW = rectPixelWidth(profile.safeRect, width);
  const safeH = rectPixelHeight(profile.safeRect, height);
  const seqName = `FrameSafe ${opts.platformLabel} (${width}x${height} - Safe ${safeW}x${safeH})`;

  const markerFrames = markers.map((m) =>
    Math.max(0, Math.round((Number.isFinite(m.timeSec) ? m.timeSec : 0) * fpsRaw)),
  );
  const maxFrame = markerFrames.length > 0 ? Math.max(...markerFrames) : 0;
  const duration = Math.max(timebase * 30, maxFrame + timebase);

  const markerNodes = markers.map((marker, idx) => {
    const frame = markerFrames[idx];
    const pproColor = hexToPremierePproColor(marker.color);
    const colorLine =
      pproColor !== null ? `\n      <pproColor>${pproColor}</pproColor>` : '';
    return [
      `    <marker>`,
      `      <comment>${escapeXml(marker.comment || '')}</comment>`,
      `      <name>${escapeXml(marker.name || `Marker ${idx + 1}`)}</name>`,
      `      <in>${frame}</in>`,
      `      <out>-1</out>${colorLine}`,
      `    </marker>`,
    ].join('\n');
  });

  const rateBlock = `      <rate>
        <timebase>${timebase}</timebase>
        <ntsc>${ntsc}</ntsc>
      </rate>`;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!DOCTYPE xmeml>`,
    `<xmeml version="4">`,
    `  <sequence id="framesafe-sequence">`,
    `    <name>${escapeXml(seqName)}</name>`,
    `    <duration>${duration}</duration>`,
    rateBlock.replace(/^      /gm, '    '),
    `    <media>`,
    `      <video>`,
    `        <format>`,
    `          <samplecharacteristics>`,
    `            <width>${width}</width>`,
    `            <height>${height}</height>`,
    `            <pixelaspectratio>square</pixelaspectratio>`,
    `            <rate>`,
    `              <timebase>${timebase}</timebase>`,
    `              <ntsc>${ntsc}</ntsc>`,
    `            </rate>`,
    `          </samplecharacteristics>`,
    `        </format>`,
    `      </video>`,
    `    </media>`,
    ...markerNodes,
    `  </sequence>`,
    `</xmeml>`,
    ``,
  ].join('\n');
}

export function generateFigmaDesignTokensJson(
  profile: SafeZoneProfile,
  boxes: PlacementTestBox[],
  personalization: StudioPersonalization,
  opts: { width: number; height: number },
): string {
  const width = Math.max(1, Math.round(opts.width));
  const height = Math.max(1, Math.round(opts.height));
  const style = resolveOverlayStyle(personalization);
  const safeX = Math.round(profile.safeRect.left * width);
  const safeY = Math.round(profile.safeRect.top * height);
  const safeW = rectPixelWidth(profile.safeRect, width);
  const safeH = rectPixelHeight(profile.safeRect, height);
  const bands = computeDangerBands(profile, width, height);

  const safeAccentRgb = hexToRgbUnit(style.safeAccentColor, [0, 0.898, 0.69]);
  const dangerTintRgb = hexToRgbUnit(style.dangerTintColor, [1, 0.302, 0.427]);

  const payload = {
    $schema: 'https://tr.designtokens.org/format/',
    generator: 'FrameSafe 4.0',
    platform: {
      mode: profile.mode,
      slug: profile.slug,
      name: profile.name ?? profile.slug,
      confidence: profile.confidence,
      version: profile.version,
      verifiedDate: profile.verifiedDate,
    },
    canvas: {
      width,
      height,
      aspectRatio: `${round6(width / Math.max(1, height))}`,
    },
    safeZone: {
      normalized: {
        left: round6(profile.safeRect.left),
        top: round6(profile.safeRect.top),
        right: round6(profile.safeRect.right),
        bottom: round6(profile.safeRect.bottom),
      },
      pixels: {
        x: safeX,
        y: safeY,
        width: safeW,
        height: safeH,
      },
    },
    dangerInsets: {
      topPx: Math.round(bands.topH),
      bottomPx: Math.round(Math.max(0, height - bands.bottomY)),
      leftPx: Math.round(bands.leftW),
      rightPx: Math.round(Math.max(0, width - bands.rightX)),
      rightColumnTopPx: Math.round(bands.rawRightTopY),
      rightColumnBottomPx: Math.round(bands.rawRightBottomY),
      topNorm: round6(profile.topDangerBottom),
      bottomNorm: round6(1 - profile.bottomDangerTop),
      leftNorm: round6(profile.leftMarginRight),
      rightNorm: round6(1 - profile.rightDangerLeft),
    },
    theme: {
      safeAccentColor: style.safeAccentColor,
      dangerTintColor: style.dangerTintColor,
      dangerOpacity: style.dangerOpacity,
      dangerPattern: style.dangerPattern,
      bracketStyle: style.bracketStyle,
      lineThickness: style.lineThickness,
      unitMode: style.unitMode,
      watermarkEnabled: style.watermarkEnabled,
      watermarkText: style.watermarkText,
      normalizedRgb: {
        safeAccent: safeAccentRgb,
        dangerTint: dangerTintRgb,
      },
    },
    placementBoxes: boxes.map((box) => {
      const bx = Math.round(box.rect.left * width);
      const by = Math.round(box.rect.top * height);
      const bw = rectPixelWidth(box.rect, width);
      const bh = rectPixelHeight(box.rect, height);
      return {
        id: box.id,
        kind: box.kind,
        text: box.text,
        hasBackdrop: box.hasBackdrop,
        fontSizeScale: box.fontSizeScale,
        normalized: {
          left: round6(box.rect.left),
          top: round6(box.rect.top),
          right: round6(box.rect.right),
          bottom: round6(box.rect.bottom),
        },
        pixels: {
          x: bx,
          y: by,
          width: bw,
          height: bh,
          centerX: bx + Math.round(bw / 2),
          centerY: by + Math.round(bh / 2),
        },
        css: {
          left: `${round2(box.rect.left * 100)}%`,
          top: `${round2(box.rect.top * 100)}%`,
          width: `${round2((box.rect.right - box.rect.left) * 100)}%`,
          height: `${round2((box.rect.bottom - box.rect.top) * 100)}%`,
        },
      };
    }),
    cssVariables: {
      '--fs-canvas-width': `${width}px`,
      '--fs-canvas-height': `${height}px`,
      '--fs-safe-left': `${safeX}px`,
      '--fs-safe-top': `${safeY}px`,
      '--fs-safe-width': `${safeW}px`,
      '--fs-safe-height': `${safeH}px`,
      '--fs-danger-top': `${Math.round(bands.topH)}px`,
      '--fs-danger-bottom': `${Math.round(Math.max(0, height - bands.bottomY))}px`,
      '--fs-danger-left': `${Math.round(bands.leftW)}px`,
      '--fs-danger-right': `${Math.round(Math.max(0, width - bands.rightX))}px`,
      '--fs-safe-accent': style.safeAccentColor,
      '--fs-danger-tint': style.dangerTintColor,
    },
  };

  return JSON.stringify(payload, null, 2);
}
