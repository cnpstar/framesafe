package com.example.ads

import android.app.Activity
import android.os.SystemClock
import android.util.Log
import com.example.BuildConfig
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.util.concurrent.atomic.AtomicBoolean

data class AdConsentState(
    val canRequestAds: Boolean = false,
    val isPrivacyOptionsRequired: Boolean = false,
    val isRewardedReady: Boolean = false,
    val isInterstitialReady: Boolean = false,
)

/**
 * Policy-compliant Google UMP + Google Mobile Ads coordinator.
 *
 * Key compliance guarantees:
 * 1. MobileAds.initialize() and all ad requests are strictly gated behind UMP consentInfo.canRequestAds().
 * 2. Rewarded ads never grant free rewards if unavailable, failed, or dismissed before reward earned.
 * 3. Interstitial ads are never shown on app launch or exit; shown only immediately after PNG save,
 *    max 1 per session and respecting a minimum 2-minute cooldown, before the Share UI appears.
 * 4. Zero silent ad probes: interstitial is never reloaded after the session cap (1) is reached.
 */
class AdMobCoordinator {

    private val isMobileAdsInitialized = AtomicBoolean(false)
    private var consentInformation: ConsentInformation? = null

    private var rewardedAd: RewardedAd? = null
    private var isLoadingRewarded = false

    private var interstitialAd: InterstitialAd? = null
    private var isLoadingInterstitial = false

    private var sessionInterstitialShownCount = 0
    private var lastInterstitialShownElapsedMs = -INTERSTITIAL_COOLDOWN_MS

    private val _state = MutableStateFlow(AdConsentState())
    val state: StateFlow<AdConsentState> = _state.asStateFlow()

    fun initializeConsentAndAds(activity: Activity) {
        val consentInfo = UserMessagingPlatform.getConsentInformation(activity)
        consentInformation = consentInfo

        val params = ConsentRequestParameters.Builder()
            .setTagForUnderAgeOfConsent(false)
            .build()

        consentInfo.requestConsentInfoUpdate(
            activity,
            params,
            {
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { formError ->
                    if (formError != null) {
                        Log.w(TAG, "UMP consent form warning: ${formError.message}")
                    }
                    syncConsentStateAndStartAds(activity, consentInfo)
                }
            },
            { requestError ->
                Log.w(TAG, "UMP consent info update failed: ${requestError.message}")
                // Strictly respect consentInfo.canRequestAds() — never bypass UMP in release.
                syncConsentStateAndStartAds(activity, consentInfo)
            },
        )

        // If valid consent already exists from a previous launch, start ads immediately.
        if (consentInfo.canRequestAds()) {
            syncConsentStateAndStartAds(activity, consentInfo)
        }
    }

    fun showPrivacyOptionsForm(
        activity: Activity,
        onFinished: (Boolean) -> Unit,
    ) {
        val consentInfo = consentInformation ?: UserMessagingPlatform.getConsentInformation(activity)
        consentInformation = consentInfo

        if (consentInfo.privacyOptionsRequirementStatus != ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED) {
            onFinished(false)
            return
        }

        UserMessagingPlatform.showPrivacyOptionsForm(activity) { formError ->
            if (formError != null) {
                Log.w(TAG, "UMP privacy options form error: ${formError.message}")
            }
            syncConsentStateAndStartAds(activity, consentInfo)
            onFinished(formError == null)
        }
    }

    private fun syncConsentStateAndStartAds(
        activity: Activity,
        consentInfo: ConsentInformation,
    ) {
        val canRequest = consentInfo.canRequestAds()
        val privacyRequired =
            consentInfo.privacyOptionsRequirementStatus ==
                ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED

        _state.update {
            it.copy(
                canRequestAds = canRequest,
                isPrivacyOptionsRequired = privacyRequired,
            )
        }

        if (!canRequest) {
            return
        }

        if (isMobileAdsInitialized.compareAndSet(false, true)) {
            MobileAds.initialize(activity.applicationContext) {
                loadRewardedAd(activity)
                loadInterstitialAdIfEligible(activity)
            }
        } else {
            loadRewardedAd(activity)
            loadInterstitialAdIfEligible(activity)
        }
    }

