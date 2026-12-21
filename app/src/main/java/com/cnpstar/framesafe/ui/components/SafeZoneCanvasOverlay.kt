package com.cnpstar.framesafe.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.cnpstar.framesafe.R
import com.cnpstar.framesafe.model.ChromeElementKind
import com.cnpstar.framesafe.model.OverlayVisualMode
import com.cnpstar.framesafe.model.PlatformMode
import com.cnpstar.framesafe.model.SafeZoneProfile
import com.cnpstar.framesafe.model.SafeZoneProfiles
import com.cnpstar.framesafe.ui.theme.CenterAxisIce
import com.cnpstar.framesafe.ui.theme.CropAmber
import com.cnpstar.framesafe.ui.theme.DangerCoral
import com.cnpstar.framesafe.ui.theme.ObsidianBackground
import com.cnpstar.framesafe.ui.theme.SafeZoneMint
import kotlin.math.min

/**
 * Live 9:16 Compose Canvas safe-zone overlay supporting:
 * - Single-platform & Common Safe Box zones
 * - Multi-Platform Danger Heatmap
 * - 4:5 Feed, 3:4 Grid, Vertical Center Axis, 3x3 Rule of Thirds, 50/50 Split-Screen
 * - Tall-phone 20:9 side crop & Dynamic Island/Punch-Hole cutout simulator
 * - Optional A/B Wipe Slider right-side clipping
 */
