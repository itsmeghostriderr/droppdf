import { TRANSLATIONS } from '../src/i18n/allTranslations.ts';
import { ALLOWED_LANGUAGES } from '../src/i18n/languages.ts';
import { COMPONENT_COPY } from '../src/i18n/componentCopy.ts';
import { loadDocsBundle } from '../src/i18n/docs/index.ts';
import { PUBLIC_TOOL_PAGE_UI, TOOL_PAGE_CONTENT, getToolPageContent } from '../src/content/toolPages.ts';
import { getEncodeTranslations } from '../src/encode/encodeLocalization.ts';
import { TOOLS_CATALOG } from '../src/engine/toolsCatalog.ts';
import { loadLanguagePack } from '../src/i18n/translations.ts';
import { loadUiTextBundles } from '../src/i18n/uiText.ts';

/**
 * Validates that all six supported UI languages (en, hi, zh, es, fr, ar)
 * have identical nested keys, identical array lengths, and no empty strings.
 * Exits with code 1 on any missing, extra, or empty key.
 */
const expectedLanguages = ['en', 'hi', 'zh', 'es', 'fr', 'ar'];
const identicalAllowList = new Set([
  'PDF',
  'Base64',
  'Data URI (data:...;base64,)',
  'Encode',
  'Buy Me a Coffee',
  'Service Worker',
  'General',
  'Demo',
  'FAQ',
  'Zoom',
  'Auto',
  'Transparent',
  'Format',
  'Orientation',
  'Portrait',
  'Pages',
  'Page',
  'Mode',
  'Images',
  'Contact',
  'Version',
  'Windows MSI (.msi)',
  'Linux AppImage (.AppImage)',
  'Linux Debian (.deb)',
  'MP',
  'total',
  'pages',
  'images',
  '{index}/{total}: {status}',
  'Python',
  'PHP',
  'Java',
  'px',
  'pt',
  'ms',
  'MB',
  'DPI',
  'px²',
  'US Letter',
  'Web / PWA',
  'Windows (Setup .exe / .msi)',
  'Linux (AppImage / .deb)',
  'Hindi (hin)',
  'Gujarati (guj)',
  'Hindi — हिन्दी (hin)',
  'Gujarati — ગુજરાતી (guj)',
  'Type',
  'Angle',
  'Position',
  'Notes',
  'Documents',
  'Diagnostics',
  'Signature / Image',
  'Image / Signature',
  'PNG (Transparent)',
  'WebP (Alpha)',
  'segments ·',
  'pages)',
  'Guide',
  'Options',
  'Menu',
  'Table',
  'Action',
  'OCR',
  'Word / Excel (.xlsx)',
  '{count} PDF',
  'Simple (5)',
  'Standard (7)',
  'Image',
  '{count} image',
  '{count} images',
]);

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
const DOCS_BUNDLES = Object.fromEntries(
  await Promise.all(expectedLanguages.map(async (lang) => [lang, await loadDocsBundle(lang)])),
);
const ALL_UI_TEXT = await loadUiTextBundles();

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

