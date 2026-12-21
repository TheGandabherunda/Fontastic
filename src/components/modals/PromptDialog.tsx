import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ColorSwatchPicker } from '@/components/ui/color-picker';
import { TAG_COLOR_TOKENS, useResolvedTheme } from '@/lib/themePalettes';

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
  defaultColor = 'neutral',
  showColorPicker = false,
  confirmLabel = 'Save',
  onConfirm,
  onClose,
}: PromptDialogProps) {
  const resolvedTheme = useResolvedTheme();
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
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <Dialog.Content className="pointer-events-auto relative w-full max-w-sm rounded-2xl bg-card p-5 text-card-foreground shadow-xl outline-none">
            <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
            {description && (
              <Dialog.Description className="mt-1 text-xs text-muted-foreground">
                {description}
              </Dialog.Description>
            )}
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <input
                autoFocus
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-xl bg-muted px-3 py-2 text-sm outline-none focus:bg-accent"
              />
              {showColorPicker && (
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-muted-foreground">Color</span>
                  <ColorSwatchPicker
                    options={TAG_COLOR_TOKENS}
                    value={color}
                    resolvedTheme={resolvedTheme}
                    onChange={setColor}
                    ariaLabel="Tag color"
                    size="sm"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-muted px-3 py-1.5 text-xs font-medium hover:bg-accent"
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
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
