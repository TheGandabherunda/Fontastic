import { useShallow } from 'zustand/react/shallow';
import { LogoSpinner } from '@/components/ui/Logo';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

/**
 * Displays the unified bottom progress indicator with Fontastic's rotating
 * star animation and an immediate Cancel action for both activation and deactivation.
 */
export function ActivationProgressBanner() {
  const { activationProgress, cancelActivation } = useFontStore(
    useShallow((s) => ({
      activationProgress: s.activationProgress,
      cancelActivation: s.cancelActivation,
    }))
  );

  if (!activationProgress || activationProgress.done) {
    return null;
  }

  const { mode, label, processed, total, cancelling } = activationProgress;
  const pct = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
  const verb = mode === 'activate' ? 'Activating' : 'Deactivating';
  const prepVerb = mode === 'activate' ? 'Preparing to activate' : 'Preparing to deactivate';

  const statusText = cancelling
    ? `Cancelling ${mode === 'activate' ? 'activation' : 'deactivation'}...`
    : total > 0
      ? `${verb} ${label}...`
      : `${prepVerb} ${label}...`;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="activation-progress-banner"
      className="pointer-events-auto flex w-[min(420px,calc(100vw-2rem))] items-center gap-3 rounded-2xl bg-card px-4 py-2.5 text-xs shadow-xl select-none"
    >
      <LogoSpinner className="h-4 w-4 shrink-0 text-foreground" />

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-medium text-foreground">{statusText}</span>
          {total > 0 && (
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
              {processed.toLocaleString()} / {total.toLocaleString()} ({pct}%)
            </span>
          )}
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          {total > 0 ? (
            <div
              className="h-full rounded-full bg-foreground transition-[width] duration-75"
              style={{ width: `${pct}%` }}
            />
          ) : (
            <div className="h-full w-1/3 animate-pulse rounded-full bg-foreground/70" />
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void cancelActivation()}
        disabled={cancelling}
        aria-label={mode === 'activate' ? 'Cancel font activation' : 'Cancel font deactivation'}
        className={cn(
          'shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors',
          cancelling
            ? 'bg-muted text-muted-foreground cursor-wait'
            : 'bg-muted text-foreground hover:bg-accent'
        )}
      >
        {cancelling ? 'Cancelling...' : 'Cancel'}
      </button>
    </div>
  );
}
