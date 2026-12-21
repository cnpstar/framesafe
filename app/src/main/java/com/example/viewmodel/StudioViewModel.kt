package com.example.viewmodel

import android.app.Application
import android.net.Uri
import androidx.annotation.StringRes
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.R
import com.example.data.StudioPreferencesRepository
import com.example.export.ExportOverlayConfig
import com.example.export.ExportResult
import com.example.export.ExportSource
import com.example.export.FrameCaptureException
import com.example.export.PngExportRepository
import com.example.model.OverlayVisualMode
import com.example.model.PlatformMode
import com.example.model.SafeZoneProfile
import com.example.model.SafeZoneProfiles
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

sealed interface SelectedMedia {
    data object Sample : SelectedMedia
    data class Image(val uri: Uri) : SelectedMedia
    data class Video(val uri: Uri) : SelectedMedia
}

enum class RewardedFeatureRequest {
    UNLOCK_COMMON_SAFE_BOX,
    EXPORT_TRANSPARENT_TEMPLATE,
    EXPORT_MARKED_FRAME,
}

sealed interface ExportUiState {
    data object Idle : ExportUiState
    data object Exporting : ExportUiState
    data class ReadyToAnnounce(val result: ExportResult) : ExportUiState
    data class Success(val result: ExportResult) : ExportUiState
}

data class StudioUiState(
    val selectedMedia: SelectedMedia = SelectedMedia.Sample,
    val activePlatform: PlatformMode = PlatformMode.TIKTOK_ORGANIC,
    val isCommonBoxUnlockedInSession: Boolean = false,
    val showUiSimulation: Boolean = true,
    val visualMode: OverlayVisualMode = OverlayVisualMode.STANDARD,
    val showFeed45Guide: Boolean = false,
    val showGrid34Guide: Boolean = false,
    val showCenterAxis: Boolean = false,
    val fillViewport: Boolean = true,
    val currentVideoPositionMs: Long = 0L,
    val currentVideoDurationMs: Long = 0L,
    val exportState: ExportUiState = ExportUiState.Idle,
    val pendingRewardRequest: RewardedFeatureRequest? = null,
    val showSettingsSheet: Boolean = false,
    @StringRes val snackbarMessageRes: Int? = null,
    val snackbarNonce: Long = 0L,
) {
    val activeProfile: SafeZoneProfile
        get() = SafeZoneProfiles.forMode(activePlatform)
}

class StudioViewModel(application: Application) : AndroidViewModel(application) {

    private val preferencesRepository = StudioPreferencesRepository(application)
    private val exportRepository = PngExportRepository(application)

