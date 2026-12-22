import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import zlib from 'node:zlib';
import { checkThemeContrast } from '../scripts/check-contrast';
import { classifyToolError, FriendlyError } from '../src/components/FriendlyError';
import { PWAUpdateNotice } from '../src/components/PWAInstallButton';
import { getToolPageLocalizedHeader } from '../src/content/toolPages';
import { resolveActiveEncodeSidebarId } from '../src/encode/encodeSidebarState';
import { TOOLS_CATALOG } from '../src/engine/toolsCatalog';
import { TRANSLATIONS } from '../src/i18n/allTranslations';
import { loadLanguagePack } from '../src/i18n/translations';

test('FriendlyError classifies all 6 required error kinds plus generic', () => {
  const wrongType = classifyToolError(new Error('Wrong file type: expected a PDF document.'));
  assert.equal(wrongType.kind, 'wrong_type');

  const locked = classifyToolError(new Error('PDF is encrypted or password-protected.'));
  assert.equal(locked.kind, 'password_protected');
  assert.equal(locked.action?.kind, 'unlock');
  assert.equal(locked.action?.href, '/tools/unlock-pdf');

  const corrupted = classifyToolError(new Error('Failed to parse PDF document: No PDF header found'));
  assert.equal(corrupted.kind, 'corrupted_pdf');

  const empty = classifyToolError(new Error('This file is empty (0 bytes).'));
  assert.equal(empty.kind, 'empty_file');

  const tooLarge = classifyToolError(new Error('File is too large for browser memory / Out of memory'));
  assert.equal(tooLarge.kind, 'too_large');
  assert.equal(tooLarge.action?.kind, 'limits');
  assert.equal(tooLarge.action?.href, '/docs#important');

  const badImg = classifyToolError(new Error('Unsupported image format: HEIC cannot decode image'));
  assert.equal(badImg.kind, 'unsupported_image');

  const generic = classifyToolError(new Error('Something unusual happened locally'));
  assert.equal(generic.kind, 'generic');

  // SSR render includes action link/text and role="alert"
  const lockedHtml = renderToStaticMarkup(
    React.createElement(FriendlyError, { error: 'PDF is password-protected.' }),
  );
  assert.ok(lockedHtml.includes('role="alert"'));
  assert.ok(lockedHtml.includes('Open Remove Password'));
  assert.ok(lockedHtml.includes('/tools/unlock-pdf'));

  const limitsHtml = renderToStaticMarkup(
    React.createElement(FriendlyError, { error: 'Out of memory' }),
  );
  assert.ok(limitsHtml.includes('/docs#important'));
  assert.ok(limitsHtml.includes('See file size limits'));
});

test('Encode sidebar helper highlights at most one item', () => {
  const items = [
    { id: 'encode-text' },
    { id: 'decode-text' },
    { id: 'encode-file' },
  ];
  assert.equal(resolveActiveEncodeSidebarId('encode-text', items), 'encode-text');
  assert.equal(resolveActiveEncodeSidebarId('  decode-text  ', items), 'decode-text');
  assert.equal(resolveActiveEncodeSidebarId('missing-id', items), null);
  assert.equal(resolveActiveEncodeSidebarId('', items), null);

  // Simulate highlighting across all items — count must be exactly 1
  const highlighted = items.filter(
    (item) => resolveActiveEncodeSidebarId('encode-file', items) === item.id,
  );
  assert.equal(highlighted.length, 1);
  assert.equal(highlighted[0].id, 'encode-file');
});

test('Theme contrast meets WCAG AA >= 4.5:1 across all 18 light & dark token pairs', () => {
  const results = checkThemeContrast();
  assert.equal(results.length, 18);
  const failing = results.filter((r) => !r.pass);
  assert.deepEqual(
    failing,
    [],
    `Contrast failures: ${failing.map((f) => `${f.mode} ${f.label} (${f.ratio}:1)`).join(', ')}`,
  );
});

