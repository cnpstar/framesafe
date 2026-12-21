package com.example.model

import androidx.annotation.StringRes
import com.example.R
import kotlin.math.roundToInt

/**
 * Normalized rectangle in 9:16 coordinate space (0f..1f relative to 1080x1920).
 * Keeping coordinates resolution-independent ensures exact 1:1 fidelity between
 * the live Compose Canvas preview and exported 1080x1920 PNG templates.
 */
data class NormalizedRect(
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
) {
    val width: Float get() = (right - left).coerceAtLeast(0f)
    val height: Float get() = (bottom - top).coerceAtLeast(0f)

    fun pixelWidth(canvasWidth: Int = SafeZoneProfiles.EXPORT_WIDTH): Int =
        (width * canvasWidth).roundToInt()

    fun pixelHeight(canvasHeight: Int = SafeZoneProfiles.EXPORT_HEIGHT): Int =
        (height * canvasHeight).roundToInt()
}

enum class PlatformMode(
    val fileSlug: String,
    @StringRes val shortLabelRes: Int,
    @StringRes val fullNameRes: Int,
    val requiresRewardedUnlock: Boolean = false,
) {
    TIKTOK_ORGANIC(
        fileSlug = "tiktok_organic",
        shortLabelRes = R.string.platform_tiktok_organic_short,
        fullNameRes = R.string.platform_tiktok_organic_full,
    ),
    TIKTOK_AD(
        fileSlug = "tiktok_ad",
        shortLabelRes = R.string.platform_tiktok_ad_short,
        fullNameRes = R.string.platform_tiktok_ad_full,
    ),
    INSTAGRAM_REELS(
        fileSlug = "ig_reels",
        shortLabelRes = R.string.platform_reels_short,
        fullNameRes = R.string.platform_reels_full,
    ),
    YOUTUBE_SHORTS(
        fileSlug = "yt_shorts",
        shortLabelRes = R.string.platform_shorts_short,
        fullNameRes = R.string.platform_shorts_full,
    ),
    COMMON_ALL(
        fileSlug = "common_all",
        shortLabelRes = R.string.platform_common_short,
        fullNameRes = R.string.platform_common_full,
        requiresRewardedUnlock = true,
    ),
}

enum class OverlayVisualMode(@StringRes val labelRes: Int) {
    STANDARD(R.string.overlay_mode_standard),
    HIGH_CONTRAST(R.string.overlay_mode_high_contrast),
    OUTLINE_ONLY(R.string.overlay_mode_outline);

    fun next(): OverlayVisualMode {
        val values = entries
        return values[(ordinal + 1) % values.size]
    }
}

enum class ChromeElementKind {
    TOP_PILL,
    ACTION_CIRCLE,
    AVATAR_CIRCLE,
    AUDIO_DISC,
    CAPTION_LINE,
    CTA_BANNER,
    SUBSCRIBE_PILL,
    TOP_ICON_CIRCLE,
}

data class UiChromeElement(
    val kind: ChromeElementKind,
    val rect: NormalizedRect,
)

data class SafeZoneProfile(
    val mode: PlatformMode,
    val safeRect: NormalizedRect,
    val topDangerBottom: Float,
    val bottomDangerTop: Float,
    val rightDangerLeft: Float,
    val rightColumnTop: Float,
    val rightColumnBottom: Float,
    val leftMarginRight: Float,
    val hasSponsoredCta: Boolean = false,
    val chromeElements: List<UiChromeElement> = emptyList(),
)

/**
 * Centralized 9:16 (1080x1920) platform safe-zone coordinates.
 * Update values here whenever TikTok, Instagram Reels, or YouTube Shorts adjust their UI layout.
 */
object SafeZoneProfiles {
    const val EXPORT_WIDTH = 1080
    const val EXPORT_HEIGHT = 1920
    const val ASPECT_RATIO_9_16 = 9f / 16f

    // 4:5 Feed crop centered inside 1080x1920 -> 1080x1350 (top = 285px, bottom = 1635px)
    val FEED_4_5_RECT = NormalizedRect(
        left = 0f,
        top = 285f / EXPORT_HEIGHT,
        right = 1f,
        bottom = 1635f / EXPORT_HEIGHT,
    )

    // 3:4 Portrait Profile Grid crop centered inside 1080x1920 -> 1080x1440 (top = 240px, bottom = 1680px)
    val GRID_3_4_RECT = NormalizedRect(
        left = 0f,
        top = 240f / EXPORT_HEIGHT,
        right = 1f,
        bottom = 1680f / EXPORT_HEIGHT,
    )

