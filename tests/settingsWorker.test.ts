import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_USER_SETTINGS,
  handleSettingsRequest,
  MAX_SETTINGS_BODY_BYTES,
  SETTINGS_COOKIE_NAME,
  signSettingsToken,
  validateSettings,
  verifySettingsToken,
  type UserSettings,
} from '../worker/index';
import { loadLanguagePack } from '../src/i18n/translations';
import { useAppStore } from '../src/store/useAppStore';

const TEST_SECRET = 'test-secret-for-unit-tests-at-least-32-chars!!';

test('validateSettings accepts valid settings and rejects gu, unknown keys, and wrong types', () => {
  const valid: UserSettings = {
    themeMode: 'dark',
    language: 'ar',
    autoDownload: true,
    autoUseResultAsCurrent: false,
  };
  assert.deepEqual(validateSettings(valid), valid);
  assert.equal(validateSettings({ ...valid, language: 'gu' }), null);
  assert.equal(validateSettings({ ...valid, extra: true }), null);
  assert.equal(validateSettings({ ...valid, themeMode: 'neon' }), null);
  assert.equal(validateSettings({ ...valid, autoDownload: 'yes' }), null);
  assert.equal(validateSettings(null), null);
  assert.equal(validateSettings([]), null);
});

test('signSettingsToken and verifySettingsToken enforce HMAC-SHA256 integrity', async () => {
  const sample: UserSettings = {
    themeMode: 'light',
    language: 'zh',
    autoDownload: true,
    autoUseResultAsCurrent: true,
  };
  const token = await signSettingsToken(sample, TEST_SECRET);
  assert.deepEqual(await verifySettingsToken(token, TEST_SECRET), sample);

  // Tamper with payload
  const [payloadB64, sigB64] = token.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({ ...sample, language: 'fr' }),
    'utf8',
  ).toString('base64url');
  assert.equal(await verifySettingsToken(`${tamperedPayload}.${sigB64}`, TEST_SECRET), null);

  // Tamper with signature
  const flippedSig = `${sigB64.slice(0, -1)}${sigB64.endsWith('A') ? 'B' : 'A'}`;
  assert.equal(await verifySettingsToken(`${payloadB64}.${flippedSig}`, TEST_SECRET), null);

  // Wrong or short secret
  assert.equal(await verifySettingsToken(token, 'another-secret-that-does-not-match-12345'), null);
  assert.equal(await verifySettingsToken(token, 'short'), null);
});

test('handleSettingsRequest GET returns defaults for missing/tampered cookie and verifies signed cookie', async () => {
  const getMissing = await handleSettingsRequest(
    new Request('https://droppdf.example/api/settings', { method: 'GET' }),
    { SETTINGS_SECRET: TEST_SECRET },
  );
  assert.equal(getMissing.status, 200);
  const missingBody = (await getMissing.json()) as { settings: UserSettings; signed: boolean; configured: boolean };
  assert.deepEqual(missingBody.settings, DEFAULT_USER_SETTINGS);
  assert.equal(missingBody.signed, false);
  assert.equal(missingBody.configured, true);

  const getTampered = await handleSettingsRequest(
    new Request('https://droppdf.example/api/settings', {
      method: 'GET',
      headers: { Cookie: `${SETTINGS_COOKIE_NAME}=invalid.token` },
    }),
    { SETTINGS_SECRET: TEST_SECRET },
  );
  const tamperedBody = (await getTampered.json()) as { settings: UserSettings; signed: boolean };
  assert.deepEqual(tamperedBody.settings, DEFAULT_USER_SETTINGS);
  assert.equal(tamperedBody.signed, false);

  const saved: UserSettings = {
    themeMode: 'dark',
    language: 'hi',
    autoDownload: true,
    autoUseResultAsCurrent: false,
  };
  const validToken = await signSettingsToken(saved, TEST_SECRET);
  const getValid = await handleSettingsRequest(
    new Request('https://droppdf.example/api/settings', {
      method: 'GET',
      headers: { Cookie: `${SETTINGS_COOKIE_NAME}=${validToken}` },
    }),
    { SETTINGS_SECRET: TEST_SECRET },
  );
  const validBody = (await getValid.json()) as { settings: UserSettings; signed: boolean };
  assert.deepEqual(validBody.settings, saved);
  assert.equal(validBody.signed, true);
});

