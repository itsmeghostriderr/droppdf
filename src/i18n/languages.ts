export type UiLanguage = 'en' | 'hi' | 'zh' | 'es' | 'fr' | 'ar';

export interface LanguageMeta {
  code: UiLanguage;
  htmlLang: string;
  dir: 'ltr' | 'rtl';
  nativeName: string;
  englishName: string;
  shortLabel: string;
}

export const DEFAULT_LANGUAGE: UiLanguage = 'en';

export const LANGUAGE_LIST: readonly LanguageMeta[] = [
  {
    code: 'en',
    htmlLang: 'en',
    dir: 'ltr',
    nativeName: 'English',
    englishName: 'English',
    shortLabel: 'EN',
  },
  {
    code: 'hi',
    htmlLang: 'hi',
    dir: 'ltr',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    shortLabel: 'हिन्दी',
  },
  {
    code: 'zh',
    htmlLang: 'zh-Hans',
    dir: 'ltr',
    nativeName: '简体中文',
    englishName: 'Chinese (Simplified)',
    shortLabel: '中文',
  },
  {
    code: 'es',
    htmlLang: 'es',
    dir: 'ltr',
    nativeName: 'Español',
    englishName: 'Spanish',
    shortLabel: 'ES',
  },
  {
    code: 'fr',
    htmlLang: 'fr',
    dir: 'ltr',
    nativeName: 'Français',
    englishName: 'French',
    shortLabel: 'FR',
  },
  {
    code: 'ar',
    htmlLang: 'ar',
    dir: 'rtl',
    nativeName: 'العربية',
    englishName: 'Arabic',
    shortLabel: 'العربية',
  },
] as const;

export const ALLOWED_LANGUAGES: readonly UiLanguage[] = LANGUAGE_LIST.map((l) => l.code);

export const LANGUAGE_MAP: Record<UiLanguage, LanguageMeta> = {
  en: LANGUAGE_LIST[0],
  hi: LANGUAGE_LIST[1],
  zh: LANGUAGE_LIST[2],
  es: LANGUAGE_LIST[3],
  fr: LANGUAGE_LIST[4],
  ar: LANGUAGE_LIST[5],
};

export function isUiLanguage(value: unknown): value is UiLanguage {
  return (
    value === 'en' ||
    value === 'hi' ||
    value === 'zh' ||
    value === 'es' ||
    value === 'fr' ||
    value === 'ar'
  );
}

export function getLanguageMeta(lang: UiLanguage): LanguageMeta {
  return LANGUAGE_MAP[lang] ?? LANGUAGE_MAP.en;
}
