import { isUiLanguage, type UiLanguage } from '../languages';
import { DOCS_EN } from './en';
import type { LocaleDocsBundle } from './types';

export type {
  LocaleDocsBundle,
  LocalizedBigFileGuideRow,
  LocalizedFaqEntry,
  ToolDocDetails,
} from './types';

const loadedDocs: Partial<Record<UiLanguage, LocaleDocsBundle>> = {
  en: DOCS_EN,
};

const inflightDocsLoads: Partial<Record<UiLanguage, Promise<LocaleDocsBundle>>> = {};

const DOCS_LOADERS: Record<Exclude<UiLanguage, 'en'>, () => Promise<LocaleDocsBundle>> = {
  hi: () => import('./hi').then((m) => m.DOCS_HI),
  zh: () => import('./zh').then((m) => m.DOCS_ZH),
  es: () => import('./es').then((m) => m.DOCS_ES),
  fr: () => import('./fr').then((m) => m.DOCS_FR),
  ar: () => import('./ar').then((m) => m.DOCS_AR),
};

export const BIG_FILE_ROW_IDS = [
  'core-pdf',
  'compress-pdf',
  'pdf-to-images',
  'ocr',
  'convert-from-pdf',
  'password-security',
  'images-to-pdf',
  'image-utilities',
  'remove-background',
  'office-to-pdf',
] as const;

export const LANDING_FAQ_LINKS: Readonly<Record<number, string>> = {
  6: '/docs#important',
  8: '/contact',
};

export async function loadDocsBundle(lang: unknown): Promise<LocaleDocsBundle> {
  if (!isUiLanguage(lang) || lang === 'en') {
    return DOCS_EN;
  }
  const cached = loadedDocs[lang];
  if (cached) return cached;

  const existing = inflightDocsLoads[lang];
  if (existing) return existing;

  const promise = DOCS_LOADERS[lang]()
    .then((bundle) => {
      loadedDocs[lang] = bundle;
      return bundle;
    })
    .finally(() => {
      delete inflightDocsLoads[lang];
    });
  inflightDocsLoads[lang] = promise;
  return promise;
}

export function getDocsBundle(language: UiLanguage): LocaleDocsBundle {
  return loadedDocs[language] ?? DOCS_EN;
}
