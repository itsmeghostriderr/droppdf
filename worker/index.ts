export type ThemeMode = 'system' | 'light' | 'dark';
export type UiLanguage = 'en' | 'hi' | 'zh' | 'es' | 'fr' | 'ar';

export interface UserSettings {
  themeMode: ThemeMode;
  language: UiLanguage;
  autoDownload: boolean;
  autoUseResultAsCurrent: boolean;
}

export interface WorkerEnv {
  SETTINGS_SECRET?: string;
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

export const SETTINGS_COOKIE_NAME = 'droppdf_settings';
export const MAX_SETTINGS_BODY_BYTES = 4096;
export const SETTINGS_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const ALLOWED_THEMES = new Set<string>(['system', 'light', 'dark']);
const ALLOWED_LANGUAGES = new Set<string>(['en', 'hi', 'zh', 'es', 'fr', 'ar']);
const ALLOWED_KEYS = new Set<string>([
  'themeMode',
  'language',
  'autoDownload',
  'autoUseResultAsCurrent',
]);

export const DEFAULT_USER_SETTINGS: UserSettings = {
  themeMode: 'system',
  language: 'en',
  autoDownload: false,
  autoUseResultAsCurrent: false,
};

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!input || !/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

/**
 * Strictly validates an untrusted settings object against the allowlist.
 * Rejects unknown keys and mismatched value types.
 */
export function validateSettings(input: unknown): UserSettings | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return null;
  }
  const obj = input as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.has(key)) {
      return null;
    }
  }
  if (typeof obj.themeMode !== 'string' || !ALLOWED_THEMES.has(obj.themeMode)) {
    return null;
  }
  if (typeof obj.language !== 'string' || !ALLOWED_LANGUAGES.has(obj.language)) {
    return null;
  }
  if (typeof obj.autoDownload !== 'boolean') {
    return null;
  }
  if (typeof obj.autoUseResultAsCurrent !== 'boolean') {
    return null;
  }
  return {
    themeMode: obj.themeMode as ThemeMode,
    language: obj.language as UiLanguage,
    autoDownload: obj.autoDownload,
    autoUseResultAsCurrent: obj.autoUseResultAsCurrent,
  };
}

export async function signSettingsToken(
  settings: UserSettings,
  secret: string,
): Promise<string> {
  const enc = new TextEncoder();
  const payloadBytes = enc.encode(JSON.stringify(settings));
  const payloadB64 = bytesToBase64Url(payloadBytes);
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySettingsToken(
  token: string | null | undefined,
  secret: string | undefined,
): Promise<UserSettings | null> {
  if (!token || !secret || secret.length < 16) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const sigBytes = base64UrlToBytes(sigB64);
  if (!sigBytes) return null;

  try {
    const enc = new TextEncoder();
    const key = await importHmacKey(secret);
    const sigCopy = new Uint8Array(sigBytes.byteLength);
    sigCopy.set(sigBytes);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigCopy,
      enc.encode(payloadB64),
    );
    if (!valid) return null;

    const payloadBytes = base64UrlToBytes(payloadB64);
    if (!payloadBytes) return null;
    const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(payloadBytes);
    const parsed: unknown = JSON.parse(jsonText);
    return validateSettings(parsed);
  } catch {
    return null;
  }
}

export function extractCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return pair.slice(idx + 1).trim();
    }
  }
  return null;
}

export function buildSettingsSetCookieHeader(token: string): string {
  return [
    `${SETTINGS_COOKIE_NAME}=${token}`,
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SETTINGS_COOKIE_MAX_AGE_SECONDS}`,
  ].join('; ');
}

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(origin);
    return originUrl.origin === reqUrl.origin;
  } catch {
    return false;
  }
}

export async function handleSettingsRequest(
  request: Request,
  env: Pick<WorkerEnv, 'SETTINGS_SECRET'>,
): Promise<Response> {
  const method = request.method.toUpperCase();
  const secret = env.SETTINGS_SECRET;
  const configured = typeof secret === 'string' && secret.length >= 16;

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        Allow: 'GET, POST, OPTIONS',
        'Cache-Control': 'no-store',
      },
    });
  }

  if (method === 'GET') {
    const token = extractCookie(request.headers.get('Cookie'), SETTINGS_COOKIE_NAME);
    const verified = configured ? await verifySettingsToken(token, secret) : null;
    return jsonResponse({
      settings: verified ?? DEFAULT_USER_SETTINGS,
      signed: verified !== null,
      configured,
    });
  }

  if (method === 'POST') {
    if (!isSameOriginRequest(request)) {
      return jsonResponse({ error: 'Cross-origin request rejected.' }, 403);
    }
    if (!configured) {
      return jsonResponse(
        { error: 'SETTINGS_SECRET is not configured on this Worker.' },
        503,
      );
    }
    const contentLengthHeader = request.headers.get('Content-Length');
    if (contentLengthHeader) {
      const parsedLen = Number(contentLengthHeader);
      if (Number.isFinite(parsedLen) && parsedLen > MAX_SETTINGS_BODY_BYTES) {
        return jsonResponse({ error: 'Request body too large.' }, 413);
      }
    }
    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return jsonResponse({ error: 'Failed to read request body.' }, 400);
    }
    if (new TextEncoder().encode(rawBody).byteLength > MAX_SETTINGS_BODY_BYTES) {
      return jsonResponse({ error: 'Request body too large.' }, 413);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
    }

    const validated = validateSettings(parsed);
    if (!validated) {
      return jsonResponse({ error: 'Invalid settings values.' }, 400);
    }

    const token = await signSettingsToken(validated, secret);
    return jsonResponse(
      { settings: validated, signed: true, configured: true },
      200,
      { 'Set-Cookie': buildSettingsSetCookieHeader(token) },
    );
  }

  return jsonResponse({ error: 'Method not allowed.' }, 405, {
    Allow: 'GET, POST, OPTIONS',
  });
}

export async function handleWorkerRequest(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/api/settings') {
    return handleSettingsRequest(request, env);
  }
  if (url.pathname.startsWith('/api/')) {
    return jsonResponse({ error: 'Not found.' }, 404);
  }
  return env.ASSETS.fetch(request);
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleWorkerRequest(request, env);
  },
};
