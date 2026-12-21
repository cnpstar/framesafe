package com.example.ui

import android.app.Activity
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.ads.AdMobCoordinator
import com.example.export.ExportResult
import com.example.ui.components.ExportSuccessDialog
import com.example.ui.components.OptInRewardedDialog
import com.example.ui.components.PrivacySettingsBottomSheet
import com.example.ui.components.StudioControlPanel
import com.example.ui.components.StudioPreviewStage
import com.example.ui.theme.ObsidianBackground
import com.example.ui.theme.SafeZoneMint
import com.example.ui.theme.StudioBorder
import com.example.ui.theme.StudioOnPrimary
import com.example.ui.theme.StudioSurfaceElevated
import com.example.viewmodel.ExportUiState
import com.example.viewmodel.SelectedMedia
import com.example.viewmodel.StudioViewModel

@Composable
fun FrameSafeScreen(
    activity: Activity,
    viewModel: StudioViewModel,
    adCoordinator: AdMobCoordinator,
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val adState by adCoordinator.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }

    // Zero-permission Android Photo Picker (Image + Video)
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
        onResult = { uri -> viewModel.onMediaPicked(uri) },
    )

    // Handle snackbar messages from ViewModel
    LaunchedEffect(uiState.snackbarNonce) {
        val msgRes = uiState.snackbarMessageRes ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(context.getString(msgRes))
        viewModel.clearSnackbar()
    }

    // Immediate post-PNG-save interstitial ordering:
    // Show preloaded interstitial (if eligible: max 1/session, 2-min cooldown) BEFORE Share dialog opens.
    val readyExport = (uiState.exportState as? ExportUiState.ReadyToAnnounce)?.result
    LaunchedEffect(readyExport) {
        if (readyExport != null) {
            adCoordinator.maybeShowPostSaveInterstitial(activity) {
                viewModel.onPostSaveInterstitialFinished(readyExport)
            }
        }
    }

    // BackHandler when returning from custom media back to sample or dismissing dialogs
    val hasActiveOverlayModal = uiState.showSettingsSheet ||
        uiState.pendingRewardRequest != null ||
        uiState.exportState is ExportUiState.Success

    BackHandler(enabled = hasActiveOverlayModal) {
        when {
            uiState.pendingRewardRequest != null -> viewModel.dismissRewardDialog()
            uiState.exportState is ExportUiState.Success -> viewModel.dismissExportSuccess()
            uiState.showSettingsSheet -> viewModel.dismissSettingsSheet()
        }
    }

    fun launchShareIntent(result: ExportResult) {
        runCatching {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "image/png"
                putExtra(Intent.EXTRA_STREAM, result.shareUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(
                sendIntent,
                context.getString(R.string.export_share_chooser),
            )
            context.startActivity(chooser)
        }.onFailure {
            viewModel.showSnackbar(R.string.error_share_failed)
        }
    }

    Scaffold(
        containerColor = ObsidianBackground,
        contentWindowInsets = WindowInsets.safeDrawing,
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            StudioTopBar(
                selectedMedia = uiState.selectedMedia,
                onPickMedia = {
                    photoPickerLauncher.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo),
                    )
                },
                onUseSample = { viewModel.useSampleScene() },
                onOpenSettings = { viewModel.openSettingsSheet() },
            )
        },
    ) { innerPadding ->
        // Adaptive layout: Compact Portrait (<600dp) vs Tablet/Foldable Two-Pane Studio (>=600dp)
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(horizontal = 12.dp, vertical = 6.dp),
        ) {
            val isExpandedScreen = maxWidth >= 600.dp

            if (isExpandedScreen) {
                Row(
                    modifier = Modifier.fillMaxSize(),
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    StudioPreviewStage(
                        selectedMedia = uiState.selectedMedia,
                        profile = uiState.activeProfile,
                        showUiSimulation = uiState.showUiSimulation,
                        visualMode = uiState.visualMode,
                        showFeed45Guide = uiState.showFeed45Guide,
                        showGrid34Guide = uiState.showGrid34Guide,
                        showCenterAxis = uiState.showCenterAxis,
                        fillViewport = uiState.fillViewport,
                        onVideoProgressChanged = viewModel::updateVideoProgress,
                        onMediaLoadError = viewModel::onMediaLoadError,
                        modifier = Modifier
                            .weight(1.1f)
                            .fillMaxHeight(),
                    )

                    Column(
                        modifier = Modifier
                            .weight(0.9f)
                            .fillMaxHeight()
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.Center,
                    ) {
                        StudioControlPanel(
                            uiState = uiState,
                            adState = adState,
                            onPlatformSelected = viewModel::onPlatformSelected,
                            onToggleUiSimulation = viewModel::toggleUiSimulation,
                            onCycleVisualMode = viewModel::cycleVisualMode,
                            onToggleFeed45 = viewModel::toggleFeed45Guide,
                            onToggleGrid34 = viewModel::toggleGrid34Guide,
                            onToggleCenterAxis = viewModel::toggleCenterAxis,
                            onToggleFillViewport = viewModel::toggleFillViewport,
                            onRequestExport = viewModel::requestRewardedFeature,
                        )
                    }
                }
            } else {
                Column(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    StudioPreviewStage(
                        selectedMedia = uiState.selectedMedia,
                        profile = uiState.activeProfile,
                        showUiSimulation = uiState.showUiSimulation,
                        visualMode = uiState.visualMode,
                        showFeed45Guide = uiState.showFeed45Guide,
                        showGrid34Guide = uiState.showGrid34Guide,
                        showCenterAxis = uiState.showCenterAxis,
                        fillViewport = uiState.fillViewport,
                        onVideoProgressChanged = viewModel::updateVideoProgress,
                        onMediaLoadError = viewModel::onMediaLoadError,
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth(),
                    )

                    StudioControlPanel(
                        uiState = uiState,
                        adState = adState,
                        onPlatformSelected = viewModel::onPlatformSelected,
                        onToggleUiSimulation = viewModel::toggleUiSimulation,
                        onCycleVisualMode = viewModel::cycleVisualMode,
                        onToggleFeed45 = viewModel::toggleFeed45Guide,
                        onToggleGrid34 = viewModel::toggleGrid34Guide,
                        onToggleCenterAxis = viewModel::toggleCenterAxis,
                        onToggleFillViewport = viewModel::toggleFillViewport,
                        onRequestExport = viewModel::requestRewardedFeature,
                    )
                }
            }
        }
    }

    // Opt-in Rewarded Ad confirmation dialog
    uiState.pendingRewardRequest?.let { pendingRequest ->
        OptInRewardedDialog(
            request = pendingRequest,
            onConfirmWatchAd = {
                viewModel.dismissRewardDialog()
                adCoordinator.showRewardedAd(
                    activity = activity,
                    onRewardEarned = { viewModel.onRewardEarnedFor(pendingRequest) },
                    onNotReady = { viewModel.showSnackbar(R.string.ad_not_ready_message) },
                    onDismissedWithoutReward = { viewModel.showSnackbar(R.string.ad_reward_not_earned) },
                )
            },
            onDismiss = { viewModel.dismissRewardDialog() },
        )
    }

    // Post-export Share confirmation dialog (shown strictly after any eligible interstitial finishes)
    (uiState.exportState as? ExportUiState.Success)?.let { success ->
        ExportSuccessDialog(
            result = success.result,
            onShare = { launchShareIntent(success.result) },
            onDismiss = { viewModel.dismissExportSuccess() },
        )
    }

    // Privacy & Studio Info bottom sheet (UMP Privacy Options re-entry)
    if (uiState.showSettingsSheet) {
        PrivacySettingsBottomSheet(
            isPrivacyOptionsRequired = adState.isPrivacyOptionsRequired,
            onOpenPrivacyOptions = {
                if (adState.isPrivacyOptionsRequired) {
                    adCoordinator.showPrivacyOptionsForm(activity) { updated ->
                        if (updated) {
                            viewModel.showSnackbar(R.string.settings_privacy_updated)
                        }
                    }
                } else {
                    viewModel.showSnackbar(R.string.settings_privacy_unavailable)
                }
            },
            onDismiss = { viewModel.dismissSettingsSheet() },
        )
    }
}

