# FrameSafe 4.0 — Web & PWA Studio

**Stop losing views because platform buttons cover your hooks, prices, or captions.**

This repository hosts the **Web / installable PWA edition** of **FrameSafe 4.0** (React + TypeScript + Vite) and the canonical living safe-zone registry JSON feed (`public/profiles/safe-zone-registry.json`, `v2026.12.2`).

---

## Two-Repository Architecture

| Edition | Repository | Purpose |
| :--- | :--- | :--- |
| **Web / PWA Studio** *(this repo)* | `cnpstar/framesafe` | Full 12-platform studio, SRT/VTT Subtitle Lab, temporal & audio hook scan, 4K/NLE/video export, batch QA, offline PWA, and canonical registry feed. |
| **Native Android App** | [`cnpstar/framesafe-android`](https://github.com/cnpstar/framesafe-android) | Pure Kotlin + Jetpack Compose + Gradle companion app with automated unit tests and rolling debug APK releases ([latest APK](https://github.com/cnpstar/framesafe-android/releases/tag/android-latest)). |

Keeping the Web and Android codebases in separate repositories lets Google AI Studio deploy the Web site cleanly while the native Android app builds independently as an APK or Google Play project.

```mermaid
flowchart LR
  subgraph Web["cnpstar/framesafe (Web / PWA Studio)"]
    Feed["public/profiles/safe-zone-registry.json"]
    Studio["React + Vite + Tailwind Studio (12 Platforms)"]
    PWA["Offline PWA (manifest.webmanifest + sw.js)"]
    Feed --> Studio
    Studio --> PWA
  end

  subgraph Android["cnpstar/framesafe-android (Native Android)"]
    Sync["RemoteProfileSyncRepository"]
    App["Kotlin + Jetpack Compose App"]
    APK["CI Build -> android-latest APK Release"]
    Sync --> App
    App --> APK
  end

  Feed -->|"raw.githubusercontent.com live feed"| Sync
```

---

## Key Features in FrameSafe 4.0 (Web / PWA)

- **12 Calibrated Vertical Platforms + Dynamic Common Safe Box:** `TikTok Organic`, `TikTok Paid Ad`, `TikTok Shop`, `Instagram Reels`, `Instagram Reels Ad`, `Instagram Stories`, `YouTube Shorts`, `YouTube Shorts Ad`, `Snapchat Spotlight`, `Facebook Reels`, `LinkedIn Vertical`, and `X Vertical`.
- **`.srt`/`.vtt` Subtitle Lab & One-Tap Auto-Lift:** Parse captions, detect multi-platform collisions, auto-lift to clear overlays, and export clean `.srt` / positioned `.vtt`.
- **Realistic Live App UI Skin, 5 Device Variants & RTL Mirror:** Editable handle/caption/CTA skin, `STANDARD_9_16`, `IPHONE_19_5_9`, `ANDROID_20_9`, `EXPANDED_CAPTION`, `CLEAN_MODE`, and exact RTL reflection.
- **Temporal Risk Scanner & Web Audio Hook Analyzer:** Sobel edge-spill detection across timeline frames plus waveform silence warnings and 0–3s hook energy scoring.
- **Safe Auto-Reframe, 3:4 Profile Grid, 4:5 Feed Preview & Teleprompter.**
- **4K UHD & Pro NLE Exports + Burned-In Review Video:** `1080×1920` / `2160×3840` PNG, WebP, SVG, 2×2 Client Audit Sheets, STORE ZIP packs, After Effects `.jsx`, DaVinci Fusion `.setting`, Premiere `.xml`, Figma Tokens `.json`, and in-browser review videos.
- **Batch Agency Audit, Collision Lab, WCAG Contrast, Calibrator & Community Contributions:** 100% on-device processing with zero media uploads and zero accounts required.
- **Clear Web vs. App Edition Awareness:** Displays a live **`WEB`** or **`APP`** badge in the header, supports one-tap PWA installation when offered by the browser, and links directly to the separate native Android repo and APK release inside **Personalization & Editions**.

---

## Quickstart

```bash
npm ci
npm run dev        # Starts dev server on http://localhost:3000
npm run lint       # TypeScript strict check (tsc --noEmit)
npm test           # Runs all 7 Vitest unit test suites
npm run build      # Builds code-split production bundle into dist/
```

---

## Updating the Canonical Safe-Zone Registry

1. Use the in-app **Community Contribution** builder to generate an anonymized coordinate-only snippet, or edit `public/profiles/safe-zone-registry.json`.
2. Bump `registryVersion` (`YYYY.MM.patch`), `updatedAt` (ISO-8601 UTC), and `changelog`.
3. Verify locally (`npm run lint && npm test && npm run build`) and open a PR. Both the Web PWA and `cnpstar/framesafe-android` consume this feed.
