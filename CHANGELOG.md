# Changelog

All notable changes to Fontastic will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.1] - 2026-12-21

### Changed
- Enabled Electron `high-dpi-support` and locked Chromium visual zoom limits (`1, 1`) to preserve native sharpness across HiDPI displays
- Applied global typography antialiasing (`-webkit-font-smoothing: antialiased`, `-moz-osx-font-smoothing: grayscale`, `text-rendering: optimizeLegibility`, `font-kerning: normal`, `font-optical-sizing: auto`) and geometric SVG precision (`shape-rendering: geometricPrecision`)
- Replaced CSS `translate(-50%, -50%)` transform centering on modals and bottom banners with flex viewport centering, rounded virtualized row/card offsets and dropdown portal coordinates to whole pixels, and removed `will-change-transform` bitmap pinning from the resting header logo

## [0.3.0] - 2026-12-21

### Added
- **SuperSearch Metrics & Filtering**: Extract OpenType `x_height_ratio`, `cap_height_ratio`, and stroke `contrast_level` (`monoline`, `low`, `medium`, `high`), plus expandable SuperSearch filters, license status filters (`Tracked Licenses`, `Expiring ≤ 30d`, `Over Seat Limit`), and Ctrl/Cmd+Click multi-tag `ANY`/`ALL` boolean filtering
- **Grid View Toggle**: Switch the font library between virtualized List view and responsive specimen Grid cards
- **Size-Ramp Waterfall Preview**: Cascading `10px`–`72px` specimen tab for both local fonts and Google Fonts with custom sample text, style selector, OpenType feature settings, and variable axis support
- **Unencoded Alternate Glyphs & Glyph Name Search**: Toggle **Include Alternates** in the Glyphs inspector to browse unencoded OpenType glyphs with upright SVG outlines (`ALT`), search by Unicode/OpenType glyph name, and copy glyph names or SVG paths
- **Local License & Seat Tracking**: Manage font license type (`Commercial`, `Open Source`, `Trial`, `Custom`), seat counts, expiration dates, vendor, and notes per family in the Info tab with active/expiring/over-limit alerts
- **Backup Export/Import & Cloud Sync**: Export and restore nested collections, tags, favorites, and licenses as portable JSON matched by content hash and family/subfamily fallback, or link a sync file in Dropbox, OneDrive, or Google Drive with optional auto-sync
- **System Tray / Menu Bar Background Mode**: Optional **Minimize to system tray on close** setting keeping Fontastic running silently in the background with quick tray actions (**Open Fontastic**, **Deactivate All Active Fonts**, **Quit Fontastic**)
- **Preview & Compare Enhancements**: Centered multi-select modal in Compare supporting local and Google Fonts search; Figma-style preview inspector with per-paragraph above/below spacing, drag-to-reorder paragraphs, hover inline/top/bottom add-paragraph controls, inline delete actions, and distinct White/Black text and background swatches

### Fixed
- Strict SemVer update version comparison (`isNewerSemver`) so packaged updater checks never offer downgrades and clearly report when already on the latest build
- Synchronously focus newly added Preview paragraphs immediately on insert instead of deferring focus to the next animation frame

## [0.2.1] - 2026-12-21

### Changed
- Release 0.2.1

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
