# Frequently Asked Questions (FAQ)

## Does Fontastic modify or delete my font files?
No. Fontastic only reads font files from your indexed folders. Removing a folder or font from Fontastic only removes it from Fontastic's SQLite index — your files on disk are never touched.

## Do I need Administrator rights to install or activate fonts?
No. Fontastic installs per-user into your chosen directory and activates fonts without requiring elevation (`AddFontResourceExW` on Windows, `CoreText` on macOS, and user font directories via `fontconfig` on Linux). By default, Fontastic also runs a brief silent background startup task at Windows login (`--startup-reactivate`) so active fonts stay loaded across reboots without opening the app window (toggleable under **Settings → Load active fonts on system startup**).

## Why does a font say "Installed in Windows" or "System"?
Fonts already installed in your operating system's font directories are managed by the OS itself. Fontastic displays them so you can preview and browse them, while preventing conflicting activation/deactivation.

## How does Google Fonts work without an API key?
Fontastic queries Google Fonts' public catalog metadata directly without needing an API key. Starring a Google Font adds it to **Favorites** without downloading font files. Clicking **Activate** downloads and activates the font family for your session; clicking **Deactivate** deactivates it and removes cached files automatically unless you enable **Keep deactivated Google Fonts cached** in **Settings**.

## What happens to my data when I uninstall Fontastic?
On Windows, the NSIS uninstaller asks whether you want to **Keep my data and uninstall** (preserving your SQLite library database, collections, tags, preferences, and downloaded Google Fonts) or **Clear all data related to Fontastic and uninstall**. Automatic updates skip this prompt and keep your data intact.

## Why does Windows SmartScreen or macOS Gatekeeper show a warning on first install?
Open-source release builds are currently unsigned because EV / Azure Trusted Signing certificates (Windows) and Apple Developer ID notarization (macOS) are commercial services. When an installer is unsigned, Windows Defender SmartScreen shows *"Windows protected your PC / Running this app might put your PC at risk"* (and macOS Gatekeeper warns about an unidentified developer). Once code-signing secrets (`WIN_CSC_LINK` / Azure Trusted Signing for Windows, `MAC_CSC_LINK` + Apple notarization for macOS) are configured in repository settings, releases are signed automatically.

## Does Fontastic collect any telemetry?
No. Zero telemetry or analytics are collected. All indexing, previews, collections, and tags remain strictly on your local machine.
