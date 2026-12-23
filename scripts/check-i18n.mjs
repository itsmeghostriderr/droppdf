import { TRANSLATIONS } from '../src/i18n/allTranslations.ts';
import { ALLOWED_LANGUAGES } from '../src/i18n/languages.ts';

/**
 * Validates that all six supported UI languages (en, hi, zh, es, fr, ar)
 * have identical nested keys, identical array lengths, and no empty strings.
 * Exits with code 1 on any missing, extra, or empty key.
 */
const expectedLanguages = ['en', 'hi', 'zh', 'es', 'fr', 'ar'];

function collectKeys(obj, prefix = '', out = new Map()) {
  if (Array.isArray(obj)) {
    out.set(prefix, `array(${obj.length})`);
    obj.forEach((item, idx) => collectKeys(item, `${prefix}[${idx}]`, out));
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${k}` : k;
      collectKeys(v, next, out);
    }
    return out;
  }
  out.set(prefix, obj);
  return out;
}

const errors = [];

const actualLangs = Object.keys(TRANSLATIONS).sort();
const expectedSorted = [...expectedLanguages].sort();
if (JSON.stringify(actualLangs) !== JSON.stringify(expectedSorted)) {
  errors.push(
    `Language set mismatch. Expected [${expectedSorted.join(', ')}], got [${actualLangs.join(', ')}].`,
  );
}
if (JSON.stringify([...ALLOWED_LANGUAGES].sort()) !== JSON.stringify(expectedSorted)) {
  errors.push(
    `ALLOWED_LANGUAGES mismatch. Expected [${expectedSorted.join(', ')}], got [${[...ALLOWED_LANGUAGES].sort().join(', ')}].`,
  );
}
if ('gu' in TRANSLATIONS) {
  errors.push('Gujarati (gu) must be removed from UI translations.');
}

const baseKeys = collectKeys(TRANSLATIONS.en);

for (const lang of expectedLanguages) {
  if (lang === 'en') continue;
  const pack = TRANSLATIONS[lang];
  if (!pack) {
    errors.push(`Missing translation pack for "${lang}".`);
    continue;
  }
  const langKeys = collectKeys(pack);

  for (const [key, baseVal] of baseKeys.entries()) {
    if (!langKeys.has(key)) {
      errors.push(`[${lang}] Missing key: ${key}`);
      continue;
    }
    const val = langKeys.get(key);
    if (typeof baseVal === 'string') {
      if (typeof val !== 'string' || val.trim().length === 0) {
        errors.push(`[${lang}] Empty or non-string value for key: ${key}`);
      }
    } else if (typeof baseVal === 'string' === false && val !== baseVal) {
      errors.push(`[${lang}] Shape mismatch for key ${key}: expected ${baseVal}, got ${val}`);
    }
  }

  for (const key of langKeys.keys()) {
    if (!baseKeys.has(key)) {
      errors.push(`[${lang}] Extra unexpected key: ${key}`);
    }
  }
}

for (const [key, val] of baseKeys.entries()) {
  if (typeof val === 'string' && val.trim().length === 0) {
    errors.push(`[en] Empty string for key: ${key}`);
  }
}

if (errors.length > 0) {
  console.error(`i18n check failed (${errors.length} issue(s)):`);
  for (const err of errors.slice(0, 50)) {
    console.error(`  - ${err}`);
  }
  if (errors.length > 50) {
    console.error(`  ...and ${errors.length - 50} more.`);
  }
  process.exit(1);
}

const leafCount = [...baseKeys.values()].filter((v) => typeof v === 'string').length;
console.log(
  `i18n check passed: ${expectedLanguages.length} languages (${expectedLanguages.join(', ')}), ${leafCount} keys each, 0 missing/extra/empty.`,
);
