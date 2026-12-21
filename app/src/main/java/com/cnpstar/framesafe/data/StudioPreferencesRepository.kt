package com.cnpstar.framesafe.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.cnpstar.framesafe.model.OverlayVisualMode
import com.cnpstar.framesafe.model.PlatformMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map

private val Context.studioDataStore: DataStore<Preferences> by preferencesDataStore(name = "framesafe_studio_prefs")

data class StudioPreferences(
    val lastFreePlatform: PlatformMode = PlatformMode.TIKTOK_ORGANIC,
    val showUiSimulation: Boolean = true,
    val visualMode: OverlayVisualMode = OverlayVisualMode.STANDARD,
    val showFeed45Guide: Boolean = false,
    val showGrid34Guide: Boolean = false,
    val showCenterAxis: Boolean = false,
    val fillViewport: Boolean = true,
    val hasSeenFirstRunTip: Boolean = false,
)

class StudioPreferencesRepository(private val context: Context) {

    private object Keys {
        val PLATFORM = stringPreferencesKey("last_free_platform")
        val UI_SIMULATION = booleanPreferencesKey("show_ui_simulation")
        val VISUAL_MODE = stringPreferencesKey("visual_mode")
        val FEED_4_5 = booleanPreferencesKey("show_feed_4_5")
        val GRID_3_4 = booleanPreferencesKey("show_grid_3_4")
        val CENTER_AXIS = booleanPreferencesKey("show_center_axis")
        val FILL_VIEWPORT = booleanPreferencesKey("fill_viewport")
        val SEEN_FIRST_RUN_TIP = booleanPreferencesKey("seen_first_run_tip")
    }

    val preferencesFlow: Flow<StudioPreferences> = context.studioDataStore.data
        .catch { emit(emptyPreferences()) }
        .map { prefs ->
            val savedPlatform = prefs[Keys.PLATFORM]
                ?.let { name -> PlatformMode.entries.firstOrNull { it.name == name && !it.requiresRewardedUnlock } }
                ?: PlatformMode.TIKTOK_ORGANIC

            val savedVisualMode = prefs[Keys.VISUAL_MODE]
                ?.let { name -> OverlayVisualMode.entries.firstOrNull { it.name == name } }
                ?: OverlayVisualMode.STANDARD

            StudioPreferences(
                lastFreePlatform = savedPlatform,
                showUiSimulation = prefs[Keys.UI_SIMULATION] ?: true,
                visualMode = savedVisualMode,
                showFeed45Guide = prefs[Keys.FEED_4_5] ?: false,
                showGrid34Guide = prefs[Keys.GRID_3_4] ?: false,
                showCenterAxis = prefs[Keys.CENTER_AXIS] ?: false,
                fillViewport = prefs[Keys.FILL_VIEWPORT] ?: true,
                hasSeenFirstRunTip = prefs[Keys.SEEN_FIRST_RUN_TIP] ?: false,
            )
        }

    suspend fun savePlatform(mode: PlatformMode) {
        if (mode.requiresRewardedUnlock) return
        context.studioDataStore.edit { it[Keys.PLATFORM] = mode.name }
    }

    suspend fun saveShowUiSimulation(enabled: Boolean) {
        context.studioDataStore.edit { it[Keys.UI_SIMULATION] = enabled }
    }

    suspend fun saveVisualMode(mode: OverlayVisualMode) {
        context.studioDataStore.edit { it[Keys.VISUAL_MODE] = mode.name }
    }

    suspend fun saveFeed45Guide(enabled: Boolean) {
        context.studioDataStore.edit { it[Keys.FEED_4_5] = enabled }
    }

    suspend fun saveGrid34Guide(enabled: Boolean) {
        context.studioDataStore.edit { it[Keys.GRID_3_4] = enabled }
    }

    suspend fun saveCenterAxis(enabled: Boolean) {
        context.studioDataStore.edit { it[Keys.CENTER_AXIS] = enabled }
    }

    suspend fun saveFillViewport(enabled: Boolean) {
        context.studioDataStore.edit { it[Keys.FILL_VIEWPORT] = enabled }
    }

    suspend fun markFirstRunTipSeen() {
        context.studioDataStore.edit { it[Keys.SEEN_FIRST_RUN_TIP] = true }
    }
}
