import React from 'react';
import { Plus } from 'lucide-react';
import type { SourceFolder } from '@shared/types';
import { CollectionsTree } from '@/components/collections/CollectionsTree';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { TagsPanel } from '@/components/tags/TagsPanel';
import { LogoSpinner } from '@/components/ui/Logo';
import { TileActionsMenu, type TileMenuItem } from '@/components/ui/tile-actions-menu';
import { cn } from '@/lib/utils';
import { useShallow } from 'zustand/react/shallow';
import { useFontStore, type SidebarSection } from '@/stores/fontStore';

export function Sidebar() {
  const {
    facets,
    folders,
    filters,
    sidebarSection,
    scanProgress,
    activationProgress,
    setSidebarSection,
    setFilters,
    pickAndAddFolder,
    rescanFolder,
    removeFolder,
    activateFolder,
  } = useFontStore(
    useShallow((s) => ({
      facets: s.facets,
      folders: s.folders,
      filters: s.filters,
      sidebarSection: s.sidebarSection,
      scanProgress: s.scanProgress,
      activationProgress: s.activationProgress,
      setSidebarSection: s.setSidebarSection,
      setFilters: s.setFilters,
      pickAndAddFolder: s.pickAndAddFolder,
      rescanFolder: s.rescanFolder,
      removeFolder: s.removeFolder,
      activateFolder: s.activateFolder,
    }))
  );

  const [folderToRemove, setFolderToRemove] = React.useState<SourceFolder | null>(null);

  const systemFolder = folders.find((f) => f.is_system === 1);
  const localFolders = folders.filter((f) => f.is_system !== 1);

  const navItems: Array<{
    id: SidebarSection;
    label: string;
    actionHint?: string;
  }> = [
    { id: 'all', label: 'All Fonts' },
    {
      id: 'system',
      label: 'System Fonts',
      actionHint: systemFolder ? undefined : 'Add',
    },
    { id: 'favorites', label: 'Favorites' },
    { id: 'activated', label: 'Active Fonts' },
    { id: 'google', label: 'Google Fonts' },
    { id: 'duplicates', label: 'Duplicates' },
  ];

  if (facets.corruptCount > 0) {
    navItems.push({
      id: 'corrupt',
      label: 'Corrupt Files',
    });
  }

  return (
    <aside className="flex h-full w-60 xl:w-64 shrink-0 flex-col border-r border-border bg-sidebar select-none">
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        <div>
          <div className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Library
          </div>
          <nav className="space-y-0.5" aria-label="Library Views">
            {navItems.map((item) => {
              const isSelected =
                sidebarSection === item.id &&
                (item.id === 'system'
                  ? filters.folderId === (systemFolder?.id ?? -1)
                  : filters.folderId === null) &&
                filters.collectionId === null &&
                filters.tagId === null;
              return (
                <button
                  key={item.id}
                  onClick={() => void setSidebarSection(item.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[12.5px] font-medium transition-colors',
                    isSelected
                      ? 'bg-foreground text-background'
                      : 'text-foreground/80 hover:bg-accent hover:text-foreground'
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  {item.actionHint && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] font-medium shrink-0',
                        isSelected
                          ? 'bg-background/20 text-background'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {item.actionHint}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border pt-3.5">
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              Folders
            </span>
            <button
              onClick={() => void pickAndAddFolder()}
              className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              title="Add Font Folder"
              aria-label="Add Font Folder"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {scanProgress && !scanProgress.done && (
            <div className="mb-2 rounded-xl bg-card px-2.5 py-1.5 text-[11px]">
              <div className="flex items-center gap-1.5 font-medium">
                <LogoSpinner className="h-3.5 w-3.5 shrink-0 text-foreground" />
                <span>
                  Scanning {scanProgress.scanned}
                  {scanProgress.total > 0 ? ` / ${scanProgress.total}` : ''}...
                </span>
              </div>
            </div>
          )}

          <div className="space-y-0.5">
            {localFolders.length === 0 ? (
              <button
                onClick={() => void pickAndAddFolder()}
                className="w-full rounded-xl bg-muted/70 px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              >
                + Add a local font folder or drop one here
              </button>
            ) : (
              localFolders.map((folder) => {
                const isSelected = filters.folderId === folder.id && sidebarSection === 'all';
                const folderName = folder.path.split(/[\\/]/).filter(Boolean).pop() || folder.path;
                return (
                  <div
                    key={folder.id}
                    className={cn(
                      'group flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 text-[12.5px] transition-colors',
                      isSelected
                        ? 'bg-accent text-foreground font-medium'
                        : 'text-foreground/80 hover:bg-accent/60 hover:text-foreground'
                    )}
                  >
                    <button
                      onClick={() =>
                        void setFilters({
                          folderId: isSelected ? null : folder.id,
                          collectionId: null,
                          tagId: null,
                        })
                      }
                      className="flex flex-1 min-w-0 items-center justify-between gap-2 text-left"
                      title={folder.path}
                    >
                      <span className="truncate">{folderName}</span>
                      {folder.read_only === 1 && (
                        <span className="rounded bg-muted px-1 text-[9px] uppercase text-muted-foreground shrink-0">
                          RO
                        </span>
                      )}
                    </button>
                    <TileActionsMenu
                      ariaLabel={`More actions for ${folderName}`}
                      menuLabel={`Actions for ${folderName}`}
                      items={[
                        ...(folder.read_only === 0
                          ? [
                              {
                                id: 'activate',
                                label: 'Activate fonts',
                                disabled: Boolean(activationProgress),
                                onSelect: () => void activateFolder(folder.id, true),
                              } satisfies TileMenuItem,
                            ]
                          : []),
                        {
                          id: 'rescan',
                          label: 'Rescan folder',
                          onSelect: () => void rescanFolder(folder),
                        },
                        {
                          id: 'remove',
                          label: 'Remove folder',
                          destructive: true,
                          onSelect: () => setFolderToRemove(folder),
                        },
                      ]}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="border-t border-border pt-3.5">
          <CollectionsTree />
        </div>

        <div className="border-t border-border pt-3.5">
          <TagsPanel />
        </div>
      </div>

      <ConfirmDialog
        open={folderToRemove !== null}
        title="Remove Source Folder"
        message={
          folderToRemove
            ? `Remove "${folderToRemove.path}" from your Fontastic library? Your actual font files on disk will NOT be modified or deleted.`
            : ''
        }
        confirmLabel="Remove Folder"
        destructive
        onConfirm={() => {
          if (folderToRemove) {
            void removeFolder(folderToRemove.id);
          }
        }}
        onClose={() => setFolderToRemove(null)}
      />
    </aside>
  );
}
