import { loadDocsBundle } from './docs';
import { DEFAULT_LANGUAGE, isUiLanguage, type UiLanguage } from './languages';
import { en } from './locales/en';
import type { TranslationPack } from './types';
import { loadUiTextBundles } from './uiText';

export {
  ALLOWED_LANGUAGES,
  DEFAULT_LANGUAGE,
  getLanguageMeta,
  isUiLanguage,
  LANGUAGE_LIST,
  LANGUAGE_MAP,
  type LanguageMeta,
  type UiLanguage,
} from './languages';
export type { LocalizedToolInfo, TranslationPack } from './types';

const loadedPacks: Partial<Record<UiLanguage, TranslationPack>> = {
  en,
};

const inflightLoads: Partial<Record<UiLanguage, Promise<TranslationPack>>> = {};

const LOCALE_LOADERS: Record<Exclude<UiLanguage, 'en'>, () => Promise<TranslationPack>> = {
  hi: () => import('./locales/hi').then((m) => m.hi),
  zh: () => import('./locales/zh').then((m) => m.zh),
  es: () => import('./locales/es').then((m) => m.es),
  fr: () => import('./locales/fr').then((m) => m.fr),
  ar: () => import('./locales/ar').then((m) => m.ar),
};

export function isLanguagePackLoaded(lang: UiLanguage): boolean {
  return Boolean(loadedPacks[lang]);
}

/**
 * Dynamically loads a non-English translation pack and caches it in memory.
 * English is always bundled synchronously as the default and safety fallback.
 */
export async function loadLanguagePack(lang: unknown): Promise<TranslationPack> {
  if (!isUiLanguage(lang) || lang === 'en') {
    return en;
  }
  const cached = loadedPacks[lang];
  if (cached) return cached;

  const existing = inflightLoads[lang];
  if (existing) return existing;

  const promise = Promise.all([
    LOCALE_LOADERS[lang](),
    loadDocsBundle(lang),
    loadUiTextBundles(),
  ])
    .then(([pack]) => {
      loadedPacks[lang] = pack;
      return pack;
    })
    .finally(() => {
      delete inflightLoads[lang];
    });
  inflightLoads[lang] = promise;
  return promise;
}

/**
 * Safety-net accessor: returns the requested locale when loaded, otherwise
 * safely falls back to English so UI components never render undefined keys.
 */
export function getTranslations(lang: unknown): TranslationPack {
  if (isUiLanguage(lang)) {
    return loadedPacks[lang] ?? loadedPacks[DEFAULT_LANGUAGE] ?? en;
  }
  return en;
}
