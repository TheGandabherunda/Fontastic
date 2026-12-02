import React from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import type { Tag } from '@shared/types';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { PromptDialog } from '@/components/modals/PromptDialog';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function TagsPanel() {
  const { tags, filters, setFilters, createTag, updateTag, removeTag } = useFontStore();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingTag, setEditingTag] = React.useState<Tag | null>(null);
  const [removingTag, setRemovingTag] = React.useState<Tag | null>(null);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between px-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Tags
        </span>
        <button
          onClick={() => setCreateOpen(true)}
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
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
            className="w-full rounded-lg border border-dashed px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:border-primary hover:text-foreground transition-colors"
          >
            + Create a color tag
          </button>
        ) : (
          tags.map((tag) => {
            const isSelected = filters.tagId === tag.id;
            return (
              <div
                key={tag.id}
                className={cn(
                  'group flex items-center gap-2 rounded-lg px-2 py-1 text-xs transition-colors',
                  isSelected
                    ? 'bg-primary/15 text-primary font-medium'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <button
                  onClick={() =>
                    void setFilters({
                      tagId: isSelected ? null : tag.id,
                      collectionId: null,
                      folderId: null,
                    })
                  }
                  className="flex flex-1 min-w-0 items-center gap-2 text-left"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                    style={{ backgroundColor: tag.color || '#6366f1' }}
                  />
                  <span className="truncate">{tag.name}</span>
                </button>
                <div className="hidden items-center gap-0.5 group-hover:flex shrink-0">
                  <button
                    onClick={() => setEditingTag(tag)}
                    className="rounded p-0.5 hover:bg-background hover:text-primary"
                    aria-label="Edit tag"
                  >
                    <Edit2 className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => setRemovingTag(tag)}
                    className="rounded p-0.5 hover:bg-background hover:text-destructive"
                    aria-label="Delete tag"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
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
        defaultColor="#6366f1"
        confirmLabel="Create"
        onConfirm={(name, color) => void createTag(name, color || '#6366f1')}
        onClose={() => setCreateOpen(false)}
      />

      <PromptDialog
        open={editingTag !== null}
        title="Edit Tag"
        defaultValue={editingTag?.name || ''}
        defaultColor={editingTag?.color || '#6366f1'}
        showColorPicker
        confirmLabel="Save"
        onConfirm={(name, color) => {
          if (editingTag) void updateTag(editingTag.id, name, color || '#6366f1');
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