function checkIdenticalValues(name, base, localized, lang) {
  const baseValues = collectKeys(base);
  const localizedValues = collectKeys(localized);
  for (const [key, value] of baseValues) {
    if (
      typeof value !== 'string' ||
      /^array\(\d+\)$/.test(value) ||
      !localizedValues.has(key)
    ) continue;
    if (localizedValues.get(key) === value && !identicalAllowList.has(value)) {
      errors.push(`[${lang}] English-identical ${name} value at ${key}: ${JSON.stringify(value)}`);
    }
  }
}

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
  checkIdenticalValues('translation', TRANSLATIONS.en, pack, lang);
  checkIdenticalValues('component copy', COMPONENT_COPY.en, COMPONENT_COPY[lang], lang);
  checkIdenticalValues('public tool page UI', PUBLIC_TOOL_PAGE_UI.en, PUBLIC_TOOL_PAGE_UI[lang], lang);
  checkIdenticalValues('docs tools', DOCS_BUNDLES.en.tools, DOCS_BUNDLES[lang].tools, lang);
  checkIdenticalValues('docs landing FAQ', DOCS_BUNDLES.en.landingFaq, DOCS_BUNDLES[lang].landingFaq, lang);
  if (DOCS_BUNDLES[lang].bigFileRows.length !== DOCS_BUNDLES.en.bigFileRows.length) {
    errors.push(
      `[${lang}] docs bigFileRows length mismatch: expected ${DOCS_BUNDLES.en.bigFileRows.length}, got ${DOCS_BUNDLES[lang].bigFileRows.length}`,
    );
  } else {
    DOCS_BUNDLES.en.bigFileRows.forEach((baseRow, idx) => {
      const row = DOCS_BUNDLES[lang].bigFileRows[idx];
      if (!row || row.id !== baseRow.id) {
        errors.push(`[${lang}] docs bigFileRows[${idx}] id mismatch: expected ${baseRow.id}, got ${row?.id}`);
        return;
      }
      if (!row.group?.trim() || !row.notes?.trim()) {
        errors.push(`[${lang}] docs bigFileRows[${idx}] (${row.id}) has empty group or notes`);
      }
      if (row.group === baseRow.group && !identicalAllowList.has(baseRow.group)) {
        errors.push(`[${lang}] English-identical docs bigFileRows[${idx}].group: ${JSON.stringify(baseRow.group)}`);
      }
      if (row.notes === baseRow.notes && !identicalAllowList.has(baseRow.notes)) {
        errors.push(`[${lang}] English-identical docs bigFileRows[${idx}].notes: ${JSON.stringify(baseRow.notes)}`);
      }
    });
  }
  await loadLanguagePack(lang);
  for (const { id: toolId } of TOOLS_CATALOG) {
    checkIdenticalValues(
      `tool page ${toolId}`,
      TOOL_PAGE_CONTENT[toolId],
      getToolPageContent(toolId, lang),
      lang,
    );
  }
  checkIdenticalValues(
    'Encode copy',
    getEncodeTranslations('en'),
    getEncodeTranslations(lang),
    lang,
  );
  for (const [uiKey, uiEntry] of Object.entries(ALL_UI_TEXT)) {
    const val = uiEntry?.[lang];
    if (typeof val !== 'string' || val.trim().length === 0) {
      errors.push(`[${lang}] Missing/empty uiText value for: ${JSON.stringify(uiKey)}`);
    } else if (val === uiKey && !identicalAllowList.has(uiKey)) {
      errors.push(`[${lang}] English-identical uiText value: ${JSON.stringify(uiKey)}`);
    }
  }
}

// Verify DOCS_BUNDLES.en covers all 22 tools, has no empty strings, and keys match across locales
for (const { id: toolId } of TOOLS_CATALOG) {
  if (!DOCS_BUNDLES.en.tools[toolId]) {
    errors.push(`[en] Missing docs tool entry for: ${toolId}`);
  }
}
for (const lang of expectedLanguages) {
  for (const { id: toolId } of TOOLS_CATALOG) {
    const entry = DOCS_BUNDLES[lang]?.tools?.[toolId];
    if (!entry) {
      errors.push(`[${lang}] Missing docs tool entry for: ${toolId}`);
      continue;
    }
    if (!entry.whatItDoes?.trim() || !entry.options?.trim() || !entry.tips?.trim() || !entry.webVsDesktop?.trim()) {
      errors.push(`[${lang}] Empty field in docs tool entry: ${toolId}`);
    }
    if (!Array.isArray(entry.whenToUse) || entry.whenToUse.length !== DOCS_BUNDLES.en.tools[toolId].whenToUse.length) {
      errors.push(`[${lang}] docs tool ${toolId} whenToUse length mismatch`);
    }
  }
  if (DOCS_BUNDLES[lang].landingFaq.length !== DOCS_BUNDLES.en.landingFaq.length) {
    errors.push(`[${lang}] docs landingFaq length mismatch`);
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
