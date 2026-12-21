package com.example.ui.components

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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.ChromeElementKind
import com.example.model.OverlayVisualMode
import com.example.model.PlatformMode
import com.example.model.SafeZoneProfile
import com.example.model.SafeZoneProfiles
import com.example.ui.theme.CenterAxisIce
import com.example.ui.theme.CropAmber
import com.example.ui.theme.DangerCoral
import com.example.ui.theme.ObsidianBackground
import com.example.ui.theme.SafeZoneMint
import kotlin.math.min

/**
 * Live 9:16 Compose Canvas safe-zone overlay driven by normalized 0f..1f SafeZoneProfile coordinates.
 * Always draws using DrawScope size properties so layout stays crisp across phones, foldables, and tablets.
 */
@Composable
fun SafeZoneCanvasOverlay(
    profile: SafeZoneProfile,
    showUiSimulation: Boolean,
    visualMode: OverlayVisualMode,
    showFeed45Guide: Boolean,
    showGrid34Guide: Boolean,
    showCenterAxis: Boolean,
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
    val safeLabel = if (profile.mode == PlatformMode.COMMON_ALL) {
        stringResource(R.string.label_common_safe_zone, safeW, safeH)
    } else {
        stringResource(R.string.label_safe_zone_box, safeW, safeH)
    }

    Box(modifier = modifier.fillMaxSize()) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height

            val dangerFill = DangerCoral.copy(alpha = if (isHighContrast) 0.44f else 0.26f)
            val dangerDash = PathEffect.dashPathEffect(floatArrayOf(12f, 8f), 0f)
            val dangerStroke = Stroke(
                width = if (isHighContrast) 2.2.dp.toPx() else 1.2.dp.toPx(),
                pathEffect = dangerDash,
            )

            // 1. Danger / occlusion zones
            if (!isOutlineOnly) {
                // Top bar
                drawRect(
                    color = dangerFill,
                    topLeft = Offset.Zero,
                    size = Size(w, topDanger * h),
                )
                // Bottom caption / CTA bar
                drawRect(
                    color = dangerFill,
                    topLeft = Offset(0f, bottomDanger * h),
                    size = Size(w, (1f - bottomDanger) * h),
                )
                // Right engagement column
                drawRect(
                    color = dangerFill,
                    topLeft = Offset(rightDanger * w, rightColTop * h),
                    size = Size((1f - rightDanger) * w, (rightColBottom - rightColTop).coerceAtLeast(0f) * h),
                )
                // Left safety margin
                drawRect(
                    color = dangerFill,
                    topLeft = Offset(0f, topDanger * h),
                    size = Size(leftMargin * w, (bottomDanger - topDanger).coerceAtLeast(0f) * h),
                )
            } else {
                val borderColor = DangerCoral.copy(alpha = 0.8f)
                drawLine(
                    color = borderColor,
                    start = Offset(0f, topDanger * h),
                    end = Offset(w, topDanger * h),
                    strokeWidth = 1.4.dp.toPx(),
                    pathEffect = dangerDash,
                )
                drawLine(
                    color = borderColor,
                    start = Offset(0f, bottomDanger * h),
                    end = Offset(w, bottomDanger * h),
                    strokeWidth = 1.4.dp.toPx(),
                    pathEffect = dangerDash,
                )
                drawRect(
                    color = borderColor,
                    topLeft = Offset(rightDanger * w, rightColTop * h),
                    size = Size((1f - rightDanger) * w, (rightColBottom - rightColTop).coerceAtLeast(0f) * h),
                    style = dangerStroke,
                )
            }

            // 2. Translucent UI Chrome simulation
            if (showUiSimulation) {
                drawChromeSimulation(
                    profile = profile,
                    isHighContrast = isHighContrast,
                )
            }

            // 3. Optional 4:5 Feed crop guide
            if (showFeed45Guide) {
                drawHorizontalCropLines(
                    topFraction = SafeZoneProfiles.FEED_4_5_RECT.top,
                    bottomFraction = SafeZoneProfiles.FEED_4_5_RECT.bottom,
                    color = CropAmber,
                    isHighContrast = isHighContrast,
                )
            }

            // 4. Optional 3:4 Profile grid crop guide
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

            // 5. Optional vertical center alignment axis
            if (showCenterAxis) {
                val centerX = w / 2f
                val axisDash = PathEffect.dashPathEffect(floatArrayOf(12f, 8f), 0f)
                if (isHighContrast) {
                    drawLine(
                        color = ObsidianBackground.copy(alpha = 0.8f),
                        start = Offset(centerX, 0f),
                        end = Offset(centerX, h),
                        strokeWidth = 3.2.dp.toPx(),
                    )
                }
                drawLine(
                    color = CenterAxisIce.copy(alpha = 0.92f),
                    start = Offset(centerX, 0f),
                    end = Offset(centerX, h),
                    strokeWidth = if (isHighContrast) 1.6.dp.toPx() else 1.2.dp.toPx(),
                    pathEffect = axisDash,
                )
            }

            // 6. Safe zone box + studio viewfinder corner brackets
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

            // Crisp corner brackets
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

        // Top-left safe-box pixel readout chip anchored inside the safe top edge
        Box(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(start = 10.dp, top = 10.dp)
                .background(
                    color = ObsidianBackground.copy(alpha = 0.82f),
                    shape = RoundedCornerShape(6.dp),
                )
                .padding(horizontal = 7.dp, vertical = 3.dp),
        ) {
            Text(
                text = safeLabel,
                style = MaterialTheme.typography.labelSmall,
                color = SafeZoneMint,
            )
        }

        // Optional 4:5 / 3:4 compact corner badges when active
        if (showFeed45Guide || showGrid34Guide) {
            val cropBadge = buildString {
                if (showFeed45Guide) append(stringResource(R.string.label_feed_4_5))
                if (showFeed45Guide && showGrid34Guide) append(" • ")
                if (showGrid34Guide) append(stringResource(R.string.label_grid_3_4))
            }
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = 10.dp, top = 10.dp)
                    .background(
                        color = ObsidianBackground.copy(alpha = 0.82f),
                        shape = RoundedCornerShape(6.dp),
                    )
                    .padding(horizontal = 7.dp, vertical = 3.dp),
            ) {
                Text(
                    text = cropBadge,
                    style = MaterialTheme.typography.labelSmall,
                    color = CropAmber,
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
                drawCircle(
                    color = ghostStroke,
                    radius = radius,
                    center = center,
                    style = Stroke(width = strokeWidth),
                )
                if (elem.kind == ChromeElementKind.AUDIO_DISC) {
                    drawCircle(
                        color = ObsidianBackground.copy(alpha = 0.65f),
                        radius = radius * 0.32f,
                        center = center,
                    )
                }
            }

            ChromeElementKind.CTA_BANNER -> {
                val corner = CornerRadius(6.dp.toPx(), 6.dp.toPx())
                drawRoundRect(
                    color = ctaFill,
                    topLeft = Offset(left, top),
                    size = Size(elemW, elemH),
                    cornerRadius = corner,
                )
                drawRoundRect(
                    color = ghostStroke,
                    topLeft = Offset(left, top),
                    size = Size(elemW, elemH),
                    cornerRadius = corner,
                    style = Stroke(width = strokeWidth),
                )
            }

            ChromeElementKind.TOP_PILL,
            ChromeElementKind.SUBSCRIBE_PILL,
            ChromeElementKind.CAPTION_LINE,
            -> {
                val radius = elemH / 2f
                drawRoundRect(
                    color = ghostFill,
                    topLeft = Offset(left, top),
                    size = Size(elemW, elemH),
                    cornerRadius = CornerRadius(radius, radius),
                )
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
