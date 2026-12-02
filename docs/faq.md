# Frequently Asked Questions (FAQ)

## Does Fontastic modify or delete my font files?
No. Fontastic only reads font files from your indexed folders. Removing a folder or font from Fontastic only removes it from Fontastic's SQLite index — your files on disk are never touched.

## Do I need Administrator rights to install or activate fonts?
No. Fontastic installs per-user into your chosen directory and activates fonts for your Windows session via `AddFontResourceExW` without requiring UAC elevation.

## Why does a font say "Installed in Windows" or "System"?
Fonts already installed inside `C:\Windows\Fonts` or `%LOCALAPPDATA%\Microsoft\Windows\Fonts` are managed by Windows itself. Fontastic displays them so you can preview and browse them, while preventing conflicting activation/deactivation.

## How does Google Fonts work without an API key?
Fontastic queries Google Fonts' public catalog metadata and download manifest endpoints directly and caches downloaded `.ttf` files and license files locally under `%APPDATA%\Fontastic\google-fonts-cache`.

## Does Fontastic collect any telemetry?
No. Zero telemetry or analytics are collected. All indexing, previews, collections, and tags remain strictly on your local Windows machine.