test('All 22 tool pages have non-empty headers across all 6 UI languages and Gujarati UI is removed', async () => {
  assert.equal(TOOLS_CATALOG.length, 22);
  assert.equal('gu' in TRANSLATIONS, false, 'Gujarati (gu) must not exist in UI TRANSLATIONS');
  const langs = ['en', 'hi', 'zh', 'es', 'fr', 'ar'] as const;
  await Promise.all(langs.map((lang) => loadLanguagePack(lang)));
  for (const lang of langs) {
    assert.ok(TRANSLATIONS[lang].pwa.updateReady.length > 0, `Missing pwa.updateReady for ${lang}`);
    assert.ok(TRANSLATIONS[lang].a11y.skipToContent.length > 0, `Missing a11y.skipToContent for ${lang}`);
  }
  for (const tool of TOOLS_CATALOG) {
    for (const lang of langs) {
      const header = getToolPageLocalizedHeader(tool.id, lang, tool.name);
      assert.ok(header.h1.trim().length > 0, `Missing ${lang} h1 for ${tool.id}`);
      assert.ok(header.subtitle.trim().length > 0, `Missing ${lang} subtitle for ${tool.id}`);
    }
  }
});

test('PWAUpdateNotice renders waiting-worker banner with refresh button', () => {
  const html = renderToStaticMarkup(
    React.createElement(PWAUpdateNotice, { waitingWorkerOverride: true }),
  );
  assert.ok(html.includes('A new version is ready, refresh'));
  assert.ok(html.includes('Refresh'));
  assert.ok(html.includes('role="status"'));

  const hiddenHtml = renderToStaticMarkup(
    React.createElement(PWAUpdateNotice, { waitingWorkerOverride: false }),
  );
  assert.equal(hiddenHtml, '');
});

test('Docs and offline fallback requirements are present in source/public', () => {
  const docs = fs.readFileSync(path.resolve('src/components/DocsPage.tsx'), 'utf8');
  assert.ok(docs.includes('Linux file-manager right-click integration is not available yet'));
  assert.ok(docs.includes('Very large files depend on device memory'));
  assert.ok(docs.includes('Ctrl+Shift+D'));

  const ring = fs.readFileSync(path.resolve('src/components/RadialDropRing.tsx'), 'utf8');
  assert.ok(ring.includes("e.key >= '1' && e.key <= '8'"));

  const offlinePath = path.resolve('public/offline.html');
  assert.ok(fs.existsSync(offlinePath), 'public/offline.html must exist');
  const offlineHtml = fs.readFileSync(offlinePath, 'utf8');
  assert.ok(offlineHtml.includes('offline'));
});

test('Initial entry chunk stays lean and does not bundle heavy engines when dist exists', () => {
  const assetsDir = path.resolve('dist/assets');
  if (!fs.existsSync(assetsDir)) return;
  const files = fs.readdirSync(assetsDir);
  const indexEntry = files.find((f) => /^index-[A-Za-z0-9_-]+\.js$/.test(f));
  assert.ok(indexEntry, 'Expected dist/assets/index-*.js to exist');
  const buf = fs.readFileSync(path.join(assetsDir, indexEntry));
  const gzBytes = zlib.gzipSync(buf).byteLength;
  const text = buf.toString('utf8');

  // Heavy engine signatures must NOT live inside the initial entry bundle
  for (const forbidden of ['onnxruntime', '@imgly/background-removal', 'qpdf-wasm', 'renderAsync', 'html2canvas', 'createWorker', 'XLSX.utils']) {
    assert.equal(
      text.includes(forbidden),
      false,
      `Entry bundle ${indexEntry} unexpectedly contains "${forbidden}"`,
    );
  }
  assert.ok(
    gzBytes <= 153 * 1024,
    `Expected entry bundle ${indexEntry} <= 153 KB gzipped, got ${(gzBytes / 1024).toFixed(1)} KB gz`,
  );
});
