# Troubleshooting

## A newly activated font isn't appearing in an open design app
1. Some legacy desktop apps cache their font list at launch. Try restarting that application if it did not react to the `WM_FONTCHANGE` broadcast.
2. Check whether the font is flagged as **Corrupt** under **Corrupt Files** in the left sidebar.
3. Open **Settings & Diagnostics** -> **Open Logs Folder** to inspect `%APPDATA%\Fontastic\logs\main.log`.

## A folder shows fewer fonts than expected
- Fontastic indexes `.ttf`, `.otf`, `.ttc`, and `.otc` files. Web formats such as `.woff` / `.woff2` are not Windows desktop font files.
- Corrupt or truncated font files are safely isolated under **Corrupt Files** so they never crash the app.

## Google Fonts cannot download
- Verify your internet connection and firewall access to `fonts.google.com` and `fonts.gstatic.com`.
- Inactive Google Fonts are not kept cached on disk by default; enable **Keep deactivated Google Fonts cached** in **Settings** if you want deactivated families preserved locally for faster reactivation.

## Reporting a Bug
1. Open **Help** -> **Copy Diagnostics** (or click **Copy Diagnostics** in **Settings**).
2. Click **Help** -> **Report an Issue** to open a prefilled GitHub issue with your app version, Windows version, font counts, and recent log errors.