    val tiktokOrganic: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.TIKTOK_ORGANIC,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.095f,
            right = 0.835f,
            bottom = 0.785f,
        ),
        topDangerBottom = 0.095f,
        bottomDangerTop = 0.785f,
        rightDangerLeft = 0.835f,
        rightColumnTop = 0.44f,
        rightColumnBottom = 0.785f,
        leftMarginRight = 0.045f,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_PILL, NormalizedRect(0.26f, 0.040f, 0.74f, 0.068f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.875f, 0.036f, 0.945f, 0.075f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.865f, 0.455f, 0.955f, 0.506f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.872f, 0.530f, 0.948f, 0.573f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.872f, 0.598f, 0.948f, 0.641f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.872f, 0.666f, 0.948f, 0.709f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.872f, 0.734f, 0.948f, 0.777f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.868f, 0.822f, 0.952f, 0.869f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.806f, 0.42f, 0.825f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.838f, 0.74f, 0.854f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.865f, 0.60f, 0.880f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.896f, 0.52f, 0.910f)),
        ),
    )

    val tiktokAd: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.TIKTOK_AD,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.095f,
            right = 0.835f,
            bottom = 0.695f,
        ),
        topDangerBottom = 0.095f,
        bottomDangerTop = 0.695f,
        rightDangerLeft = 0.835f,
        rightColumnTop = 0.39f,
        rightColumnBottom = 0.695f,
        leftMarginRight = 0.045f,
        hasSponsoredCta = true,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_PILL, NormalizedRect(0.26f, 0.040f, 0.74f, 0.068f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.875f, 0.036f, 0.945f, 0.075f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.865f, 0.405f, 0.955f, 0.456f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.872f, 0.480f, 0.948f, 0.523f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.872f, 0.548f, 0.948f, 0.591f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.872f, 0.616f, 0.948f, 0.659f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.715f, 0.38f, 0.733f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.746f, 0.75f, 0.762f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.774f, 0.58f, 0.789f)),
            UiChromeElement(ChromeElementKind.CTA_BANNER, NormalizedRect(0.045f, 0.812f, 0.78f, 0.864f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.868f, 0.815f, 0.952f, 0.862f)),
        ),
    )

    val instagramReels: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.INSTAGRAM_REELS,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.088f,
            right = 0.845f,
            bottom = 0.775f,
        ),
        topDangerBottom = 0.088f,
        bottomDangerTop = 0.775f,
        rightDangerLeft = 0.845f,
        rightColumnTop = 0.50f,
        rightColumnBottom = 0.775f,
        leftMarginRight = 0.045f,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_PILL, NormalizedRect(0.05f, 0.036f, 0.28f, 0.064f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.875f, 0.034f, 0.945f, 0.073f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.878f, 0.525f, 0.948f, 0.565f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.878f, 0.594f, 0.948f, 0.634f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.878f, 0.663f, 0.948f, 0.703f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.878f, 0.732f, 0.948f, 0.772f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.875f, 0.845f, 0.948f, 0.886f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.045f, 0.798f, 0.120f, 0.840f)),
            UiChromeElement(ChromeElementKind.SUBSCRIBE_PILL, NormalizedRect(0.36f, 0.805f, 0.54f, 0.835f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.135f, 0.810f, 0.34f, 0.828f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.855f, 0.74f, 0.871f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.885f, 0.48f, 0.900f)),
        ),
    )

    val youtubeShorts: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.YOUTUBE_SHORTS,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.085f,
            right = 0.840f,
            bottom = 0.760f,
        ),
        topDangerBottom = 0.085f,
        bottomDangerTop = 0.760f,
        rightDangerLeft = 0.840f,
        rightColumnTop = 0.46f,
        rightColumnBottom = 0.760f,
        leftMarginRight = 0.045f,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.765f, 0.034f, 0.835f, 0.073f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.875f, 0.034f, 0.945f, 0.073f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.875f, 0.470f, 0.948f, 0.511f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.875f, 0.540f, 0.948f, 0.581f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.875f, 0.610f, 0.948f, 0.651f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.875f, 0.680f, 0.948f, 0.721f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.875f, 0.750f, 0.948f, 0.791f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.872f, 0.835f, 0.948f, 0.878f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.045f, 0.785f, 0.118f, 0.826f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.132f, 0.796f, 0.36f, 0.815f)),
            UiChromeElement(ChromeElementKind.SUBSCRIBE_PILL, NormalizedRect(0.38f, 0.789f, 0.60f, 0.822f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.842f, 0.76f, 0.859f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.874f, 0.55f, 0.890f)),
        ),
    )

    private val individualProfiles: List<SafeZoneProfile> = listOf(
        tiktokOrganic,
        tiktokAd,
        instagramReels,
        youtubeShorts,
    )

    /**
     * Dynamically computed mathematical intersection of all four platform safe rectangles.
     * Any text, hook, logo, or product placed inside this box is guaranteed unobstructed
     * across TikTok Organic, TikTok Paid Ads, Instagram Reels, and YouTube Shorts.
     */
    val commonAll: SafeZoneProfile = run {
        val commonLeft = individualProfiles.maxOf { it.safeRect.left }
        val commonTop = individualProfiles.maxOf { it.safeRect.top }
        val commonRight = individualProfiles.minOf { it.safeRect.right }
        val commonBottom = individualProfiles.minOf { it.safeRect.bottom }
        val commonRightTop = individualProfiles.minOf { it.rightColumnTop }

        SafeZoneProfile(
            mode = PlatformMode.COMMON_ALL,
            safeRect = NormalizedRect(
                left = commonLeft,
                top = commonTop,
                right = commonRight,
                bottom = commonBottom,
            ),
            topDangerBottom = commonTop,
            bottomDangerTop = commonBottom,
            rightDangerLeft = commonRight,
            rightColumnTop = commonRightTop,
            rightColumnBottom = commonBottom,
            leftMarginRight = commonLeft,
            hasSponsoredCta = true,
            chromeElements = tiktokAd.chromeElements,
        )
    }

    fun forMode(mode: PlatformMode): SafeZoneProfile = when (mode) {
        PlatformMode.TIKTOK_ORGANIC -> tiktokOrganic
        PlatformMode.TIKTOK_AD -> tiktokAd
        PlatformMode.INSTAGRAM_REELS -> instagramReels
        PlatformMode.YOUTUBE_SHORTS -> youtubeShorts
        PlatformMode.COMMON_ALL -> commonAll
    }
}
