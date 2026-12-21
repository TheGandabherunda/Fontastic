import React from 'react';
import { CheckCircle2, Info, ShieldAlert, Upload, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { ActivationProgressBanner } from '@/components/activation/ActivationProgressBanner';
import { FilterPanel } from '@/components/filters/FilterPanel';
import { FontList } from '@/components/font-list/FontList';
import { FooterBar } from '@/components/footer/FooterBar';
import { BreadcrumbsBar } from '@/components/navigation/BreadcrumbsBar';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { TitleBar } from '@/components/titlebar/TitleBar';
import { LogoSpinner } from '@/components/ui/Logo';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { type ToastMessage, useFontStore } from '@/stores/fontStore';

const FontDetail = React.lazy(() =>
  import('@/components/detail/FontDetail').then((m) => ({ default: m.FontDetail }))
);
const CompareView = React.lazy(() =>
  import('@/components/detail/CompareView').then((m) => ({ default: m.CompareView }))
);
const FontPreviewView = React.lazy(() =>
  import('@/components/detail/FontPreviewView').then((m) => ({ default: m.FontPreviewView }))
);
const GoogleFontsBrowser = React.lazy(() =>
  import('@/components/google-fonts/GoogleFontsBrowser').then((m) => ({
    default: m.GoogleFontsBrowser,
  }))
);
const CorruptFontsView = React.lazy(() =>
  import('@/components/views/LibrarySpecialViews').then((m) => ({
    default: m.CorruptFontsView,
  }))
);
const DuplicatesView = React.lazy(() =>
  import('@/components/views/LibrarySpecialViews').then((m) => ({
    default: m.DuplicatesView,
  }))
);
const HelpModal = React.lazy(() =>
  import('@/components/modals/HelpModal').then((m) => ({ default: m.HelpModal }))
);
const OnboardingModal = React.lazy(() =>
  import('@/components/modals/OnboardingModal').then((m) => ({
    default: m.OnboardingModal,
  }))
);
const SettingsView = React.lazy(() =>
  import('@/components/views/SettingsView').then((m) => ({
    default: m.SettingsView,
  }))
);

const TOAST_STYLES: Record<ToastMessage['type'], { container: string; closeButton: string }> = {
  error: {
    container: 'bg-red-600 text-white',
    closeButton: 'text-white/80 hover:bg-white/20 hover:text-white',
  },
  warning: {
    container: 'bg-amber-500 text-amber-950',
    closeButton: 'text-amber-950/75 hover:bg-amber-950/15 hover:text-amber-950',
  },
  success: {
    container: 'bg-emerald-700 text-white',
    closeButton: 'text-white/80 hover:bg-white/20 hover:text-white',
  },
  info: {
    container: 'bg-foreground text-background',
    closeButton: 'opacity-75 hover:bg-background/15 hover:opacity-100',
  },
};

export function AppLayout() {
  const {
    fonts,
    sidebarSection,
    detailOpen,
    compareOpen,
    previewOpen,
    settingsOpen,
    activationProgress,
    toast,
    clearToast,
    addFolderByPath,
    pickAndAddFolder,
    setActiveModal,
    openSettings,
    setSidebarSection,
    setScanProgress,
    setActivationProgress,
    setUpdateStatus,
    loadFonts,
    refreshSidebarData,
    showToast,
  } = useFontStore(
    useShallow((s) => ({
      fonts: s.fonts,
      sidebarSection: s.sidebarSection,
      detailOpen: s.detailOpen,
      compareOpen: s.compareOpen,
      previewOpen: s.previewOpen,
      settingsOpen: s.settingsOpen,
      activationProgress: s.activationProgress,
      toast: s.toast,
      clearToast: s.clearToast,
      addFolderByPath: s.addFolderByPath,
      pickAndAddFolder: s.pickAndAddFolder,
      setActiveModal: s.setActiveModal,
      openSettings: s.openSettings,
      setSidebarSection: s.setSidebarSection,
      setScanProgress: s.setScanProgress,
      setActivationProgress: s.setActivationProgress,
      setUpdateStatus: s.setUpdateStatus,
      loadFonts: s.loadFonts,
      refreshSidebarData: s.refreshSidebarData,
      showToast: s.showToast,
    }))
  );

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
          openSettings();
        }
      } else if (!isInput && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openSettings, pickAndAddFolder, setSidebarSection]);

  // Subscribe to main-process events (scan progress, file watcher, updater, app menu)
  React.useEffect(() => {
    const offScan = api.on.scanProgress((ev) => {
      setScanProgress(ev.done ? null : ev);
    });
    const offActivation = api.on.activationProgress((ev) => {
      setActivationProgress(ev.done ? null : ev);
      if (ev.done) {
        void api.activation
          .listActivated()
          .then((list) => {
            useFontStore.setState({ activatedFonts: list.map((f) => f.id) });
          })
          .catch(() => {});
      }
    });
    const offWatch = api.on.watchEvent(() => {
      void refreshSidebarData();
      void loadFonts();
    });
    const offUpdater = api.on.updateStatus((ev) => {
      setUpdateStatus(ev);
      if (ev.status === 'available' && ev.version) {
        showToast('info', `Fontastic v${ev.version} is available — open Settings to update`);
      } else if (ev.status === 'downloaded' && ev.version) {
        showToast('success', `Fontastic v${ev.version} downloaded — open Settings to install`);
      }
    });
    const offMenu = api.on.menuAction((action) => {
      if (action === 'add-folder') void pickAndAddFolder();
      else if (action === 'open-settings') openSettings();
      else if (action === 'show-onboarding') setActiveModal('onboarding');
      else if (action === 'show-help') setActiveModal('help');
      else if (action === 'focus-search') searchInputRef.current?.focus();
      else if (action === 'open-google-fonts') void setSidebarSection('google');
    });

    return () => {
      offScan();
      offActivation();
      offWatch();
      offUpdater();
      offMenu();
    };
  }, [
    loadFonts,
    openSettings,
    pickAndAddFolder,
    refreshSidebarData,
    setActivationProgress,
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
    if (settingsOpen) return <SettingsView />;
    if (previewOpen) return <FontPreviewView />;
    if (compareOpen) return <CompareView />;
    if (detailOpen) return <FontDetail />;
    if (sidebarSection === 'google') return <GoogleFontsBrowser />;
    if (sidebarSection === 'corrupt') return <CorruptFontsView />;
    if (sidebarSection === 'duplicates') return <DuplicatesView />;
    return <FontList fonts={fonts} />;
  };

  return (
    <div
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => void handleDrop(e)}
    >
      <TitleBar searchInputRef={searchInputRef} />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />

        <div className="flex flex-1 min-w-0 flex-col bg-background">
          <BreadcrumbsBar />

          {!settingsOpen &&
            !previewOpen &&
            !compareOpen &&
            !detailOpen &&
            sidebarSection !== 'google' &&
            sidebarSection !== 'corrupt' &&
            sidebarSection !== 'duplicates' && <FilterPanel />}

          <div className="flex flex-1 min-h-0 overflow-hidden">
            <React.Suspense
              fallback={
                <div className="flex flex-1 items-center justify-center">
                  <LogoSpinner className="h-6 w-6 text-muted-foreground" />
                </div>
              }
            >
              {renderMainContent()}
            </React.Suspense>
          </div>
        </div>
      </div>

      <FooterBar />

      {draggingFolder && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/45">
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-8 py-6 shadow-2xl">
            <Upload className="h-8 w-8 text-foreground" />
            <div className="text-sm font-semibold">Drop folder to import fonts</div>
          </div>
        </div>
      )}

      {(toast || (activationProgress && !activationProgress.done)) && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-14 z-[60] flex flex-col items-center gap-2 px-4"
        >
          <ActivationProgressBanner />

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                'pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full px-4 py-2 text-xs font-medium shadow-2xl',
                TOAST_STYLES[toast.type].container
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
                type="button"
                onClick={clearToast}
                className={cn('ml-1 rounded-full p-0.5', TOAST_STYLES[toast.type].closeButton)}
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      <React.Suspense fallback={null}>
        <OnboardingModal />
        <HelpModal />
      </React.Suspense>
    </div>
  );
}