@Composable
private fun StudioTopBar(
    selectedMedia: SelectedMedia,
    onPickMedia: () -> Unit,
    onUseSample: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(10.dp)
                    .background(SafeZoneMint, RoundedCornerShape(3.dp)),
            )
            Column {
                Text(
                    text = stringResource(R.string.app_name),
                    style = MaterialTheme.typography.titleMedium,
                )
                val badgeRes = when (selectedMedia) {
                    SelectedMedia.Sample -> R.string.badge_sample_scene
                    is SelectedMedia.Image -> R.string.badge_image_scene
                    is SelectedMedia.Video -> R.string.badge_video_scene
                }
                Text(
                    text = stringResource(badgeRes),
                    style = MaterialTheme.typography.labelSmall,
                    color = SafeZoneMint,
                )
            }
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            if (selectedMedia !is SelectedMedia.Sample) {
                TextButton(
                    onClick = onUseSample,
                    modifier = Modifier.testTag("use_sample_button"),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.AutoAwesome,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(text = stringResource(R.string.action_use_sample))
                }
            }

            Button(
                onClick = onPickMedia,
                colors = ButtonDefaults.buttonColors(
                    containerColor = StudioSurfaceElevated,
                    contentColor = MaterialTheme.colorScheme.onSurface,
                ),
                border = BorderStroke(1.dp, StudioBorder),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.testTag("pick_media_button"),
            ) {
                Icon(
                    imageVector = Icons.Rounded.PhotoLibrary,
                    contentDescription = stringResource(R.string.cd_pick_media),
                    tint = SafeZoneMint,
                    modifier = Modifier.size(18.dp),
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = stringResource(R.string.action_pick_media),
                    style = MaterialTheme.typography.labelLarge,
                )
            }

            IconButton(
                onClick = onOpenSettings,
                modifier = Modifier.testTag("privacy_settings_button"),
            ) {
                Icon(
                    imageVector = Icons.Rounded.Settings,
                    contentDescription = stringResource(R.string.cd_privacy_settings),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}