test('handleSettingsRequest POST sets HttpOnly Secure SameSite=Lax cookie and enforces origin, secret, and size limits', async () => {
  const payload: UserSettings = {
    themeMode: 'dark',
    language: 'es',
    autoDownload: false,
    autoUseResultAsCurrent: true,
  };
  const okRes = await handleSettingsRequest(
    new Request('https://droppdf.example/api/settings', {
      method: 'POST',
      headers: {
        Origin: 'https://droppdf.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }),
    { SETTINGS_SECRET: TEST_SECRET },
  );
  assert.equal(okRes.status, 200);
  const setCookie = okRes.headers.get('Set-Cookie') ?? '';
  assert.ok(setCookie.startsWith(`${SETTINGS_COOKIE_NAME}=`));
  assert.ok(setCookie.includes('HttpOnly'));
  assert.ok(setCookie.includes('Secure'));
  assert.ok(setCookie.includes('SameSite=Lax'));
  assert.ok(setCookie.includes('Path=/'));
  assert.ok(setCookie.includes('Max-Age=31536000'));

  // Cross-origin rejected
  const crossOriginRes = await handleSettingsRequest(
    new Request('https://droppdf.example/api/settings', {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }),
    { SETTINGS_SECRET: TEST_SECRET },
  );
  assert.equal(crossOriginRes.status, 403);

  // Missing secret returns 503
  const unconfiguredRes = await handleSettingsRequest(
    new Request('https://droppdf.example/api/settings', {
      method: 'POST',
      headers: { Origin: 'https://droppdf.example', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
    {},
  );
  assert.equal(unconfiguredRes.status, 503);

  // Body > MAX_SETTINGS_BODY_BYTES returns 413
  const oversizedRes = await handleSettingsRequest(
    new Request('https://droppdf.example/api/settings', {
      method: 'POST',
      headers: { Origin: 'https://droppdf.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ pad: 'x'.repeat(MAX_SETTINGS_BODY_BYTES + 10) }),
    }),
    { SETTINGS_SECRET: TEST_SECRET },
  );
  assert.equal(oversizedRes.status, 413);
});

test('useAppStore never writes user settings to localStorage and purges legacy keys', () => {
  const storeSource = fs.readFileSync(path.resolve('src/store/useAppStore.ts'), 'utf8');
  assert.equal(storeSource.includes("localStorage.setItem('droppdf.theme'"), false);
  assert.equal(storeSource.includes("localStorage.setItem('droppdf.lang'"), false);
  assert.equal(storeSource.includes("localStorage.setItem('droppdf.autoDownload'"), false);
  assert.equal(storeSource.includes("localStorage.setItem('droppdf.autoUseResultAsCurrent'"), false);
  assert.ok(storeSource.includes('purgeLegacySettingsStorage'));
  assert.ok(storeSource.includes('/api/settings'));
});

test('desktop language preference persists locally and hydrates on startup', async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const values = new Map<string, string>([['droppdf.desktop.language', 'fr']]);
  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      __TAURI_INTERNALS__: { invoke: async () => undefined },
      localStorage,
    },
  });

  try {
    useAppStore.setState({ language: 'en', settingsHydrated: false });
    await useAppStore.getState().hydrateSettingsFromServer();
    assert.equal(useAppStore.getState().language, 'fr');

    await loadLanguagePack('ar');
    useAppStore.getState().setLanguage('ar');
    assert.equal(values.get('droppdf.desktop.language'), 'ar');
    assert.equal(useAppStore.getState().language, 'ar');
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
