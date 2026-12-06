import React from 'react';
import { Plus } from 'lucide-react';
import type { Collection } from '@shared/types';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { PromptDialog } from '@/components/modals/PromptDialog';
import { TileActionsMenu } from '@/components/ui/tile-actions-menu';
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
    activationProgress,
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

  const renderNodes = (nodes: Collection[], depth = 0): React.ReactNode =>
    nodes.map((col) => {
      const children = childrenMap.get(col.id) ?? [];
      const isExpanded = !collapsed.has(col.id);
      const isSelected = filters.collectionId === col.id;
      const isDragOver = dragOverId === col.id;

      return (
        <div key={col.id}>
          <div
            style={{ paddingLeft: `${depth * 12 + 10}px` }}
            onDragOver={(e) => {
              if (
                e.dataTransfer.types.includes('application/fontastic-font') ||
                e.dataTransfer.types.includes('application/fontastic-collection')
              ) {
                e.preventDefault();
                setDragOverId(col.id);
              }
            }}
            onDragLeave={() => setDragOverId(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverId(null);
              const fontIdRaw = e.dataTransfer.getData('application/fontastic-font');
              const colIdRaw = e.dataTransfer.getData('application/fontastic-collection');
              if (fontIdRaw) {
                const fontId = parseInt(fontIdRaw, 10);
                if (!Number.isNaN(fontId)) void addFontToCollection(col.id, fontId);
              } else if (colIdRaw) {
                const draggedId = parseInt(colIdRaw, 10);
                if (!Number.isNaN(draggedId) && draggedId !== col.id) {
                  void updateCollection(draggedId, undefined, col.id);
                }
              }
            }}
            className={cn(
              'group flex items-center gap-1.5 rounded-xl pr-2 py-1.5 text-[12.5px] transition-colors',
              isDragOver
                ? 'bg-accent text-foreground'
                : isSelected
                  ? 'bg-accent text-foreground font-medium'
                  : 'text-foreground/80 hover:bg-accent/60 hover:text-foreground'
            )}
          >
            {children.length > 0 && (
              <button
                type="button"
                onClick={() => toggleExpand(col.id)}
                className="rounded px-1 text-[10px] text-muted-foreground hover:bg-background hover:text-foreground shrink-0"
                aria-label="Toggle sub-collections"
              >
                {isExpanded ? '▾' : '▸'}
              </button>
            )}

            <button
              onClick={() =>
                void setFilters({
                  collectionId: isSelected ? null : col.id,
                  folderId: null,
                  tagId: null,
                })
              }
              className="flex flex-1 min-w-0 items-center justify-between gap-2 text-left"
            >
              <span className="truncate">{col.name}</span>
            </button>

            <TileActionsMenu
              ariaLabel={`More actions for ${col.name}`}
              menuLabel={`Actions for ${col.name}`}
              items={[
                {
                  id: 'activate',
                  label: 'Activate collection',
                  disabled: Boolean(activationProgress),
                  onSelect: () => void activateCollection(col.id, true),
                },
                {
                  id: 'add-child',
                  label: 'Add sub-collection',
                  onSelect: () => setCreateParentId(col.id),
                },
                {
                  id: 'rename',
                  label: 'Rename collection',
                  onSelect: () => setEditingCol(col),
                },
                {
                  id: 'delete',
                  label: 'Delete collection',
                  destructive: true,
                  onSelect: () => setRemovingCol(col),
                },
              ]}
            />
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
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
          Collections
        </span>
        <button
          onClick={() => setCreateParentId(null)}
          className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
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
            className="w-full rounded-xl bg-muted/70 px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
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
        confirmLabel="Rename"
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
            ? `Delete collection "${removingCol.name}"? Font files on disk are not touched.`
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
