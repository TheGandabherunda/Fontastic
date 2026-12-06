import type { FontItem } from '@shared/types';
import { resolveTagColor, useResolvedTheme } from '@/lib/themePalettes';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function FontMetadataTab({ font }: { font: FontItem }) {
  const resolvedTheme = useResolvedTheme();
  const { tags, selectedFontTags, addTagToFont, removeTagFromFont } = useFontStore();

  const assignedIds = new Set(selectedFontTags.map((t) => t.id));

  let languages: string[] = [];
  if (font.languages) {
    try {
      languages = JSON.parse(font.languages) as string[];
    } catch {
      languages = [];
    }
  }

  const rows: Array<[string, string | null | undefined]> = [
    ['Full Name', font.full_name],
    ['PostScript Name', font.postscript_name],
    ['Foundry', font.foundry],
    ['Designer', font.designer],
    ['Version', font.version_str],
    ['File Size', `${(font.file_size / 1024).toFixed(1)} KB`],
    ['Windows Status', font.installed_in_windows ? 'Installed in Windows' : 'Managed by Fontastic'],
    ['File Path', font.file_path],
    ['SHA-256', font.content_hash],
  ];

  return (
    <div className="space-y-5 text-xs">
      <div className="space-y-2">
        <div className="font-semibold text-foreground">Tags</div>
        {tags.length === 0 ? (
          <p className="text-muted-foreground">
            Create tags in the left sidebar to assign them here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              const active = assignedIds.has(tag.id);
              return (
                <button
                  key={tag.id}
                  onClick={() =>
                    active
                      ? void removeTagFromFont(font.id, tag.id)
                      : void addTagToFont(font.id, tag.id)
                  }
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      active && (!tag.color || tag.color === 'neutral') && 'bg-primary-foreground'
                    )}
                    style={
                      active && (!tag.color || tag.color === 'neutral')
                        ? undefined
                        : { backgroundColor: resolveTagColor(tag.color, resolvedTheme) }
                    }
                  />
                  <span>{tag.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {languages.length > 0 && (
        <div className="space-y-1.5">
          <div className="font-semibold text-foreground">Supported Scripts</div>
          <div className="flex flex-wrap gap-1">
            {languages.map((lang) => (
              <span
                key={lang}
                className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2 border-t pt-3">
        <div className="font-semibold text-foreground">Metadata</div>
        <dl className="space-y-2">
          {rows.map(([label, val]) =>
            val ? (
              <div key={label} className="grid grid-cols-[100px_1fr] gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-all font-mono text-[11px]">{val}</dd>
              </div>
            ) : null
          )}
        </dl>
      </div>

      {font.license && (
        <div className="space-y-1.5 border-t pt-3">
          <div className="font-semibold text-foreground">License</div>
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-card p-3 text-[11px] text-muted-foreground">
            {font.license}
          </pre>
        </div>
      )}
    </div>
  );
}
