import { Check, Download, Loader2, Monitor, Moon, RefreshCw, ShieldCheck, Sun, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  BG_MODELS,
  downloadOptionalBgModel,
  isBgModelCachedInBrowser,
  type BgModelId,
} from '../config/bgModels';
import { isTauriRuntime } from '../engine/native';
import { TRANSLATIONS, type UiLanguage } from '../i18n/translations';
import { type ThemeMode, useAppStore } from '../store/useAppStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AboutSafetyPanel, RingSettingsPanel } from './RingSettingsPanel';

interface OfflineCheckItem {
  id: string;
  label: string;
  urls: string[];
  ready: boolean;
}

const OFFLINE_BUNDLES: Omit<OfflineCheckItem, 'ready'>[] = [
  {
    id: 'qpdf',
    label: 'qpdf WASM (AES-256 Encrypt / Decrypt)',
    urls: ['/wasm/qpdf.wasm'],
  },
  {
    id: 'tess-core',
    label: 'Tesseract OCR Engine & Core WASM',
    urls: ['/tesseract/worker.min.js', '/tesseract/core/tesseract-core-simd-lstm.wasm.js'],
  },
  {
    id: 'tess-eng',
    label: 'OCR Pack: English (eng)',
    urls: ['/tesseract/lang/eng.traineddata.gz'],
  },
  {
    id: 'tess-hin',
    label: 'OCR Pack: Hindi (hin)',
    urls: ['/tesseract/lang/hin.traineddata.gz'],
  },
  {
    id: 'tess-guj',
    label: 'OCR Pack: Gujarati (guj)',
    urls: ['/tesseract/lang/guj.traineddata.gz'],
  },
  {
    id: 'bg-removal',
    label: 'Background Removal (ISNet ONNX + WASM)',
    urls: ['/bg-removal/resources.json'],
  },
];

