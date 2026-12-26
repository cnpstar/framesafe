# FrameSafe 4.0 — Category-Leading 9:16 Safe-Zone Studio

**Stop losing views because platform buttons cover your hooks, prices, or captions.**

FrameSafe 4.0 is a privacy-first, **100% on-device 9:16 pre-publish studio** built for short-form creators, UGC performance marketers, and agencies — available as both a **Web PWA** (React + TypeScript + Vite) and a **native Android app** (Kotlin + Jetpack Compose + Media3).

---

## Architecture Overview

Both clients share a **single source-of-truth JSON registry** (`schemaVersion: 3`) verified byte-for-byte in CI so safe-zone boundaries stay identical across desktop, web, and mobile exports.

```mermaid
flowchart LR
  subgraph Registry["Shared Registry (Single Source of Truth)"]
    WebJSON["public/profiles/safe-zone-registry.json"]
    AndroidJSON["app/src/main/assets/safe_zone_registry.json"]
    WebJSON <-->|"CI cmp -s parity"| AndroidJSON
  end

  subgraph Core["Pure Domain Engines"]
    Profiles["12 Platforms + Variants + RTL Mirror"]
    Subtitles["SRT/VTT Subtitle Lab + Auto-Lift"]
    Temporal["Temporal Spill Scanner + Audio Waveform"]
    Lab["Collision Lab + Auto-Fix + Auto-Reframe"]
    Batch["Batch Agency Auditor + WCAG + Audit (A+–D)"]
    Contrib["Anonymized Community Contributions"]
  end

  subgraph Exports["Zero-Dependency Export Engines"]
    Raster["1080p / 4K UHD PNG, WebP, SVG & 2×2 Sheet"]
    NLE["AE (.jsx) · Fusion (.setting) · Premiere (.xml) · Figma (.json)"]
    Video["Burned-In Review Video Export"]
    ZIP["STORE ZIP Pack + CSV/HTML Batch Reports"]
  end

  WebJSON --> Profiles
  AndroidJSON --> Profiles
  Profiles --> Subtitles
  Profiles --> Lab
  Lab --> Batch
  Temporal --> Batch
  Profiles --> Contrib
  Profiles --> Exports
  Lab --> Exports
```

---

## Key Features in FrameSafe 4.0

- **12 Calibrated Vertical Platforms + Dynamic Common Safe Box:**
  - `TikTok Organic`, `TikTok Paid Ad` (240px top / 660px bottom), `TikTok Shop`, `Instagram Reels` (14% top / 672px bottom), `Instagram Reels Ad`, `Instagram Stories`, `YouTube Shorts`, `YouTube Shorts Ad`, `Snapchat Spotlight`, `Facebook Reels`, `LinkedIn Vertical`, and `X Vertical`.
  - Dynamic **Common Safe Box** computes the exact mathematical intersection of your selected target platforms, backed by **Remote Registry Auto-Sync** with pixel-delta changelogs and offline fallback.
- **`.srt`/`.vtt` Subtitle Lab & One-Tap Auto-Lift:**
  - Parse UTF-8/BOM/CRLF `.srt` and `.vtt` caption files (stripping HTML/ASS tags while preserving international characters like Turkish), scan every cue across platforms, hit **Auto-Lift** to clear collisions automatically, and export clean `.srt` or positioned `.vtt` (`line:` / `align:`).
- **Realistic Live App UI Skin, Device Variants & RTL Mirror:**
  - Toggle between wireframe overlays and a **Realistic Live App UI Skin** (editable handle, caption, audio marquee, CTA, and engagement counts).
  - Test **5 Device Variants** (`STANDARD_9_16`, `IPHONE_19_5_9`, `ANDROID_20_9`, `EXPANDED_CAPTION`, `CLEAN_MODE`) and **RTL Mirror** horizontal reflection symmetry with full involution parity.
- **Temporal Video Risk Scanner & Web Audio Hook Analyzer:**
  - Sample video timelines for danger-zone edge spill and contrast drops across frames.
  - Decode audio on-device to render waveforms, detect **0–1s intro silence**, and score **0–3s hook energy**.
