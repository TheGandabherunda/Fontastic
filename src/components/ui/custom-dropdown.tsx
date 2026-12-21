import React from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export interface DropdownOption {
  value: string;
  label: string;
}

interface CustomDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  ariaLabel: string;
  className?: string;
  triggerClassName?: string;
  widthAnchorRef?: React.RefObject<HTMLElement>;
  customActionLabel?: string;
  onSelectCustom?: () => void;
  displayLabelOverride?: string;
  compactTrigger?: boolean;
  maxVisibleOptions?: number;
}

/**
 * Custom shade-layered searchable dropdown whose popover opens with the exact
 * pixel width of its main container and uses no outer stroke borders.
 */
export function CustomDropdown({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  ariaLabel,
  className,
  triggerClassName,
  widthAnchorRef,
  customActionLabel,
  onSelectCustom,
  displayLabelOverride,
  compactTrigger = false,
  maxVisibleOptions = 150,
}: CustomDropdownProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [highlightedIdx, setHighlightedIdx] = React.useState(0);
  const [menuRect, setMenuRect] = React.useState<{
    left: number;
    top: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const visibleOptions = React.useMemo(
    () => (maxVisibleOptions > 0 ? filtered.slice(0, maxVisibleOptions) : filtered),
    [filtered, maxVisibleOptions]
  );

  const updatePosition = React.useCallback(() => {
    const el = widthAnchorRef?.current ?? containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 240 && rect.top > spaceBelow;
    setMenuRect({
      left: Math.round(rect.left),
      top: Math.round(openUp ? rect.top - 6 : rect.bottom + 6),
      width: Math.round(rect.width),
      openUp,
    });
  }, [widthAnchorRef]);

  React.useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }

    updatePosition();
    const frameId = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (target && !containerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };

    const onViewportChange = () => updatePosition();

    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);

    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, updatePosition]);

  React.useEffect(() => {
    setHighlightedIdx(0);
  }, [query, open]);

  const handleSelect = (nextVal: string) => {
    onChange(nextVal);
    setOpen(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        visibleOptions.length > 0 ? (prev + 1) % visibleOptions.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        visibleOptions.length > 0 ? (prev - 1 + visibleOptions.length) % visibleOptions.length : 0
      );
    } else if (e.key === 'Enter' && visibleOptions[highlightedIdx]) {
      e.preventDefault();
      handleSelect(visibleOptions[highlightedIdx].value);
    }
  };

  return (
    <div ref={containerRef} className={cn('relative w-full min-w-0', className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex h-8 w-full items-center justify-between gap-2 rounded-xl bg-card px-2.5 text-xs text-foreground transition-colors hover:bg-accent outline-none',
          compactTrigger && 'justify-center px-1.5',
          open && 'bg-accent',
          triggerClassName
        )}
      >
        {!compactTrigger && (
          <span className="truncate">
            {displayLabelOverride ?? (selectedOption ? selectedOption.label : placeholder)}
          </span>
        )}
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150',
            open && 'rotate-180'
          )}
        />
      </button>

      {open &&
        menuRect &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              left: `${menuRect.left}px`,
              top: `${menuRect.top}px`,
              width: `${menuRect.width}px`,
              transform: menuRect.openUp ? 'translateY(-100%)' : undefined,
            }}
            className="z-[70] flex flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-2xl"
          >
            <div className="relative border-b border-border p-1.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={searchPlaceholder}
                aria-label={`${ariaLabel} search`}
                className="h-7 w-full rounded-lg bg-muted pl-7 pr-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:bg-accent"
              />
            </div>

            <div role="listbox" aria-label={ariaLabel} className="max-h-56 overflow-y-auto p-1">
              {visibleOptions.length === 0 ? (
                <div className="px-2.5 py-3 text-center text-[11px] text-muted-foreground">
                  No matches found
                </div>
              ) : (
                <>
                  {visibleOptions.map((opt, idx) => {
                    const isSelected = !displayLabelOverride && opt.value === value;
                    const isHighlighted = idx === highlightedIdx;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() => handleSelect(opt.value)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                          isSelected
                            ? 'bg-foreground text-background font-medium'
                            : isHighlighted
                              ? 'bg-accent text-foreground'
                              : 'text-foreground/85 hover:bg-accent hover:text-foreground'
                        )}
                      >
                        <span className="truncate">{opt.label}</span>
                        {isSelected && <Check className="h-3 w-3 shrink-0" />}
                      </button>
                    );
                  })}
                  {filtered.length > visibleOptions.length && (
                    <div className="px-2.5 py-1.5 text-center text-[10.5px] text-muted-foreground">
                      Showing {visibleOptions.length} of {filtered.length} — type to search more
                    </div>
                  )}
                </>
              )}
            </div>

            {customActionLabel && onSelectCustom && (
              <div className="border-t border-border p-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onSelectCustom();
                  }}
                  className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent"
                >
                  {customActionLabel}
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
