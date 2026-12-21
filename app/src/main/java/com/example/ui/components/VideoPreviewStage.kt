package com.example.ui.components

import android.net.Uri
import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.example.R
import com.example.model.OverlayVisualMode
import com.example.model.SafeZoneProfile
import com.example.model.SafeZoneProfiles
import com.example.ui.theme.CropAmber
import com.example.ui.theme.ObsidianBackground
import com.example.ui.theme.SafeZoneMint
import com.example.ui.theme.StudioBorder
import com.example.ui.theme.StudioSurfaceContainer
import com.example.viewmodel.SelectedMedia
import kotlinx.coroutines.delay
import java.util.Locale

private const val HOOK_MARKER_MS = 3_000L

@OptIn(UnstableApi::class)
@Composable
fun StudioPreviewStage(
    selectedMedia: SelectedMedia,
    profile: SafeZoneProfile,
    showUiSimulation: Boolean,
    visualMode: OverlayVisualMode,
    showFeed45Guide: Boolean,
    showGrid34Guide: Boolean,
    showCenterAxis: Boolean,
    fillViewport: Boolean,
    onVideoProgressChanged: (positionMs: Long, durationMs: Long) -> Unit,
    onMediaLoadError: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val videoUri = (selectedMedia as? SelectedMedia.Video)?.uri

    var isPlaying by remember(videoUri) { mutableStateOf(true) }
    var isMuted by remember(videoUri) { mutableStateOf(true) }
    var positionMs by remember(videoUri) { mutableLongStateOf(0L) }
    var durationMs by remember(videoUri) { mutableLongStateOf(0L) }
    var isScrubbing by remember(videoUri) { mutableStateOf(false) }
    var scrubFraction by remember(videoUri) { mutableFloatStateOf(0f) }

    // Create & release ExoPlayer cleanly only while a video is loaded
    val exoPlayer = remember(videoUri) {
        if (videoUri != null) {
            ExoPlayer.Builder(context).build().apply {
                repeatMode = Player.REPEAT_MODE_ALL
                volume = 0f
                playWhenReady = true
                setMediaItem(MediaItem.fromUri(videoUri))
                prepare()
            }
        } else {
            null
        }
    }

    DisposableEffect(exoPlayer) {
        if (exoPlayer == null) {
            return@DisposableEffect onDispose {}
        }

        val listener = object : Player.Listener {
            override fun onIsPlayingChanged(playing: Boolean) {
                isPlaying = playing
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                val dur = exoPlayer.duration.coerceAtLeast(0L)
                if (dur > 0L) {
                    durationMs = dur
                }
            }

            override fun onPlayerError(error: PlaybackException) {
                onMediaLoadError(R.string.error_video_playback)
            }
        }
        exoPlayer.addListener(listener)

        onDispose {
            exoPlayer.removeListener(listener)
            exoPlayer.release()
        }
    }

    LifecycleResumeEffect(exoPlayer) {
        if (exoPlayer != null && isPlaying) {
            exoPlayer.play()
        }
        onPauseOrDispose {
            exoPlayer?.pause()
        }
    }

    LaunchedEffect(exoPlayer, isScrubbing) {
        if (exoPlayer == null) return@LaunchedEffect
        while (true) {
            val dur = exoPlayer.duration.coerceAtLeast(0L)
            val pos = exoPlayer.currentPosition.coerceAtLeast(0L)
            if (!isScrubbing) {
                durationMs = dur
                positionMs = pos
                onVideoProgressChanged(pos, dur)
            }
            delay(100L)
        }
    }

    Column(
        modifier = modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        // 9:16 Viewport sized dynamically to fit available space without ever clipping
        BoxWithConstraints(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentAlignment = Alignment.Center,
        ) {
            val maxW = maxWidth
            val maxH = maxHeight
            val aspect = SafeZoneProfiles.ASPECT_RATIO_9_16
            val stageModifier = if (maxW / maxH > aspect) {
                Modifier
                    .fillMaxHeight()
                    .aspectRatio(aspect)
            } else {
                Modifier
                    .fillMaxWidth()
                    .aspectRatio(aspect)
            }

            Box(
                modifier = stageModifier
                    .clip(RoundedCornerShape(16.dp))
                    .background(ObsidianBackground)
                    .border(1.dp, StudioBorder, RoundedCornerShape(16.dp))
                    .testTag("preview_stage_9_16"),
            ) {
                val contentScale = if (fillViewport) ContentScale.Crop else ContentScale.Fit

                when (selectedMedia) {
                    SelectedMedia.Sample -> {
                        Image(
                            painter = painterResource(id = R.drawable.img_sample_creator_9x16_1797794478880),
                            contentDescription = stringResource(R.string.cd_sample_preview),
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }

                    is SelectedMedia.Image -> {
                        AsyncImage(
                            model = ImageRequest.Builder(context)
                                .data(selectedMedia.uri)
                                .crossfade(true)
                                .build(),
                            contentDescription = stringResource(R.string.cd_selected_image),
                            contentScale = contentScale,
                            onError = { onMediaLoadError(R.string.error_media_load) },
                            modifier = Modifier.fillMaxSize(),
                        )
                    }

                    is SelectedMedia.Video -> {
                        if (exoPlayer != null) {
                            AndroidView(
                                factory = { ctx ->
                                    PlayerView(ctx).apply {
                                        useController = false
                                        layoutParams = ViewGroup.LayoutParams(
                                            ViewGroup.LayoutParams.MATCH_PARENT,
                                            ViewGroup.LayoutParams.MATCH_PARENT,
                                        )
                                        setShutterBackgroundColor(android.graphics.Color.TRANSPARENT)
                                    }
                                },
                                update = { view ->
                                    view.player = exoPlayer
                                    view.resizeMode = if (fillViewport) {
                                        AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                                    } else {
                                        AspectRatioFrameLayout.RESIZE_MODE_FIT
                                    }
                                },
                                modifier = Modifier.fillMaxSize(),
                            )
                        }
                    }
                }

                // Live Safe Zone Canvas Overlay
                SafeZoneCanvasOverlay(
                    profile = profile,
                    showUiSimulation = showUiSimulation,
                    visualMode = visualMode,
                    showFeed45Guide = showFeed45Guide,
                    showGrid34Guide = showGrid34Guide,
                    showCenterAxis = showCenterAxis,
                    modifier = Modifier.fillMaxSize(),
                )
            }
        }

        // Video transport bar with 3-second Hook marker + Jump to 00:00 (shown when video is loaded)
        if (exoPlayer != null && videoUri != null) {
            Spacer(modifier = Modifier.height(8.dp))
            VideoTransportBar(
                isPlaying = isPlaying,
                isMuted = isMuted,
                positionMs = if (isScrubbing && durationMs > 0L) (scrubFraction * durationMs).toLong() else positionMs,
                durationMs = durationMs,
                onJumpToStart = {
                    exoPlayer.seekTo(0L)
                    positionMs = 0L
                    onVideoProgressChanged(0L, durationMs)
                },
                onTogglePlayPause = {
                    if (exoPlayer.isPlaying) {
                        exoPlayer.pause()
                    } else {
                        exoPlayer.play()
                    }
                },
                onToggleMute = {
                    val nextMuted = !isMuted
                    isMuted = nextMuted
                    exoPlayer.volume = if (nextMuted) 0f else 1f
                },
                onScrubChange = { fraction ->
                    isScrubbing = true
                    scrubFraction = fraction
                },
                onScrubFinished = {
                    val targetMs = (scrubFraction * durationMs).toLong().coerceIn(0L, durationMs.coerceAtLeast(0L))
                    exoPlayer.seekTo(targetMs)
                    positionMs = targetMs
                    isScrubbing = false
                    onVideoProgressChanged(targetMs, durationMs)
                },
            )
        }
    }
}

@Composable
private fun VideoTransportBar(
    isPlaying: Boolean,
    isMuted: Boolean,
    positionMs: Long,
    durationMs: Long,
    onJumpToStart: () -> Unit,
    onTogglePlayPause: () -> Unit,
    onToggleMute: () -> Unit,
    onScrubChange: (Float) -> Unit,
    onScrubFinished: () -> Unit,
) {
    val safeDuration = durationMs.coerceAtLeast(1L)
    val currentFraction = (positionMs.toFloat() / safeDuration.toFloat()).coerceIn(0f, 1f)
    val showHookMarker = durationMs >= HOOK_MARKER_MS
    val hookFraction = (HOOK_MARKER_MS.toFloat() / safeDuration.toFloat()).coerceIn(0f, 1f)

    Surface(
        color = StudioSurfaceContainer,
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, StudioBorder, RoundedCornerShape(14.dp)),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 4.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                IconButton(
                    onClick = onJumpToStart,
                    modifier = Modifier.testTag("video_jump_start_button"),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.SkipPrevious,
                        contentDescription = stringResource(R.string.cd_jump_start),
                        tint = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.size(22.dp),
                    )
                }

                IconButton(
                    onClick = onTogglePlayPause,
                    modifier = Modifier.testTag("video_play_pause_button"),
                ) {
                    Icon(
                        imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = stringResource(
                            if (isPlaying) R.string.cd_pause_video else R.string.cd_play_video,
                        ),
                        tint = SafeZoneMint,
                        modifier = Modifier.size(24.dp),
                    )
                }

                // Scrubber + critical 3s Hook indicator
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .padding(horizontal = 4.dp),
                    contentAlignment = Alignment.CenterStart,
                ) {
                    if (showHookMarker) {
                        Canvas(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(32.dp)
                                .padding(horizontal = 10.dp),
                        ) {
                            val markerX = size.width * hookFraction
                            drawLine(
                                color = CropAmber,
                                start = Offset(markerX, 2.dp.toPx()),
                                end = Offset(markerX, size.height - 2.dp.toPx()),
                                strokeWidth = 2.dp.toPx(),
                            )
                        }
                    }

                    Slider(
                        value = currentFraction,
                        onValueChange = onScrubChange,
                        onValueChangeFinished = onScrubFinished,
                        colors = SliderDefaults.colors(
                            thumbColor = SafeZoneMint,
                            activeTrackColor = SafeZoneMint,
                            inactiveTrackColor = StudioBorder,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("video_scrubber_slider"),
                    )
                }

                IconButton(
                    onClick = onToggleMute,
                    modifier = Modifier.testTag("video_mute_button"),
                ) {
                    Icon(
                        imageVector = if (isMuted) {
                            Icons.AutoMirrored.Rounded.VolumeOff
                        } else {
                            Icons.AutoMirrored.Rounded.VolumeUp
                        },
                        contentDescription = stringResource(
                            if (isMuted) R.string.cd_unmute_video else R.string.cd_mute_video,
                        ),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "${formatTimecode(positionMs)} / ${formatTimecode(durationMs)}",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (showHookMarker) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .background(CropAmber, RoundedCornerShape(3.dp)),
                        )
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(
                            text = stringResource(R.string.label_hook_3s),
                            style = MaterialTheme.typography.labelSmall,
                            color = CropAmber,
                        )
                    }
                }
            }
        }
    }
}

private fun formatTimecode(ms: Long): String {
    val totalSeconds = (ms / 1000L).coerceAtLeast(0L)
    val minutes = totalSeconds / 60L
    val seconds = totalSeconds % 60L
    return String.format(Locale.US, "%02d:%02d", minutes, seconds)
}
