import type { MouseEvent } from 'react';
import { CREATOR_URL, SITE_URL } from '../config/site';
import { isTauriRuntime } from '../engine/native';

const SITE_PARSED = new URL(SITE_URL);
const SITE_ORIGIN = SITE_PARSED.origin;
const SITE_HOST = SITE_PARSED.hostname.toLowerCase();
const CREATOR_HOST = new URL(CREATOR_URL).hostname.toLowerCase();

const ALLOWED_EXTERNAL_HOSTS = new Set<string>([
  SITE_HOST,
  CREATOR_HOST,
  'buymeacoffee.com',
  'www.buymeacoffee.com',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'instagram.com',
  'www.instagram.com',
  'facebook.com',
  'www.facebook.com',
  'x.com',
  'www.x.com',
  'threads.com',
  'www.threads.com',
]);

export type ExternalOpenMethod =
  | 'tauri-opener'
  | 'window-open'
  | 'mailto-location'
  | 'native-anchor'
  | 'ios-in-app-safari'
  | 'blocked-offline'
  | 'blocked-popup'
  | 'invalid'
  | 'failed';

export interface OpenExternalResult {
  opened: boolean;
  method: ExternalOpenMethod;
  iosLimited?: boolean;
  errorMessage?: string;
}

export interface OpenExternalOptions {
  requireOnline?: boolean;
  isOnline?: boolean;
  isTauri?: boolean;
  isIosStandalone?: boolean;
  windowOpen?: (url: string, target: string, features: string) => unknown;
  tauriOpen?: (url: string) => Promise<void>;
  assignUrl?: (url: string) => void;
}

export interface HandleAnchorOptions extends OpenExternalOptions {
  onResult?: (result: OpenExternalResult) => void;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const navStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
  const displayStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return navStandalone || displayStandalone;
}

export function isInstalledApp(): boolean {
  return isTauriRuntime() || isStandalonePwa();
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  return /macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

export function isIosStandalone(): boolean {
  return isStandalonePwa() && isIosDevice();
}

export function isAllowedExternalUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) return false;

  if (/^mailto:/i.test(trimmed)) {
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]{2,}(?:\?.*)?$/i.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isSiteEncodeUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.origin === SITE_ORIGIN &&
      (parsed.pathname === '/encode' || parsed.pathname.startsWith('/encode/'))
    );
  } catch {
    return false;
  }
}

export function openExternalUrl(
  rawUrl: string,
  options: OpenExternalOptions = {},
): Promise<OpenExternalResult> {
  const trimmed = rawUrl.trim();
  if (!isAllowedExternalUrl(trimmed)) {
    return Promise.resolve({ opened: false, method: 'invalid' });
  }

  const online =
    options.isOnline ??
    (typeof navigator !== 'undefined' ? navigator.onLine !== false : true);
  const needOnline = options.requireOnline ?? isSiteEncodeUrl(trimmed);
  if (needOnline && !online) {
    return Promise.resolve({ opened: false, method: 'blocked-offline' });
  }

  const tauri = options.isTauri ?? isTauriRuntime();
  if (tauri) {
    const runner =
      options.tauriOpen ??
      (async (url: string) => {
        const { getPlatform } = await import('../platform');
        const platform = getPlatform();
        if (!platform.openExternalUrl) {
          throw new Error('Desktop browser opener is unavailable.');
        }
        return platform.openExternalUrl(url);
      });

    return Promise.resolve()
      .then(() => runner(trimmed))
      .then((): OpenExternalResult => ({ opened: true, method: 'tauri-opener' }))
      .catch((err: unknown): OpenExternalResult => ({
        opened: false,
        method: 'failed',
        errorMessage: err instanceof Error ? err.message : String(err),
      }));
  }

  if (/^mailto:/i.test(trimmed)) {
    try {
      const assign = options.assignUrl ?? ((u: string) => window.location.assign(u));
      assign(trimmed);
      return Promise.resolve({ opened: true, method: 'mailto-location' });
    } catch (err: unknown) {
      return Promise.resolve({
        opened: false,
        method: 'failed',
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Call window.open synchronously inside the user gesture before any await so
  // mobile Safari and desktop browsers do not treat it as a blocked popup.
  const winOpen =
    options.windowOpen ??
    ((url: string, target: string, features: string) => window.open(url, target, features));
  const iosLimited = options.isIosStandalone ?? isIosStandalone();

  try {
    const openedWin = winOpen(trimmed, '_blank', 'noopener,noreferrer');
    if (openedWin === null) {
      return Promise.resolve({
        opened: false,
        method: 'blocked-popup',
        iosLimited,
      });
    }
    if (iosLimited) {
      return Promise.resolve({
        opened: true,
        method: 'ios-in-app-safari',
        iosLimited: true,
      });
    }
    return Promise.resolve({ opened: true, method: 'window-open' });
  } catch (err: unknown) {
    return Promise.resolve({
      opened: false,
      method: 'failed',
      iosLimited,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  }
}

export function handleExternalAnchorClick(
  event: Pick<MouseEvent, 'preventDefault'>,
  rawUrl: string,
  options: HandleAnchorOptions = {},
): Promise<OpenExternalResult> {
  const trimmed = rawUrl.trim();
  if (!isAllowedExternalUrl(trimmed)) {
    event.preventDefault();
    const res: OpenExternalResult = { opened: false, method: 'invalid' };
    options.onResult?.(res);
    return Promise.resolve(res);
  }

  const online =
    options.isOnline ??
    (typeof navigator !== 'undefined' ? navigator.onLine !== false : true);
  const needOnline = options.requireOnline ?? isSiteEncodeUrl(trimmed);
  if (needOnline && !online) {
    event.preventDefault();
    const res: OpenExternalResult = { opened: false, method: 'blocked-offline' };
    options.onResult?.(res);
    return Promise.resolve(res);
  }

  const tauri = options.isTauri ?? isTauriRuntime();
  if (tauri) {
    event.preventDefault();
    return openExternalUrl(trimmed, options).then((res) => {
      options.onResult?.(res);
      return res;
    });
  }

  // On web, desktop/Android PWA, and iOS Home Screen PWA, letting a native
  // <a href="..." target="_blank" rel="noopener noreferrer"> execute directly
  // avoids popup blockers and honors out-of-scope navigation into the browser.
  const iosLimited = options.isIosStandalone ?? isIosStandalone();
  const res: OpenExternalResult = {
    opened: true,
    method: iosLimited && !/^mailto:/i.test(trimmed) ? 'ios-in-app-safari' : 'native-anchor',
    iosLimited: iosLimited && !/^mailto:/i.test(trimmed),
  };
  options.onResult?.(res);
  return Promise.resolve(res);
}
