import React from 'react';
import {
  CheckCircle2,
  Copy,
  Folder,
  FolderPlus,
  Globe,
  Layers,
  Loader2,
  Monitor,
  Power,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import type { SourceFolder } from '@shared/types';
import { CollectionsTree } from '@/components/collections/CollectionsTree';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { TagsPanel } from '@/components/tags/TagsPanel';
import { cn } from '@/lib/utils';
import { useFontStore, type SidebarSection } from '@/stores/fontStore';

export function Sidebar() {
  const {
    facets,
    activatedFonts,
    favoriteFonts,
    folders,
    filters,
    sidebarSection,
    scanProgress,
    setSidebarSection,
    setFilters,
    pickAndAddFolder,
    addWindowsSystemFonts,
    rescanFolder,
    removeFolder,
    activateFolder,
  } = useFontStore();

  const [folderToRemove, setFolderToRemove] = React.useState<SourceFolder | null>(null);

  const hasSystemFolder = folders.some((f) => f.is_system === 1);

  const navItems: Array<{
    id: SidebarSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    badgeTone?: 'warn';
  }> = [
    { id: 'all', label: 'All Fonts', icon: Layers, count: facets.totalCount },
    { id: 'favorites', label: 'Favorites', icon: Star, count: favoriteFonts.length },
    { id: 'activated', label: 'Active Fonts', icon: CheckCircle2, count: activatedFonts.length },
    { id: 'google', label: 'Google Fonts', icon: Globe },
    { id: 'duplicates', label: 'Duplicates', icon: Copy, count: facets.duplicateCount },
  ];

  if (facets.corruptCount > 0) {
    navItems.push({
      id: 'corrupt',
      label: 'Corrupt Files',
      icon: ShieldAlert,
      count: facets.corruptCount,
      badgeTone: 'warn',
    });
  }

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r bg-card/50 select-none">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shadow-xs">
            F
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight tracking-tight">Fontastic</div>
            <div className="text-[10px] text-muted-foreground">Font Manager</div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <nav className="space-y-0.5" aria-label="Library Views">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isSelected =
              sidebarSection === item.id &&
              filters.folderId === null &&
              filters.collectionId === null &&
              filters.tagId === null;
            return (
              <button
                key={item.id}
                onClick={() => void setSidebarSection(item.id)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {item.count !== undefined && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                      isSelected
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : item.badgeTone === 'warn'
                          ? 'bg-destructive/15 text-destructive'
                          : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Folders
            </span>
            <div className="flex items-center gap-0.5">
              {!hasSystemFolder && (
                <button
                  onClick={() => void addWindowsSystemFonts()}
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Add Windows System Fonts (Read-only)"
                  aria-label="Add Windows System Fonts"
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => void pickAndAddFolder()}
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                title="Add Font Folder"
                aria-label="Add Font Folder"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {scanProgress && !scanProgress.done && (
            <div className="mx-1 mb-2 rounded-lg border bg-muted/50 px-2.5 py-1.5 text-[11px]">
              <div className="flex items-center gap-1.5 font-medium">
                <Loader2 className="h-3 w-3 animate-spin text-primary" />
                <span>
                  Scanning {scanProgress.scanned}
                  {scanProgress.total > 0 ? ` / ${scanProgress.total}` : ''}...
                </span>
              </div>
            </div>
          )}

          <div className="space-y-0.5">
            {folders.length === 0 ? (
              <button
                onClick={() => void pickAndAddFolder()}
                className="w-full rounded-lg border border-dashed px-2.5 py-2 text-left text-[11px] text-muted-foreground hover:border-primary hover:text-foreground transition-colors"
              >
                + Add a local font folder or drop one here
              </button>
            ) : (
              folders.map((folder) => {
                const isSelected = filters.folderId === folder.id;
                const folderName = folder.path.split(/[\\/]/).filter(Boolean).pop() || folder.path;
                return (
                  <div
                    key={folder.id}
                    className={cn(
                      'group flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition-colors',
                      isSelected
                        ? 'bg-primary/15 text-primary font-medium'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground'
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
                      className="flex flex-1 min-w-0 items-center gap-2 text-left"
                      title={folder.path}
                    >
                      {folder.is_system ? (
                        <Monitor className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Folder className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">{folderName}</span>
                      {folder.read_only === 1 && (
                        <span className="rounded bg-muted px-1 text-[9px] uppercase text-muted-foreground">
                          RO
                        </span>
                      )}
                    </button>
                    <div className="hidden items-center gap-0.5 group-hover:flex shrink-0">
                      {folder.read_only === 0 && (
                        <button
                          onClick={() => void activateFolder(folder.id, true)}
                          className="rounded p-1 hover:bg-background hover:text-primary"
                          title="Activate all fonts in folder"
                          aria-label="Activate folder"
                        >
                          <Power className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        onClick={() => void rescanFolder(folder)}
                        className="rounded p-1 hover:bg-background hover:text-primary"
                        title="Rescan folder"
                        aria-label="Rescan folder"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => setFolderToRemove(folder)}
                        className="rounded p-1 hover:bg-background hover:text-destructive"
                        title="Remove folder from library"
                        aria-label="Remove folder"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <CollectionsTree />

        <TagsPanel />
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
