import { create } from 'zustand';
import { isTauriRuntime } from '../engine/native';
import type { EngineFileInput, EngineResult, ToolId } from '../engine/types';
import {
  DEFAULT_LANGUAGE,
  isUiLanguage,
  type UiLanguage,
} from '../i18n/languages';
import { isLanguagePackLoaded, loadLanguagePack } from '../i18n/translations';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface UserSettings {
  themeMode: ThemeMode;
  language: UiLanguage;
  autoDownload: boolean;
  autoUseResultAsCurrent: boolean;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  themeMode: 'system',
  language: DEFAULT_LANGUAGE,
  autoDownload: false,
  autoUseResultAsCurrent: false,
};

export interface SaveSettingsResult {
  ok: boolean;
  error?: 'network' | 'not_configured' | 'invalid' | 'unknown';
  settings?: UserSettings;
}

export interface ResultHistoryItem {
  id: string;
  toolId: ToolId;
  toolName: string;
  createdAt: number;
  result: EngineResult;
}

interface RingState {
  open: boolean;
  x: number;
  y: number;
  files: EngineFileInput[];
}

interface JobProgress {
  running: boolean;
  percent: number;
  message: string;
  toolId: ToolId | null;
}

interface AppState {
  themeMode: ThemeMode;
  language: UiLanguage;
  autoDownload: boolean;
  autoUseResultAsCurrent: boolean;
  settingsHydrated: boolean;
  onboardingStep: number | null;
  activeToolId: ToolId | null;
  stagedFiles: EngineFileInput[];
  ring: RingState;
  job: JobProgress;
  results: ResultHistoryItem[];
  settingsOpen: boolean;
  resultsOpen: boolean;
  supportOpen: boolean;
  settingsTab: 'general' | 'ring' | 'about';
  previewResultId: string | null;
  cachedOcrPacks: Record<'eng' | 'hin' | 'guj', boolean>;

  hydrateSettingsFromServer: () => Promise<void>;
  saveSettings: (next: UserSettings) => Promise<SaveSettingsResult>;
  setThemeMode: (mode: ThemeMode) => void;
  setLanguage: (lang: UiLanguage) => void;
  setAutoDownload: (val: boolean) => void;
  setAutoUseResultAsCurrent: (val: boolean) => void;
  setOnboardingStep: (step: number | null) => void;
  openTool: (toolId: ToolId, files?: EngineFileInput[]) => void;
  goHome: () => void;
  setStagedFiles: (files: EngineFileInput[]) => void;
  addStagedFiles: (files: EngineFileInput[]) => void;
  removeStagedFile: (index: number) => void;
  openRing: (x: number, y: number, files: EngineFileInput[]) => void;
  closeRing: () => void;
  setJob: (job: Partial<JobProgress>) => void;
  addResult: (item: ResultHistoryItem) => void;
  clearResults: () => void;
  setSettingsOpen: (open: boolean) => void;
  setSettingsTab: (tab: 'general' | 'ring' | 'about') => void;
  setResultsOpen: (open: boolean) => void;
  setSupportOpen: (open: boolean) => void;
  setPreviewResultId: (id: string | null) => void;
  markOcrPackCached: (lang: 'eng' | 'hin' | 'guj') => void;
}

/**
 * Legacy localStorage setting keys removed in favor of the HMAC-signed HttpOnly cookie.
 */
export const LEGACY_SETTINGS_STORAGE_KEYS = [
  'droppdf.theme',
  'droppdf.lang',
  'droppdf.autoDownload',
  'droppdf.autoUseResultAsCurrent',
] as const;

const NON_SETTING_STORAGE_KEYS = {
  onboarded: 'droppdf.onboarded',
  ocrPacks: 'droppdf.ocrPacks',
  desktopLanguage: 'droppdf.desktop.language',
};

export function purgeLegacySettingsStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_SETTINGS_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage access issues
  }
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

