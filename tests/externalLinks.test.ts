import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CREATOR_URL, encodeUrl, SITE_URL } from '../src/config/site';
import { BMAC_URL, buildContactMailto } from '../src/config/support';
import {
  handleExternalAnchorClick,
  isAllowedExternalUrl,
  isSiteEncodeUrl,
  openExternalUrl,
} from '../src/utils/externalLinks';

test('isAllowedExternalUrl allows approved destinations and rejects unsafe URLs', () => {
  assert.equal(isAllowedExternalUrl(SITE_URL), true);
  assert.equal(isAllowedExternalUrl(encodeUrl()), true);
  assert.equal(isAllowedExternalUrl(encodeUrl('encode-text')), true);
  assert.equal(isAllowedExternalUrl(CREATOR_URL), true);
  assert.equal(isAllowedExternalUrl(BMAC_URL), true);
  assert.equal(isAllowedExternalUrl(buildContactMailto()), true);
  assert.equal(isAllowedExternalUrl('mailto:droppdf.support@gmail.com'), true);
  assert.equal(isAllowedExternalUrl('https://www.instagram.com/droppdf'), true);
  assert.equal(isAllowedExternalUrl('https://www.facebook.com/profile.php?id=61597748262223'), true);
  assert.equal(isAllowedExternalUrl('https://x.com/droppdf/'), true);
  assert.equal(isAllowedExternalUrl('https://www.threads.com/@droppdf'), true);
  assert.equal(isAllowedExternalUrl('https://github.com/itsmeghostriderr/droppdf/releases'), true);

  assert.equal(isAllowedExternalUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedExternalUrl('file:///C:/Windows/win.ini'), false);
  assert.equal(isAllowedExternalUrl('http://example.com'), false);
  assert.equal(isAllowedExternalUrl('https://untrusted.example.com/encode'), false);
  assert.equal(isAllowedExternalUrl('https://user:pass@buymeacoffee.com/droppdf'), false);
  assert.equal(isAllowedExternalUrl('https://buymeacoffee.com/bad url'), false);
  assert.equal(isAllowedExternalUrl(''), false);
});

test('isSiteEncodeUrl detects only /encode routes on the configured site origin', () => {
  assert.equal(isSiteEncodeUrl(encodeUrl()), true);
  assert.equal(isSiteEncodeUrl(encodeUrl('encode-text')), true);
  assert.equal(isSiteEncodeUrl(`${SITE_URL}/docs`), false);
  assert.equal(isSiteEncodeUrl(BMAC_URL), false);
});

test('openExternalUrl blocks /encode when offline and invokes desktop opener in Tauri', async () => {
  const offlineRes = await openExternalUrl(encodeUrl('encode-text'), {
    isOnline: false,
    isTauri: true,
    tauriOpen: async () => {
      throw new Error('Should not be called while offline');
    },
  });
  assert.equal(offlineRes.opened, false);
  assert.equal(offlineRes.method, 'blocked-offline');

  let openedByTauri: string | null = null;
  const tauriRes = await openExternalUrl(encodeUrl('decode-text'), {
    isOnline: true,
    isTauri: true,
    tauriOpen: async (u) => {
      openedByTauri = u;
    },
  });
  assert.equal(tauriRes.opened, true);
  assert.equal(tauriRes.method, 'tauri-opener');
  assert.equal(openedByTauri, encodeUrl('decode-text'));

  const failedRes = await openExternalUrl(BMAC_URL, {
    isOnline: true,
    isTauri: true,
    tauriOpen: async () => {
      throw new Error('opener failed');
    },
  });
  assert.equal(failedRes.opened, false);
  assert.equal(failedRes.method, 'failed');
  assert.match(failedRes.errorMessage || '', /opener failed/);
});

test('openExternalUrl opens browser links synchronously in web/PWA and flags iOS standalone behavior', async () => {
  let calledSync = false;
  let capturedArgs: [string, string, string] | null = null;

  const p = openExternalUrl(encodeUrl(), {
    isOnline: true,
    isTauri: false,
    isIosStandalone: false,
    windowOpen: (url, target, features) => {
      calledSync = true;
      capturedArgs = [url, target, features];
      return {};
    },
  });
  // Synchronous check before awaiting promise
  assert.equal(calledSync, true);
  assert.deepEqual(capturedArgs, [encodeUrl(), '_blank', 'noopener,noreferrer']);

  const webRes = await p;
  assert.equal(webRes.opened, true);
  assert.equal(webRes.method, 'window-open');
  assert.equal(Boolean(webRes.iosLimited), false);

  const iosRes = await openExternalUrl(encodeUrl(), {
    isOnline: true,
    isTauri: false,
    isIosStandalone: true,
    windowOpen: () => ({}),
  });
  assert.equal(iosRes.opened, true);
  assert.equal(iosRes.method, 'ios-in-app-safari');
  assert.equal(iosRes.iosLimited, true);

  const blockedPopup = await openExternalUrl(BMAC_URL, {
    isOnline: true,
    isTauri: false,
    windowOpen: () => null,
  });
  assert.equal(blockedPopup.opened, false);
  assert.equal(blockedPopup.method, 'blocked-popup');

  let assignedUrl: string | null = null;
  const mailRes = await openExternalUrl(buildContactMailto(), {
    isOnline: false,
    isTauri: false,
    assignUrl: (u) => {
      assignedUrl = u;
    },
  });
  assert.equal(mailRes.opened, true);
  assert.equal(mailRes.method, 'mailto-location');
  assert.equal(assignedUrl, buildContactMailto());
});

