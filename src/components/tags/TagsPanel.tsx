import React from 'react';
import { Plus } from 'lucide-react';
import type { Tag } from '@shared/types';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { PromptDialog } from '@/components/modals/PromptDialog';
import { TileActionsMenu } from '@/components/ui/tile-actions-menu';
import { resolveTagColor, useResolvedTheme } from '@/lib/themePalettes';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function TagsPanel() {
  const resolvedTheme = useResolvedTheme();
  const { tags, filters, toggleTagFilter, createTag, updateTag, removeTag } = useFontStore();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingTag, setEditingTag] = React.useState<Tag | null>(null);
  const [removingTag, setRemovingTag] = React.useState<Tag | null>(null);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between px-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
          Tags
        </span>
        <button
          onClick={() => setCreateOpen(true)}
          className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          title="New Tag"
          aria-label="New Tag"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-0.5">
        {tags.length === 0 ? (
          <button
            onClick={() => setCreateOpen(true)}
            className="w-full rounded-xl bg-muted/70 px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            + Create a tag
          </button>
        ) : (
          tags.map((tag) => {
            const isSelected =
              filters.tagId === tag.id ||
              (Array.isArray(filters.tagIds) && filters.tagIds.includes(tag.id));
            return (
              <div
                key={tag.id}
                className={cn(
                  'group flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[12.5px] transition-colors',
                  isSelected
                    ? 'bg-accent text-foreground font-medium'
                    : 'text-foreground/80 hover:bg-accent/60 hover:text-foreground'
                )}
              >
                <button
                  onClick={(e) => void toggleTagFilter(tag.id, e.ctrlKey || e.metaKey)}
                  title="Click to filter by tag (Ctrl/Cmd+Click to select multiple)"
                  className="flex flex-1 min-w-0 items-center gap-2 text-left"
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: resolveTagColor(tag.color, resolvedTheme) }}
                  />
                  <span className="truncate">{tag.name}</span>
                </button>
                <TileActionsMenu
                  ariaLabel={`More actions for ${tag.name}`}
                  menuLabel={`Actions for ${tag.name}`}
                  items={[
                    {
                      id: 'edit',
                      label: 'Edit tag',
                      onSelect: () => setEditingTag(tag),
                    },
                    {
                      id: 'delete',
                      label: 'Delete tag',
                      destructive: true,
                      onSelect: () => setRemovingTag(tag),
                    },
                  ]}
                />
              </div>
            );
          })
        )}
      </div>

      <PromptDialog
        open={createOpen}
        title="New Tag"
        placeholder="e.g. Serif, Headline, Web..."
        showColorPicker
        defaultColor="neutral"
        confirmLabel="Create"
        onConfirm={(name, color) => void createTag(name, color || 'neutral')}
        onClose={() => setCreateOpen(false)}
      />

      <PromptDialog
        open={editingTag !== null}
        title="Edit Tag"
        defaultValue={editingTag?.name || ''}
        defaultColor={editingTag?.color || 'neutral'}
        showColorPicker
        confirmLabel="Save"
        onConfirm={(name, color) => {
          if (editingTag) void updateTag(editingTag.id, name, color || 'neutral');
        }}
        onClose={() => setEditingTag(null)}
      />

      <ConfirmDialog
        open={removingTag !== null}
        title="Delete Tag"
        message={removingTag ? `Remove tag "${removingTag.name}" from all fonts?` : ''}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (removingTag) void removeTag(removingTag.id);
        }}
        onClose={() => setRemovingTag(null)}
      />
    </div>
  );
}
