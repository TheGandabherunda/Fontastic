import React from 'react';
import * as Switch from '@radix-ui/react-switch';
import {
  Bug,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  PowerOff,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { api } from '@/lib/api';
import { applyThemeWithTransition } from '@/lib/themeTransition';
import { useFontStore } from '@/stores/fontStore';

function SettingRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <div className="text-sm font-medium text-foreground">{label}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <Switch.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full bg-input transition-colors data-[state=checked]:bg-primary"
      >
        <Switch.Thumb className="pointer-events-none block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary-foreground" />
      </Switch.Root>
    </div>
  );
}

export function SettingsView() {
  const {
    settings,
    updateSettings,
    theme,
    setTheme,
    deactivateAllFonts,
    activatedFonts,
    activationProgress,
    showToast,
    updateStatus,
    setUpdateStatus,
    loadFonts,
  } = useFontStore(
    useShallow((s) => ({
      settings: s.settings,
      updateSettings: s.updateSettings,
      theme: s.theme,
      setTheme: s.setTheme,
      deactivateAllFonts: s.deactivateAllFonts,
      activatedFonts: s.activatedFonts,
      activationProgress: s.activationProgress,
      showToast: s.showToast,
      updateStatus: s.updateStatus,
      setUpdateStatus: s.setUpdateStatus,
      loadFonts: s.loadFonts,
    }))
  );

  const [appVersion, setAppVersion] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    void api.app
      .getVersion()
      .then((info) => {
        if (active) setAppVersion(info.app);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleCopyDiagnostics = async () => {
    await api.app.copyDiagnostics();
    showToast('success', 'Diagnostics copied to clipboard');
  };

  const handleCheckUpdates = async () => {
    const status = await api.app.checkForUpdates();
    setUpdateStatus(status);
    if (status.status === 'not-available') {
      showToast('info', status.message || `You are on the latest version (v${status.version})`);
    } else if (status.status === 'error') {
      showToast('error', status.message || 'Update check failed');
    }
  };

  return (
    <div
      data-testid="settings-screen-view"
      className="flex flex-1 flex-col overflow-y-auto bg-background"
    >
      <div className="mx-auto w-full max-w-3xl space-y-5 px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-foreground shrink-0">
            <Settings className="h-4.5 w-4.5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Settings &amp; Diagnostics
            </h1>
            <p className="text-xs text-muted-foreground">
              Configure appearance, session activation preferences, library tools, and system
              diagnostics.
            </p>
          </div>
        </div>

        <section className="rounded-2xl bg-card p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Appearance
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {(['system', 'light', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={(e) => {
                  if (theme === t) return;
                  applyThemeWithTransition(t, setTheme, {
                    x: e.clientX,
                    y: e.clientY,
                    element: e.currentTarget,
                  });
                }}
                className={`rounded-xl px-3 py-2 text-xs font-medium capitalize transition-colors ${
                  theme === t
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground hover:bg-accent'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-card px-5 py-2">
          <div className="divide-y divide-border">
            <SettingRow
              label="Re-activate fonts on launch"
              description="Automatically re-enable previously activated fonts when Fontastic starts."
              checked={settings.reactivateOnLaunch}
              onCheckedChange={(v) => void updateSettings({ reactivateOnLaunch: v })}
            />
            <SettingRow
              label="Load active fonts on system startup"
              description="Silently restore active fonts in the background when you sign in to Windows, without opening the Fontastic window."
              checked={settings.loadActiveFontsOnSystemStartup}
              onCheckedChange={(v) => void updateSettings({ loadActiveFontsOnSystemStartup: v })}
            />
            <SettingRow
              label="Deactivate all fonts on quit"
              description="Remove all session-activated fonts cleanly when exiting Fontastic."
              checked={settings.deactivateOnQuit}
              onCheckedChange={(v) => void updateSettings({ deactivateOnQuit: v })}
            />
            <SettingRow
              label="Check for updates on startup"
              description="Periodically check GitHub Releases for newer Fontastic versions."
              checked={settings.checkUpdatesOnStartup}
              onCheckedChange={(v) => void updateSettings({ checkUpdatesOnStartup: v })}
            />
            <SettingRow
              label="Show weights & styles separately"
              description="Display every weight and italic style as an individual row instead of grouping font families as a set."
              checked={settings.showVariantsSeparately}
              onCheckedChange={(v) => void updateSettings({ showVariantsSeparately: v })}
            />
            <SettingRow
              label="Keep deactivated Google Fonts cached"
              description="Keep downloaded Google Font files on disk after deactivation for faster offline reactivation. Off by default: deactivating removes cached files."
              checked={settings.keepGoogleFontsCachedAfterDeactivate}
              onCheckedChange={(v) =>
                void updateSettings({ keepGoogleFontsCachedAfterDeactivate: v })
              }
            />
          </div>
        </section>

        <section className="rounded-2xl bg-card p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Library &amp; Activation
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void deactivateAllFonts()}
              disabled={activatedFonts.length === 0 || Boolean(activationProgress)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <PowerOff className="h-3.5 w-3.5" />
              <span>Deactivate All Active Fonts</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const changed = await api.fonts.checkWindowsInstalled();
                await loadFonts();
                showToast('info', `System font status refreshed (${changed} updated)`);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh System Font Flags</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl bg-card p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Support &amp; Updates
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void api.app.openLogsFolder()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Open Logs Folder</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyDiagnostics()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Diagnostics</span>
            </button>
            <button
              type="button"
              onClick={() => void api.app.reportIssue()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <Bug className="h-3.5 w-3.5" />
              <span>Report an Issue</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCheckUpdates()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Check for Updates</span>
            </button>
          </div>
          {updateStatus && (
            <div
              className={`space-y-2 rounded-xl p-2.5 text-xs ${
                updateStatus.status === 'error'
                  ? 'bg-red-500/12 text-red-700 dark:text-red-300'
                  : updateStatus.status === 'downloaded' ||
                      updateStatus.status === 'available' ||
                      updateStatus.status === 'not-available'
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
              }`}
            >
              <div>
                Update status: <span className="font-semibold">{updateStatus.status}</span>
                {updateStatus.version ? ` (v${updateStatus.version})` : ''}
                {updateStatus.status === 'downloading' && updateStatus.progress !== undefined
                  ? ` — ${updateStatus.progress}%`
                  : ''}
                {updateStatus.message ? ` — ${updateStatus.message}` : ''}
              </div>
              {(updateStatus.status === 'available' ||
                updateStatus.status === 'downloaded' ||
                updateStatus.status === 'error') && (
                <div className="flex flex-wrap gap-2">
                  {updateStatus.status === 'available' && (
                    <button
                      type="button"
                      onClick={() => void api.app.downloadUpdate()}
                      className="inline-flex items-center gap-1 rounded-lg bg-foreground px-2.5 py-1 text-[11px] font-medium text-background hover:opacity-90"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download Update</span>
                    </button>
                  )}
                  {updateStatus.status === 'downloaded' && (
                    <button
                      type="button"
                      onClick={() => void api.app.installUpdate()}
                      className="inline-flex items-center gap-1 rounded-lg bg-foreground px-2.5 py-1 text-[11px] font-medium text-background hover:opacity-90"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Restart &amp; Install</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void api.app.openExternal(
                        'https://github.com/TheGandabherunda/Fontastic/releases/latest'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-background/60 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-background"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Open Release Page</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {appVersion && (
          <div className="pt-1 text-center text-[11px] font-medium text-muted-foreground">
            Fontastic v{appVersion}
          </div>
        )}
      </div>
    </div>
  );
}
