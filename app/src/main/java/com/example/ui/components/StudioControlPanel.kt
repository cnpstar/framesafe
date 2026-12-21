package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AspectRatio
import androidx.compose.material.icons.rounded.Contrast
import androidx.compose.material.icons.rounded.CropPortrait
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material.icons.rounded.PlayCircleOutline
import androidx.compose.material.icons.rounded.Smartphone
import androidx.compose.material.icons.rounded.VerticalAlignCenter
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.ads.AdConsentState
import com.example.model.OverlayVisualMode
import com.example.model.PlatformMode
import com.example.ui.theme.CenterAxisIce
import com.example.ui.theme.CropAmber
import com.example.ui.theme.ObsidianBackground
import com.example.ui.theme.SafeZoneMint
import com.example.ui.theme.SafeZoneMintDim
import com.example.ui.theme.StudioBorder
import com.example.ui.theme.StudioOnPrimary
import com.example.ui.theme.StudioSurface
import com.example.ui.theme.StudioSurfaceContainer
import com.example.ui.theme.StudioSurfaceElevated
import com.example.viewmodel.ExportUiState
import com.example.viewmodel.RewardedFeatureRequest
import com.example.viewmodel.SelectedMedia
import com.example.viewmodel.StudioUiState

@Composable
fun StudioControlPanel(
    uiState: StudioUiState,
    adState: AdConsentState,
    onPlatformSelected: (PlatformMode) -> Unit,
    onToggleUiSimulation: () -> Unit,
    onCycleVisualMode: () -> Unit,
    onToggleFeed45: () -> Unit,
    onToggleGrid34: () -> Unit,
    onToggleCenterAxis: () -> Unit,
    onToggleFillViewport: () -> Unit,
    onRequestExport: (RewardedFeatureRequest) -> Unit,
    modifier: Modifier = Modifier,
) {
    val isExporting = uiState.exportState is ExportUiState.Exporting

    Surface(
        color = StudioSurface,
        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 16.dp, bottomEnd = 16.dp),
        border = BorderStroke(1.dp, StudioBorder),
        modifier = modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 12.dp, bottom = 8.dp),
        ) {
            // 1. One-tap Platform Safe Zone selector pills
            Text(
                text = stringResource(R.string.section_platforms),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 14.dp),
            )
            Spacer(modifier = Modifier.height(6.dp))

            LazyRow(
                contentPadding = PaddingValues(horizontal = 14.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                items(PlatformMode.entries, key = { it.name }) { mode ->
                    PlatformSelectorPill(
                        mode = mode,
                        selected = uiState.activePlatform == mode,
                        isUnlocked = !mode.requiresRewardedUnlock || uiState.isCommonBoxUnlockedInSession,
                        onClick = { onPlatformSelected(mode) },
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // 2. Quick Guide & Contrast Toggles
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 14.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                GuideToggleChip(
                    label = stringResource(R.string.toggle_ui_chrome),
                    icon = Icons.Rounded.Smartphone,
                    selected = uiState.showUiSimulation,
                    accentColor = SafeZoneMint,
                    onClick = onToggleUiSimulation,
                    testTag = "toggle_ui_chrome",
                )

                GuideToggleChip(
                    label = stringResource(uiState.visualMode.labelRes),
                    icon = Icons.Rounded.Contrast,
                    selected = uiState.visualMode != OverlayVisualMode.STANDARD,
                    accentColor = SafeZoneMint,
                    onClick = onCycleVisualMode,
                    testTag = "toggle_visual_mode",
                )

                GuideToggleChip(
                    label = stringResource(R.string.toggle_feed_4_5),
                    icon = Icons.Rounded.CropPortrait,
                    selected = uiState.showFeed45Guide,
                    accentColor = CropAmber,
                    onClick = onToggleFeed45,
                    testTag = "toggle_feed_4_5",
                )

                GuideToggleChip(
                    label = stringResource(R.string.toggle_grid_3_4),
                    icon = Icons.Rounded.GridOn,
                    selected = uiState.showGrid34Guide,
                    accentColor = CropAmber,
                    onClick = onToggleGrid34,
                    testTag = "toggle_grid_3_4",
                )

                GuideToggleChip(
                    label = stringResource(R.string.toggle_center_axis),
                    icon = Icons.Rounded.VerticalAlignCenter,
                    selected = uiState.showCenterAxis,
                    accentColor = CenterAxisIce,
                    onClick = onToggleCenterAxis,
                    testTag = "toggle_center_axis",
                )

                if (uiState.selectedMedia !is SelectedMedia.Sample) {
                    GuideToggleChip(
                        label = stringResource(
                            if (uiState.fillViewport) R.string.toggle_fit_fill else R.string.toggle_fit_contain,
                        ),
                        icon = Icons.Rounded.AspectRatio,
                        selected = !uiState.fillViewport,
                        accentColor = SafeZoneMint,
                        onClick = onToggleFillViewport,
                        testTag = "toggle_fit_mode",
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = StudioBorder, thickness = 1.dp)
            Spacer(modifier = Modifier.height(10.dp))

            // 3. Opt-In Rewarded 1080x1920 PNG Export Actions
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                ExportActionCard(
                    title = stringResource(R.string.export_transparent_png_title),
                    subtitle = stringResource(R.string.export_transparent_png_subtitle),
                    icon = Icons.Rounded.Layers,
                    isPrimary = true,
                    isLoading = isExporting,
                    onClick = { onRequestExport(RewardedFeatureRequest.EXPORT_TRANSPARENT_TEMPLATE) },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("export_transparent_png_button"),
                )

                ExportActionCard(
                    title = stringResource(R.string.export_marked_frame_title),
                    subtitle = stringResource(R.string.export_marked_frame_subtitle),
                    icon = Icons.Rounded.Image,
                    isPrimary = false,
                    isLoading = isExporting,
                    onClick = { onRequestExport(RewardedFeatureRequest.EXPORT_MARKED_FRAME) },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("export_marked_frame_button"),
                )
            }

            // 4. Policy-compliant 12dp spacing + Anchored Adaptive Banner strictly below controls
            if (adState.canRequestAds) {
                Spacer(modifier = Modifier.height(12.dp))
                AdaptiveBannerSlot(
                    canRequestAds = adState.canRequestAds,
                    modifier = Modifier.padding(horizontal = 8.dp),
                )
            }
        }
    }
}

@Composable
private fun PlatformSelectorPill(
    mode: PlatformMode,
    selected: Boolean,
    isUnlocked: Boolean,
    onClick: () -> Unit,
) {
    val bgColor = if (selected) SafeZoneMint else StudioSurfaceElevated
    val contentColor = if (selected) StudioOnPrimary else MaterialTheme.colorScheme.onSurface
    val borderColor = if (selected) SafeZoneMint else StudioBorder

    Surface(
        color = bgColor,
        contentColor = contentColor,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, borderColor),
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .testTag("platform_chip_${mode.fileSlug}"),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (mode.requiresRewardedUnlock) {
                Icon(
                    imageVector = if (isUnlocked) Icons.Rounded.LockOpen else Icons.Rounded.Lock,
                    contentDescription = null,
                    modifier = Modifier.size(15.dp),
                )
            }
            Text(
                text = stringResource(mode.shortLabelRes),
                style = MaterialTheme.typography.labelLarge,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (mode.requiresRewardedUnlock && !isUnlocked) {
                Box(
                    modifier = Modifier
                        .background(
                            color = if (selected) ObsidianBackground.copy(alpha = 0.25f) else SafeZoneMintDim,
                            shape = RoundedCornerShape(4.dp),
                        )
                        .padding(horizontal = 5.dp, vertical = 2.dp),
                ) {
                    Text(
                        text = stringResource(R.string.badge_ad_unlock),
                        style = MaterialTheme.typography.labelSmall,
                        color = if (selected) StudioOnPrimary else SafeZoneMint,
                    )
                }
            }
        }
    }
}

