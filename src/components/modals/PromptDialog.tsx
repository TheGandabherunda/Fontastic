import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';

interface PromptDialogProps {
  open: boolean;
  title: string;
  description?: string;
  placeholder?: string;
  defaultValue?: string;
  defaultColor?: string;
  showColorPicker?: boolean;
  confirmLabel?: string;
  onConfirm: (value: string, color?: string) => void;
  onClose: () => void;
}

export function PromptDialog({
  open,
  title,
  description,
  placeholder,
  defaultValue = '',
  defaultColor = '#6366f1',
  showColorPicker = false,
  confirmLabel = 'Save',
  onConfirm,
  onClose,
}: PromptDialogProps) {
  const [value, setValue] = React.useState(defaultValue);
  const [color, setColor] = React.useState(defaultColor);

  React.useEffect(() => {
    if (open) {
      setValue(defaultValue);
      setColor(defaultColor);
    }
  }, [open, defaultValue, defaultColor]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onConfirm(trimmed, showColorPicker ? color : undefined);
    onClose();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-5 text-card-foreground shadow-xl">
          <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
          {description && (
            <Dialog.Description className="mt-1 text-xs text-muted-foreground">
              {description}
            </Dialog.Description>
          )}
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="flex items-center gap-2">
              <input
                autoFocus
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
                className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-ring"
              />
              {showColorPicker && (
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-9 w-10 cursor-pointer rounded border border-input bg-background p-0.5"
                  aria-label="Color"
                />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!value.trim()}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {confirmLabel}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
