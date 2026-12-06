import { Copy, ShieldAlert, Trash2 } from 'lucide-react';
import { useFontStore } from '@/stores/fontStore';

export function CorruptFontsView() {
  const { corruptFonts, deleteFont } = useFontStore();

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-4 flex items-center gap-2">
        <ShieldAlert className="h-5 w-5 text-primary" />
        <div>
          <h2 className="text-base font-semibold">
            Corrupt or Unsupported Fonts ({corruptFonts.length})
          </h2>
          <p className="text-xs text-muted-foreground">
            These files failed OpenType/TrueType parsing and were safely skipped without crashing
            Fontastic.
          </p>
        </div>
      </div>

      {corruptFonts.length === 0 ? (
        <div className="rounded-2xl bg-emerald-500/12 p-6 text-xs text-emerald-700 dark:text-emerald-400">
          No corrupt font files detected.
        </div>
      ) : (
        <div className="space-y-2">
          {corruptFonts.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-4 rounded-2xl bg-card p-3.5 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{f.file_name}</div>
                <div className="truncate font-mono text-[11px] text-muted-foreground">
                  {f.file_path}
                </div>
                <div className="mt-1 text-destructive">
                  {f.error_message || 'Unreadable font table'}
                </div>
              </div>
              <button
                onClick={() => void deleteFont(f.id)}
                className="inline-flex items-center gap-1 rounded-xl bg-muted px-2.5 py-1.5 text-xs hover:bg-accent hover:text-foreground shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DuplicatesView() {
  const { duplicateGroups, selectFont } = useFontStore();

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-4 flex items-center gap-2">
        <Copy className="h-5 w-5 text-primary" />
        <div>
          <h2 className="text-base font-semibold">
            Duplicate Font Files ({duplicateGroups.length} groups)
          </h2>
          <p className="text-xs text-muted-foreground">
            Grouped by identical SHA-256 file hash across your indexed folders.
          </p>
        </div>
      </div>

      {duplicateGroups.length === 0 ? (
        <div className="rounded-2xl bg-emerald-500/12 p-6 text-xs text-emerald-700 dark:text-emerald-400">
          No duplicate font files found in your library.
        </div>
      ) : (
        <div className="space-y-4">
          {duplicateGroups.map((group) => (
            <div key={group.content_hash} className="rounded-2xl bg-card p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">
                  {group.fonts[0]?.family} ({group.count} copies)
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  SHA-256: {group.content_hash.slice(0, 12)}...
                </span>
              </div>
              <div className="divide-y">
                {group.fonts.map((f) => (
                  <div
                    key={f.id}
                    onClick={() => void selectFont(f)}
                    className="flex items-center justify-between py-1.5 text-xs cursor-pointer hover:bg-accent/50 rounded px-2"
                  >
                    <span className="truncate font-mono text-[11px] text-muted-foreground">
                      {f.file_path}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground ml-3">
                      {(f.file_size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
