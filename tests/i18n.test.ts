import assert from 'node:assert/strict';
import test from 'node:test';
import { TRANSLATIONS } from '../src/i18n/allTranslations';
import {
  COMPONENT_COPY,
  formatComponentFileLimit,
  getComponentCopy,
} from '../src/i18n/componentCopy';
import {
  ALLOWED_LANGUAGES,
  DEFAULT_LANGUAGE,
  getLanguageMeta,
  getTranslations,
  isUiLanguage,
  LANGUAGE_LIST,
  loadLanguagePack,
} from '../src/i18n/translations';

function collectShapeAndStrings(
  obj: unknown,
  prefix = '',
  out: Record<string, string> = {},
): Record<string, string> {
  if (typeof obj === 'string') {
    out[prefix] = obj;
    return out;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      collectShapeAndStrings(item, `${prefix}[${index}]`, out);
    });
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const key of Object.keys(obj as Record<string, unknown>)) {
      const next = prefix ? `${prefix}.${key}` : key;
      collectShapeAndStrings((obj as Record<string, unknown>)[key], next, out);
    }
  }
  return out;
}

test('UI languages contain exactly en, hi, zh, es, fr, ar and exclude Gujarati (gu)', () => {
  assert.deepEqual([...ALLOWED_LANGUAGES], ['en', 'hi', 'zh', 'es', 'fr', 'ar']);
  assert.equal(DEFAULT_LANGUAGE, 'en');
  assert.equal('gu' in TRANSLATIONS, false);
  assert.equal(isUiLanguage('gu'), false);
  assert.equal(isUiLanguage('en'), true);
  assert.equal(isUiLanguage('hi'), true);
  assert.equal(isUiLanguage('zh'), true);
  assert.equal(isUiLanguage('es'), true);
  assert.equal(isUiLanguage('fr'), true);
  assert.equal(isUiLanguage('ar'), true);
  assert.equal(LANGUAGE_LIST.length, 6);
});

test('All 6 locales have identical keys and non-empty strings matching English', () => {
  const enMap = collectShapeAndStrings(TRANSLATIONS.en);
  const enKeys = Object.keys(enMap).sort();
  assert.ok(enKeys.length > 400, `Expected full translation schema, got ${enKeys.length} keys`);

  for (const lang of ALLOWED_LANGUAGES) {
    const langMap = collectShapeAndStrings(TRANSLATIONS[lang]);
    const langKeys = Object.keys(langMap).sort();
    assert.deepEqual(langKeys, enKeys, `Key mismatch in locale "${lang}"`);
    for (const key of enKeys) {
      assert.ok(
        typeof langMap[key] === 'string' && langMap[key].trim().length > 0,
        `Empty translation value for "${lang}.${key}"`,
      );
    }
  }
});

test('Language metadata sets Arabic RTL and exact BCP-47 htmlLang tags', () => {
  assert.equal(getLanguageMeta('en').htmlLang, 'en');
  assert.equal(getLanguageMeta('en').dir, 'ltr');
  assert.equal(getLanguageMeta('hi').htmlLang, 'hi');
  assert.equal(getLanguageMeta('hi').dir, 'ltr');
  assert.equal(getLanguageMeta('zh').htmlLang, 'zh-Hans');
  assert.equal(getLanguageMeta('zh').dir, 'ltr');
  assert.equal(getLanguageMeta('es').htmlLang, 'es');
  assert.equal(getLanguageMeta('es').dir, 'ltr');
  assert.equal(getLanguageMeta('fr').htmlLang, 'fr');
  assert.equal(getLanguageMeta('fr').dir, 'ltr');
  assert.equal(getLanguageMeta('ar').htmlLang, 'ar');
  assert.equal(getLanguageMeta('ar').dir, 'rtl');
});

test('getTranslations safely falls back to English for removed or unknown language codes', async () => {
  await loadLanguagePack('ar');
  assert.equal(getTranslations('gu'), TRANSLATIONS.en);
  assert.equal(getTranslations('xx'), TRANSLATIONS.en);
  assert.equal(getTranslations(null), TRANSLATIONS.en);
  assert.equal(getTranslations(undefined), TRANSLATIONS.en);
  assert.equal(getTranslations('ar'), TRANSLATIONS.ar);
});

test('component copy has complete, non-empty translations for every UI language', () => {
  const keys = (Object.keys(COMPONENT_COPY.en) as (keyof typeof COMPONENT_COPY.en)[]).sort();
  assert.ok(keys.length > 70);
  for (const language of ALLOWED_LANGUAGES) {
    assert.deepEqual(Object.keys(COMPONENT_COPY[language]).sort(), keys, `${language} key parity`);
    for (const key of keys) {
      assert.ok(COMPONENT_COPY[language][key].trim(), `${language}.${key} must not be empty`);
    }
  }
  assert.equal(getComponentCopy('hi').appLoading, 'स्थानीय कार्यक्षेत्र लोड हो रहा है...');
  assert.equal(getComponentCopy('zh').appLoading, '正在加载本地工作区…');
  assert.equal(getComponentCopy('es').appLoading, 'Cargando el espacio de trabajo local...');
  assert.equal(getComponentCopy('fr').appLoading, 'Chargement de l’espace de travail local…');
  assert.equal(getComponentCopy('ar').appLoading, 'جارٍ تحميل مساحة العمل المحلية...');
});

test('file-limit formatter localizes dynamic values and recommendations', () => {
  const result = {
    level: 'strong' as const,
    message: 'English source text must not be displayed',
    suggestion: 'English source suggestion must not be displayed',
    totalMB: 86.4,
    maxFileMB: 86.4,
    pageCount: 64,
    maxMegapixels: undefined,
    multiplier: 1,
    suggestSplit: true,
  };
  const localized = formatComponentFileLimit('fr', 'compress', result);
  assert.match(localized.message, /86,4|86\.4/);
  assert.match(localized.message, /64 page/);
  assert.match(localized.suggestion, /découpez/i);
  assert.doesNotMatch(localized.message, /English source/);
});