- **Safe Auto-Reframe, 3:4 Profile Grid, 4:5 Feed Preview & Teleprompter:**
  - Frame non-9:16 footage with blur, obsidian, or custom backdrops; toggle **3:4 Profile Grid**, **4:5 Feed**, and **20:9 cutout** guides; and record tighter reads with the built-in **Teleprompter**.
- **4K UHD & Pro NLE Exports + Burned-In Review Video:**
  - Export **1080×1920** or **4K UHD (2160×3840)** PNG, WebP, SVG, 2×2 Client Audit Sheets, and STORE ZIP packs.
  - Native editor handoff generators for **After Effects (`.jsx`)**, **DaVinci Fusion (`.setting`)**, **Premiere Pro Markers (`.xml`, NTSC-accurate)**, and **Figma Design Tokens (`.json`)**.
  - Render **Burned-In Review Videos** directly in-browser for fast client approvals.
- **Batch Agency Audit, Collision Lab & WCAG Contrast:**
  - Audit batches of images and videos into **RFC-4180 CSV** and **XSS-safe HTML** QA reports with readiness grades (`A+`–`D`).
  - Includes draggable Hook/Caption/Logo boxes with magnetic snapping, **Auto-Fix**, multi-editor coordinate copy, **WCAG 2.1 contrast + busy-background warnings**, **2-Screenshot Static-UI Auto-Calibrator**, **Brand Kits**, **4-Up Matrix**, and UTF-8 share links (`#fs_frame=...`).
- **Community Living Frame Contributions & 100% On-Device Privacy:**
  - Submit anonymized, **coordinate-only** GitHub registry issue payloads (`includesMedia: false`, automatic `blob:`/`data:`/path scrubbing, URL-length capped). Zero cloud uploads, zero accounts, zero `READ_MEDIA_*` Android permissions, and offline-ready PWA shell (`public/sw.js`).

---

## Quickstart

### Web Studio (React + TypeScript + Vite)

```bash
npm ci
npm run dev        # Starts dev server on http://localhost:3000
npm run lint       # TypeScript strict check (tsc --noEmit)
npm test           # Runs all 7 Vitest unit test suites
npm run build      # Builds code-split production bundle into dist/
```

### Android Studio App (Kotlin + Jetpack Compose + Media3)

```bash
# Requires JDK 21 and Android SDK configured
./gradlew testDebugUnitTest --no-daemon
./gradlew assembleDebug
```

> **Note:** On Android, media picking uses the zero-permission Android Photo Picker, exports write to `MediaStore` (`Pictures/FrameSafe` and `Downloads/FrameSafe`), and sharing uses app-scoped `FileProvider`. See [privacy_policy_summary.md](store_listing/privacy_policy_summary.md) for Play Console details.

---

## Contributing Updated Platform Safe-Zone Specs

When any supported vertical platform shifts its UI overlay layout:

1. Use the in-app **Community Contribution** builder to generate an anonymized, coordinate-only JSON snippet, or edit `public/profiles/safe-zone-registry.json` directly:
   - Bump `registryVersion` (`YYYY.MM.patch`, e.g., `2027.01.0`), `updatedAt` (ISO-8601 UTC), and `changelog`.
   - Update normalized `[0..1]` bounds (`safeRect`, `topDangerBottom`, `bottomDangerTop`, `rightDangerLeft`, `rightColumnTop`, `rightColumnBottom`, `leftMarginRight`) and `chromeElements` relative to `1080×1920`.
2. Copy identically to Android assets so both clients stay byte-for-byte synced:
   ```bash
   cp public/profiles/safe-zone-registry.json app/src/main/assets/safe_zone_registry.json
   ```
3. Verify locally:
   ```bash
   cmp -s public/profiles/safe-zone-registry.json app/src/main/assets/safe_zone_registry.json
   npm test
   npm run lint
   npm run build
   ```
4. Open a pull request. GitHub Actions (`.github/workflows/ci-and-registry.yml`) verifies byte-parity, JSON schema validity, web tests/build, and Android unit tests automatically.
