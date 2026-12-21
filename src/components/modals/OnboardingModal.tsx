import * as Dialog from '@radix-ui/react-dialog';
import { FolderPlus, Globe, Monitor, Shield, CheckCircle2 } from 'lucide-react';
import { FontasticLogo } from '@/components/ui/Logo';
import { getSystemFontsPathHint } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function OnboardingModal() {
  const {
    activeModal,
    setActiveModal,
    theme,
    setTheme,
    pickAndAddFolder,
    addWindowsSystemFonts,
    updateSettings,
    folders,
    setSidebarSection,
  } = useFontStore();

  const open = activeModal === 'onboarding';

  const handleFinish = async () => {
    await updateSettings({ onboardingCompleted: true });
    setActiveModal(null);
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && void handleFinish()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs" />
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <Dialog.Content className="pointer-events-auto relative w-full max-w-xl rounded-2xl bg-card p-6 text-card-foreground shadow-2xl outline-none">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <FontasticLogo className="h-5 w-5" />
              </div>
              <div>
                <Dialog.Title className="text-xl font-semibold">Welcome to Fontastic</Dialog.Title>
                <Dialog.Description className="text-xs text-muted-foreground">
                  Fast, open-source desktop font manager — private, local-first, non-destructive.
                </Dialog.Description>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-2xl bg-muted p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  1. Choose Appearance
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['system', 'light', 'dark'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => void setTheme(t)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium capitalize transition-colors ${
                        theme === t
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-card text-foreground hover:bg-accent'
                      }`}
                    >
                      {t} Theme
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-muted p-4 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  2. Add Your Font Sources
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => void pickAndAddFolder()}
                    className="flex items-center gap-2.5 rounded-xl bg-card px-3 py-2.5 text-left text-xs hover:bg-accent transition-colors"
                  >
                    <FolderPlus className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <div className="font-medium">Add Font Folder</div>
                      <div className="text-[11px] text-muted-foreground">
                        Scan local TTF/OTF/TTC folders
                      </div>
                    </div>
                  </button>
                  <button
                    onClick={() => void addWindowsSystemFonts()}
                    className="flex items-center gap-2.5 rounded-xl bg-card px-3 py-2.5 text-left text-xs hover:bg-accent transition-colors"
                  >
                    <Monitor className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <div className="font-medium">System Fonts</div>
                      <div className="text-[11px] text-muted-foreground">
                        Read-only {getSystemFontsPathHint()}
                      </div>
                    </div>
                  </button>
                </div>
                {folders.length > 0 && (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{folders.length} folder(s) added to your library</span>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl bg-muted/60 p-3.5 text-xs text-muted-foreground">
                <Shield className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-medium text-foreground">
                    Zero telemetry & safe activation:
                  </span>{' '}
                  Fontastic never modifies or deletes your font files. Activation works without
                  admin rights and is 100% reversible.
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between">
              <button
                onClick={async () => {
                  await handleFinish();
                  await setSidebarSection('google');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-2 text-xs font-medium hover:bg-accent"
              >
                <Globe className="h-3.5 w-3.5" />
                Browse Google Fonts
              </button>
              <button
                onClick={() => void handleFinish()}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Get Started
              </button>
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
