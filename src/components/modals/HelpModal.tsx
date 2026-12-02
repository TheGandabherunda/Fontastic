import * as Dialog from '@radix-ui/react-dialog';
import { HelpCircle, Keyboard, Sparkles, X } from 'lucide-react';
import { useFontStore } from '@/stores/fontStore';

const SHORTCUTS = [
  ['Ctrl + F or /', 'Focus search bar'],
  ['Ctrl + O', 'Add font folder'],
  ['Ctrl + G', 'Open Google Fonts browser'],
  ['Ctrl + ,', 'Open settings & diagnostics'],
  ['Arrow Keys', 'Navigate fonts in grid or list'],
  ['Escape', 'Clear current focus / close modal'],
];

export function HelpModal() {
  const { activeModal, setActiveModal } = useFontStore();
  const open = activeModal === 'help';

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && setActiveModal(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-card p-6 text-card-foreground shadow-2xl">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              <Dialog.Title className="text-base font-semibold">
                Quick Guide & Shortcuts
              </Dialog.Title>
            </div>
            <button
              onClick={() => setActiveModal(null)}
              className="rounded-lg p-1 text-muted-foreground hover:bg-accent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-4 text-xs">
            <div>
              <div className="flex items-center gap-1.5 font-semibold mb-2">
                <Keyboard className="h-3.5 w-3.5 text-primary" />
                <span>Keyboard Shortcuts</span>
              </div>
              <div className="space-y-1.5 rounded-lg border p-3 bg-muted/30">
                {SHORTCUTS.map(([keys, desc]) => (
                  <div key={keys} className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{desc}</span>
                    <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium">
                      {keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-muted-foreground">
              <p>
                <strong className="text-foreground">Drag & Drop Folders:</strong> Drop any folder
                from Windows Explorer directly onto Fontastic to index its fonts.
              </p>
              <p>
                <strong className="text-foreground">Collections:</strong> Drag any font card or row
                onto a collection in the left sidebar to organize it.
              </p>
              <p>
                <strong className="text-foreground">Font Activation:</strong> Activated fonts are
                loaded into your Windows session immediately without copying into system folders or
                needing admin rights.
              </p>
            </div>

            <div className="flex justify-end border-t pt-3">
              <button
                onClick={() => setActiveModal('onboarding')}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Show Welcome Guide
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
