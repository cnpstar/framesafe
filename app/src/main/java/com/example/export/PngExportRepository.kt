package com.example.export

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.ImageDecoder
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import androidx.core.content.res.ResourcesCompat
import com.example.BuildConfig
import com.example.R
import com.example.model.ChromeElementKind
import com.example.model.OverlayVisualMode
import com.example.model.PlatformMode
import com.example.model.SafeZoneProfile
import com.example.model.SafeZoneProfiles
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

sealed interface ExportSource {
    data object TransparentOnly : ExportSource
    data object SampleDrawable : ExportSource
    data class Photo(val uri: Uri, val fillViewport: Boolean) : ExportSource
    data class VideoFrame(val uri: Uri, val positionMs: Long, val fillViewport: Boolean) : ExportSource
}

data class ExportOverlayConfig(
    val profile: SafeZoneProfile,
    val showUiSimulation: Boolean,
    val visualMode: OverlayVisualMode,
    val showFeed45Guide: Boolean,
    val showGrid34Guide: Boolean,
    val showCenterAxis: Boolean,
)

data class ExportResult(
    val fileName: String,
    val galleryUri: Uri?,
    val shareUri: Uri,
    val isTransparentTemplate: Boolean,
)

class FrameCaptureException(message: String, cause: Throwable? = null) : Exception(message, cause)

/**
 * Pure Kotlin + Android Canvas + MediaMetadataRetriever + MediaStore PNG export engine.
 * Zero NDK, zero FFmpeg, zero broad storage permissions, and OOM-safe bounded decoding.
 */
class PngExportRepository(private val context: Context) {

    suspend fun exportPng(
        source: ExportSource,
        config: ExportOverlayConfig,
    ): ExportResult = withContext(Dispatchers.IO) {
        val width = SafeZoneProfiles.EXPORT_WIDTH
        val height = SafeZoneProfiles.EXPORT_HEIGHT
        val outputBitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)

