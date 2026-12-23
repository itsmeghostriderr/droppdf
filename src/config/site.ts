import siteConfig from './site.json';

function normalizeOrigin(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export const SITE_URL = normalizeOrigin(siteConfig.siteUrl);
export const SITE_NAME = siteConfig.siteName.trim();
export const CREATOR_URL = siteConfig.creatorUrl.trim();

export function absoluteUrl(path = '/'): string {
  const clean = path.trim();
  if (!clean || clean === '/') return `${SITE_URL}/`;
  if (/^https?:\/\//i.test(clean)) return clean;
  const withSlash = clean.startsWith('/') ? clean : `/${clean}`;
  return `${SITE_URL}${withSlash}`;
}

export function toolUrl(slug: string): string {
  const cleanSlug = slug.replace(/^\/+|\/+$/g, '');
  return `${SITE_URL}/tools/${cleanSlug}`;
}

export function encodeUrl(slug?: string): string {
  if (!slug) return `${SITE_URL}/encode`;
  const cleanSlug = slug.replace(/^#?\/?(?:encode\/)?/, '').replace(/^\/+|\/+$/g, '');
  return cleanSlug ? `${SITE_URL}/encode/${cleanSlug}` : `${SITE_URL}/encode`;
}

export function isSiteOrigin(urlOrOrigin?: string): boolean {
  const target =
    urlOrOrigin ??
    (typeof window !== 'undefined' ? window.location.origin : SITE_URL);
  try {
    return new URL(target).origin === new URL(SITE_URL).origin;
  } catch {
    return normalizeOrigin(target) === SITE_URL;
  }
}
