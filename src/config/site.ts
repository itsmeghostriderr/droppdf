/**
 * Website origin used by desktop (Tauri) and installed PWA builds when opening
 * the online-only /encode toolkit page in the user's browser.
 *
 * Replace the placeholder default below with your deployed Vercel domain or set
 * VITE_SITE_URL at build time.
 */
const DEFAULT_SITE_URL = 'https://YOUR-DROPPDF-DOMAIN.vercel.app';

const envSiteUrl =
  typeof import.meta !== 'undefined' &&
  typeof (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SITE_URL === 'string'
    ? (import.meta as { env?: Record<string, string | undefined> }).env!.VITE_SITE_URL!.trim()
    : '';

export const SITE_URL = (envSiteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');

export const IS_SITE_URL_PLACEHOLDER = SITE_URL.includes('YOUR-DROPPDF-DOMAIN');

export function encodeUrl(subToolHash?: string): string {
  const cleanHash = subToolHash
    ? `#/${subToolHash.replace(/^#?\/?/, '')}`
    : '';
  return `${SITE_URL}/encode${cleanHash}`;
}
