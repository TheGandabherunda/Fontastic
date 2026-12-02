# Fontastic User Guide

## Getting Started

1. Launch **Fontastic** after installing with the Windows installer (you can choose your preferred install folder during setup — no administrator privileges are required).
2. During the welcome guide, pick your theme (`System`, `Light`, or `Dark`) and add one or more local font folders (`.ttf`, `.otf`, `.ttc`, `.otc`), or optionally add the read-only `C:\Windows\Fonts` directory.
3. You can also drag and drop folders directly from Windows Explorer onto the Fontastic window at any time.

## Browsing & Previewing

- **Grid & List Views**: Switch layouts from the top bar and use the font size slider (`16px`–`72px`) and live sample text input to preview every font in its actual typeface.
- **Detail Pane**:
  - **Family Weights & Styles**: Switch between weights and italic styles belonging to the same font family, or activate/deactivate the entire family with one click.
  - **Preview**: Edit multiline text, font size, line height, alignment, text color, and background color.
  - **Axes**: Adjust OpenType variable font axes (`wght`, `wdth`, `opsz`, etc.) in real time.
  - **Features**: Toggle OpenType layout features (`liga`, `smcp`, `tnum`, `frac`, `kern`, etc.).
  - **Glyphs**: Browse all Unicode code points supported by the selected font, search by hex (`0041`) or block, and copy characters to the clipboard.
  - **Compare**: Pin multiple fonts with the Compare icon to inspect them side by side.

## Organizing with Collections & Tags

- Create nested collections in the left sidebar (`+`) and drag fonts onto any collection, or drag collections onto each other to nest them.
- Create color-coded tags and assign them to fonts inside the **Info & Tags** tab.

## Activating Fonts on Windows

- Click **Activate** on any font, family, collection, or folder to load it into your current Windows session via `AddFontResourceExW` + `WM_FONTCHANGE`.
- **No administrator privileges** are required, and your original font files are never moved, edited, or deleted.
- Configure **Re-activate fonts on launch** and **Deactivate all fonts on quit** in **Settings**.

## Google Fonts Browser

- Open **Google Fonts** in the left sidebar (`Ctrl+G`) to search and filter Google Fonts without needing an API key.
- Click **Download & Cache** to save a family locally into `%APPDATA%\Fontastic\google-fonts-cache` along with its license (`OFL` / `Apache-2.0` / `UFL`). Cached fonts work offline and activate like any local font.

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+F` or `/` | Focus search bar |
| `Ctrl+O` | Add font folder |
| `Ctrl+G` | Open Google Fonts browser |
| `Ctrl+,` | Open Settings & Diagnostics |
| `Arrow Keys` | Navigate fonts in Grid or List |
