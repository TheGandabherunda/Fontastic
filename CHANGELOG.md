# Changelog

All notable changes to Fontastic will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.1] - 2026-12-21

### Added
- Automatic silent Windows startup font restoration (`--startup-reactivate`) via login item settings so active fonts reload after system restarts without opening the app window, plus a **Load active fonts on system startup** toggle in Settings
- Actionable **Download Update**, **Restart & Install**, and **Open Release Page** buttons inside Settings update status banners
- Google Fonts selection in Specimen Preview Heading and Body dropdowns

### Fixed
- Prevented `chokidar` file watchers from opening handles on the internal `google-fonts-cache` directory
- Corrected supported local font extensions documented in `README.md` (`.ttf`, `.otf`, `.ttc`, `.otc`)

## [0.2.0] - 2026-12-07

### Added
- Application logo, dark/light screenshots, and installation/uninstaller documentation in `README.md`
- Windows NSIS uninstaller prompt to choose between keeping user data or clearing all Fontastic AppData directories
- Settings toggle **Keep deactivated Google Fonts cached** (off by default so inactive Google Fonts are not kept cached or shown as downloaded, while Google Font favorites work without downloading files)
- Search & compare support for both local fonts and Google Fonts inside Compare view

### Changed
- Converted the Google Fonts browser to a virtualized list view matching the local font library
- Replaced Google Fonts download actions with one-click Activate, Deactivate & Uninstall, and Favorite controls
- Read the runtime application version dynamically in Google Fonts HTTP `User-Agent` headers
- Improved `.github/workflows/release.yml` to support platform-specific Windows/macOS code-signing secrets and sync version updates back to the default branch on tag pushes

## [0.1.0] - 2026-12-06

### Added
- Cross-platform desktop support for Windows, macOS (`arm64` + `x64`), and Linux (`AppImage`, `.deb`, `.tar.gz`)
- Unified frameless title bar, bottom workspace footer, breadcrumb navigation, inline Settings, Preview, and Compare views
- Streaming batch font activation and deactivation with live cancellation
- GitHub Actions CI and automated multi-OS release workflow with SemVer version control
