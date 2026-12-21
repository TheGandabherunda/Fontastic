# Changelog

All notable changes to Fontastic will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Automatic silent Windows startup font restoration (`--startup-reactivate`) via login item settings so active fonts reload after system restarts without opening the app window, plus a **Load active fonts on system startup** toggle in Settings
- Actionable **Download Update**, **Restart & Install**, and **Open Release Page** buttons inside Settings update status banners
- Google Fonts selection in Specimen Preview Heading and Body dropdowns

### Fixed
- Prevented `chokidar` file watchers from opening handles on the internal `google-fonts-cache` directory
- Corrected supported local font extensions documented in `README.md` (`.ttf`, `.otf`, `.ttc`, `.otc`)

## [0.2.0] - 2026-12-07

### Changed
- Release 0.2.0

## [0.1.0] - 2026-12-06

### Added
- Cross-platform desktop support for Windows, macOS (`arm64` + `x64`), and Linux (`AppImage`, `.deb`, `.tar.gz`)
- Unified frameless title bar, bottom workspace footer, breadcrumb navigation, inline Settings, Preview, and Compare views
- Streaming batch font activation and deactivation with live cancellation
- GitHub Actions CI and automated multi-OS release workflow with SemVer version control
