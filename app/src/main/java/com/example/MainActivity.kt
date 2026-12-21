package com.example

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import com.example.ads.AdMobCoordinator
import com.example.ui.FrameSafeScreen
import com.example.ui.theme.FrameSafeTheme
import com.example.viewmodel.StudioViewModel

class MainActivity : ComponentActivity() {

    private val studioViewModel: StudioViewModel by viewModels()
    private val adMobCoordinator = AdMobCoordinator()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)

        // Start Google UMP consent check; MobileAds.initialize is strictly gated behind canRequestAds().
        adMobCoordinator.initializeConsentAndAds(this)

        setContent {
            FrameSafeTheme {
                FrameSafeScreen(
                    activity = this,
                    viewModel = studioViewModel,
                    adCoordinator = adMobCoordinator,
                )
            }
        }
    }
}
