import { ar } from './locales/ar';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { hi } from './locales/hi';
import { zh } from './locales/zh';
import type { UiLanguage } from './languages';
import type { TranslationPack } from './types';

/**
 * Complete synchronous registry of all 6 UI locales.
 * Used by automated verification scripts and unit tests so the browser entry
 * bundle can lazy-load non-English locales on demand.
 */
export const TRANSLATIONS: Record<UiLanguage, TranslationPack> = {
  en,
  hi,
  zh,
  es,
  fr,
  ar,
};
