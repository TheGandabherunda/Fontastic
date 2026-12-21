import React from 'react';
import { MoreVertical } from 'lucide-react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export interface TileMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

interface TileActionsMenuProps {
  ariaLabel: string;
  menuLabel: string;
  items: TileMenuItem[];
}

/**
 * Text-only contextual dropdown anchored to a vertical-dots tile button inside
 * the sidebar menu, rendered via portal with no icons inside options and no search box.
 */
export function TileActionsMenu({ ariaLabel, menuLabel, items }: TileActionsMenuProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const [open, setOpen] = React.useState(false);
  const [menuPos, setMenuPos] = React.useState<{
    left: number;
    top: number;
    openUp: boolean;
  } | null>(null);

  const updatePosition = React.useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 176;
    const estHeight = items.length * 32 + 12;
    const openUp = window.innerHeight - rect.bottom < estHeight && rect.top > estHeight;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    setMenuPos({
      left: Math.round(left),
      top: Math.round(openUp ? rect.top - 4 : rect.bottom + 4),
      openUp,
    });
  }, [items.length]);

  React.useEffect(() => {
    if (!open) return;
    updatePosition();

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (target && !triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onClose = () => setOpen(false);

    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);

    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onClose, true);
    };
  }, [open, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none',
          open
            ? 'bg-background text-foreground'
            : 'opacity-70 hover:bg-background hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100'
        )}
      >
        <MoreVertical className="h-3.5 w-3.5" />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={menuLabel}
            style={{
              position: 'fixed',
              left: `${menuPos.left}px`,
              top: `${menuPos.top}px`,
              width: '176px',
              transform: menuPos.openUp ? 'translateY(-100%)' : undefined,
            }}
            className="z-[70] flex flex-col rounded-xl bg-popover p-1 text-popover-foreground shadow-2xl"
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  if (item.disabled) return;
                  setOpen(false);
                  item.onSelect();
                }}
                className={cn(
                  'w-full rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors outline-none',
                  item.disabled
                    ? 'text-muted-foreground/45 cursor-not-allowed'
                    : item.destructive
                      ? 'text-destructive hover:bg-destructive/12'
                      : 'text-foreground/90 hover:bg-accent hover:text-foreground'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