@Composable
private fun GuideToggleChip(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    accentColor: Color,
    onClick: () -> Unit,
    testTag: String,
) {
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = {
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge,
                maxLines = 1,
            )
        },
        leadingIcon = {
            Icon(
                imageVector = icon,
                contentDescription = null,
                modifier = Modifier.size(16.dp),
            )
        },
        colors = FilterChipDefaults.filterChipColors(
            containerColor = StudioSurfaceContainer,
            labelColor = MaterialTheme.colorScheme.onSurfaceVariant,
            iconColor = MaterialTheme.colorScheme.onSurfaceVariant,
            selectedContainerColor = accentColor.copy(alpha = 0.18f),
            selectedLabelColor = accentColor,
            selectedLeadingIconColor = accentColor,
        ),
        border = FilterChipDefaults.filterChipBorder(
            enabled = true,
            selected = selected,
            borderColor = StudioBorder,
            selectedBorderColor = accentColor.copy(alpha = 0.65f),
        ),
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .testTag(testTag),
    )
}

@Composable
private fun ExportActionCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    isPrimary: Boolean,
    isLoading: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val bgColor = if (isPrimary) SafeZoneMint else StudioSurfaceElevated
    val fgColor = if (isPrimary) StudioOnPrimary else MaterialTheme.colorScheme.onSurface
    val subColor = if (isPrimary) StudioOnPrimary.copy(alpha = 0.78f) else MaterialTheme.colorScheme.onSurfaceVariant
    val border = if (isPrimary) null else BorderStroke(1.dp, StudioBorder)

    Surface(
        color = bgColor,
        contentColor = fgColor,
        shape = RoundedCornerShape(14.dp),
        border = border,
        modifier = modifier
            .minimumInteractiveComponentSize()
            .heightIn(min = 56.dp)
            .clip(RoundedCornerShape(14.dp))
            .clickable(enabled = !isLoading, onClick = onClick),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    strokeWidth = 2.dp,
                    color = fgColor,
                    modifier = Modifier.size(20.dp),
                )
            } else {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = fgColor,
                    modifier = Modifier.size(22.dp),
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    color = fgColor,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.PlayCircleOutline,
                        contentDescription = null,
                        tint = subColor,
                        modifier = Modifier.size(12.dp),
                    )
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.labelSmall,
                        color = subColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}
