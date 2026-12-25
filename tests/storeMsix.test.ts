import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SupportMethodsPanel } from '../src/components/SupportModal';
import { isStoreMsixBuild } from '../src/config/storeBuild';

function withStoreEnv(value: string | undefined, fn: () => void) {
  const prev = process.env.VITE_STORE_MSIX;
  if (value === undefined) {
    delete process.env.VITE_STORE_MSIX;
  } else {
    process.env.VITE_STORE_MSIX = value;
  }
  try {
    fn();
  } finally {
    if (prev === undefined) {
      delete process.env.VITE_STORE_MSIX;
    } else {
      process.env.VITE_STORE_MSIX = prev;
    }
  }
}

test('isStoreMsixBuild defaults to false and enables only when VITE_STORE_MSIX=1', () => {
  withStoreEnv(undefined, () => {
    assert.equal(isStoreMsixBuild(), false);
  });
  withStoreEnv('0', () => {
    assert.equal(isStoreMsixBuild(), false);
  });
  withStoreEnv('1', () => {
    assert.equal(isStoreMsixBuild(), true);
  });
});

test('SupportMethodsPanel hides UPI ID and QR in Store build while keeping optional Buy Me a Coffee', () => {
  withStoreEnv(undefined, () => {
    const normalHtml = renderToStaticMarkup(React.createElement(SupportMethodsPanel));
    assert.ok(normalHtml.includes('data-support-method="bmac"'));
    assert.ok(normalHtml.includes('data-support-method="upi"'));
    assert.ok(!normalHtml.includes('It does not unlock any features.'));
  });

  withStoreEnv('1', () => {
    const storeHtml = renderToStaticMarkup(React.createElement(SupportMethodsPanel));
    assert.ok(storeHtml.includes('data-support-method="bmac"'));
    assert.ok(!storeHtml.includes('data-support-method="upi"'));
    assert.ok(!storeHtml.includes('virani@superyes'));
    assert.ok(!storeHtml.includes('/support/upi-qr.png'));
    assert.ok(storeHtml.includes('Optional support via Buy Me a Coffee. It does not unlock any features.'));
  });
});

test('AboutSafetyPanel, RingSettingsPanel, and useLatestVersion gate Store-only notices', () => {
  const ringPanel = fs.readFileSync(path.resolve('src/components/RingSettingsPanel.tsx'), 'utf8');
  assert.ok(ringPanel.includes('const storeBuild = isStoreMsixBuild();'));
  assert.ok(ringPanel.includes('{!storeBuild && ('));
  assert.ok(ringPanel.includes('{!storeBuild && isUpdateAvailable && ('));
  assert.ok(ringPanel.includes('{!isSimulator && isStoreMsixBuild() && ('));
  assert.ok(
    ringPanel.includes(
      "Open with → DropPDF is available in File Explorer for PDF and image files.",
    ),
  );

  const uiExtras = fs.readFileSync(path.resolve('src/i18n/uiTextExtras.ts'), 'utf8');
  assert.ok(
    uiExtras.includes(
      'Open with → DropPDF is available in File Explorer for PDF and image files.',
    ),
  );

  const latestHook = fs.readFileSync(path.resolve('src/hooks/useLatestVersion.ts'), 'utf8');
  assert.ok(latestHook.includes('if (isStoreMsixBuild())'));
  assert.ok(latestHook.includes('if (storeBuild)'));
  assert.ok(latestHook.includes('isUpdateAvailable: false'));
});

test('MSIX manifest template contains exact Partner Center identity and required extensions', () => {
  const manifest = fs.readFileSync(
    path.resolve('src-tauri/msix/AppxManifest.xml.template'),
    'utf8',
  );
  assert.ok(manifest.includes('Name="DropPDF.DropPDF"'));
  assert.ok(manifest.includes('Publisher="CN=613FFF09-6475-4758-83F5-481DDF399B2C"'));
  assert.ok(manifest.includes('<PublisherDisplayName>Drop PDF</PublisherDisplayName>'));
  assert.ok(manifest.includes('Version="__MSIX_VERSION__"'));
  assert.ok(manifest.includes('Category="windows.startupTask"'));
  assert.ok(manifest.includes('TaskId="DropPDFStartup"'));
  assert.ok(manifest.includes('Category="windows.appExecutionAlias"'));
  assert.ok(manifest.includes('Category="windows.fileTypeAssociation"'));
  assert.ok(manifest.includes('<rescap:Capability Name="runFullTrust" />'));
  assert.ok(manifest.includes('Files are processed locally and never uploaded.'));
});

test('msix.yml workflow is manual-only (workflow_dispatch) and builds on windows-latest', () => {
  const yml = fs.readFileSync(path.resolve('.github/workflows/msix.yml'), 'utf8');
  assert.ok(yml.includes('workflow_dispatch:'));
  assert.ok(!yml.includes('\n  push:'));
  assert.ok(!yml.includes('\n  pull_request:'));
  assert.ok(yml.includes('runs-on: windows-latest'));
  assert.ok(yml.includes("VITE_STORE_MSIX: '1'"));
  assert.ok(yml.includes('actions/upload-artifact@v4'));
});

test('App descriptions and offline fallback reflect 24 tools instead of 22', () => {
  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const metadataJson = fs.readFileSync(path.resolve('metadata.json'), 'utf8');
  const offlineHtml = fs.readFileSync(path.resolve('public/offline.html'), 'utf8');

  assert.ok(indexHtml.includes('24 offline PDF and image tools'));
  assert.ok(!indexHtml.includes('22 offline PDF and image tools'));
  assert.ok(metadataJson.includes('24 client-side tools'));
  assert.ok(!metadataJson.includes('22 client-side tools'));
  assert.ok(offlineHtml.includes('The 24 core PDF and image tools'));
  assert.ok(!offlineHtml.includes('The 22 core PDF and image tools'));
});
