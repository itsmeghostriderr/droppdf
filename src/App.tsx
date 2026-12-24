import { ArrowLeft, Globe, Moon, ShieldCheck, Sun, UploadCloud } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { LanguageSelectorModal } from './components/LanguageSelectorModal';
import { OnboardingTooltip } from './components/OnboardingTooltip';
import { OfflineStatusNotice, PWAInstallButton, PWAUpdateNotice } from './components/PWAInstallButton';
import { SiteFooter } from './components/SiteFooter';
import { SupportButton } from './components/SupportButton';
import { DEFAULT_RING_SETTINGS, toRingToolDefinition } from './config/ringSettings';
import {
  getEncodeRouteBySlug,
  getToolRouteById,
  getToolRouteBySlug,
  PAGE_ROUTES,
  resolveLegacyEncodeHashRedirect,
  type ToolRouteEntry,
} from './config/routes';
import { absoluteUrl, encodeUrl, SITE_NAME } from './config/site';
import { isTauriRuntime } from './engine/native';
import type { ToolId } from './engine/types';
import { getLanguageMeta, getTranslations } from './i18n/translations';
import { getPlatform } from './platform';
import { useAppStore } from './store/useAppStore';
import {
  createWorkFileFromDesktopPath,
  createWorkFileFromFile,
  useWorkspaceStore,
} from './store/useWorkspaceStore';
import { filesToEngineInputs } from './utils/fileUtils';
import { isInstalledApp } from './utils/externalLinks';
import { applyPageMeta } from './utils/seo';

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
const LazyPublicToolPage = lazy(() =>
  import('./components/PublicToolPage').then((m) => ({ default: m.PublicToolPage })),
);
const LazyDownloadPage = lazy(() =>
  import('./components/DownloadPage').then((m) => ({ default: m.DownloadPage })),
);
const LazyNotFoundPage = lazy(() =>
  import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const LazySelfTestPage = lazy(() =>
  import('./components/SelfTestPage').then((m) => ({ default: m.SelfTestPage })),
);
const LazyDocsPage = lazy(() =>
  import('./components/DocsPage').then((m) => ({ default: m.DocsPage })),
);
const LazyPrivacyPage = lazy(() =>
  import('./components/TrustPages').then((m) => ({ default: m.PrivacyPage })),
);
const LazyTermsPage = lazy(() =>
  import('./components/TrustPages').then((m) => ({ default: m.TermsPage })),
);
const LazyAboutPage = lazy(() =>
  import('./components/TrustPages').then((m) => ({ default: m.AboutPage })),
);
const LazyContactPage = lazy(() =>
  import('./components/TrustPages').then((m) => ({ default: m.ContactPage })),
);
const LazyEncodeRoute = lazy(() =>
  import('./encode/EncodeRoute').then((m) => ({ default: m.EncodeRoute })),
);
const LazyRadialDropRing = lazy(() =>
  import('./components/RadialDropRing').then((m) => ({ default: m.RadialDropRing })),
);
const LazySettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
const LazyResultsDrawer = lazy(() =>
  import('./components/ResultsDrawer').then((m) => ({ default: m.ResultsDrawer })),
);
const LazyFirstRunAutostartDialog = lazy(() =>
  import('./components/FirstRunAutostartDialog').then((m) => ({ default: m.FirstRunAutostartDialog })),
);
const LazySupportModal = lazy(() =>
  import('./components/SupportModal').then((m) => ({ default: m.SupportModal })),
);
const LazyExternalLinkDialog = lazy(() =>
  import('./components/ExternalLinkDialog').then((m) => ({ default: m.ExternalLinkDialog })),
);

type ResolvedRoute =
  | { kind: 'home' }
  | { kind: 'app'; tool?: ToolRouteEntry }
  | { kind: 'tool'; tool: ToolRouteEntry }
  | { kind: 'docs' }
  | { kind: 'download' }
  | { kind: 'privacy' }
  | { kind: 'terms' }
  | { kind: 'about' }
  | { kind: 'contact' }
  | { kind: 'encode'; slug?: string }
  | { kind: 'simulate-ring' }
  | { kind: 'selftest' }
  | { kind: 'not-found' };

function normalizePath(raw: string): string {
  const clean = raw.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean || '/';
}

function resolveRoute(pathname: string): ResolvedRoute {
  const p = normalizePath(pathname);
  if (import.meta.env.DEV && p === '/selftest') return { kind: 'selftest' };
  if (p === '/docs') return { kind: 'docs' };
  if (p === '/download') return { kind: 'download' };
  if (p === '/privacy') return { kind: 'privacy' };
  if (p === '/terms') return { kind: 'terms' };
  if (p === '/about') return { kind: 'about' };
  if (p === '/contact') return { kind: 'contact' };
  if (p === '/simulate-ring') return { kind: 'simulate-ring' };
  if (p === '/encode') return { kind: 'encode' };
  if (p.startsWith('/encode/')) {
    const slug = p.slice('/encode/'.length);
    const match = getEncodeRouteBySlug(slug);
    return match ? { kind: 'encode', slug: match.slug } : { kind: 'not-found' };
  }
  if (p.startsWith('/tools/')) {
    const slug = p.slice('/tools/'.length);
    const match = getToolRouteBySlug(slug);
    return match ? { kind: 'tool', tool: match } : { kind: 'not-found' };
  }
  if (p === '/app') return { kind: 'app' };
  if (p.startsWith('/app/')) {
    const slug = p.slice('/app/'.length);
    const match = getToolRouteBySlug(slug);
    return match ? { kind: 'app', tool: match } : { kind: 'not-found' };
  }
  if (p === '/') {
    return isInstalledApp() ? { kind: 'app' } : { kind: 'home' };
  }
  return { kind: 'not-found' };
}

function RouteFallback({ label }: { label?: string }) {
  const language = useAppStore((state) => state.language);
  return (
    <div className="min-h-[60vh] flex items-center justify-center text-sm text-[var(--color-text-muted)]">
      {label || getTranslations(language).common.loadingWorkspace}
    </div>
  );
}

export default function App() {
  const themeMode = useAppStore((s) => s.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const activeToolId = useAppStore((s) => s.activeToolId);
  const goHome = useAppStore((s) => s.goHome);
  const openTool = useAppStore((s) => s.openTool);
  const openRing = useAppStore((s) => s.openRing);
  const addStagedFiles = useAppStore((s) => s.addStagedFiles);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const setSettingsTab = useAppStore((s) => s.setSettingsTab);
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setResultsOpen = useAppStore((s) => s.setResultsOpen);
  const resultsOpen = useAppStore((s) => s.resultsOpen);
  const ringOpen = useAppStore((s) => s.ring.open);
  const supportOpen = useAppStore((s) => s.supportOpen);
  const setOnboardingStep = useAppStore((s) => s.setOnboardingStep);
  const resultsCount = useAppStore((s) => s.results.length);

  const isOverlayWindow =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('window') === 'ring-overlay';

  const [route, setRoute] = useState<ResolvedRoute>(() =>
    typeof window !== 'undefined' ? resolveRoute(window.location.pathname) : { kind: 'home' },
  );
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showFirstRunAutostart, setShowFirstRunAutostart] = useState(false);
  const [encodeDialogOpen, setEncodeDialogOpen] = useState(false);
  const [encodeDialogSlug, setEncodeDialogSlug] = useState<string | undefined>(undefined);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [globalHotkey, setGlobalHotkey] = useState(DEFAULT_RING_SETTINGS.hotkey);
  const hydrateSettingsFromServer = useAppStore((s) => s.hydrateSettingsFromServer);
  const dragCounter = useRef(0);
  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);

  const navigateTo = useCallback((nextPath: string, replace = false) => {
    const clean = normalizePath(nextPath);
    const hashIndex = nextPath.indexOf('#');
    const hash = hashIndex >= 0 ? nextPath.slice(hashIndex) : '';
    const targetUrl = `${clean}${hash}`;
    if (isInstalledApp() && (clean === '/encode' || clean.startsWith('/encode/'))) {
      const slugPart = clean.startsWith('/encode/') ? clean.slice('/encode/'.length) : undefined;
      const match = slugPart ? getEncodeRouteBySlug(slugPart) : undefined;
      setEncodeDialogSlug(match?.slug);
      setEncodeDialogOpen(true);
      return;
    }
    if (typeof window !== 'undefined') {
      if (replace) window.history.replaceState({}, '', targetUrl);
      else if (normalizePath(window.location.pathname) !== clean || window.location.hash !== hash) {
        window.history.pushState({}, '', targetUrl);
      }
    }
    const resolved = resolveRoute(clean);
    setRoute(resolved);
    if (typeof window !== 'undefined' && hash.length > 1) {
      const id = hash.slice(1);
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
    if (resolved.kind === 'app') {
      if (resolved.tool) {
        if (useAppStore.getState().activeToolId !== resolved.tool.id) {
          useAppStore.getState().openTool(resolved.tool.id);
        }
      } else {
        useAppStore.getState().goHome();
      }
    }
  }, []);

  // Desktop (Tauri) and installed PWAs open Encode externally in the browser via dialog; normal web routes inside app.
  const handleOpenEncode = useCallback(
    (slug?: string) => {
      const cleanSlug = typeof slug === 'string' && slug.trim() ? slug.trim() : undefined;
      if (isInstalledApp()) {
        setEncodeDialogSlug(cleanSlug);
        setEncodeDialogOpen(true);
        return;
      }
      navigateTo(cleanSlug ? `/encode/${cleanSlug}` : '/encode');
    },
    [navigateTo],
  );

  // One-time legacy /encode#/slug redirect + standalone root '/' -> '/app' + sync /app/<slug> initial tool
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const legacyEncode = resolveLegacyEncodeHashRedirect(window.location.pathname, window.location.hash);
    if (legacyEncode) {
      navigateTo(legacyEncode, true);
      return;
    }
    const initial = resolveRoute(window.location.pathname);
    if (window.location.pathname === '/' && isInstalledApp()) {
      navigateTo('/app', true);
      return;
    }
    if (initial.kind === 'app' && initial.tool) {
      if (useAppStore.getState().activeToolId !== initial.tool.id) {
        useAppStore.getState().openTool(initial.tool.id);
      }
    }
  }, [navigateTo]);

  // Keep /app/<slug> URL in sync when opening or closing tools inside /app
  useEffect(() => {
    if (typeof window === 'undefined' || isOverlayWindow) return;
    if (route.kind !== 'app') return;
    const targetPath = activeToolId ? getToolRouteById(activeToolId).appPath : '/app';
    if (normalizePath(window.location.pathname) !== targetPath) {
      window.history.pushState({}, '', targetPath);
      setRoute(resolveRoute(targetPath));
    }
  }, [activeToolId, route.kind, isOverlayWindow]);

  // Listen for browser back/forward history changes
  useEffect(() => {
    const onPopState = () => {
      const next = resolveRoute(window.location.pathname);
      setRoute(next);
      if (next.kind === 'app') {
        if (next.tool) {
          useAppStore.getState().openTool(next.tool.id);
        } else {
          useAppStore.getState().goHome();
        }
      } else if (next.kind === 'tool') {
        useAppStore.getState().openTool(next.tool.id);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Hydrate verified settings from Worker signed HttpOnly cookie on initial load
  useEffect(() => {
    void hydrateSettingsFromServer();
  }, [hydrateSettingsFromServer]);

  // Sync <html lang="..." dir="..."> whenever language changes (Arabic uses dir="rtl")
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = langMeta.htmlLang;
    document.documentElement.dir = langMeta.dir;
  }, [langMeta.htmlLang, langMeta.dir]);

  // Update per-page SEO head tags
  useEffect(() => {
    if (isOverlayWindow) return;
    let active = true;
    switch (route.kind) {
      case 'home':
        applyPageMeta({
          title: t.meta.homeTitle,
          description: t.meta.homeDesc,
          path: '/',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: SITE_NAME,
            url: absoluteUrl('/'),
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'All',
            description: t.meta.homeDesc,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          },
        });
        break;
      case 'tool': {
        const toolEntry = route.tool;
        const localizedTool = t.tools[toolEntry.id];
        const localizedTitle =
          language === 'en' ? toolEntry.title : `${localizedTool?.name || toolEntry.name} | ${SITE_NAME}`;
        const localizedDesc =
          language === 'en' ? toolEntry.description : (localizedTool?.description || toolEntry.description);
        applyPageMeta({
          title: localizedTitle,
          description: localizedDesc,
          path: toolEntry.path,
        });
        import('./content/toolPages')
          .then(({ buildToolJsonLd }) => {
            if (!active) return;
            applyPageMeta({
              title: localizedTitle,
              description: localizedDesc,
              path: toolEntry.path,
              jsonLd: buildToolJsonLd(toolEntry),
            });
          })
          .catch(() => {
            // metadata without JSON-LD is already applied
          });
        break;
      }
      case 'docs':
        applyPageMeta({
          title: t.meta.docsTitle,
          description: t.meta.docsDesc,
          path: PAGE_ROUTES.docs.path,
        });
        break;
      case 'download':
        applyPageMeta({
          title: t.meta.downloadTitle,
          description: t.meta.downloadDesc,
          path: PAGE_ROUTES.download.path,
        });
        break;
      case 'privacy':
        applyPageMeta({
          title: t.meta.privacyTitle,
          description: t.meta.privacyDesc,
          path: PAGE_ROUTES.privacy.path,
        });
        break;
      case 'terms':
        applyPageMeta({
          title: t.meta.termsTitle,
          description: t.meta.termsDesc,
          path: PAGE_ROUTES.terms.path,
        });
        break;
      case 'about':
        applyPageMeta({
          title: t.meta.aboutTitle,
          description: t.meta.aboutDesc,
          path: PAGE_ROUTES.about.path,
        });
        break;
      case 'contact':
        applyPageMeta({
          title: t.meta.contactTitle,
          description: t.meta.contactDesc,
          path: PAGE_ROUTES.contact.path,
        });
        break;
      case 'encode': {
        const sub = route.slug ? getEncodeRouteBySlug(route.slug) : undefined;
        applyPageMeta({
          title: sub ? `${sub.title} | DropPDF` : t.meta.encodeTitle,
          description: sub?.description ?? t.meta.encodeDesc,
          path: sub ? sub.path : PAGE_ROUTES.encode.path,
          canonicalUrl: encodeUrl(sub?.slug),
        });
        if (sub && language !== 'en') {
          void import('./encode/encodeLocalization').then(({ getEncodeTranslations }) => {
            if (!active) return;
            const localizedSub = getEncodeTranslations(language).tools[sub.id];
            applyPageMeta({
              title: `${localizedSub.title} | DropPDF`,
              description: localizedSub.summary,
              path: sub.path,
              canonicalUrl: encodeUrl(sub.slug),
            });
          });
        }
        break;
      }
      case 'app': {
        const localizedToolName = route.tool ? (t.tools[route.tool.id]?.name || route.tool.name) : null;
        applyPageMeta({
          title: localizedToolName ? `${localizedToolName} — ${t.meta.workspaceTitle}` : t.meta.workspaceTitle,
          description: t.meta.homeDesc,
          path: route.tool ? route.tool.appPath : '/app',
          noindex: true,
        });
        break;
      }
      case 'simulate-ring':
        applyPageMeta({
          title: t.meta.simulateRingTitle,
          description: t.meta.simulateRingDesc,
          path: '/simulate-ring',
          noindex: true,
        });
        break;
      case 'selftest':
        applyPageMeta({
          title: t.meta.selftestTitle,
          description: t.meta.selftestDesc,
          path: '/selftest',
          noindex: true,
        });
        break;
      case 'not-found':
        applyPageMeta({
          title: t.meta.notFoundTitle,
          description: t.meta.notFoundDesc,
          noindex: true,
        });
        break;
    }
    return () => {
      active = false;
    };
  }, [route, isOverlayWindow, t, language]);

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

  useEffect(() => {
    if (isOverlayWindow) return;
    const platform = getPlatform();
    let active = true;
    const unlistenSettings = platform.listenRingSettingsChanged?.((settings) => {
      setGlobalHotkey(settings.hotkey);
    });
    platform.getRingSettings().then((settings) => {
      if (active) setGlobalHotkey(settings.hotkey);
    });
    return () => {
      active = false;
      unlistenSettings?.();
    };
  }, [isOverlayWindow]);

  useEffect(() => {
    if (isOverlayWindow) return;
    const platform = getPlatform();
    return platform.registerHotkey(globalHotkey, () => {
      openRing(window.innerWidth / 2, window.innerHeight / 2, []);
    });
  }, [globalHotkey, isOverlayWindow, openRing]);

  // Register desktop launch arguments, first-run prompt, and tray open requests
  useEffect(() => {
    if (isOverlayWindow) return;
    const platform = getPlatform();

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
              if (resolvedToolId) {
                openTool(resolvedToolId, inputs);
                navigateTo(getToolRouteById(resolvedToolId).appPath, true);
              } else {
                navigateTo('/app', true);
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
        openTool(resolvedToolId, []);
        navigateTo(getToolRouteById(resolvedToolId).appPath, true);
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
      unlistenOpen?.();
      unlistenOpenTool?.();
    };
  }, [isOverlayWindow, openRing, openTool, navigateTo, setSettingsOpen, setSettingsTab]);

  // Global drag-and-drop listeners anywhere in the viewport (HTML5 + native Tauri OS drops)
  useEffect(() => {
    const hasFileDragType = (dt: DataTransfer | null): boolean => {
      if (!dt?.types) return false;
      const types = Array.from(dt.types);
      return types.some((t) => {
        const lower = t.toLowerCase();
        return lower === 'files' || lower === 'text/uri-list';
      });
    };

    const parseUriListPaths = (raw: string): string[] => {
      const out: string[] = [];
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        if (trimmed.toLowerCase().startsWith('file://')) {
          try {
            const u = new URL(trimmed);
            let p = decodeURIComponent(u.pathname);
            if (/^\/[A-Za-z]:\//.test(p)) p = p.slice(1).replace(/\//g, '\\');
            out.push(p);
          } catch {
            // ignore malformed URI
          }
        }
      }
      return out;
    };

    const ingestDroppedPaths = async (paths: string[], x: number, y: number) => {
      const platform = getPlatform();
      if (!paths.length || !platform.readFilesFromPaths) return;
      try {
        const files = await platform.readFilesFromPaths(paths);
        if (!files.length) return;
        const wsStore = useWorkspaceStore.getState();
        const wfList = paths.map((p) => createWorkFileFromDesktopPath(p));
        const byKind = new Map<typeof wfList[number]['kind'], typeof wfList>();
        for (const wf of wfList) {
          const arr = byKind.get(wf.kind) || [];
          arr.push(wf);
          byKind.set(wf.kind, arr);
        }
        const isMultiRoute =
          (route.kind === 'app' || route.kind === 'tool') &&
          (activeToolId === 'merge' || activeToolId === 'imagesToPdf');
        for (const [kind, list] of byKind.entries()) {
          if (isMultiRoute && (kind === 'pdf' || kind === 'image')) {
            wsStore.addToCurrent(kind, list);
          } else {
            wsStore.setCurrent(kind, list);
          }
        }
        const inputs = await filesToEngineInputs(files);
        if ((route.kind === 'app' || route.kind === 'tool') && activeToolId) {
          addStagedFiles(inputs);
        } else {
          openRing(x || window.innerWidth / 2, y || window.innerHeight / 2, inputs);
        }
      } catch {
        // Ignore unreadable dropped path
      }
    };

    const onDragEnter = (e: DragEvent) => {
      if (!hasFileDragType(e.dataTransfer)) return;
      e.preventDefault();
      dragCounter.current += 1;
      setIsDraggingOver(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFileDragType(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFileDragType(e.dataTransfer)) return;
      dragCounter.current = Math.max(0, dragCounter.current - 1);
      if (dragCounter.current === 0) setIsDraggingOver(false);
    };

    const onDrop = async (e: DragEvent) => {
      const files = e.dataTransfer?.files;
      const uriList = e.dataTransfer?.getData?.('text/uri-list') || '';
      if (!files?.length && !uriList) {
        dragCounter.current = 0;
        setIsDraggingOver(false);
        return;
      }
      e.preventDefault();
      dragCounter.current = 0;
      setIsDraggingOver(false);

      if (!files?.length && uriList) {
        const parsedPaths = parseUriListPaths(uriList);
        if (parsedPaths.length > 0) {
          await ingestDroppedPaths(parsedPaths, e.clientX, e.clientY);
        }
        return;
      }

      const rawFiles = Array.from(files!);
      const wsStore = useWorkspaceStore.getState();
      const wfList = rawFiles.map((f) => createWorkFileFromFile(f));
      const byKind = new Map<typeof wfList[number]['kind'], typeof wfList>();
      for (const wf of wfList) {
        const arr = byKind.get(wf.kind) || [];
        arr.push(wf);
        byKind.set(wf.kind, arr);
      }
      const isMultiRoute =
        (route.kind === 'app' || route.kind === 'tool') &&
        (activeToolId === 'merge' || activeToolId === 'imagesToPdf');
      for (const [kind, list] of byKind.entries()) {
        if (isMultiRoute && (kind === 'pdf' || kind === 'image')) {
          wsStore.addToCurrent(kind, list);
        } else {
          wsStore.setCurrent(kind, list);
        }
      }
      const inputs = await filesToEngineInputs(rawFiles);
      if ((route.kind === 'app' || route.kind === 'tool') && activeToolId) {
        addStagedFiles(inputs);
      } else {
        openRing(e.clientX, e.clientY, inputs);
      }
    };

    const unlistenNativeDrag = isOverlayWindow
      ? undefined
      : getPlatform().listenMainDrag?.((ev) => {
          if (ev.type === 'enter' || ev.type === 'over') {
            setIsDraggingOver(true);
          } else if (ev.type === 'leave') {
            dragCounter.current = 0;
            setIsDraggingOver(false);
          } else if (ev.type === 'drop') {
            dragCounter.current = 0;
            setIsDraggingOver(false);
            if (ev.paths?.length) {
              void ingestDroppedPaths(ev.paths, ev.x ?? window.innerWidth / 2, ev.y ?? window.innerHeight / 2);
            }
          }
        });

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      unlistenNativeDrag?.();
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [isOverlayWindow, route.kind, activeToolId, addStagedFiles, openRing]);

  const toggleQuickTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setThemeMode(isCurrentlyDark ? 'light' : 'dark');
  };

  const handleOpenToolFromLanding = useCallback(
    (toolId: ToolId) => {
      const target = getToolRouteById(toolId);
      openTool(toolId);
      navigateTo(target.path);
    },
    [openTool, navigateTo],
  );

  const handleSelectRingTool = useCallback(
    (toolId: ToolId) => {
      const files = useAppStore.getState().ring.files;
      const target = getToolRouteById(toolId);
      openTool(toolId, files.length ? files : undefined);
      navigateTo(target.appPath);
    },
    [openTool, navigateTo],
  );

  const handleGoHomeWorkspace = useCallback(() => {
    goHome();
    navigateTo('/app');
  }, [goHome, navigateTo]);

  if (isOverlayWindow) {
    return (
      <Suspense fallback={null}>
        <LazyDesktopRingOverlay />
      </Suspense>
    );
  }

  if (route.kind === 'selftest') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LazySelfTestPage onBack={() => navigateTo('/app')} />
      </Suspense>
    );
  }

  if (route.kind === 'encode') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LazyEncodeRoute
          initialSlug={route.slug}
          onBackToApp={() => navigateTo(isInstalledApp() ? '/app' : '/')}
        />
      </Suspense>
    );
  }

  return (
    <>
      {route.kind === 'home' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyLandingPage
            onOpenApp={() => {
              goHome();
              navigateTo('/app');
            }}
            onOpenTool={handleOpenToolFromLanding}
            onOpenDocs={() => navigateTo('/docs')}
            onOpenEncode={handleOpenEncode}
            onOpenDownload={() => navigateTo('/download')}
            onNavigate={navigateTo}
          />
        </Suspense>
      )}

      {route.kind === 'tool' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyPublicToolPage
            routeEntry={route.tool}
            onNavigate={navigateTo}
            onOpenEncode={handleOpenEncode}
          />
        </Suspense>
      )}

      {route.kind === 'download' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyDownloadPage onNavigate={navigateTo} onOpenEncode={handleOpenEncode} />
        </Suspense>
      )}

      {route.kind === 'privacy' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyPrivacyPage onNavigate={navigateTo} onOpenEncode={handleOpenEncode} />
        </Suspense>
      )}

      {route.kind === 'terms' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyTermsPage onNavigate={navigateTo} onOpenEncode={handleOpenEncode} />
        </Suspense>
      )}

      {route.kind === 'about' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyAboutPage onNavigate={navigateTo} onOpenEncode={handleOpenEncode} />
        </Suspense>
      )}

      {route.kind === 'contact' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyContactPage onNavigate={navigateTo} onOpenEncode={handleOpenEncode} />
        </Suspense>
      )}

      {route.kind === 'not-found' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyNotFoundPage onNavigate={navigateTo} onOpenEncode={handleOpenEncode} />
        </Suspense>
      )}

      {route.kind === 'docs' && (
        <Suspense fallback={<RouteFallback />}>
          <LazyDocsPage
            onBackHome={() => navigateTo(isInstalledApp() ? '/app' : '/')}
            onOpenApp={() => {
              goHome();
              navigateTo('/app');
            }}
            onOpenTool={handleOpenToolFromLanding}
            onNavigate={navigateTo}
            onOpenEncode={handleOpenEncode}
          />
        </Suspense>
      )}

      {route.kind === 'simulate-ring' && (
        <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
          <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
            <a href="#main-content" className="skip-to-content">
              {t.a11y.skipToContent}
            </a>
            <div className="mx-auto max-w-[1040px] px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => navigateTo('/')}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t.common.overview}</span>
                </button>
                <span className="text-sm sm:text-base font-bold tracking-tight truncate min-w-0">{t.common.ringSimulator}</span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={t.common.toggleTheme}
                  className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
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
                  className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.common.openWorkspace}
                </button>
              </div>
            </div>
          </header>
          <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1040px] px-4 sm:px-6 py-8">
            <Suspense fallback={<RouteFallback label={t.common.loadingWorkspace} />}>
              <LazySimulateRingPage />
            </Suspense>
          </main>
        </div>
      )}

      {route.kind === 'app' && (
        <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
          {/* Three-Zone Top Bar */}
          <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
            <a href="#main-content" className="skip-to-content">
              {t.a11y.skipToContent}
            </a>
            <div className="mx-auto max-w-[1320px] px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
              <button
                type="button"
                onClick={handleGoHomeWorkspace}
                className="text-base sm:text-lg font-bold tracking-tight text-[var(--color-text)] hover:text-[var(--color-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                DropPDF
              </button>

              <nav className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium text-[var(--color-text-muted)]">
                <button
                  type="button"
                  onClick={handleGoHomeWorkspace}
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
                  onClick={() => handleOpenEncode()}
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

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setLangModalOpen(true)}
                  aria-label={t.common.selectLanguage}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{langMeta.nativeName}</span>
                </button>
                <SupportButton variant="ghost" className="hidden sm:inline-flex" />
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={t.common.toggleTheme}
                  className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text)] hover:border-[var(--color-primary)] transition-colors cursor-pointer"
                >
                  <Sun className="w-4 h-4 hidden dark:block" />
                  <Moon className="w-4 h-4 block dark:hidden" />
                </button>
                <PWAInstallButton label={t.installApp} />
              </div>
            </div>
          </header>

          <div className="border-b border-[var(--color-border)]/70 bg-[var(--color-surface)]/70">
            <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="inline-flex items-center gap-2 font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{t.privacyBadge}</span>
              </div>

              <div className="flex lg:hidden flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                <button type="button" onClick={handleGoHomeWorkspace} className="hover:text-[var(--color-text)] cursor-pointer">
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
                <button type="button" onClick={() => handleOpenEncode()} className="hover:text-[var(--color-text)] cursor-pointer">
                  {t.encode.navLabel}
                </button>
              </div>
            </div>
          </div>

          <main id="main-content" tabIndex={-1} className="flex-1 mx-auto w-full max-w-[1320px] px-4 sm:px-6 py-6 sm:py-8">
            <Suspense fallback={<RouteFallback />}>
              {activeToolId ? <LazyToolWorkspace /> : <LazyHomeDashboard />}
            </Suspense>
          </main>

          <SiteFooter
            maxWidthClass="max-w-[1320px]"
            onNavigate={navigateTo}
            onOpenEncode={handleOpenEncode}
          />

          <OnboardingTooltip />
        </div>
      )}

      {/* Drag-over Drop Backdrop */}
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-primary)]/12 backdrop-blur-[2px] border-4 border-dashed border-[var(--color-accent)]">
          <div className="win-card win-glass max-w-[calc(100vw-32px)] px-6 sm:px-8 py-5 sm:py-6 text-center shadow-2xl">
            <UploadCloud className="w-10 h-10 mx-auto text-[var(--color-accent)]" />
            <p className="mt-2 text-base font-semibold text-[var(--color-text)]">
              {(route.kind === 'app' || route.kind === 'tool') && activeToolId
                ? t.common.dropAddFiles
                : t.common.dropOpenRing}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {t.privacyBadge}
            </p>
          </div>
        </div>
      )}

      {/* Global Overlays & Modals (lazy-loaded on open to keep initial JS lean) */}
      {ringOpen && (
        <Suspense fallback={null}>
          <LazyRadialDropRing onSelectAppTool={handleSelectRingTool} />
        </Suspense>
      )}
      {settingsOpen && (
        <Suspense fallback={null}>
          <LazySettingsModal onOpenDocs={() => navigateTo('/docs')} />
        </Suspense>
      )}
      {supportOpen && (
        <Suspense fallback={null}>
          <LazySupportModal />
        </Suspense>
      )}
      {showFirstRunAutostart && (
        <Suspense fallback={null}>
          <LazyFirstRunAutostartDialog
            open={showFirstRunAutostart}
            onDone={() => setShowFirstRunAutostart(false)}
          />
        </Suspense>
      )}
      {resultsOpen && (
        <Suspense fallback={null}>
          <LazyResultsDrawer />
        </Suspense>
      )}
      <OfflineStatusNotice />
      <PWAUpdateNotice />
      {encodeDialogOpen && (
        <Suspense fallback={null}>
          <LazyExternalLinkDialog
            open={encodeDialogOpen}
            slug={encodeDialogSlug}
            onClose={() => {
              setEncodeDialogOpen(false);
              setEncodeDialogSlug(undefined);
            }}
          />
        </Suspense>
      )}
      <LanguageSelectorModal
        open={langModalOpen}
        value={language}
        uiLanguage={language}
        onSelect={(nextLang) => setLanguage(nextLang)}
        onClose={() => setLangModalOpen(false)}
      />
    </>
  );
}