function sanitizeServerSettings(input: unknown): UserSettings {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return DEFAULT_USER_SETTINGS;
  }
  const obj = input as Record<string, unknown>;
  return {
    themeMode: isThemeMode(obj.themeMode) ? obj.themeMode : DEFAULT_USER_SETTINGS.themeMode,
    language: isUiLanguage(obj.language) ? obj.language : DEFAULT_USER_SETTINGS.language,
    autoDownload: typeof obj.autoDownload === 'boolean' ? obj.autoDownload : DEFAULT_USER_SETTINGS.autoDownload,
    autoUseResultAsCurrent:
      typeof obj.autoUseResultAsCurrent === 'boolean'
        ? obj.autoUseResultAsCurrent
        : DEFAULT_USER_SETTINGS.autoUseResultAsCurrent,
  };
}

function readInitialOnboarding(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(NON_SETTING_STORAGE_KEYS.onboarded) === '1' ? null : 0;
  } catch {
    return null;
  }
}

function readInitialOcrPacks(): Record<'eng' | 'hin' | 'guj', boolean> {
  if (typeof window === 'undefined') return { eng: false, hin: false, guj: false };
  try {
    const raw = window.localStorage.getItem(NON_SETTING_STORAGE_KEYS.ocrPacks);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { eng: false, hin: false, guj: false };
}

function readDesktopLanguage(): UiLanguage {
  if (typeof window === 'undefined' || !isTauriRuntime()) return DEFAULT_LANGUAGE;
  try {
    const language = window.localStorage.getItem(NON_SETTING_STORAGE_KEYS.desktopLanguage);
    return isUiLanguage(language) ? language : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

function persistDesktopLanguage(language: UiLanguage): void {
  if (typeof window === 'undefined' || !isTauriRuntime()) return;
  try {
    window.localStorage.setItem(NON_SETTING_STORAGE_KEYS.desktopLanguage, language);
  } catch (error) {
    console.error('Unable to persist desktop language preference.', error);
  }
}

// Immediately purge any legacy setting keys on module load in browser.
purgeLegacySettingsStorage();

async function postSettingsToWorker(next: UserSettings): Promise<SaveSettingsResult> {
  if (typeof window === 'undefined') {
    return { ok: true, settings: next };
  }
  if (isTauriRuntime()) {
    return { ok: true, settings: next };
  }
  try {
    const resp = await fetch('/api/settings', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(next),
    });
    if (resp.status === 503) {
      return { ok: false, error: 'not_configured' };
    }
    if (resp.status === 400 || resp.status === 403 || resp.status === 413) {
      return { ok: false, error: 'invalid' };
    }
    if (!resp.ok) {
      return { ok: false, error: 'network' };
    }
    const data = (await resp.json()) as { settings?: unknown };
    return { ok: true, settings: sanitizeServerSettings(data.settings ?? next) };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  themeMode: DEFAULT_USER_SETTINGS.themeMode,
  language: DEFAULT_USER_SETTINGS.language,
  autoDownload: DEFAULT_USER_SETTINGS.autoDownload,
  autoUseResultAsCurrent: DEFAULT_USER_SETTINGS.autoUseResultAsCurrent,
  settingsHydrated: false,
  onboardingStep: readInitialOnboarding(),
  activeToolId: null,
  stagedFiles: [],
  ring: { open: false, x: 0, y: 0, files: [] },
  job: { running: false, percent: 0, message: '', toolId: null },
  results: [],
  settingsOpen: false,
  resultsOpen: false,
  supportOpen: false,
  settingsTab: 'general',
  previewResultId: null,
  cachedOcrPacks: readInitialOcrPacks(),

  hydrateSettingsFromServer: async () => {
    purgeLegacySettingsStorage();
    if (typeof window === 'undefined') {
      set({ settingsHydrated: true });
      return;
    }
    if (isTauriRuntime()) {
      const language = readDesktopLanguage();
      await loadLanguagePack(language);
      set({ language, settingsHydrated: true });
      return;
    }
    try {
      const resp = await fetch('/api/settings', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (resp.ok) {
        const data = (await resp.json()) as { settings?: unknown };
        const verified = sanitizeServerSettings(data.settings);
        await loadLanguagePack(verified.language);
        set({
          themeMode: verified.themeMode,
          language: verified.language,
          autoDownload: verified.autoDownload,
          autoUseResultAsCurrent: verified.autoUseResultAsCurrent,
          settingsHydrated: true,
        });
        return;
      }
    } catch {
      // Offline or local dev without Worker: keep safe defaults.
    }
    set({ settingsHydrated: true });
  },

  saveSettings: async (next) => {
    const clean = sanitizeServerSettings(next);
    const result = await postSettingsToWorker(clean);
    if (result.ok) {
      const applied = result.settings ?? clean;
      await loadLanguagePack(applied.language);
      persistDesktopLanguage(applied.language);
      set({
        themeMode: applied.themeMode,
        language: applied.language,
        autoDownload: applied.autoDownload,
        autoUseResultAsCurrent: applied.autoUseResultAsCurrent,
      });
      return { ok: true, settings: applied };
    }
    return result;
  },

  setThemeMode: (themeMode) => {
    const state = get();
    const next: UserSettings = {
      themeMode,
      language: state.language,
      autoDownload: state.autoDownload,
      autoUseResultAsCurrent: state.autoUseResultAsCurrent,
    };
    set({ themeMode });
    void postSettingsToWorker(next);
  },

  setLanguage: (language) => {
    if (!isUiLanguage(language)) return;
    const state = get();
    const next: UserSettings = {
      themeMode: state.themeMode,
      language,
      autoDownload: state.autoDownload,
      autoUseResultAsCurrent: state.autoUseResultAsCurrent,
    };
    if (isLanguagePackLoaded(language)) {
      set({ language });
    } else {
      void loadLanguagePack(language).then(() => {
        set({ language });
      });
    }
    if (isTauriRuntime()) {
      persistDesktopLanguage(language);
    } else {
      void postSettingsToWorker(next);
    }
  },

  setAutoDownload: (autoDownload) => {
    const state = get();
    const next: UserSettings = {
      themeMode: state.themeMode,
      language: state.language,
      autoDownload,
      autoUseResultAsCurrent: state.autoUseResultAsCurrent,
    };
    set({ autoDownload });
    void postSettingsToWorker(next);
  },

  setAutoUseResultAsCurrent: (autoUseResultAsCurrent) => {
    const state = get();
    const next: UserSettings = {
      themeMode: state.themeMode,
      language: state.language,
      autoDownload: state.autoDownload,
      autoUseResultAsCurrent,
    };
    set({ autoUseResultAsCurrent });
    void postSettingsToWorker(next);
  },

  setOnboardingStep: (onboardingStep) => {
    if (onboardingStep === null && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(NON_SETTING_STORAGE_KEYS.onboarded, '1');
      } catch {
        // ignore
      }
    }
    set({ onboardingStep });
  },
  openTool: (activeToolId, files) =>
    set((s) => ({
      activeToolId,
      stagedFiles: files !== undefined ? files : s.stagedFiles,
      ring: { open: false, x: 0, y: 0, files: [] },
    })),
  goHome: () => set({ activeToolId: null, stagedFiles: [] }),
  setStagedFiles: (stagedFiles) => set({ stagedFiles }),
  addStagedFiles: (files) =>
    set((s) => ({ stagedFiles: [...s.stagedFiles, ...files] })),
  removeStagedFile: (index) =>
    set((s) => ({ stagedFiles: s.stagedFiles.filter((_, idx) => idx !== index) })),
  openRing: (x, y, files) => set({ ring: { open: true, x, y, files } }),
  closeRing: () => set({ ring: { open: false, x: 0, y: 0, files: [] } }),
  setJob: (partial) => set((s) => ({ job: { ...s.job, ...partial } })),
  addResult: (item) =>
    set((s) => ({
      results: [item, ...s.results].slice(0, 20),
    })),
  clearResults: () => set({ results: [], previewResultId: null }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setSettingsTab: (settingsTab) => set({ settingsTab }),
  setResultsOpen: (resultsOpen) => set({ resultsOpen }),
  setSupportOpen: (supportOpen) => set({ supportOpen }),
  setPreviewResultId: (previewResultId) => set({ previewResultId }),
  markOcrPackCached: (lang) =>
    set((s) => {
      const next = { ...s.cachedOcrPacks, [lang]: true };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(NON_SETTING_STORAGE_KEYS.ocrPacks, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return { cachedOcrPacks: next };
    }),
}));