@Composable
fun SafeZoneCanvasOverlay(
    profile: SafeZoneProfile,
    showUiSimulation: Boolean,
    visualMode: OverlayVisualMode,
    showFeed45Guide: Boolean,
    showGrid34Guide: Boolean,
    showCenterAxis: Boolean,
    showRuleOfThirds: Boolean = false,
    showSplit5050: Boolean = false,
    showDeviceCrop: Boolean = false,
    showDangerHeatmap: Boolean = false,
    wipeRightClipFraction: Float? = null,
    modifier: Modifier = Modifier,
) {
    val animSpec = spring<Float>(
        dampingRatio = Spring.DampingRatioNoBouncy,
        stiffness = Spring.StiffnessMediumLow,
    )

    val safeLeft by animateFloatAsState(profile.safeRect.left, animSpec, label = "safeLeft")
    val safeTop by animateFloatAsState(profile.safeRect.top, animSpec, label = "safeTop")
    val safeRight by animateFloatAsState(profile.safeRect.right, animSpec, label = "safeRight")
    val safeBottom by animateFloatAsState(profile.safeRect.bottom, animSpec, label = "safeBottom")
    val topDanger by animateFloatAsState(profile.topDangerBottom, animSpec, label = "topDanger")
    val bottomDanger by animateFloatAsState(profile.bottomDangerTop, animSpec, label = "bottomDanger")
    val rightDanger by animateFloatAsState(profile.rightDangerLeft, animSpec, label = "rightDanger")
    val rightColTop by animateFloatAsState(profile.rightColumnTop, animSpec, label = "rightColTop")
    val rightColBottom by animateFloatAsState(profile.rightColumnBottom, animSpec, label = "rightColBottom")
    val leftMargin by animateFloatAsState(profile.leftMarginRight, animSpec, label = "leftMargin")

    val isOutlineOnly = visualMode == OverlayVisualMode.OUTLINE_ONLY
    val isHighContrast = visualMode == OverlayVisualMode.HIGH_CONTRAST

    val safeW = profile.safeRect.pixelWidth()
    val safeH = profile.safeRect.pixelHeight()
    val safeLabel = when {
        showDangerHeatmap -> stringResource(R.string.label_heatmap_badge)
        profile.mode == PlatformMode.COMMON_ALL -> stringResource(R.string.label_common_safe_zone, safeW, safeH)
        else -> stringResource(R.string.label_safe_zone_box, safeW, safeH)
    }

    Box(modifier = modifier.fillMaxSize()) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val clipLeft = if (wipeRightClipFraction != null) (wipeRightClipFraction * w).coerceIn(0f, w) else 0f

            clipRect(left = clipLeft, top = 0f, right = w, bottom = h) {
                val dangerFill = DangerCoral.copy(alpha = if (isHighContrast) 0.44f else 0.26f)
                val dangerDash = PathEffect.dashPathEffect(floatArrayOf(12f, 8f), 0f)
                val dangerStroke = Stroke(
                    width = if (isHighContrast) 2.2.dp.toPx() else 1.2.dp.toPx(),
                    pathEffect = dangerDash,
                )

                // 1. Danger zones OR stacked 4-platform Danger Heatmap
                if (showDangerHeatmap) {
                    val heatFill = DangerCoral.copy(alpha = 0.17f)
                    SafeZoneProfiles.individualProfiles.forEach { p ->
                        drawRect(heatFill, Offset.Zero, Size(w, p.topDangerBottom * h))
                        drawRect(heatFill, Offset(0f, p.bottomDangerTop * h), Size(w, (1f - p.bottomDangerTop) * h))
                        drawRect(
                            heatFill,
                            Offset(p.rightDangerLeft * w, p.rightColumnTop * h),
                            Size((1f - p.rightDangerLeft) * w, (p.rightColumnBottom - p.rightColumnTop).coerceAtLeast(0f) * h),
                        )
                        drawRect(
                            heatFill,
                            Offset(0f, p.topDangerBottom * h),
                            Size(p.leftMarginRight * w, (p.bottomDangerTop - p.topDangerBottom).coerceAtLeast(0f) * h),
                        )
                    }
                } else if (!isOutlineOnly) {
                    drawRect(dangerFill, Offset.Zero, Size(w, topDanger * h))
                    drawRect(dangerFill, Offset(0f, bottomDanger * h), Size(w, (1f - bottomDanger) * h))
                    drawRect(
                        dangerFill,
                        Offset(rightDanger * w, rightColTop * h),
                        Size((1f - rightDanger) * w, (rightColBottom - rightColTop).coerceAtLeast(0f) * h),
                    )
                    drawRect(
                        dangerFill,
                        Offset(0f, topDanger * h),
                        Size(leftMargin * w, (bottomDanger - topDanger).coerceAtLeast(0f) * h),
                    )
                } else {
                    val borderColor = DangerCoral.copy(alpha = 0.8f)
                    drawLine(borderColor, Offset(0f, topDanger * h), Offset(w, topDanger * h), 1.4.dp.toPx(), pathEffect = dangerDash)
                    drawLine(borderColor, Offset(0f, bottomDanger * h), Offset(w, bottomDanger * h), 1.4.dp.toPx(), pathEffect = dangerDash)
                    drawRect(
                        borderColor,
                        Offset(rightDanger * w, rightColTop * h),
                        Size((1f - rightDanger) * w, (rightColBottom - rightColTop).coerceAtLeast(0f) * h),
                        style = dangerStroke,
                    )
                }

                // 2. Translucent UI Chrome simulation
                if (showUiSimulation && profile.chromeElements.isNotEmpty()) {
                    drawChromeSimulation(profile = profile, isHighContrast = isHighContrast)
                }

                // 3. Optional 3x3 Rule of Thirds
                if (showRuleOfThirds) {
                    val thirdDash = PathEffect.dashPathEffect(floatArrayOf(8f, 8f), 0f)
                    val thirdColor = Color.White.copy(alpha = 0.45f)
                    val strokeW = 1.dp.toPx()
                    drawLine(thirdColor, Offset(w / 3f, 0f), Offset(w / 3f, h), strokeW, pathEffect = thirdDash)
                    drawLine(thirdColor, Offset(2f * w / 3f, 0f), Offset(2f * w / 3f, h), strokeW, pathEffect = thirdDash)
                    drawLine(thirdColor, Offset(0f, h / 3f), Offset(w, h / 3f), strokeW, pathEffect = thirdDash)
                    drawLine(thirdColor, Offset(0f, 2f * h / 3f), Offset(w, 2f * h / 3f), strokeW, pathEffect = thirdDash)
                }

                // 4. Optional 50/50 Split-Screen line
                if (showSplit5050) {
                    val midY = h / 2f
                    val splitDash = PathEffect.dashPathEffect(floatArrayOf(14f, 10f), 0f)
                    drawLine(CenterAxisIce.copy(alpha = 0.90f), Offset(0f, midY), Offset(w, midY), 1.6.dp.toPx(), pathEffect = splitDash)
                }

                // 5. Optional 20:9 / 19.5:9 tall-device crop & Dynamic Island / Punch-Hole cutout
                if (showDeviceCrop) {
                    val sideX = SafeZoneProfiles.DEVICE_20_9_SIDE_MARGIN * w
                    val cropDash = PathEffect.dashPathEffect(floatArrayOf(8f, 8f), 0f)
                    drawLine(Color.White.copy(alpha = 0.6f), Offset(sideX, 0f), Offset(sideX, h), 1.2.dp.toPx(), pathEffect = cropDash)
                    drawLine(Color.White.copy(alpha = 0.6f), Offset(w - sideX, 0f), Offset(w - sideX, h), 1.2.dp.toPx(), pathEffect = cropDash)

                    val c = SafeZoneProfiles.DEVICE_CUTOUT_RECT
                    val crLeft = c.left * w
                    val crTop = c.top * h
                    val crW = c.width * w
                    val crH = c.height * h
                    drawRoundRect(
                        color = ObsidianBackground.copy(alpha = 0.62f),
                        topLeft = Offset(crLeft, crTop),
                        size = Size(crW, crH),
                        cornerRadius = CornerRadius(crH / 2f, crH / 2f),
                    )
                    drawRoundRect(
                        color = DangerCoral.copy(alpha = 0.85f),
                        topLeft = Offset(crLeft, crTop),
                        size = Size(crW, crH),
                        cornerRadius = CornerRadius(crH / 2f, crH / 2f),
                        style = Stroke(width = 1.4.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)),
                    )
                }

                // 6. Optional 4:5 Feed crop guide
                if (showFeed45Guide) {
                    drawHorizontalCropLines(
                        topFraction = SafeZoneProfiles.FEED_4_5_RECT.top,
                        bottomFraction = SafeZoneProfiles.FEED_4_5_RECT.bottom,
                        color = CropAmber,
                        isHighContrast = isHighContrast,
                    )
                }

                // 7. Optional 3:4 Profile grid crop guide
                if (showGrid34Guide) {
                    drawHorizontalCropLines(
                        topFraction = SafeZoneProfiles.GRID_3_4_RECT.top,
                        bottomFraction = SafeZoneProfiles.GRID_3_4_RECT.bottom,
                        color = CropAmber.copy(alpha = 0.85f),
                        isHighContrast = isHighContrast,
                        dashOn = 8f,
                        dashOff = 8f,
                    )
                }

                // 8. Optional vertical center alignment axis
                if (showCenterAxis) {
                    val centerX = w / 2f
                    val axisDash = PathEffect.dashPathEffect(floatArrayOf(12f, 8f), 0f)
                    if (isHighContrast) {
                        drawLine(ObsidianBackground.copy(alpha = 0.8f), Offset(centerX, 0f), Offset(centerX, h), 3.2.dp.toPx())
                    }
                    drawLine(
                        CenterAxisIce.copy(alpha = 0.92f),
                        Offset(centerX, 0f),
                        Offset(centerX, h),
                        if (isHighContrast) 1.6.dp.toPx() else 1.2.dp.toPx(),
                        pathEffect = axisDash,
                    )
                }

                // 9. Safe zone box + studio viewfinder corner brackets
                val boxLeft = safeLeft * w
                val boxTop = safeTop * h
                val boxW = (safeRight - safeLeft).coerceAtLeast(0f) * w
                val boxH = (safeBottom - safeTop).coerceAtLeast(0f) * h

                if (isHighContrast) {
                    drawRect(
                        color = ObsidianBackground.copy(alpha = 0.85f),
                        topLeft = Offset(boxLeft, boxTop),
                        size = Size(boxW, boxH),
                        style = Stroke(width = 4.2.dp.toPx()),
                    )
                }

                drawRect(
                    color = SafeZoneMint,
                    topLeft = Offset(boxLeft, boxTop),
                    size = Size(boxW, boxH),
                    style = Stroke(width = if (isHighContrast) 2.2.dp.toPx() else 1.6.dp.toPx()),
                )

                val bracket = min(boxW, boxH) * 0.08f
                val bracketStroke = if (isHighContrast) 3.4.dp.toPx() else 2.6.dp.toPx()
                val boxRight = boxLeft + boxW
                val boxBottom = boxTop + boxH

                drawLine(SafeZoneMint, Offset(boxLeft, boxTop), Offset(boxLeft + bracket, boxTop), bracketStroke, StrokeCap.Square)
                drawLine(SafeZoneMint, Offset(boxLeft, boxTop), Offset(boxLeft, boxTop + bracket), bracketStroke, StrokeCap.Square)
                drawLine(SafeZoneMint, Offset(boxRight - bracket, boxTop), Offset(boxRight, boxTop), bracketStroke, StrokeCap.Square)
                drawLine(SafeZoneMint, Offset(boxRight, boxTop), Offset(boxRight, boxTop + bracket), bracketStroke, StrokeCap.Square)
                drawLine(SafeZoneMint, Offset(boxLeft, boxBottom - bracket), Offset(boxLeft, boxBottom), bracketStroke, StrokeCap.Square)
                drawLine(SafeZoneMint, Offset(boxLeft, boxBottom), Offset(boxLeft + bracket, boxBottom), bracketStroke, StrokeCap.Square)
                drawLine(SafeZoneMint, Offset(boxRight - bracket, boxBottom), Offset(boxRight, boxBottom), bracketStroke, StrokeCap.Square)
                drawLine(SafeZoneMint, Offset(boxRight, boxBottom - bracket), Offset(boxRight, boxBottom), bracketStroke, StrokeCap.Square)
            }
        }

        // Top-left safe-box pixel readout chip
        Box(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(start = 10.dp, top = 10.dp)
                .background(ObsidianBackground.copy(alpha = 0.82f), RoundedCornerShape(6.dp))
                .padding(horizontal = 7.dp, vertical = 3.dp),
        ) {
            Text(
                text = safeLabel,
                style = MaterialTheme.typography.labelSmall,
                color = if (showDangerHeatmap) DangerCoral else SafeZoneMint,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }

        // Optional 4:5 / 3:4 compact corner badges
        if (showFeed45Guide || showGrid34Guide) {
            val feedLabel = stringResource(R.string.label_feed_4_5)
            val gridLabel = stringResource(R.string.label_grid_3_4)
            val cropBadge = when {
                showFeed45Guide && showGrid34Guide -> stringResource(R.string.crop_badge_combined, feedLabel, gridLabel)
                showFeed45Guide -> feedLabel
                else -> gridLabel
            }
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = 10.dp, top = 10.dp)
                    .background(ObsidianBackground.copy(alpha = 0.82f), RoundedCornerShape(6.dp))
                    .padding(horizontal = 7.dp, vertical = 3.dp),
            ) {
                Text(
                    text = cropBadge,
                    style = MaterialTheme.typography.labelSmall,
                    color = CropAmber,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

private fun DrawScope.drawChromeSimulation(
    profile: SafeZoneProfile,
    isHighContrast: Boolean,
) {
    val w = size.width
    val h = size.height
    val ghostFill = Color.White.copy(alpha = if (isHighContrast) 0.45f else 0.30f)
    val ghostStroke = Color.White.copy(alpha = if (isHighContrast) 0.78f else 0.50f)
    val ctaFill = DangerCoral.copy(alpha = if (isHighContrast) 0.72f else 0.52f)
    val strokeWidth = 1.dp.toPx()

    profile.chromeElements.forEach { elem ->
        val left = elem.rect.left * w
        val top = elem.rect.top * h
        val elemW = elem.rect.width * w
        val elemH = elem.rect.height * h

        when (elem.kind) {
            ChromeElementKind.ACTION_CIRCLE,
            ChromeElementKind.AVATAR_CIRCLE,
            ChromeElementKind.AUDIO_DISC,
            ChromeElementKind.TOP_ICON_CIRCLE,
            -> {
                val radius = min(elemW, elemH) / 2f
                val center = Offset(left + elemW / 2f, top + elemH / 2f)
                drawCircle(color = ghostFill, radius = radius, center = center)
                drawCircle(color = ghostStroke, radius = radius, center = center, style = Stroke(width = strokeWidth))
                if (elem.kind == ChromeElementKind.AUDIO_DISC) {
                    drawCircle(color = ObsidianBackground.copy(alpha = 0.65f), radius = radius * 0.32f, center = center)
                }
            }

            ChromeElementKind.CTA_BANNER -> {
                val corner = CornerRadius(6.dp.toPx(), 6.dp.toPx())
                drawRoundRect(ctaFill, Offset(left, top), Size(elemW, elemH), corner)
                drawRoundRect(ghostStroke, Offset(left, top), Size(elemW, elemH), corner, style = Stroke(width = strokeWidth))
            }

            ChromeElementKind.TOP_PILL,
            ChromeElementKind.SUBSCRIBE_PILL,
            ChromeElementKind.CAPTION_LINE,
            -> {
                val radius = elemH / 2f
                drawRoundRect(ghostFill, Offset(left, top), Size(elemW, elemH), CornerRadius(radius, radius))
            }
        }
    }
}

private fun DrawScope.drawHorizontalCropLines(
    topFraction: Float,
    bottomFraction: Float,
    color: Color,
    isHighContrast: Boolean,
    dashOn: Float = 16f,
    dashOff: Float = 10f,
) {
    val w = size.width
    val h = size.height
    val topY = topFraction * h
    val bottomY = bottomFraction * h
    val dash = PathEffect.dashPathEffect(floatArrayOf(dashOn, dashOff), 0f)

    if (isHighContrast) {
        val haloW = 3.2.dp.toPx()
        drawLine(ObsidianBackground.copy(alpha = 0.8f), Offset(0f, topY), Offset(w, topY), haloW)
        drawLine(ObsidianBackground.copy(alpha = 0.8f), Offset(0f, bottomY), Offset(w, bottomY), haloW)
    }

    val strokeW = if (isHighContrast) 1.8.dp.toPx() else 1.3.dp.toPx()
    drawLine(color, Offset(0f, topY), Offset(w, topY), strokeW, pathEffect = dash)
    drawLine(color, Offset(0f, bottomY), Offset(w, bottomY), strokeW, pathEffect = dash)
}
