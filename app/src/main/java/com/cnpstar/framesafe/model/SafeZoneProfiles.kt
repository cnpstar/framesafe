package com.cnpstar.framesafe.model

import androidx.annotation.StringRes
import com.cnpstar.framesafe.R
import kotlin.math.roundToInt

/**
 * Normalized rectangle in 9:16 coordinate space (0f..1f relative to 1080x1920).
 * Keeping coordinates resolution-independent ensures exact 1:1 fidelity between
 * the live Compose Canvas preview and exported 1080x1920 PNG/WebP/SVG templates.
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
    @StringRes val tipRes: Int,
    val requiresRewardedUnlock: Boolean = false,
) {
    TIKTOK_ORGANIC(
        fileSlug = "tiktok_organic",
        shortLabelRes = R.string.platform_tiktok_organic_short,
        fullNameRes = R.string.platform_tiktok_organic_full,
        tipRes = R.string.tip_tiktok_organic,
    ),
    TIKTOK_AD(
        fileSlug = "tiktok_ad",
        shortLabelRes = R.string.platform_tiktok_ad_short,
        fullNameRes = R.string.platform_tiktok_ad_full,
        tipRes = R.string.tip_tiktok_ad,
    ),
    INSTAGRAM_REELS(
        fileSlug = "ig_reels",
        shortLabelRes = R.string.platform_reels_short,
        fullNameRes = R.string.platform_reels_full,
        tipRes = R.string.tip_ig_reels,
    ),
    YOUTUBE_SHORTS(
        fileSlug = "yt_shorts",
        shortLabelRes = R.string.platform_shorts_short,
        fullNameRes = R.string.platform_shorts_full,
        tipRes = R.string.tip_yt_shorts,
    ),
    COMMON_ALL(
        fileSlug = "common_all",
        shortLabelRes = R.string.platform_common_short,
        fullNameRes = R.string.platform_common_full,
        tipRes = R.string.tip_common_all,
        requiresRewardedUnlock = true,
    ),
    CUSTOM_PRESET(
        fileSlug = "custom",
        shortLabelRes = R.string.platform_custom_short,
        fullNameRes = R.string.platform_custom_full,
        tipRes = R.string.tip_custom_preset,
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
 * Centralized 2026-2027 9:16 (1080x1920) platform safe-zone coordinates.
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

    // Tall-screen phone (20:9 / 19.5:9) horizontal crop margin + Dynamic Island / Punch-Hole cutout zone
    const val DEVICE_20_9_SIDE_MARGIN = 0.06f
    val DEVICE_CUTOUT_RECT = NormalizedRect(
        left = 0.35f,
        top = 0.012f,
        right = 0.65f,
        bottom = 0.044f,
    )

    // TikTok Organic (2026-2027): top ~221px, bottom ~509px, right action bar ~189px
    val tiktokOrganic: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.TIKTOK_ORGANIC,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.115f,
            right = 0.825f,
            bottom = 0.735f,
        ),
        topDangerBottom = 0.115f,
        bottomDangerTop = 0.735f,
        rightDangerLeft = 0.825f,
        rightColumnTop = 0.42f,
        rightColumnBottom = 0.735f,
        leftMarginRight = 0.045f,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_PILL, NormalizedRect(0.24f, 0.048f, 0.76f, 0.078f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.865f, 0.044f, 0.940f, 0.086f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.855f, 0.435f, 0.950f, 0.488f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.862f, 0.505f, 0.943f, 0.550f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.862f, 0.567f, 0.943f, 0.612f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.862f, 0.629f, 0.943f, 0.674f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.862f, 0.688f, 0.943f, 0.733f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.860f, 0.795f, 0.948f, 0.844f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.762f, 0.44f, 0.782f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.796f, 0.75f, 0.813f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.826f, 0.62f, 0.842f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.860f, 0.50f, 0.875f)),
        ),
    )

    // TikTok Paid Ads (2026-2027 report spec): top 240px (12.5%), bottom 660px (34.375%), right 200px (18.5%)
    val tiktokAd: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.TIKTOK_AD,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.125f,
            right = 0.815f,
            bottom = 0.65625f,
        ),
        topDangerBottom = 0.125f,
        bottomDangerTop = 0.65625f,
        rightDangerLeft = 0.815f,
        rightColumnTop = 0.37f,
        rightColumnBottom = 0.65625f,
        leftMarginRight = 0.045f,
        hasSponsoredCta = true,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_PILL, NormalizedRect(0.24f, 0.052f, 0.76f, 0.082f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.860f, 0.048f, 0.935f, 0.090f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.850f, 0.386f, 0.946f, 0.440f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.858f, 0.458f, 0.938f, 0.503f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.858f, 0.520f, 0.938f, 0.565f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.858f, 0.582f, 0.938f, 0.627f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.680f, 0.40f, 0.699f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.713f, 0.74f, 0.730f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.744f, 0.56f, 0.760f)),
            UiChromeElement(ChromeElementKind.CTA_BANNER, NormalizedRect(0.045f, 0.785f, 0.77f, 0.842f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.856f, 0.790f, 0.944f, 0.839f)),
        ),
    )

    // Instagram Reels (2026-2027 report spec): top 14% (~269px), bottom 35% (672px)
    val instagramReels: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.INSTAGRAM_REELS,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.140f,
            right = 0.835f,
            bottom = 0.650f,
        ),
        topDangerBottom = 0.140f,
        bottomDangerTop = 0.650f,
        rightDangerLeft = 0.835f,
        rightColumnTop = 0.43f,
        rightColumnBottom = 0.650f,
        leftMarginRight = 0.045f,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_PILL, NormalizedRect(0.05f, 0.058f, 0.30f, 0.088f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.865f, 0.055f, 0.940f, 0.097f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.868f, 0.448f, 0.944f, 0.491f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.868f, 0.506f, 0.944f, 0.549f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.868f, 0.564f, 0.944f, 0.607f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.868f, 0.622f, 0.944f, 0.665f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.868f, 0.818f, 0.946f, 0.862f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.045f, 0.684f, 0.125f, 0.729f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.140f, 0.696f, 0.36f, 0.716f)),
            UiChromeElement(ChromeElementKind.SUBSCRIBE_PILL, NormalizedRect(0.38f, 0.690f, 0.56f, 0.722f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.748f, 0.75f, 0.766f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.780f, 0.58f, 0.797f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.816f, 0.46f, 0.832f)),
        ),
    )

    // YouTube Shorts (2026-2027): top ~211px (11%), bottom ~538px (28%), right action bar ~184px (17%)
    val youtubeShorts: SafeZoneProfile = SafeZoneProfile(
        mode = PlatformMode.YOUTUBE_SHORTS,
        safeRect = NormalizedRect(
            left = 0.045f,
            top = 0.110f,
            right = 0.830f,
            bottom = 0.720f,
        ),
        topDangerBottom = 0.110f,
        bottomDangerTop = 0.720f,
        rightDangerLeft = 0.830f,
        rightColumnTop = 0.44f,
        rightColumnBottom = 0.720f,
        leftMarginRight = 0.045f,
        chromeElements = listOf(
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.758f, 0.046f, 0.830f, 0.086f)),
            UiChromeElement(ChromeElementKind.TOP_ICON_CIRCLE, NormalizedRect(0.865f, 0.046f, 0.937f, 0.086f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.866f, 0.452f, 0.942f, 0.495f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.866f, 0.508f, 0.942f, 0.551f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.866f, 0.564f, 0.942f, 0.607f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.866f, 0.620f, 0.942f, 0.663f)),
            UiChromeElement(ChromeElementKind.ACTION_CIRCLE, NormalizedRect(0.866f, 0.676f, 0.942f, 0.719f)),
            UiChromeElement(ChromeElementKind.AUDIO_DISC, NormalizedRect(0.866f, 0.808f, 0.944f, 0.852f)),
            UiChromeElement(ChromeElementKind.AVATAR_CIRCLE, NormalizedRect(0.045f, 0.748f, 0.120f, 0.790f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.134f, 0.760f, 0.36f, 0.779f)),
            UiChromeElement(ChromeElementKind.SUBSCRIBE_PILL, NormalizedRect(0.38f, 0.752f, 0.60f, 0.786f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.810f, 0.76f, 0.828f)),
            UiChromeElement(ChromeElementKind.CAPTION_LINE, NormalizedRect(0.045f, 0.844f, 0.54f, 0.860f)),
        ),
    )

    internal val individualProfiles: List<SafeZoneProfile> = listOf(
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
        PlatformMode.CUSTOM_PRESET -> commonAll
    }
}