        try {
            val canvas = Canvas(outputBitmap)

            when (source) {
                ExportSource.TransparentOnly -> {
                    canvas.drawColor(Color.TRANSPARENT)
                }

                ExportSource.SampleDrawable -> {
                    canvas.drawColor(Color.parseColor("#0B0C0E"))
                    val sampleBitmap = decodeSampleBitmapBounded(width, height)
                        ?: throw FrameCaptureException("Failed to decode sample scene")
                    try {
                        drawMediaBitmap(canvas, sampleBitmap, width, height, fillViewport = true)
                    } finally {
                        sampleBitmap.recycle()
                    }
                }

                is ExportSource.Photo -> {
                    canvas.drawColor(Color.parseColor("#0B0C0E"))
                    val photoBitmap = decodePhotoBitmapBounded(source.uri, width, height)
                        ?: throw FrameCaptureException("Failed to decode selected photo")
                    try {
                        drawMediaBitmap(canvas, photoBitmap, width, height, source.fillViewport)
                    } finally {
                        photoBitmap.recycle()
                    }
                }

                is ExportSource.VideoFrame -> {
                    canvas.drawColor(Color.parseColor("#0B0C0E"))
                    val frameBitmap = extractVideoFrameScaled(source.uri, source.positionMs, width, height)
                        ?: throw FrameCaptureException("Failed to extract video frame")
                    try {
                        drawMediaBitmap(canvas, frameBitmap, width, height, source.fillViewport)
                    } finally {
                        frameBitmap.recycle()
                    }
                }
            }

            drawSafeZoneOverlayOnCanvas(canvas, width.toFloat(), height.toFloat(), config)

            val fileName = buildStandardFileName(config.profile.mode)
            val shareUri = writeShareCachePng(outputBitmap, fileName)
            val galleryUri = writeMediaStorePng(outputBitmap, fileName)

            ExportResult(
                fileName = fileName,
                galleryUri = galleryUri,
                shareUri = shareUri,
                isTransparentTemplate = source is ExportSource.TransparentOnly,
            )
        } finally {
            outputBitmap.recycle()
        }
    }

    private fun buildStandardFileName(mode: PlatformMode): String {
        val timestamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        return "framesafe_${mode.fileSlug}_${SafeZoneProfiles.EXPORT_WIDTH}x${SafeZoneProfiles.EXPORT_HEIGHT}_$timestamp.png"
    }

    private fun decodeSampleBitmapBounded(maxW: Int, maxH: Int): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeResource(context.resources, R.drawable.img_sample_creator_9x16_1797794478880, bounds)
        val decodeOpts = BitmapFactory.Options().apply {
            inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight, maxW, maxH)
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        return BitmapFactory.decodeResource(context.resources, R.drawable.img_sample_creator_9x16_1797794478880, decodeOpts)
    }

    private fun decodePhotoBitmapBounded(uri: Uri, maxW: Int, maxH: Int): Bitmap? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val source = ImageDecoder.createSource(context.contentResolver, uri)
                ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                    val srcW = info.size.width.coerceAtLeast(1)
                    val srcH = info.size.height.coerceAtLeast(1)
                    val scale = min(1f, min(maxW.toFloat() / srcW, maxH.toFloat() / srcH))
                    if (scale < 1f) {
                        decoder.setTargetSize(
                            (srcW * scale).roundToInt().coerceAtLeast(1),
                            (srcH * scale).roundToInt().coerceAtLeast(1),
                        )
                    }
                }
            } else {
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    BitmapFactory.decodeStream(stream, null, bounds)
                }
                if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
                val opts = BitmapFactory.Options().apply {
                    inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight, maxW, maxH)
                    inPreferredConfig = Bitmap.Config.ARGB_8888
                }
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    BitmapFactory.decodeStream(stream, null, opts)
                }
            }
        } catch (_: Throwable) {
            null
        }
    }

    /**
     * OOM-safe video frame extraction on Dispatchers.IO.
     * Uses getScaledFrameAtTime(..., 1080, 1920) on API 27+ to protect low-RAM devices on 4K clips.
     */
    private fun extractVideoFrameScaled(
        uri: Uri,
        positionMs: Long,
        maxW: Int,
        maxH: Int,
    ): Bitmap? {
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(context, uri)
            val timeUs = (positionMs.coerceAtLeast(0L)) * 1000L
            val rawFrame = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                retriever.getScaledFrameAtTime(
                    timeUs,
                    MediaMetadataRetriever.OPTION_CLOSEST_SYNC,
                    maxW,
                    maxH,
                ) ?: retriever.getScaledFrameAtTime(
                    timeUs,
                    MediaMetadataRetriever.OPTION_CLOSEST,
                    maxW,
                    maxH,
                )
            } else {
                val frame = retriever.getFrameAtTime(timeUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
                    ?: retriever.getFrameAtTime(timeUs, MediaMetadataRetriever.OPTION_CLOSEST)
                if (frame != null && (frame.width > maxW || frame.height > maxH)) {
                    val scale = min(maxW.toFloat() / frame.width, maxH.toFloat() / frame.height)
                    val scaled = Bitmap.createScaledBitmap(
                        frame,
                        (frame.width * scale).roundToInt().coerceAtLeast(1),
                        (frame.height * scale).roundToInt().coerceAtLeast(1),
                        true,
                    )
                    if (scaled !== frame) frame.recycle()
                    scaled
                } else {
                    frame
                }
            }
            rawFrame
        } catch (_: Throwable) {
            null
        } finally {
            runCatching { retriever.release() }
        }
    }

    private fun computeInSampleSize(srcW: Int, srcH: Int, reqW: Int, reqH: Int): Int {
        var inSampleSize = 1
        if (srcH > reqH || srcW > reqW) {
            val halfH = srcH / 2
            val halfW = srcW / 2
            while ((halfH / inSampleSize) >= reqH && (halfW / inSampleSize) >= reqW) {
                inSampleSize *= 2
            }
        }
        return inSampleSize.coerceAtLeast(1)
    }

    private fun drawMediaBitmap(
        canvas: Canvas,
        bitmap: Bitmap,
        canvasW: Int,
        canvasH: Int,
        fillViewport: Boolean,
    ) {
        val srcW = bitmap.width.toFloat().coerceAtLeast(1f)
        val srcH = bitmap.height.toFloat().coerceAtLeast(1f)
        val scale = if (fillViewport) {
            max(canvasW / srcW, canvasH / srcH)
        } else {
            min(canvasW / srcW, canvasH / srcH)
        }
        val dstW = srcW * scale
        val dstH = srcH * scale
        val left = (canvasW - dstW) / 2f
        val top = (canvasH - dstH) / 2f
        val destRect = RectF(left, top, left + dstW, top + dstH)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        canvas.drawBitmap(bitmap, null, destRect, paint)
    }

    private fun drawSafeZoneOverlayOnCanvas(
        canvas: Canvas,
        w: Float,
        h: Float,
        config: ExportOverlayConfig,
    ) {
        val profile = config.profile
        val isOutlineOnly = config.visualMode == OverlayVisualMode.OUTLINE_ONLY
        val isHighContrast = config.visualMode == OverlayVisualMode.HIGH_CONTRAST

        val monoTypeface = runCatching {
            ResourcesCompat.getFont(context, R.font.jetbrains_mono)
        }.getOrNull() ?: Typeface.MONOSPACE

        val dangerFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.argb(if (isHighContrast) 115 else 72, 255, 77, 109)
        }
        val dangerBorderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = if (isHighContrast) 4f else 2.5f
            color = Color.argb(if (isHighContrast) 235 else 175, 255, 77, 109)
            pathEffect = DashPathEffect(floatArrayOf(14f, 10f), 0f)
        }

        // Danger zones (Top, Bottom, Right action column, Left safety margin)
        val topRect = RectF(0f, 0f, w, profile.topDangerBottom * h)
        val bottomRect = RectF(0f, profile.bottomDangerTop * h, w, h)
        val rightRect = RectF(
            profile.rightDangerLeft * w,
            profile.rightColumnTop * h,
            w,
            profile.rightColumnBottom * h,
        )
        val leftRect = RectF(
            0f,
            profile.topDangerBottom * h,
            profile.leftMarginRight * w,
            profile.bottomDangerTop * h,
        )

        if (!isOutlineOnly) {
            canvas.drawRect(topRect, dangerFillPaint)
            canvas.drawRect(bottomRect, dangerFillPaint)
            canvas.drawRect(rightRect, dangerFillPaint)
            canvas.drawRect(leftRect, dangerFillPaint)
        } else {
            canvas.drawLine(0f, topRect.bottom, w, topRect.bottom, dangerBorderPaint)
            canvas.drawLine(0f, bottomRect.top, w, bottomRect.top, dangerBorderPaint)
            canvas.drawRect(rightRect, dangerBorderPaint)
        }

        // Optional translucent UI chrome simulation
        if (config.showUiSimulation) {
            val chromeFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
                color = Color.argb(if (isHighContrast) 135 else 88, 244, 246, 249)
            }
            val chromeStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 3f
                color = Color.argb(if (isHighContrast) 210 else 145, 255, 255, 255)
            }
            val ctaFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
                color = Color.argb(if (isHighContrast) 185 else 130, 255, 77, 109)
            }

            profile.chromeElements.forEach { elem ->
                val r = RectF(
                    elem.rect.left * w,
                    elem.rect.top * h,
                    elem.rect.right * w,
                    elem.rect.bottom * h,
                )
                when (elem.kind) {
                    ChromeElementKind.ACTION_CIRCLE,
                    ChromeElementKind.AVATAR_CIRCLE,
                    ChromeElementKind.AUDIO_DISC,
                    ChromeElementKind.TOP_ICON_CIRCLE,
                    -> {
                        val radius = min(r.width(), r.height()) / 2f
                        canvas.drawCircle(r.centerX(), r.centerY(), radius, chromeFill)
                        canvas.drawCircle(r.centerX(), r.centerY(), radius, chromeStroke)
                    }

                    ChromeElementKind.CTA_BANNER -> {
                        canvas.drawRoundRect(r, 20f, 20f, ctaFill)
                        canvas.drawRoundRect(r, 20f, 20f, chromeStroke)
                        val ctaLabel = context.getString(R.string.label_sponsored_cta)
                        val ctaTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                            color = Color.WHITE
                            textSize = 26f
                            typeface = monoTypeface
                            textAlign = Paint.Align.CENTER
                        }
                        canvas.drawText(ctaLabel, r.centerX(), r.centerY() + 9f, ctaTextPaint)
                    }

                    ChromeElementKind.TOP_PILL,
                    ChromeElementKind.SUBSCRIBE_PILL,
                    ChromeElementKind.CAPTION_LINE,
                    -> {
                        val corner = r.height() / 2f
                        canvas.drawRoundRect(r, corner, corner, chromeFill)
                    }
                }
            }
        }

        // Optional 4:5 Feed crop guide
        if (config.showFeed45Guide) {
            drawCropGuide(
                canvas = canvas,
                rect = RectF(
                    SafeZoneProfiles.FEED_4_5_RECT.left * w,
                    SafeZoneProfiles.FEED_4_5_RECT.top * h,
                    SafeZoneProfiles.FEED_4_5_RECT.right * w,
                    SafeZoneProfiles.FEED_4_5_RECT.bottom * h,
                ),
                label = context.getString(R.string.label_feed_4_5),
                monoTypeface = monoTypeface,
                isHighContrast = isHighContrast,
                labelOnRight = false,
            )
        }

        // Optional 3:4 Profile grid crop guide
        if (config.showGrid34Guide) {
            drawCropGuide(
                canvas = canvas,
                rect = RectF(
                    SafeZoneProfiles.GRID_3_4_RECT.left * w,
                    SafeZoneProfiles.GRID_3_4_RECT.top * h,
                    SafeZoneProfiles.GRID_3_4_RECT.right * w,
                    SafeZoneProfiles.GRID_3_4_RECT.bottom * h,
                ),
                label = context.getString(R.string.label_grid_3_4),
                monoTypeface = monoTypeface,
                isHighContrast = isHighContrast,
                labelOnRight = true,
            )
        }

        // Optional vertical center alignment axis
        if (config.showCenterAxis) {
            val centerX = w / 2f
            if (isHighContrast) {
                val haloPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    style = Paint.Style.STROKE
                    strokeWidth = 7f
                    color = Color.argb(190, 11, 12, 14)
                }
                canvas.drawLine(centerX, 0f, centerX, h, haloPaint)
            }
            val axisPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = if (isHighContrast) 3.5f else 2.5f
                color = Color.argb(235, 125, 211, 252)
                pathEffect = DashPathEffect(floatArrayOf(18f, 12f), 0f)
            }
            canvas.drawLine(centerX, 0f, centerX, h, axisPaint)
        }

        // Safe Zone Box border + viewfinder corner ticks
        val safeRect = RectF(
            profile.safeRect.left * w,
            profile.safeRect.top * h,
            profile.safeRect.right * w,
            profile.safeRect.bottom * h,
        )

        if (isHighContrast) {
            val outerHalo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 10f
                color = Color.argb(215, 11, 12, 14)
            }
            canvas.drawRect(safeRect, outerHalo)
        }

        val safeBorderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = if (isHighContrast) 5.5f else 4f
            color = Color.rgb(0, 229, 176)
        }
        canvas.drawRect(safeRect, safeBorderPaint)

        // Corner brackets for crisp studio viewfinder clarity
        val bracketLen = 44f
        val bracketPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = if (isHighContrast) 9f else 7.5f
            strokeCap = Paint.Cap.SQUARE
            color = Color.rgb(0, 229, 176)
        }
        // Top-left
        canvas.drawLine(safeRect.left, safeRect.top, safeRect.left + bracketLen, safeRect.top, bracketPaint)
        canvas.drawLine(safeRect.left, safeRect.top, safeRect.left, safeRect.top + bracketLen, bracketPaint)
        // Top-right
        canvas.drawLine(safeRect.right - bracketLen, safeRect.top, safeRect.right, safeRect.top, bracketPaint)
        canvas.drawLine(safeRect.right, safeRect.top, safeRect.right, safeRect.top + bracketLen, bracketPaint)
        // Bottom-left
        canvas.drawLine(safeRect.left, safeRect.bottom - bracketLen, safeRect.left, safeRect.bottom, bracketPaint)
        canvas.drawLine(safeRect.left, safeRect.bottom, safeRect.left + bracketLen, safeRect.bottom, bracketPaint)
        // Bottom-right
        canvas.drawLine(safeRect.right - bracketLen, safeRect.bottom, safeRect.right, safeRect.bottom, bracketPaint)
        canvas.drawLine(safeRect.right, safeRect.bottom - bracketLen, safeRect.right, safeRect.bottom, bracketPaint)

        // Safe box pill label
        val safeW = profile.safeRect.pixelWidth()
        val safeH = profile.safeRect.pixelHeight()
        val labelRes = if (profile.mode == PlatformMode.COMMON_ALL) {
            R.string.label_common_safe_zone
        } else {
            R.string.label_safe_zone_box
        }
        val safeLabel = context.getString(labelRes, safeW, safeH)
        drawTagPill(
            canvas = canvas,
            text = safeLabel,
            x = safeRect.left + 16f,
            y = safeRect.top + 18f,
            bgColor = Color.argb(215, 11, 12, 14),
            textColor = Color.rgb(0, 229, 176),
            monoTypeface = monoTypeface,
            textSizePx = 24f,
        )

        // Top-center technical spec tag
        val platformName = context.getString(profile.mode.fullNameRes).uppercase(Locale.US)
        val specText = context.getString(R.string.label_canvas_watermark, platformName)
        drawTagPill(
            canvas = canvas,
            text = specText,
            x = 24f,
            y = 24f,
            bgColor = Color.argb(195, 11, 12, 14),
            textColor = Color.rgb(244, 246, 249),
            monoTypeface = monoTypeface,
            textSizePx = 22f,
        )
    }

    private fun drawCropGuide(
        canvas: Canvas,
        rect: RectF,
        label: String,
        monoTypeface: Typeface,
        isHighContrast: Boolean,
        labelOnRight: Boolean,
    ) {
        if (isHighContrast) {
            val halo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 7f
                color = Color.argb(190, 11, 12, 14)
            }
            canvas.drawLine(rect.left, rect.top, rect.right, rect.top, halo)
            canvas.drawLine(rect.left, rect.bottom, rect.right, rect.bottom, halo)
        }

        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = if (isHighContrast) 4f else 3f
            color = Color.rgb(255, 183, 3)
            pathEffect = DashPathEffect(floatArrayOf(22f, 14f), 0f)
        }
        canvas.drawLine(rect.left, rect.top, rect.right, rect.top, stroke)
        canvas.drawLine(rect.left, rect.bottom, rect.right, rect.bottom, stroke)

        val xPos = if (labelOnRight) rect.right - 220f else rect.left + 20f
        drawTagPill(
            canvas = canvas,
            text = label,
            x = xPos,
            y = rect.top + 12f,
            bgColor = Color.argb(215, 11, 12, 14),
            textColor = Color.rgb(255, 183, 3),
            monoTypeface = monoTypeface,
            textSizePx = 22f,
        )
    }

    private fun drawTagPill(
        canvas: Canvas,
        text: String,
        x: Float,
        y: Float,
        bgColor: Int,
        textColor: Int,
        monoTypeface: Typeface,
        textSizePx: Float,
    ) {
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = textColor
            textSize = textSizePx
            typeface = monoTypeface
        }
        val textWidth = textPaint.measureText(text)
        val padH = 16f
        val padV = 10f
        val fm = textPaint.fontMetrics
        val textHeight = fm.descent - fm.ascent
        val pillRect = RectF(x, y, x + textWidth + padH * 2, y + textHeight + padV * 2)
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = bgColor
            style = Paint.Style.FILL
        }
        canvas.drawRoundRect(pillRect, 12f, 12f, bgPaint)
        canvas.drawText(text, x + padH, y + padV - fm.ascent, textPaint)
    }

    private fun writeShareCachePng(bitmap: Bitmap, fileName: String): Uri {
        val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
        // Keep cache lightweight by retaining only the latest few files
        exportDir.listFiles()
            ?.sortedByDescending { it.lastModified() }
            ?.drop(3)
            ?.forEach { it.delete() }

        val outFile = File(exportDir, fileName)
        FileOutputStream(outFile).use { stream ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
        }
        return FileProvider.getUriForFile(
            context,
            "${BuildConfig.APPLICATION_ID}.fileprovider",
            outFile,
        )
    }

    private fun writeMediaStorePng(bitmap: Bitmap, fileName: String): Uri? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // API 24-28: Zero WRITE_EXTERNAL_STORAGE permission policy compliance.
            // Store cleanly in app-scoped external Pictures directory (no permission needed).
            val dir = context.getExternalFilesDir(Environment.DIRECTORY_PICTURES) ?: return null
            val targetDir = File(dir, "FrameSafe").apply { mkdirs() }
            val outFile = File(targetDir, fileName)
            FileOutputStream(outFile).use { stream ->
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
            }
            return Uri.fromFile(outFile)
        }

        val resolver = context.contentResolver
        val contentValues = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
            put(MediaStore.Images.Media.MIME_TYPE, "image/png")
            put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/FrameSafe")
            put(MediaStore.Images.Media.IS_PENDING, 1)
        }

        val itemUri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, contentValues)
            ?: return null

        return try {
            resolver.openOutputStream(itemUri)?.use { out ->
                if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) {
                    throw IllegalStateException("PNG compression failed")
                }
            } ?: throw IllegalStateException("Unable to open MediaStore output stream")

            contentValues.clear()
            contentValues.put(MediaStore.Images.Media.IS_PENDING, 0)
            resolver.update(itemUri, contentValues, null, null)
            itemUri
        } catch (t: Throwable) {
            resolver.delete(itemUri, null, null)
            throw t
        }
    }
}
