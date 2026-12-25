import { Check, Download, Globe, Loader2, Monitor, Moon, RefreshCw, ShieldCheck, Sun, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  BG_MODELS,
  downloadOptionalBgModel,
  isBgModelCachedInBrowser,
  type BgModelId,
} from '../config/bgModels';
import { isTauriRuntime } from '../engine/native';
import { getLanguageMeta, getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { type ThemeMode, useAppStore, type UserSettings } from '../store/useAppStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { Portal } from './Portal';
import { AboutSafetyPanel, RingSettingsPanel } from './RingSettingsPanel';
import { SupportButton } from './SupportButton';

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

function settingsEqual(a: UserSettings, b: UserSettings): boolean {
  return (
    a.themeMode === b.themeMode &&
    a.language === b.language &&
    a.autoDownload === b.autoDownload &&
    a.autoUseResultAsCurrent === b.autoUseResultAsCurrent
  );
}

export function SettingsModal({ onOpenDocs }: { onOpenDocs?: () => void } = {}) {
  const open = useAppStore((s) => s.settingsOpen);
  const setOpen = useAppStore((s) => s.setSettingsOpen);
  const settingsTab = useAppStore((s) => s.settingsTab);
  const setSettingsTab = useAppStore((s) => s.setSettingsTab);
  const themeMode = useAppStore((s) => s.themeMode);
  const language = useAppStore((s) => s.language);
  const autoDownload = useAppStore((s) => s.autoDownload);
  const autoUseResultAsCurrent = useAppStore((s) => s.autoUseResultAsCurrent);
  const saveSettings = useAppStore((s) => s.saveSettings);
  const recentsCount = useWorkspaceStore((s) => s.recents.length);
  const clearRecents = useWorkspaceStore((s) => s.clearRecents);

  const savedSettings: UserSettings = {
    themeMode,
    language,
    autoDownload,
    autoUseResultAsCurrent,
  };

  // Draft state: edits inside Settings never apply to the live app until Save is clicked.
  const [draft, setDraft] = useState<UserSettings>(savedSettings);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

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

  // Active UI strings stay tied to the saved language until Save is clicked.
  const t = getTranslations(language);
  const isTauri = isTauriRuntime();
  const isDirty = !settingsEqual(draft, savedSettings);

  useEffect(() => {
    if (open) {
      setDraft({
        themeMode,
        language,
        autoDownload,
        autoUseResultAsCurrent,
      });
      setSaveError(null);
      setSaveNotice(null);
      setLangModalOpen(false);
    }
  }, [open, themeMode, language, autoDownload, autoUseResultAsCurrent]);

  const handleCancel = useCallback(() => {
    setDraft({
      themeMode,
      language,
      autoDownload,
      autoUseResultAsCurrent,
    });
    setSaveError(null);
    setSaveNotice(null);
    setLangModalOpen(false);
    setOpen(false);
  }, [themeMode, language, autoDownload, autoUseResultAsCurrent, setOpen]);

  useEffect(() => {
    if (!open || langModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, langModalOpen, handleCancel]);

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

  const handleSave = async () => {
    if (!isDirty || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    const res = await saveSettings(draft);
    setSaving(false);
    if (res.ok) {
      const nextT = getTranslations(res.settings?.language ?? draft.language);
      setSaveNotice(nextT.common.saved);
      return;
    }
    if (res.error === 'not_configured') {
      setSaveError(t.common.settingsNotConfigured);
    } else {
      setSaveError(t.common.settingsSaveError);
    }
  };

  const handlePrecacheAll = async () => {
    setCachingAll(true);
    setCacheError(null);
    try {
      const urlsToWarm = new Set<string>();
      for (const bundle of OFFLINE_BUNDLES) {
        bundle.urls.forEach((u) => urlsToWarm.add(u));
      }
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

  const draftLangMeta = getLanguageMeta(draft.language);
  const effectiveTab = isTauri ? settingsTab : 'general';

  return (
    <>
      <Portal>
        <div
          className="fixed inset-0 z-[9990] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
          onClick={handleCancel}
          role="dialog"
          aria-modal="true"
          aria-label={t.settingsTitle}
        >
          <div
            className={`win-card my-auto w-full ${
              effectiveTab === 'ring' ? 'max-w-3xl' : 'max-w-lg'
            } max-h-[calc(100dvh-24px)] flex flex-col overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--color-border)] shrink-0">
              <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text)] min-w-0 truncate">{t.settingsTitle}</h2>
              <button
                type="button"
                onClick={handleCancel}
                className="shrink-0 rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
                aria-label={t.common.closeSettings}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 flex-1 min-h-0">
            {isTauri && (
              <div className="mb-4 grid grid-cols-3 gap-1.5 p-1 rounded-[12px] bg-[var(--color-surface-muted)]">
                {(
                  [
                    { id: 'general', label: t.common.generalTab },
                    { id: 'ring', label: t.common.ringTab },
                    { id: 'about', label: t.common.aboutTab },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSettingsTab(tab.id)}
                    className={`rounded-[9px] px-1.5 py-2 text-xs font-semibold transition cursor-pointer min-w-0 truncate ${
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
              <RingSettingsPanel onClose={handleCancel} />
            ) : effectiveTab === 'about' && isTauri ? (
              <AboutSafetyPanel />
            ) : (
              <div className="space-y-6">
                {/* Theme selector (draft) */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text)] mb-2">
                    {t.themeLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-2 p-1 rounded-[12px] bg-[var(--color-surface-muted)]">
                    {themes.map((item) => {
                      const Icon = item.icon;
                      const active = draft.themeMode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setDraft((d) => ({ ...d, themeMode: item.id }));
                            setSaveNotice(null);
                            setSaveError(null);
                          }}
                          className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-[9px] px-1.5 py-2 text-[11px] sm:text-xs font-medium transition cursor-pointer min-w-0 ${
                            active
                              ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-full">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Language selector trigger (draft) */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text)] mb-2">
                    {t.languageLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => setLangModalOpen(true)}
                    className="w-full win-card flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-4 py-3 text-start hover:border-[var(--color-primary)] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                        <Globe className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--color-text)] truncate" lang={draftLangMeta.htmlLang} dir={draftLangMeta.dir}>
                          {draftLangMeta.nativeName}
                        </div>
                        <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                          {draftLangMeta.englishName}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] shrink-0">
                      {t.common.languageSelectorTitle}
                    </span>
                  </button>
                </div>

                {/* Output behavior (draft) */}
                <div className="space-y-2.5">
                  <label className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--color-border)] p-3.5 cursor-pointer">
                    <span className="text-xs font-medium text-[var(--color-text)]">
                      {t.autoDownloadLabel}
                    </span>
                    <input
                      type="checkbox"
                      checked={draft.autoDownload}
                      onChange={(e) => {
                        setDraft((d) => ({ ...d, autoDownload: e.target.checked }));
                        setSaveNotice(null);
                        setSaveError(null);
                      }}
                      className="h-4 w-4 accent-[var(--color-primary)] cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--color-border)] p-3.5 cursor-pointer">
                    <span className="text-xs font-medium text-[var(--color-text)]">
                      {t.workspace.autoUseResultLabel}
                    </span>
                    <input
                      type="checkbox"
                      checked={draft.autoUseResultAsCurrent}
                      onChange={(e) => {
                        setDraft((d) => ({ ...d, autoUseResultAsCurrent: e.target.checked }));
                        setSaveNotice(null);
                        setSaveError(null);
                      }}
                      className="h-4 w-4 accent-[var(--color-primary)] cursor-pointer"
                    />
                  </label>
                  <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                    {t.common.settingsLocalNote}
                  </p>
                </div>

                {/* Shared Recent Files */}
                <div className="rounded-[12px] border border-[var(--color-border)] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xs font-semibold text-[var(--color-text)]">
                        {t.workspace.recentFilesTitle} ({recentsCount})
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)] break-words">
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[var(--color-text)]">
                      {t.common.offlineStatusTitle}
                    </h3>
                    <span className="text-[11px] font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                      {t.common.serviceWorkerLabel}: {swActive ? t.common.swActive : t.common.swDev}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)] break-words">
                    {t.common.offlineStatusDesc}
                  </p>
                  <div className="mt-3 space-y-1.5">
                    {offlineItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] px-3 py-2"
                      >
                        <span className="text-xs font-medium text-[var(--color-text)] min-w-0 flex-1 break-words">{getUiText(language, item.label)}</span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                            item.ready
                              ? 'text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.ready ? t.common.readyOffline : t.common.notVerified}</span>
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
                      <span>{cachingAll ? t.common.cachingBundles : t.common.precacheAll}</span>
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
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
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
                    {t.common.activeEngine}:{' '}
                    <strong>{isTauri ? t.common.tauriEngine : t.common.browserEngine}</strong>.{' '}
                    {t.common.privacyEngineSummary}
                  </p>
                  <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2">
                    <SupportButton variant="outline" />
                    <a
                      href="/docs"
                      onClick={(e) => {
                        if (onOpenDocs) {
                          e.preventDefault();
                          handleCancel();
                          onOpenDocs();
                        }
                      }}
                      className="text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
                    >
                      {t.common.openDocsPrefix} {t.navDocs}
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer with Save / Cancel for General tab */}
          {effectiveTab === 'general' && (
            <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 sm:px-6 py-3 sm:py-3.5 shrink-0 space-y-2">
              {saveError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400 break-words">
                  {saveError}
                </p>
              )}
              {saveNotice && !saveError && (
                <p role="status" className="text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] break-words">
                  {saveNotice}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                  {isDirty ? t.common.unsavedChanges : ''}
                </span>
                <div className="flex flex-wrap items-center gap-2 ms-auto">
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--color-primary)] transition cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={!isDirty || saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    <span>{saving ? t.common.saving : t.common.save}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
      </Portal>

      <LanguageSelectorModal
        open={langModalOpen}
        value={draft.language}
        uiLanguage={language}
        onSelect={(nextLang) => {
          setDraft((d) => ({ ...d, language: nextLang }));
          setSaveNotice(null);
          setSaveError(null);
        }}
        onClose={() => setLangModalOpen(false)}
      />
    </>
  );
}