    private fun loadRewardedAd(activity: Activity) {
        val consentInfo = consentInformation
        if (consentInfo == null || !consentInfo.canRequestAds()) return
        if (rewardedAd != null || isLoadingRewarded) return

        isLoadingRewarded = true
        val adRequest = AdRequest.Builder().build()
        RewardedAd.load(
            activity.applicationContext,
            BuildConfig.ADMOB_REWARDED_UNIT_ID,
            adRequest,
            object : RewardedAdLoadCallback() {
                override fun onAdLoaded(ad: RewardedAd) {
                    isLoadingRewarded = false
                    rewardedAd = ad
                    _state.update { it.copy(isRewardedReady = true) }
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    isLoadingRewarded = false
                    rewardedAd = null
                    _state.update { it.copy(isRewardedReady = false) }
                    Log.w(TAG, "Rewarded ad failed to load: ${error.message}")
                }
            },
        )
    }

    private fun loadInterstitialAdIfEligible(activity: Activity) {
        val consentInfo = consentInformation
        if (consentInfo == null || !consentInfo.canRequestAds()) return
        // Zero silent probes: do not request an interstitial if the session cap has already been reached.
        if (sessionInterstitialShownCount >= MAX_INTERSTITIALS_PER_SESSION) return
        if (interstitialAd != null || isLoadingInterstitial) return

        isLoadingInterstitial = true
        val adRequest = AdRequest.Builder().build()
        InterstitialAd.load(
            activity.applicationContext,
            BuildConfig.ADMOB_INTERSTITIAL_UNIT_ID,
            adRequest,
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    isLoadingInterstitial = false
                    interstitialAd = ad
                    _state.update { it.copy(isInterstitialReady = true) }
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    isLoadingInterstitial = false
                    interstitialAd = null
                    _state.update { it.copy(isInterstitialReady = false) }
                    Log.w(TAG, "Interstitial ad failed to load: ${error.message}")
                }
            },
        )
    }

    /**
     * Opt-in rewarded gate. Strictly refuses to grant any free reward if the ad is not ready,
     * fails to show, or is closed before earning the reward.
     */
    fun showRewardedAd(
        activity: Activity,
        onRewardEarned: () -> Unit,
        onNotReady: () -> Unit,
        onDismissedWithoutReward: () -> Unit,
    ) {
        val consentInfo = consentInformation
        if (consentInfo == null || !consentInfo.canRequestAds()) {
            onNotReady()
            return
        }

        val currentAd = rewardedAd
        if (currentAd == null) {
            onNotReady()
            // Request a fresh rewarded ad for the user's retry attempt.
            loadRewardedAd(activity)
            return
        }

        var rewardEarned = false
        rewardedAd = null
        _state.update { it.copy(isRewardedReady = false) }

        currentAd.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                loadRewardedAd(activity)
                if (rewardEarned) {
                    onRewardEarned()
                } else {
                    onDismissedWithoutReward()
                }
            }

            override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                Log.w(TAG, "Rewarded ad failed to show: ${adError.message}")
                loadRewardedAd(activity)
                onNotReady()
            }
        }

        currentAd.show(activity) {
            rewardEarned = true
        }
    }

    /**
     * Post-PNG-save interstitial trigger. Called immediately after MediaStore save completes
     * and BEFORE the Share confirmation UI is shown, preventing any tap collision.
     * Enforces: preloaded only, max 1 per session, min 2-minute cooldown.
     */
    fun maybeShowPostSaveInterstitial(
        activity: Activity,
        onFinished: () -> Unit,
    ) {
        val consentInfo = consentInformation
        val nowElapsed = SystemClock.elapsedRealtime()
        val cooldownSatisfied = (nowElapsed - lastInterstitialShownElapsedMs) >= INTERSTITIAL_COOLDOWN_MS
        val underSessionCap = sessionInterstitialShownCount < MAX_INTERSTITIALS_PER_SESSION
        val readyAd = interstitialAd

        if (consentInfo == null || !consentInfo.canRequestAds() || !underSessionCap || !cooldownSatisfied || readyAd == null) {
            onFinished()
            return
        }

        interstitialAd = null
        _state.update { it.copy(isInterstitialReady = false) }
        sessionInterstitialShownCount += 1
        lastInterstitialShownElapsedMs = nowElapsed

        readyAd.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                onFinished()
            }

            override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                Log.w(TAG, "Interstitial failed to show: ${adError.message}")
                onFinished()
            }
        }

        readyAd.show(activity)
    }

    companion object {
        private const val TAG = "FrameSafeAds"
        private const val MAX_INTERSTITIALS_PER_SESSION = 1
        private const val INTERSTITIAL_COOLDOWN_MS = 120_000L
    }
}
