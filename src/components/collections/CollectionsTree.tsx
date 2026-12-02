import React from 'react';
import {
  ChevronDown,
  ChevronRight,
  Edit2,
  Folder,
  FolderPlus,
  Plus,
  Power,
  Trash2,
} from 'lucide-react';
import type { Collection } from '@shared/types';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { PromptDialog } from '@/components/modals/PromptDialog';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function CollectionsTree() {
  const {
    collections,
    filters,
    setFilters,
    createCollection,
    updateCollection,
    removeCollection,
    addFontToCollection,
    activateCollection,
  } = useFontStore();

  const [collapsed, setCollapsed] = React.useState<Set<number>>(new Set());
  const [dragOverId, setDragOverId] = React.useState<number | null>(null);

  const [createParentId, setCreateParentId] = React.useState<number | null | undefined>(undefined);
  const [editingCol, setEditingCol] = React.useState<Collection | null>(null);
  const [removingCol, setRemovingCol] = React.useState<Collection | null>(null);

  const rootCollections = collections.filter((c) => c.parent_id === null);
  const childrenMap = new Map<number, Collection[]>();
  for (const c of collections) {
    if (c.parent_id !== null) {
      const list = childrenMap.get(c.parent_id) ?? [];
      list.push(c);
      childrenMap.set(c.parent_id, list);
    }
  }

  const toggleExpand = (id: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderNodes = (list: Collection[], depth: number) =>
    list.map((col) => {
      const children = childrenMap.get(col.id) || [];
      const isExpanded = !collapsed.has(col.id);
      const isSelected = filters.collectionId === col.id;
      const isDragOver = dragOverId === col.id;

      return (
        <div key={col.id}>
          <div
            style={{ paddingLeft: `${depth * 12 + 6}px` }}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/fontastic-collection', String(col.id));
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverId(col.id);
            }}
            onDragLeave={() => setDragOverId(null)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragOverId(null);

              const fontIdStr = e.dataTransfer.getData('application/fontastic-font');
              if (fontIdStr) {
                const fontId = parseInt(fontIdStr, 10);
                if (!Number.isNaN(fontId)) {
                  void addFontToCollection(col.id, fontId);
                }
                return;
              }

              const draggedColStr = e.dataTransfer.getData('application/fontastic-collection');
              if (draggedColStr) {
                const draggedId = parseInt(draggedColStr, 10);
                if (!Number.isNaN(draggedId) && draggedId !== col.id) {
                  void updateCollection(draggedId, undefined, col.id);
                }
              }
            }}
            className={cn(
              'group flex items-center gap-1 rounded-lg pr-1.5 py-1 text-xs transition-colors',
              isDragOver
                ? 'ring-1 ring-primary bg-primary/15'
                : isSelected
                  ? 'bg-primary/15 text-primary font-medium'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            {children.length > 0 ? (
              <button
                onClick={() => toggleExpand(col.id)}
                className="rounded p-0.5 hover:bg-background"
                aria-label="Toggle sub-collections"
              >
                {isExpanded ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <button
              onClick={() =>
                void setFilters({
                  collectionId: isSelected ? null : col.id,
                  folderId: null,
                  tagId: null,
                })
              }
              className="flex flex-1 min-w-0 items-center gap-1.5 text-left"
            >
              <Folder className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{col.name}</span>
              {typeof col.font_count === 'number' && col.font_count > 0 && (
                <span className="ml-auto text-[10px] text-muted-foreground tabular-nums">
                  {col.font_count}
                </span>
              )}
            </button>

            <div className="hidden items-center gap-0.5 group-hover:flex shrink-0">
              <button
                onClick={() => void activateCollection(col.id, true)}
                className="rounded p-0.5 hover:bg-background hover:text-primary"
                title="Activate collection"
                aria-label="Activate collection"
              >
                <Power className="h-3 w-3" />
              </button>
              <button
                onClick={() => setCreateParentId(col.id)}
                className="rounded p-0.5 hover:bg-background hover:text-primary"
                title="Add sub-collection"
                aria-label="Add sub-collection"
              >
                <FolderPlus className="h-3 w-3" />
              </button>
              <button
                onClick={() => setEditingCol(col)}
                className="rounded p-0.5 hover:bg-background hover:text-primary"
                title="Rename collection"
                aria-label="Rename collection"
              >
                <Edit2 className="h-3 w-3" />
              </button>
              <button
                onClick={() => setRemovingCol(col)}
                className="rounded p-0.5 hover:bg-background hover:text-destructive"
                title="Delete collection"
                aria-label="Delete collection"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          {children.length > 0 && isExpanded && (
            <div className="space-y-0.5">{renderNodes(children, depth + 1)}</div>
          )}
        </div>
      );
    });

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between px-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Collections
        </span>
        <button
          onClick={() => setCreateParentId(null)}
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="New Collection"
          aria-label="New Collection"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-0.5">
        {collections.length === 0 ? (
          <button
            onClick={() => setCreateParentId(null)}
            className="w-full rounded-lg border border-dashed px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:border-primary hover:text-foreground transition-colors"
          >
            + New Collection (drag fonts here)
          </button>
        ) : (
          renderNodes(rootCollections, 0)
        )}
      </div>

      <PromptDialog
        open={createParentId !== undefined}
        title={createParentId ? 'New Sub-collection' : 'New Collection'}
        description="Organize fonts into nested collections without moving files on disk."
        placeholder="e.g. Display Sans, Client Brand..."
        confirmLabel="Create"
        onConfirm={(name) => void createCollection(name, createParentId ?? null)}
        onClose={() => setCreateParentId(undefined)}
      />

      <PromptDialog
        open={editingCol !== null}
        title="Rename Collection"
        defaultValue={editingCol?.name || ''}
        confirmLabel="Save"
        onConfirm={(name) => {
          if (editingCol) void updateCollection(editingCol.id, name);
        }}
        onClose={() => setEditingCol(null)}
      />

      <ConfirmDialog
        open={removingCol !== null}
        title="Delete Collection"
        message={
          removingCol
            ? `Delete collection "${removingCol.name}" and any nested sub-collections? Your font files will remain in the library.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (removingCol) void removeCollection(removingCol.id);
        }}
        onClose={() => setRemovingCol(null)}
      />
    </div>
  );
}