test('handleExternalAnchorClick preserves native anchor in web/PWA online and uses opener in Tauri', async () => {
  let preventedWeb = false;
  const webRes = await handleExternalAnchorClick(
    { preventDefault: () => { preventedWeb = true; } },
    encodeUrl(),
    { isOnline: true, isTauri: false, isIosStandalone: false },
  );
  assert.equal(preventedWeb, false);
  assert.equal(webRes.opened, true);
  assert.equal(webRes.method, 'native-anchor');

  let preventedOffline = false;
  const offlineRes = await handleExternalAnchorClick(
    { preventDefault: () => { preventedOffline = true; } },
    encodeUrl(),
    { isOnline: false, isTauri: false },
  );
  assert.equal(preventedOffline, true);
  assert.equal(offlineRes.opened, false);
  assert.equal(offlineRes.method, 'blocked-offline');

  let preventedTauri = false;
  let tauriTarget: string | null = null;
  const tauriRes = await handleExternalAnchorClick(
    { preventDefault: () => { preventedTauri = true; } },
    CREATOR_URL,
    {
      isOnline: true,
      isTauri: true,
      tauriOpen: async (u) => {
        tauriTarget = u;
      },
    },
  );
  assert.equal(preventedTauri, true);
  assert.equal(tauriRes.opened, true);
  assert.equal(tauriTarget, CREATOR_URL);
});

test('PWA manifest scope, desktop opener capabilities, and installed Encode guard stay aligned with site origin', () => {
  const siteHost = new URL(SITE_URL).hostname;
  assert.ok(siteHost.endsWith('.pages.dev'));
  assert.equal(CREATOR_URL, 'https://aryanvirani-portfolio.vercel.app/');

  const viteCfg = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes("id: '/'"));
  assert.ok(viteCfg.includes("start_url: '/app'"));
  assert.ok(viteCfg.includes("scope: '/app'"));

  const appTsx = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appTsx.includes('isInstalledApp()'));
  assert.ok(appTsx.includes('./components/ExternalLinkDialog'));

  const capabilities = fs.readFileSync(path.resolve('src-tauri/capabilities/default.json'), 'utf8');
  assert.ok(capabilities.includes('opener:allow-open-url'));
  for (const expectedAllow of [
    `https://${siteHost}`,
    `https://${siteHost}/*`,
    'https://buymeacoffee.com/*',
    'https://www.buymeacoffee.com/*',
    'https://aryanvirani-portfolio.vercel.app',
    'https://aryanvirani-portfolio.vercel.app/*',
    'https://github.com/*',
    'https://objects.githubusercontent.com/*',
    'https://release-assets.githubusercontent.com/*',
    'https://www.instagram.com/*',
    'https://www.facebook.com/*',
    'https://x.com/*',
    'https://www.threads.com/*',
    'mailto:*',
  ]) {
    assert.ok(capabilities.includes(expectedAllow), `Missing ${expectedAllow} in opener:allow-open-url`);
  }

  const cargoToml = fs.readFileSync(path.resolve('src-tauri/Cargo.toml'), 'utf8');
  assert.ok(cargoToml.includes('tauri-plugin-opener'));

  const libRs = fs.readFileSync(path.resolve('src-tauri/src/lib.rs'), 'utf8');
  assert.ok(libRs.includes('tauri_plugin_opener::init()'));
  assert.ok(libRs.includes('platform_open_external_url'));
  assert.ok(libRs.includes(siteHost));
  for (const socialHost of [
    'www.instagram.com',
    'www.facebook.com',
    'x.com',
    'www.threads.com',
  ]) {
    assert.ok(libRs.includes(socialHost), `Missing ${socialHost} in Rust is_allowed_external_host`);
  }

  const regSwPath = path.resolve('dist/registerSW.js');
  const manifestPath = path.resolve('dist/manifest.webmanifest');
  if (fs.existsSync(regSwPath) && fs.existsSync(manifestPath)) {
    const regSw = fs.readFileSync(regSwPath, 'utf8');
    assert.ok(regSw.includes("scope: '/'"), `Expected SW scope '/' in dist/registerSW.js, got: ${regSw}`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      scope?: string;
      start_url?: string;
      id?: string;
    };
    assert.equal(manifest.scope, '/app');
    assert.equal(manifest.start_url, '/app');
    assert.equal(manifest.id, '/');
  }
});
