import { create } from 'zustand';
import type { EngineFileInput, EngineResult, ToolId } from '../engine/types';
import type { UiLanguage } from '../i18n/translations';

export type ThemeMode = 'system' | 'light' | 'dark';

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

const STORAGE_KEYS = {
  theme: 'droppdf.theme',
  lang: 'droppdf.lang',
  autoDl: 'droppdf.autoDownload',
  autoUseResult: 'droppdf.autoUseResultAsCurrent',
  onboarded: 'droppdf.onboarded',
  ocrPacks: 'droppdf.ocrPacks',
};

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
}

function readInitialLanguage(): UiLanguage {
  if (typeof window === 'undefined') return 'en';
  const saved = window.localStorage.getItem(STORAGE_KEYS.lang);
  return saved === 'gu' || saved === 'hi' || saved === 'en' ? saved : 'en';
}

function readInitialOnboarding(): number | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(STORAGE_KEYS.onboarded) === '1' ? null : 0;
}

function readInitialOcrPacks(): Record<'eng' | 'hin' | 'guj', boolean> {
  if (typeof window === 'undefined') return { eng: false, hin: false, guj: false };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ocrPacks);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { eng: false, hin: false, guj: false };
}

export const useAppStore = create<AppState>((set) => ({
  themeMode: readInitialTheme(),
  language: readInitialLanguage(),
  autoDownload:
    typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_KEYS.autoDl) === '1',
  autoUseResultAsCurrent:
    typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_KEYS.autoUseResult) === '1',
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

  setThemeMode: (themeMode) => {
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEYS.theme, themeMode);
    set({ themeMode });
  },
  setLanguage: (language) => {
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEYS.lang, language);
    set({ language });
  },
  setAutoDownload: (autoDownload) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.autoDl, autoDownload ? '1' : '0');
    }
    set({ autoDownload });
  },
  setAutoUseResultAsCurrent: (autoUseResultAsCurrent) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.autoUseResult, autoUseResultAsCurrent ? '1' : '0');
    }
    set({ autoUseResultAsCurrent });
  },
  setOnboardingStep: (onboardingStep) => {
    if (onboardingStep === null && typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.onboarded, '1');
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
        window.localStorage.setItem(STORAGE_KEYS.ocrPacks, JSON.stringify(next));
      }
      return { cachedOcrPacks: next };
    }),
}));
