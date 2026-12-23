/*
 * ============================================================================
 * SET YOUR REPO HERE: change YOUR_USERNAME to your GitHub username
 * (or set VITE_GITHUB_REPO in the hosting environment).
 * ============================================================================
 */
declare const __APP_VERSION__: string;

const appVersion =
  typeof __APP_VERSION__ === 'string'
    ? __APP_VERSION__
    : typeof process !== 'undefined' && process.env.npm_package_version
      ? process.env.npm_package_version
      : '';
if (!appVersion) {
  throw new Error('APP_VERSION was not injected from package.json.');
}

export const APP_VERSION = appVersion;

const PLACEHOLDER_REPO = 'YOUR_USERNAME/droppdf';

const envRepo =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GITHUB_REPO?.trim() ||
  '';

export const GITHUB_REPO = envRepo || 'itsmeghostriderr/droppdf';

export interface ReleaseUrls {
  releasesPageUrl: string;
  windowsExeUrl: string;
  windowsMsiUrl: string;
  linuxAppImageUrl: string;
  linuxDebUrl: string;
}

export interface ReleaseAssetSizes {
  exeBytes: number | null;
  msiBytes: number | null;
  appImageBytes: number | null;
  debBytes: number | null;
}

export interface ReleaseAssetDigests {
  exeSha256: string | null;
  msiSha256: string | null;
  appImageSha256: string | null;
  debSha256: string | null;
}

export interface LatestReleaseInfo {
  version: string;
  publishedAt: string;
  assets: ReleaseAssetSizes;
  digests: ReleaseAssetDigests;
}

interface GitHubReleaseAssetApi {
  name?: string;
  size?: number;
  digest?: string | null;
}

interface GitHubReleaseApiResponse {
  tag_name?: string;
  name?: string;
  published_at?: string;
  assets?: GitHubReleaseAssetApi[];
}

export function isRepoConfigured(repo: string = GITHUB_REPO): boolean {
  const trimmed = repo.trim();
  if (!trimmed || trimmed === PLACEHOLDER_REPO) return false;
  if (trimmed.startsWith('YOUR_USERNAME/')) return false;
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed);
}

export function buildReleaseUrls(repo: string = GITHUB_REPO): ReleaseUrls {
  const cleanRepo = repo.trim().replace(/^\/+|\/+$/g, '');
  const base = `https://github.com/${cleanRepo}/releases`;
  return {
    releasesPageUrl: base,
    windowsExeUrl: `${base}/latest/download/DropPDF-Setup.exe`,
    windowsMsiUrl: `${base}/latest/download/DropPDF-Setup.msi`,
    linuxAppImageUrl: `${base}/latest/download/DropPDF.AppImage`,
    linuxDebUrl: `${base}/latest/download/DropPDF.deb`,
  };
}

const defaultUrls = buildReleaseUrls(GITHUB_REPO);

export const releasesPageUrl = defaultUrls.releasesPageUrl;
export const windowsExeUrl = defaultUrls.windowsExeUrl;
export const windowsMsiUrl = defaultUrls.windowsMsiUrl;
export const linuxAppImageUrl = defaultUrls.linuxAppImageUrl;
export const linuxDebUrl = defaultUrls.linuxDebUrl;

export function formatReleaseBytes(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function matchReleaseAssets(assets: GitHubReleaseAssetApi[] = []): ReleaseAssetSizes {
  const findByExt = (ext: string, preferredName?: string): number | null => {
    const lowerExt = ext.toLowerCase();
    if (preferredName) {
      const exact = assets.find(
        (a) => a.name?.toLowerCase() === preferredName.toLowerCase() && typeof a.size === 'number',
      );
      if (exact && typeof exact.size === 'number') return exact.size;
    }
    const fallback = assets.find(
      (a) => a.name?.toLowerCase().endsWith(lowerExt) && typeof a.size === 'number',
    );
    return fallback && typeof fallback.size === 'number' ? fallback.size : null;
  };

  return {
    exeBytes: findByExt('.exe', 'DropPDF-Setup.exe'),
    msiBytes: findByExt('.msi', 'DropPDF-Setup.msi'),
    appImageBytes: findByExt('.AppImage', 'DropPDF.AppImage'),
    debBytes: findByExt('.deb', 'DropPDF.deb'),
  };
}

export function normalizeSha256Digest(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  const hex = trimmed.startsWith('sha256:') ? trimmed.slice('sha256:'.length).trim() : trimmed;
  return /^[0-9a-f]{64}$/.test(hex) ? hex : null;
}

export function matchReleaseDigests(assets: GitHubReleaseAssetApi[] = []): ReleaseAssetDigests {
  const findDigestByExt = (ext: string, preferredName?: string): string | null => {
    const lowerExt = ext.toLowerCase();
    if (preferredName) {
      const exact = assets.find(
        (a) => a.name?.toLowerCase() === preferredName.toLowerCase(),
      );
      if (exact) {
        const parsed = normalizeSha256Digest(exact.digest);
        if (parsed) return parsed;
      }
    }
    const fallback = assets.find(
      (a) => a.name?.toLowerCase().endsWith(lowerExt) && normalizeSha256Digest(a.digest) !== null,
    );
    return fallback ? normalizeSha256Digest(fallback.digest) : null;
  };

  return {
    exeSha256: findDigestByExt('.exe', 'DropPDF-Setup.exe'),
    msiSha256: findDigestByExt('.msi', 'DropPDF-Setup.msi'),
    appImageSha256: findDigestByExt('.AppImage', 'DropPDF.AppImage'),
    debSha256: findDigestByExt('.deb', 'DropPDF.deb'),
  };
}

export function parseLatestReleasePayload(data: unknown): LatestReleaseInfo | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as GitHubReleaseApiResponse;
  const version = (raw.tag_name || raw.name || '').trim();
  if (!version) return null;
  const assets = Array.isArray(raw.assets) ? raw.assets : [];

  return {
    version,
    publishedAt: raw.published_at || '',
    assets: matchReleaseAssets(assets),
    digests: matchReleaseDigests(assets),
  };
}

let cachedReleasePromise: Promise<LatestReleaseInfo | null> | null = null;
let cachedRepoKey: string | null = null;

export function clearReleaseCacheForTests(): void {
  cachedReleasePromise = null;
  cachedRepoKey = null;
}

export async function getLatestRelease(options?: {
  repo?: string;
  fetchFn?: typeof fetch;
  forceRefresh?: boolean;
}): Promise<LatestReleaseInfo | null> {
  const repo = options?.repo ?? GITHUB_REPO;
  if (!isRepoConfigured(repo)) {
    return null;
  }

  const fetchImpl = options?.fetchFn ?? (typeof fetch !== 'undefined' ? fetch : null);
  if (!fetchImpl) return null;

  if (!options?.forceRefresh && cachedReleasePromise && cachedRepoKey === repo) {
    return cachedReleasePromise;
  }

  cachedRepoKey = repo;
  cachedReleasePromise = (async () => {
    try {
      const response = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) return null;
      const json = await response.json();
      return parseLatestReleasePayload(json);
    } catch {
      return null;
    }
  })();

  return cachedReleasePromise;
}
