import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import { Bug, Copy, Download, FolderOpen, PowerOff, RefreshCw, Settings, X } from 'lucide-react';
import type { DiagnosticsInfo } from '@shared/types';
import { api } from '@/lib/api';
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
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <Switch.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full bg-input transition-colors data-[state=checked]:bg-primary"
      >
        <Switch.Thumb className="pointer-events-none block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-4" />
      </Switch.Root>
    </div>
  );
}

export function SettingsModal() {
  const {
    activeModal,
    setActiveModal,
    settings,
    updateSettings,
    theme,
    setTheme,
    deactivateAllFonts,
    showToast,
    updateStatus,
    setUpdateStatus,
    loadFonts,
  } = useFontStore();

  const [diagnostics, setDiagnostics] = React.useState<DiagnosticsInfo | null>(null);
  const open = activeModal === 'settings';

  React.useEffect(() => {
    if (open) {
      void api.app
        .getDiagnostics()
        .then(setDiagnostics)
        .catch(() => {});
    }
  }, [open]);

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
    <Dialog.Root open={open} onOpenChange={(next) => !next && setActiveModal(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-card p-6 text-card-foreground shadow-2xl">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-primary" />
              <Dialog.Title className="text-base font-semibold">
                Settings & Diagnostics
              </Dialog.Title>
            </div>
            <button
              onClick={() => setActiveModal(null)}
              className="rounded-lg p-1 text-muted-foreground hover:bg-accent"
              aria-label="Close settings"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                Appearance
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {(['system', 'light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => void setTheme(t)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                      theme === t
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'hover:bg-accent'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y border-t pt-2">
              <SettingRow
                label="Re-activate fonts on launch"
                description="Automatically re-enable previously activated fonts when Fontastic starts."
                checked={settings.reactivateOnLaunch}
                onCheckedChange={(v) => void updateSettings({ reactivateOnLaunch: v })}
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
            </div>

            <div className="flex flex-wrap gap-2 border-t pt-3">
              <button
                onClick={() => void deactivateAllFonts()}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
              >
                <PowerOff className="h-3.5 w-3.5" />
                Deactivate All Active Fonts
              </button>
              <button
                onClick={async () => {
                  const changed = await api.fonts.checkWindowsInstalled();
                  await loadFonts();
                  showToast('info', `Windows font status refreshed (${changed} updated)`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh Windows Installed Flags
              </button>
            </div>

            <div className="border-t pt-3 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Support & Updates
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => void api.app.openLogsFolder()}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Open Logs Folder
                </button>
                <button
                  onClick={() => void handleCopyDiagnostics()}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Diagnostics
                </button>
                <button
                  onClick={() => void api.app.reportIssue()}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                >
                  <Bug className="h-3.5 w-3.5" />
                  Report an Issue
                </button>
                <button
                  onClick={() => void handleCheckUpdates()}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                >
                  <Download className="h-3.5 w-3.5" />
                  Check for Updates
                </button>
              </div>
              {updateStatus && (
                <div className="rounded-lg bg-muted p-2 text-xs text-muted-foreground">
                  Update status:{' '}
                  <span className="font-medium text-foreground">{updateStatus.status}</span>
                  {updateStatus.version ? ` (v${updateStatus.version})` : ''}
                  {updateStatus.message ? ` — ${updateStatus.message}` : ''}
                </div>
              )}
              {diagnostics && (
                <div className="rounded-lg bg-muted/60 p-3 text-[11px] font-mono text-muted-foreground space-y-0.5">
                  <div>
                    Fontastic v{diagnostics.appVersion} · Electron {diagnostics.electronVersion} ·{' '}
                    {diagnostics.osVersion} ({diagnostics.arch})
                  </div>
                  <div>
                    Folders: {diagnostics.folderCount} · Fonts: {diagnostics.totalFonts} · Active:{' '}
                    {diagnostics.activatedCount} · Corrupt: {diagnostics.corruptCount}
                  </div>
                </div>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