export function SettingsModal({ onOpenDocs }: { onOpenDocs?: () => void } = {}) {
  const open = useAppStore((s) => s.settingsOpen);
  const setOpen = useAppStore((s) => s.setSettingsOpen);
  const settingsTab = useAppStore((s) => s.settingsTab);
  const setSettingsTab = useAppStore((s) => s.setSettingsTab);
  const themeMode = useAppStore((s) => s.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const autoDownload = useAppStore((s) => s.autoDownload);
  const setAutoDownload = useAppStore((s) => s.setAutoDownload);
  const autoUseResultAsCurrent = useAppStore((s) => s.autoUseResultAsCurrent);
  const setAutoUseResultAsCurrent = useAppStore((s) => s.setAutoUseResultAsCurrent);
  const recentsCount = useWorkspaceStore((s) => s.recents.length);
  const clearRecents = useWorkspaceStore((s) => s.clearRecents);

  const [offlineItems, setOfflineItems] = useState<OfflineCheckItem[]>([]);
  const [swActive, setSwActive] = useState(false);
  const [cachingAll, setCachingAll] = useState(false);
  const [cacheError, setCacheError] = useState<string | null>(null);
  const [bgCached, setBgCached] = useState<Record<BgModelId, boolean>>({
    isnet_quint8: true,
    isnet_fp16: false,
    isnet: false,
  });
  const [downloadingBg, setDownloadingBg] = useState<BgModelId | null>(null);
  const [bgDownloadPct, setBgDownloadPct] = useState(0);
  const t = TRANSLATIONS[language];
  const isTauri = isTauriRuntime();

  const checkOfflineStatus = useCallback(async () => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        setSwActive(Boolean(reg?.active || navigator.serviceWorker.controller));
      }
    } catch {
      setSwActive(false);
    }

    const checked: OfflineCheckItem[] = [];
    for (const bundle of OFFLINE_BUNDLES) {
      let ok = true;
      for (const url of bundle.urls) {
        try {
          const cached = typeof caches !== 'undefined' ? await caches.match(url) : undefined;
          if (!cached) {
            const resp = await fetch(url, { method: 'HEAD' });
            if (!resp.ok) ok = false;
          }
        } catch {
          ok = false;
        }
      }
      checked.push({ ...bundle, ready: ok });
    }
    setOfflineItems(checked);
    const nextBg: Record<BgModelId, boolean> = {
      isnet_quint8: await isBgModelCachedInBrowser('isnet_quint8'),
      isnet_fp16: await isBgModelCachedInBrowser('isnet_fp16'),
      isnet: await isBgModelCachedInBrowser('isnet'),
    };
    setBgCached(nextBg);
  }, []);

  useEffect(() => {
    if (open) {
      checkOfflineStatus();
    }
  }, [open, checkOfflineStatus]);

  const handlePrecacheAll = async () => {
    setCachingAll(true);
    setCacheError(null);
    try {
      const urlsToWarm = new Set<string>();
      for (const bundle of OFFLINE_BUNDLES) {
        bundle.urls.forEach((u) => urlsToWarm.add(u));
      }
      // Also warm all bg-removal chunks listed in resources.json
      try {
        const res = await fetch('/bg-removal/resources.json');
        if (res.ok) {
          const map = (await res.json()) as Record<string, { chunks?: { name: string }[] }>;
          Object.values(map).forEach((entry) => {
            entry.chunks?.forEach((c) => urlsToWarm.add(`/bg-removal/${c.name}`));
          });
        }
      } catch {
        // ignore
      }
      // Warm tesseract wasm core files
      [
        '/tesseract/core/tesseract-core-lstm.wasm',
        '/tesseract/core/tesseract-core-lstm.wasm.js',
        '/tesseract/core/tesseract-core-simd-lstm.wasm',
        '/tesseract/core/tesseract-core-simd-lstm.wasm.js',
      ].forEach((u) => urlsToWarm.add(u));

      const cache = typeof caches !== 'undefined' ? await caches.open('droppdf-offline-v1') : null;
      for (const url of urlsToWarm) {
        const resp = await fetch(url);
        if (resp.ok && cache) {
          await cache.put(url, resp.clone());
        }
      }
      await checkOfflineStatus();
    } catch (err) {
      setCacheError(err instanceof Error ? err.message : 'Failed warming offline cache.');
    } finally {
      setCachingAll(false);
    }
  };

  if (!open) return null;

  const themes: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: 'system', label: t.themeSystem, icon: Monitor },
    { id: 'light', label: t.themeLight, icon: Sun },
    { id: 'dark', label: t.themeDark, icon: Moon },
  ];

  const langs: { id: UiLanguage; label: string }[] = [
    { id: 'en', label: 'English' },
    { id: 'gu', label: 'ગુજરાતી (Gujarati)' },
    { id: 'hi', label: 'हिन्दी (Hindi)' },
  ];

  const effectiveTab = isTauri ? settingsTab : 'general';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
    >
      <div
        className={`win-card w-full ${
          effectiveTab === 'ring' ? 'max-w-3xl' : 'max-w-lg'
        } max-h-[88vh] overflow-y-auto p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border)]">
          <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.settingsTitle}</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isTauri && (
          <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-[12px] bg-[var(--color-surface-muted)]">
            {(
              [
                { id: 'general', label: 'General' },
                { id: 'ring', label: 'Ring' },
                { id: 'about', label: 'About & Safety' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSettingsTab(tab.id)}
                className={`rounded-[9px] py-2 text-xs font-semibold transition cursor-pointer ${
                  effectiveTab === tab.id
                    ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {effectiveTab === 'ring' && isTauri ? (
          <div className="mt-5">
            <RingSettingsPanel />
          </div>
        ) : effectiveTab === 'about' && isTauri ? (
          <div className="mt-5">
            <AboutSafetyPanel />
          </div>
        ) : (
        <div className="mt-5 space-y-6">
          {/* Theme selector */}
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text)] mb-2">
              {t.themeLabel}
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-[12px] bg-[var(--color-surface-muted)]">
              {themes.map((item) => {
                const Icon = item.icon;
                const active = themeMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setThemeMode(item.id)}
                    className={`flex items-center justify-center gap-2 rounded-[9px] py-2 text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language selector */}
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text)] mb-2">
              {t.languageLabel}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {langs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLanguage(item.id)}
                  className={`rounded-[10px] border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                    language === item.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/60'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Output behavior */}
          <div className="space-y-2.5">
            <label className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--color-border)] p-3.5 cursor-pointer">
              <span className="text-xs font-medium text-[var(--color-text)]">
                {t.autoDownloadLabel}
              </span>
              <input
                type="checkbox"
                checked={autoDownload}
                onChange={(e) => setAutoDownload(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--color-border)] p-3.5 cursor-pointer">
              <span className="text-xs font-medium text-[var(--color-text)]">
                {t.workspace.autoUseResultLabel}
              </span>
              <input
                type="checkbox"
                checked={autoUseResultAsCurrent}
                onChange={(e) => setAutoUseResultAsCurrent(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)] cursor-pointer"
              />
            </label>
          </div>

          {/* Shared Recent Files */}
          <div className="rounded-[12px] border border-[var(--color-border)] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[var(--color-text)]">
                  {t.workspace.recentFilesTitle} ({recentsCount})
                </h3>
                <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                  {isTauri ? t.workspace.recentsDesktopHint : t.workspace.recentsWebHint}
                </p>
              </div>
              <button
                type="button"
                disabled={recentsCount === 0}
                onClick={clearRecents}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-text)] hover:border-red-500/60 hover:text-red-600 disabled:opacity-40 shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{t.workspace.clearRecentFiles}</span>
              </button>
            </div>
          </div>

          {/* Offline Status Panel */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[var(--color-text)]">Offline Status</h3>
              <span className="text-[11px] font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                Service Worker: {swActive ? 'Active' : 'Registering / Dev'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              All WASM engines, OCR traineddata packs (eng/hin/guj), and the background-removal model are bundled locally with zero CDN dependencies.
            </p>
            <div className="mt-3 space-y-1.5">
              {offlineItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-[10px] border border-[var(--color-border)] px-3 py-2"
                >
                  <span className="text-xs font-medium text-[var(--color-text)]">{item.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      item.ready
                        ? 'text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'text-[var(--color-text-muted)]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{item.ready ? 'Ready Offline' : 'Not Verified'}</span>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={cachingAll}
                onClick={handlePrecacheAll}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-surface-muted)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-primary)] hover:text-white transition cursor-pointer"
              >
                {cachingAll ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{cachingAll ? 'Caching local bundles...' : 'Pre-cache All Offline Assets'}</span>
              </button>
            </div>
            {cacheError && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">{cacheError}</p>
            )}

            {/* Optional Background Removal Model Packs */}
            <div className="mt-4 pt-4 border-t border-[var(--color-border)] space-y-2">
              <h4 className="text-xs font-semibold text-[var(--color-text)]">
                {t.bgRemoval.offlinePacksTitle}
              </h4>
              {BG_MODELS.map((m) => {
                const ready = bgCached[m.id];
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--color-text)] truncate">
                        {m.name}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        {m.sizeLabel}
                      </p>
                    </div>
                    {ready ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.bgRemoval.bundledReady}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={downloadingBg !== null}
                        onClick={async () => {
                          setDownloadingBg(m.id);
                          setBgDownloadPct(0);
                          setCacheError(null);
                          try {
                            await downloadOptionalBgModel(m.id, (pct) => setBgDownloadPct(pct));
                            setBgCached((prev) => ({ ...prev, [m.id]: true }));
                          } catch (err) {
                            setCacheError(
                              err instanceof Error ? err.message : 'Failed downloading model pack.',
                            );
                          } finally {
                            setDownloadingBg(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-surface-muted)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-text)] hover:bg-[var(--color-primary)] hover:text-white disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        {downloadingBg === m.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>{bgDownloadPct}%</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3 h-3" />
                            <span>{t.bgRemoval.downloadPackBtn}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Privacy & Runtime info */}
          <div className="rounded-[12px] bg-[var(--color-surface-muted)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
              <ShieldCheck className="w-4 h-4 text-[var(--color-primary)]" />
              <span>{t.privacyBadge}</span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
              Active Engine: <strong>{isTauri ? 'Native Desktop (Tauri)' : 'Browser Web Worker & WASM'}</strong>.
              Zero analytics, zero cookies, zero file uploads.
            </p>
            <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex items-center justify-between">
              <span className="text-xs text-[var(--color-text-muted)]">Guides, limits &amp; troubleshooting</span>
              <a
                href="/docs"
                onClick={(e) => {
                  if (onOpenDocs) {
                    e.preventDefault();
                    setOpen(false);
                    onOpenDocs();
                  }
                }}
                className="text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
              >
                Open {t.navDocs}
              </a>
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
