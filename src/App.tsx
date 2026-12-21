import { ArrowLeft, Moon, ShieldCheck, Sun, UploadCloud } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { FirstRunAutostartDialog } from './components/FirstRunAutostartDialog';
import { OnboardingTooltip } from './components/OnboardingTooltip';
import { OfflineStatusNotice, PWAInstallButton } from './components/PWAInstallButton';
import { RadialDropRing } from './components/RadialDropRing';
import { ResultsDrawer } from './components/ResultsDrawer';
import { SettingsModal } from './components/SettingsModal';
import { toRingToolDefinition } from './config/ringSettings';
import { EncodeExternalDialog } from './encode/EncodeExternalDialog';
import { isTauriRuntime } from './engine/native';
import type { ToolId } from './engine/types';
import { TRANSLATIONS } from './i18n/translations';
import { getPlatform } from './platform';
import { useAppStore } from './store/useAppStore';
import {
  createWorkFileFromDesktopPath,
  createWorkFileFromFile,
  useWorkspaceStore,
} from './store/useWorkspaceStore';
import { filesToEngineInputs } from './utils/fileUtils';

const LazyLandingPage = lazy(() =>
  import('./components/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const LazySimulateRingPage = lazy(() =>
  import('./components/SimulateRingPage').then((m) => ({ default: m.SimulateRingPage })),
);
const LazyDesktopRingOverlay = lazy(() =>
  import('./components/DesktopRingOverlay').then((m) => ({ default: m.DesktopRingOverlay })),
);
const LazyHomeDashboard = lazy(() =>
  import('./components/HomeDashboard').then((m) => ({ default: m.HomeDashboard })),
);
const LazyToolWorkspace = lazy(() =>
  import('./components/ToolWorkspace').then((m) => ({ default: m.ToolWorkspace })),
);
const LazySelfTestPage = lazy(() =>
  import('./components/SelfTestPage').then((m) => ({ default: m.SelfTestPage })),
);
const LazyDocsPage = lazy(() =>
  import('./components/DocsPage').then((m) => ({ default: m.DocsPage })),
);
const LazyEncodeRoute = lazy(() =>
  import('./encode/EncodeRoute').then((m) => ({ default: m.EncodeRoute })),
);

type AppRoute = '/' | '/app' | '/docs' | '/encode' | '/simulate-ring' | '/selftest';

function isStandaloneOrDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  if (isTauriRuntime()) return true;
  const navStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
  const displayStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return navStandalone || displayStandalone;
}

function resolveRoute(pathname: string): AppRoute {
  if (import.meta.env.DEV && pathname === '/selftest') return '/selftest';
  if (pathname === '/docs') return '/docs';
  if (pathname === '/encode' || pathname.startsWith('/encode/')) return '/encode';
  if (pathname === '/simulate-ring') return '/simulate-ring';
  if (pathname === '/app') return '/app';
  if (pathname === '/' && isStandaloneOrDesktop()) return '/app';
  return '/';
}

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center text-sm text-[var(--color-text-muted)]">
      Loading local workspace...
    </div>
  );
}

