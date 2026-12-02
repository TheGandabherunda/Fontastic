import React from 'react';
import { CheckCircle2, Info, ShieldAlert, Upload, X } from 'lucide-react';
import { CompareModal } from '@/components/detail/CompareView';
import { FontDetail } from '@/components/detail/FontDetail';
import { FilterPanel } from '@/components/filters/FilterPanel';
import { FontGrid } from '@/components/font-grid/FontGrid';
import { FontList } from '@/components/font-list/FontList';
import { GoogleFontsBrowser } from '@/components/google-fonts/GoogleFontsBrowser';
import { HelpModal } from '@/components/modals/HelpModal';
import { OnboardingModal } from '@/components/modals/OnboardingModal';
import { SettingsModal } from '@/components/modals/SettingsModal';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { TopBar } from '@/components/topbar/TopBar';
import { CorruptFontsView, DuplicatesView } from '@/components/views/LibrarySpecialViews';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function AppLayout() {
  const {
    fonts,
    viewMode,
    selectedFont,
    sidebarSection,
    showFilterBar,
    toast,
    clearToast,
    addFolderByPath,
    pickAndAddFolder,
    setActiveModal,
    setSidebarSection,
    setScanProgress,
    setUpdateStatus,
    loadFonts,
    refreshSidebarData,
    showToast,
  } = useFontStore();

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const [draggingFolder, setDraggingFolder] = React.useState(false);

  // Global keyboard shortcuts (Search focus, Add Folder, Google Fonts, Settings)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'f') {
          e.preventDefault();
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        } else if (key === 'o') {
          e.preventDefault();
          void pickAndAddFolder();
        } else if (key === 'g') {
          e.preventDefault();
          void setSidebarSection('google');
        } else if (key === ',') {
          e.preventDefault();
          setActiveModal('settings');
        }
      } else if (!isInput && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pickAndAddFolder, setActiveModal, setSidebarSection]);

  // Subscribe to main-process events (scan progress, file watcher, updater, app menu)
  React.useEffect(() => {
    const offScan = api.on.scanProgress((ev) => {
      setScanProgress(ev.done ? null : ev);
    });
    const offWatch = api.on.watchEvent(() => {
      void refreshSidebarData();
      void loadFonts();
    });
    const offUpdater = api.on.updateStatus((ev) => {
      setUpdateStatus(ev);
      if (ev.status === 'available' && ev.version) {
        showToast('info', `Fontastic v${ev.version} is available on GitHub Releases`);
      }
    });
    const offMenu = api.on.menuAction((action) => {
      if (action === 'add-folder') void pickAndAddFolder();
      else if (action === 'open-settings') setActiveModal('settings');
      else if (action === 'show-onboarding') setActiveModal('onboarding');
      else if (action === 'show-help') setActiveModal('help');
      else if (action === 'focus-search') searchInputRef.current?.focus();
      else if (action === 'open-google-fonts') void setSidebarSection('google');
    });

    return () => {
      offScan();
      offWatch();
      offUpdater();
      offMenu();
    };
  }, [
    loadFonts,
    pickAndAddFolder,
    refreshSidebarData,
    setActiveModal,
    setScanProgress,
    setSidebarSection,
    setUpdateStatus,
    showToast,
  ]);

  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      setDraggingFolder(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setDraggingFolder(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    setDraggingFolder(false);

    const files = Array.from(e.dataTransfer.files) as Array<File & { path?: string }>;
    for (const file of files) {
      if (file.path) {
        await addFolderByPath(file.path, false);
      }
    }
  };

  const renderMainContent = () => {
    if (sidebarSection === 'google') return <GoogleFontsBrowser />;
    if (sidebarSection === 'corrupt') return <CorruptFontsView />;
    if (sidebarSection === 'duplicates') return <DuplicatesView />;
    return viewMode === 'grid' ? <FontGrid fonts={fonts} /> : <FontList fonts={fonts} />;
  };

  return (
    <div
      className="relative flex h-screen w-screen overflow-hidden bg-background text-foreground"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => void handleDrop(e)}
    >
      <Sidebar />

      <div className="flex flex-1 min-w-0 flex-col">
        <TopBar searchInputRef={searchInputRef} />
        {showFilterBar &&
          sidebarSection !== 'google' &&
          sidebarSection !== 'corrupt' &&
          sidebarSection !== 'duplicates' && <FilterPanel />}

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {renderMainContent()}

          {sidebarSection !== 'google' && (
            <div className="w-80 xl:w-96 shrink-0 border-l bg-background">
              <FontDetail font={selectedFont} />
            </div>
          )}
        </div>
      </div>

      {draggingFolder && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-primary/10 backdrop-blur-xs border-2 border-dashed border-primary">
          <div className="flex flex-col items-center gap-2 rounded-2xl border bg-card px-8 py-6 shadow-xl">
            <Upload className="h-8 w-8 text-primary" />
            <div className="text-sm font-semibold">Drop folder to import fonts</div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-lg bg-card',
            toast.type === 'error' && 'border-destructive text-destructive',
            toast.type === 'warning' && 'border-amber-500 text-amber-600 dark:text-amber-400',
            toast.type === 'success' && 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
          )}
        >
          {toast.type === 'error' || toast.type === 'warning' ? (
            <ShieldAlert className="h-4 w-4 shrink-0" />
          ) : toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <Info className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            onClick={clearToast}
            className="ml-1 rounded p-0.5 text-muted-foreground hover:text-foreground"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <OnboardingModal />
      <SettingsModal />
      <HelpModal />
      <CompareModal />
    </div>
  );
}
