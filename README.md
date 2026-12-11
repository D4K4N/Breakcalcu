# BreakCalcu — Calculator with Philippine Currency Change Breakdown

Offline calculator and Philippine Peso (`₱`) change breakdown app, packaged as a standalone offline Android APK.

## Install on Android

1. Download [`Breakcalcu.apk`](./Breakcalcu.apk) directly from this repository (or from Releases).
2. Open the downloaded `.apk` on your Android phone.
3. Allow **Install unknown apps** if prompted and tap **Install**.

The app runs **100% offline** with no internet permission required.

## Project Structure

- `index.html`, `styles.css`, `script.js` — Web calculator & Philippine currency breakdown UI
- `android/` — Minimal offline Android WebView wrapper (`com.breakcalcu.app`)
- `build-apk.ps1` — PowerShell script to compile, align, and sign `Breakcalcu.apk` using local Android SDK Build-Tools & Android Studio JBR
- `Breakcalcu.apk` — Prebuilt signed offline Android APK (Android 7.0+ / API 24+)