export default function App() {
  const themeMode = useAppStore((s) => s.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const language = useAppStore((s) => s.language);
  const activeToolId = useAppStore((s) => s.activeToolId);
  const goHome = useAppStore((s) => s.goHome);
  const openTool = useAppStore((s) => s.openTool);
  const openRing = useAppStore((s) => s.openRing);
  const addStagedFiles = useAppStore((s) => s.addStagedFiles);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const setSettingsTab = useAppStore((s) => s.setSettingsTab);
  const setResultsOpen = useAppStore((s) => s.setResultsOpen);
  const setOnboardingStep = useAppStore((s) => s.setOnboardingStep);
  const resultsCount = useAppStore((s) => s.results.length);

  const isOverlayWindow =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('window') === 'ring-overlay';

  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? resolveRoute(window.location.pathname) : '/',
  );
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showFirstRunAutostart, setShowFirstRunAutostart] = useState(false);
  const [encodeDialogOpen, setEncodeDialogOpen] = useState(false);
  const dragCounter = useRef(0);
  const t = TRANSLATIONS[language];

  const navigateTo = useCallback((nextPath: AppRoute, replace = false) => {
    if (typeof window !== 'undefined') {
      if (replace) window.history.replaceState({}, '', nextPath);
      else if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    }
    setRoute(nextPath);
  }, []);

  const handleOpenEncode = useCallback(() => {
    if (isStandaloneOrDesktop()) {
      setEncodeDialogOpen(true);
      return;
    }
    navigateTo('/encode');
  }, [navigateTo]);

  // Redirect standalone PWA / Tauri root '/' directly to '/app' and restore static 404 SPA redirects
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const pendingRedirect = sessionStorage.getItem('droppdf:spa-redirect');
      if (pendingRedirect) {
        sessionStorage.removeItem('droppdf:spa-redirect');
        const nextRoute = resolveRoute(pendingRedirect.split('?')[0].split('#')[0]);
        navigateTo(nextRoute, true);
        return;
      }
    } catch {
      // ignore sessionStorage failures
    }
    if (window.location.pathname === '/' && isStandaloneOrDesktop()) {
      navigateTo('/app', true);
    }
  }, [navigateTo]);

  // Listen for browser back/forward history changes
  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Sync light/dark theme class on <html>
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const useDark =
        themeMode === 'dark' || (themeMode === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', useDark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themeMode]);

  // Register global Ctrl+Shift+D shortcut, desktop launch arguments, first-run prompt, and tray open requests
  useEffect(() => {
    if (isOverlayWindow) return;
    const platform = getPlatform();
    const unregisterHotkey = platform.registerHotkey('Ctrl+Shift+D', () => {
      openRing(window.innerWidth / 2, window.innerHeight / 2, []);
    });

    const handleLaunchPaths = async (
      paths: string[],
      toolKey?: string | null,
      options?: Record<string, unknown>,
    ) => {
      const wsStore = useWorkspaceStore.getState();
      let resolvedToolId: ToolId | null = null;
      if (toolKey) {
        resolvedToolId = toRingToolDefinition(toolKey as Parameters<typeof toRingToolDefinition>[0]).id;
        if (options && Object.keys(options).length > 0) {
          wsStore.setPendingToolOptions(resolvedToolId, options);
        }
      }

      if (paths.length > 0) {
        // Put desktop paths directly into the shared workspace store (read on demand by the tool)
        const workFiles = paths.map((p) => createWorkFileFromDesktopPath(p));
        const byKind = new Map<typeof workFiles[number]['kind'], typeof workFiles>();
        for (const wf of workFiles) {
          const arr = byKind.get(wf.kind) || [];
          arr.push(wf);
          byKind.set(wf.kind, arr);
        }
        for (const [kind, list] of byKind.entries()) {
          wsStore.setCurrent(kind, list);
        }

        if (platform.readFilesFromPaths) {
          try {
            const files = await platform.readFilesFromPaths(paths);
            if (files.length > 0) {
              const inputs = await filesToEngineInputs(files);
              navigateTo('/app', true);
              if (resolvedToolId) {
                openTool(resolvedToolId, inputs);
              } else {
                openRing(window.innerWidth / 2, window.innerHeight / 2, inputs);
              }
              return;
            }
          } catch {
            // Fall through and still open the tool so workspace card can show "File not found"
          }
        }
      }

      if (resolvedToolId) {
        navigateTo('/app', true);
        openTool(resolvedToolId, []);
      }
    };

    if (platform.getInitialLaunchRequest) {
      platform.getInitialLaunchRequest().then((req) => {
        if (req.paths.length > 0 || req.toolId) {
          handleLaunchPaths(req.paths, req.toolId, req.options);
        }
      });
    } else {
      platform.getInitialLaunchFiles().then(async (files) => {
        if (files.length > 0) {
          const wsStore = useWorkspaceStore.getState();
          const wfList = files.map((f) => createWorkFileFromFile(f));
          const byKind = new Map<typeof wfList[number]['kind'], typeof wfList>();
          for (const wf of wfList) {
            const arr = byKind.get(wf.kind) || [];
            arr.push(wf);
            byKind.set(wf.kind, arr);
          }
          for (const [kind, list] of byKind.entries()) {
            wsStore.setCurrent(kind, list);
          }
          const inputs = await filesToEngineInputs(files);
          navigateTo('/app', true);
          openRing(window.innerWidth / 2, window.innerHeight / 2, inputs);
        }
      });
    }

    const unlistenOpen = platform.listenMainOpenRequest?.(async (payload) => {
      if (payload.openSettingsRing) {
        navigateTo('/app', true);
        setSettingsTab('ring');
        setSettingsOpen(true);
        return;
      }
      await handleLaunchPaths(payload.paths || [], payload.toolId, payload.options);
    });

    const unlistenOpenTool = platform.listenOpenToolWithFiles?.(async (payload) => {
      await handleLaunchPaths(payload.paths || [], payload.toolId, payload.options);
    });

    if (isTauriRuntime()) {
      platform.getRingSettings().then((s) => {
        if (!s.firstRunAutostartPrompted) {
          setShowFirstRunAutostart(true);
        }
      });
    }

    return () => {
      unregisterHotkey();
      unlistenOpen?.();
      unlistenOpenTool?.();
    };
  }, [isOverlayWindow, openRing, openTool, navigateTo, setSettingsOpen, setSettingsTab]);

  // Global drag-and-drop listeners anywhere in the viewport
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      dragCounter.current += 1;
      setIsDraggingOver(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      dragCounter.current = Math.max(0, dragCounter.current - 1);
      if (dragCounter.current === 0) setIsDraggingOver(false);
    };

    const onDrop = async (e: DragEvent) => {
      if (!e.dataTransfer?.files?.length) {
        dragCounter.current = 0;
        setIsDraggingOver(false);
        return;
      }
      e.preventDefault();
      dragCounter.current = 0;
      setIsDraggingOver(false);
      const rawFiles = Array.from(e.dataTransfer.files);
      const wsStore = useWorkspaceStore.getState();
      const wfList = rawFiles.map((f) => createWorkFileFromFile(f));
      const byKind = new Map<typeof wfList[number]['kind'], typeof wfList>();
      for (const wf of wfList) {
        const arr = byKind.get(wf.kind) || [];
        arr.push(wf);
        byKind.set(wf.kind, arr);
      }
      const isMultiRoute = route === '/app' && (activeToolId === 'merge' || activeToolId === 'imagesToPdf');
      for (const [kind, list] of byKind.entries()) {
        if (isMultiRoute && (kind === 'pdf' || kind === 'image')) {
          wsStore.addToCurrent(kind, list);
        } else {
          wsStore.setCurrent(kind, list);
        }
      }
      const inputs = await filesToEngineInputs(rawFiles);
      if (route === '/app' && activeToolId) {
        addStagedFiles(inputs);
      } else {
        openRing(e.clientX, e.clientY, inputs);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [route, activeToolId, addStagedFiles, openRing]);

  const toggleQuickTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setThemeMode(isCurrentlyDark ? 'light' : 'dark');
  };

  const handleOpenToolFromLanding = useCallback(
    (toolId: ToolId) => {
      openTool(toolId);
      navigateTo('/app');
    },
    [openTool, navigateTo],
  );

  const handleSelectRingTool = useCallback(
    (toolId: ToolId) => {
      const files = useAppStore.getState().ring.files;
      openTool(toolId, files.length ? files : undefined);
      if (route !== '/app') {
        navigateTo('/app');
      }
    },
    [openTool, route, navigateTo],
  );

  if (isOverlayWindow) {
    return (
      <Suspense fallback={null}>
        <LazyDesktopRingOverlay />
      </Suspense>
    );
  }

  if (route === '/selftest') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LazySelfTestPage onBack={() => navigateTo('/app')} />
      </Suspense>
    );
  }

  if (route === '/encode') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LazyEncodeRoute onBackToApp={() => navigateTo(isStandaloneOrDesktop() ? '/app' : '/')} />
      </Suspense>
    );
  }

  return (
    <>
      {route === '/' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyLandingPage
            onOpenApp={() => {
              goHome();
              navigateTo('/app');
            }}
            onOpenTool={handleOpenToolFromLanding}
            onOpenDocs={() => navigateTo('/docs')}
            onOpenEncode={handleOpenEncode}
          />
        </Suspense>
      )}

      {route === '/docs' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyDocsPage
            onBackHome={() => navigateTo(isStandaloneOrDesktop() ? '/app' : '/')}
            onOpenApp={() => {
              goHome();
              navigateTo('/app');
            }}
            onOpenTool={handleOpenToolFromLanding}
          />
        </Suspense>
      )}

      {route === '/simulate-ring' && (
        <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
          <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
            <div className="mx-auto max-w-[1040px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('/')}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Overview</span>
                </button>
                <span className="text-base font-bold tracking-tight">DropPDF Ring Simulator</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label="Toggle light or dark theme"
                  className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
                >
                  <Sun className="w-4 h-4 hidden dark:block" />
                  <Moon className="w-4 h-4 block dark:hidden" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    goHome();
                    navigateTo('/app');
                  }}
                  className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Open Workspace
                </button>
              </div>
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1040px] px-4 sm:px-6 py-8">
            <Suspense fallback={<RouteFallback />}>
              <LazySimulateRingPage />
            </Suspense>
          </main>
        </div>
      )}

      {route === '/app' && (
        <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
          {/* Three-Zone Top Bar */}
          <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
            <div className="mx-auto max-w-[1320px] px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
              {/* Zone 1: Single text element wordmark */}
              <button
                type="button"
                onClick={goHome}
                className="text-lg font-bold tracking-tight text-[var(--color-text)] hover:text-[var(--color-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                DropPDF
              </button>

              {/* Zone 2: Concise single-line navigation links */}
              <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--color-text-muted)]">
                <button
                  type="button"
                  onClick={goHome}
                  className="hover:text-[var(--color-text)] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.navTools}
                </button>
                <button
                  type="button"
                  onClick={() => setResultsOpen(true)}
                  className="hover:text-[var(--color-text)] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  {t.navResults} ({resultsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="hover:text-[var(--color-text)] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.navSettings}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('/docs')}
                  className="hover:text-[var(--color-text)] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.navDocs}
                </button>
                <button
                  type="button"
                  onClick={handleOpenEncode}
                  className="hover:text-[var(--color-text)] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.encode.navLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardingStep(0)}
                  className="hover:text-[var(--color-text)] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.navGuide}
                </button>
              </nav>

              {/* Zone 3: Primary action + theme toggle */}
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label="Toggle light or dark theme"
                  className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text)] hover:border-[var(--color-primary)] transition-colors cursor-pointer"
                >
                  <Sun className="w-4 h-4 hidden dark:block" />
                  <Moon className="w-4 h-4 block dark:hidden" />
                </button>
                <PWAInstallButton label={t.installApp} />
              </div>
            </div>
          </header>

          {/* Always-visible Privacy Bar + Mobile Quick Links */}
          <div className="border-b border-[var(--color-border)]/70 bg-[var(--color-surface)]/70">
            <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="inline-flex items-center gap-2 font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{t.privacyBadge}</span>
              </div>

              <div className="flex md:hidden items-center gap-4 text-xs font-medium text-[var(--color-text-muted)]">
                <button type="button" onClick={goHome} className="hover:text-[var(--color-text)] cursor-pointer">
                  {t.navTools}
                </button>
                <button type="button" onClick={() => setResultsOpen(true)} className="hover:text-[var(--color-text)] cursor-pointer">
                  {t.navResults} ({resultsCount})
                </button>
                <button type="button" onClick={() => setSettingsOpen(true)} className="hover:text-[var(--color-text)] cursor-pointer">
                  {t.navSettings}
                </button>
                <button type="button" onClick={() => navigateTo('/docs')} className="hover:text-[var(--color-text)] cursor-pointer">
                  {t.navDocs}
                </button>
                <button type="button" onClick={handleOpenEncode} className="hover:text-[var(--color-text)] cursor-pointer">
                  {t.encode.navLabel}
                </button>
              </div>
            </div>
          </div>

          {/* Main Content Viewport */}
          <main className="flex-1 mx-auto w-full max-w-[1320px] px-4 sm:px-6 py-6 sm:py-8">
            <Suspense fallback={<RouteFallback />}>
              {activeToolId ? <LazyToolWorkspace /> : <LazyHomeDashboard />}
            </Suspense>
          </main>

          <OnboardingTooltip />
        </div>
      )}

      {/* Drag-over Drop Backdrop */}
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-primary)]/12 backdrop-blur-[2px] border-4 border-dashed border-[var(--color-accent)]">
          <div className="win-card win-glass px-8 py-6 text-center shadow-2xl">
            <UploadCloud className="w-10 h-10 mx-auto text-[var(--color-accent)]" />
            <p className="mt-2 text-base font-semibold text-[var(--color-text)]">
              {route === '/app' && activeToolId
                ? 'Drop to add files to current tool'
                : 'Drop anywhere to open the Tool Ring'}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {t.privacyBadge}
            </p>
          </div>
        </div>
      )}

      {/* Global Overlays & Modals */}
      <RadialDropRing onSelectAppTool={handleSelectRingTool} />
      <SettingsModal onOpenDocs={() => navigateTo('/docs')} />
      <FirstRunAutostartDialog
        open={showFirstRunAutostart}
        onDone={() => setShowFirstRunAutostart(false)}
      />
      <ResultsDrawer />
      <OfflineStatusNotice />
      {encodeDialogOpen && (
        <EncodeExternalDialog
          open={encodeDialogOpen}
          onClose={() => setEncodeDialogOpen(false)}
        />
      )}
    </>
  );
}