    private val _uiState = MutableStateFlow(StudioUiState())
    val uiState: StateFlow<StudioUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            val saved = preferencesRepository.preferencesFlow.first()
            _uiState.update {
                it.copy(
                    activePlatform = saved.lastFreePlatform,
                    showUiSimulation = saved.showUiSimulation,
                    visualMode = saved.visualMode,
                    showFeed45Guide = saved.showFeed45Guide,
                    showGrid34Guide = saved.showGrid34Guide,
                    showCenterAxis = saved.showCenterAxis,
                    fillViewport = saved.fillViewport,
                )
            }
        }
    }

    fun onMediaPicked(uri: Uri?) {
        if (uri == null) return
        val mimeType = runCatching {
            getApplication<Application>().contentResolver.getType(uri)
        }.getOrNull()

        when {
            mimeType == null -> {
                showSnackbar(R.string.error_media_load)
            }

            mimeType.startsWith("video/") -> {
                _uiState.update {
                    it.copy(
                        selectedMedia = SelectedMedia.Video(uri),
                        currentVideoPositionMs = 0L,
                        currentVideoDurationMs = 0L,
                    )
                }
            }

            mimeType.startsWith("image/") -> {
                _uiState.update {
                    it.copy(
                        selectedMedia = SelectedMedia.Image(uri),
                        currentVideoPositionMs = 0L,
                        currentVideoDurationMs = 0L,
                    )
                }
            }

            else -> {
                showSnackbar(R.string.error_media_load)
            }
        }
    }

    fun onMediaLoadError(@StringRes errorRes: Int) {
        // Resilient error handling: keep current guide stage active and revert broken media safely to Sample.
        _uiState.update {
            it.copy(
                selectedMedia = SelectedMedia.Sample,
                currentVideoPositionMs = 0L,
                currentVideoDurationMs = 0L,
                snackbarMessageRes = errorRes,
                snackbarNonce = it.snackbarNonce + 1L,
            )
        }
    }

    fun useSampleScene() {
        _uiState.update {
            it.copy(
                selectedMedia = SelectedMedia.Sample,
                currentVideoPositionMs = 0L,
                currentVideoDurationMs = 0L,
            )
        }
    }

    fun updateVideoProgress(positionMs: Long, durationMs: Long) {
        _uiState.update {
            it.copy(
                currentVideoPositionMs = positionMs.coerceAtLeast(0L),
                currentVideoDurationMs = durationMs.coerceAtLeast(0L),
            )
        }
    }

    fun onPlatformSelected(mode: PlatformMode) {
        val current = _uiState.value
        if (mode.requiresRewardedUnlock && !current.isCommonBoxUnlockedInSession) {
            _uiState.update { it.copy(pendingRewardRequest = RewardedFeatureRequest.UNLOCK_COMMON_SAFE_BOX) }
            return
        }
        _uiState.update { it.copy(activePlatform = mode) }
        viewModelScope.launch { preferencesRepository.savePlatform(mode) }
    }

    fun toggleUiSimulation() {
        val next = !_uiState.value.showUiSimulation
        _uiState.update { it.copy(showUiSimulation = next) }
        viewModelScope.launch { preferencesRepository.saveShowUiSimulation(next) }
    }

    fun cycleVisualMode() {
        val next = _uiState.value.visualMode.next()
        _uiState.update { it.copy(visualMode = next) }
        viewModelScope.launch { preferencesRepository.saveVisualMode(next) }
    }

    fun toggleFeed45Guide() {
        val next = !_uiState.value.showFeed45Guide
        _uiState.update { it.copy(showFeed45Guide = next) }
        viewModelScope.launch { preferencesRepository.saveFeed45Guide(next) }
    }

    fun toggleGrid34Guide() {
        val next = !_uiState.value.showGrid34Guide
        _uiState.update { it.copy(showGrid34Guide = next) }
        viewModelScope.launch { preferencesRepository.saveGrid34Guide(next) }
    }

    fun toggleCenterAxis() {
        val next = !_uiState.value.showCenterAxis
        _uiState.update { it.copy(showCenterAxis = next) }
        viewModelScope.launch { preferencesRepository.saveCenterAxis(next) }
    }

    fun toggleFillViewport() {
        val next = !_uiState.value.fillViewport
        _uiState.update { it.copy(fillViewport = next) }
        viewModelScope.launch { preferencesRepository.saveFillViewport(next) }
    }

    fun requestRewardedFeature(request: RewardedFeatureRequest) {
        if (_uiState.value.exportState is ExportUiState.Exporting) return
        _uiState.update { it.copy(pendingRewardRequest = request) }
    }

    fun dismissRewardDialog() {
        _uiState.update { it.copy(pendingRewardRequest = null) }
    }

    fun onRewardEarnedFor(request: RewardedFeatureRequest) {
        _uiState.update { it.copy(pendingRewardRequest = null) }
        when (request) {
            RewardedFeatureRequest.UNLOCK_COMMON_SAFE_BOX -> {
                _uiState.update {
                    it.copy(
                        isCommonBoxUnlockedInSession = true,
                        activePlatform = PlatformMode.COMMON_ALL,
                        snackbarMessageRes = R.string.common_box_unlocked_toast,
                        snackbarNonce = it.snackbarNonce + 1L,
                    )
                }
            }

            RewardedFeatureRequest.EXPORT_TRANSPARENT_TEMPLATE -> {
                executeExport(isTransparentTemplate = true)
            }

            RewardedFeatureRequest.EXPORT_MARKED_FRAME -> {
                executeExport(isTransparentTemplate = false)
            }
        }
    }

    private fun executeExport(isTransparentTemplate: Boolean) {
        val snapshot = _uiState.value
        val source = if (isTransparentTemplate) {
            ExportSource.TransparentOnly
        } else {
            when (val media = snapshot.selectedMedia) {
                SelectedMedia.Sample -> ExportSource.SampleDrawable
                is SelectedMedia.Image -> ExportSource.Photo(media.uri, snapshot.fillViewport)
                is SelectedMedia.Video -> ExportSource.VideoFrame(
                    uri = media.uri,
                    positionMs = snapshot.currentVideoPositionMs,
                    fillViewport = snapshot.fillViewport,
                )
            }
        }

        val config = ExportOverlayConfig(
            profile = snapshot.activeProfile,
            showUiSimulation = snapshot.showUiSimulation,
            visualMode = snapshot.visualMode,
            showFeed45Guide = snapshot.showFeed45Guide,
            showGrid34Guide = snapshot.showGrid34Guide,
            showCenterAxis = snapshot.showCenterAxis,
        )

        _uiState.update { it.copy(exportState = ExportUiState.Exporting) }

        viewModelScope.launch {
            runCatching {
                exportRepository.exportPng(source, config)
            }.onSuccess { result ->
                // Transition to ReadyToAnnounce first so MainActivity can show any eligible
                // preloaded Interstitial BEFORE presenting the Share confirmation banner.
                _uiState.update { it.copy(exportState = ExportUiState.ReadyToAnnounce(result)) }
            }.onFailure { throwable ->
                val messageRes = if (throwable is FrameCaptureException) {
                    R.string.error_frame_capture
                } else {
                    R.string.error_export_failed
                }
                _uiState.update {
                    it.copy(
                        exportState = ExportUiState.Idle,
                        snackbarMessageRes = messageRes,
                        snackbarNonce = it.snackbarNonce + 1L,
                    )
                }
            }
        }
    }

    fun onPostSaveInterstitialFinished(result: ExportResult) {
        _uiState.update { it.copy(exportState = ExportUiState.Success(result)) }
    }

    fun dismissExportSuccess() {
        _uiState.update { it.copy(exportState = ExportUiState.Idle) }
    }

    fun openSettingsSheet() {
        _uiState.update { it.copy(showSettingsSheet = true) }
    }

    fun dismissSettingsSheet() {
        _uiState.update { it.copy(showSettingsSheet = false) }
    }

    fun showSnackbar(@StringRes messageRes: Int) {
        _uiState.update {
            it.copy(
                snackbarMessageRes = messageRes,
                snackbarNonce = it.snackbarNonce + 1L,
            )
        }
    }

    fun clearSnackbar() {
        _uiState.update { it.copy(snackbarMessageRes = null) }
    }
}
