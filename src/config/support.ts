import { SITE_NAME } from './site';

export { SITE_NAME };

/*
 * ============================================================================
 * SUPPORT & CONTACT PLACEHOLDERS
 * Replace each placeholder below with your real details before launch.
 * Any method that still contains a placeholder value is automatically hidden
 * from the UI.
 * ============================================================================
 */
export const BMAC_URL = 'https://buymeacoffee.com/droppdf';
export const UPI_ID = 'virani@superyes';
export const UPI_NAME = 'YOUR NAME';
export const UPI_QR_IMAGE = '/support/upi-qr.png';
export const SUPPORT_EMAIL = 'droppdf.support@gmail.com';
export const CONTACT_MAILTO_SUBJECT = 'DropPDF feedback';
export const UPI_PRESET_AMOUNTS = [20, 50, 100, 200] as const;

/** Keep all ad slots and AdSense disclosures inactive until advertising is configured. */
export const ADS_ENABLED = false;

/** Date shown on /privacy. Update whenever the policy text changes. */
export const PRIVACY_LAST_UPDATED = 'December 24, 2026';

export interface SupportConfigValues {
  bmacUrl: string;
  upiId: string;
  upiName: string;
  upiQrImage: string;
  supportEmail: string;
}

const DEFAULT_CONFIG: SupportConfigValues = {
  bmacUrl: BMAC_URL,
  upiId: UPI_ID,
  upiName: UPI_NAME,
  upiQrImage: UPI_QR_IMAGE,
  supportEmail: SUPPORT_EMAIL,
};

const PLACEHOLDER_TOKEN = /YOUR_[A-Z0-9_]+|YOUR-DOMAIN|example\.com|\.example$/i;
export const BMAC_URL_REGEX = /^https:\/\/(?:www\.)?buymeacoffee\.com\/[a-zA-Z0-9._-]+\/?(?:[?#].*)?$/;
export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/;

function isDevEnvironment(): boolean {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.DEV === 'boolean') {
      return import.meta.env.DEV;
    }
  } catch {
    // ignore
  }
  try {
    return typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production';
  } catch {
    return false;
  }
}

export function isBmacUrlValid(url: string): boolean {
  return BMAC_URL_REGEX.test(url.trim());
}

export function isBmacConfigured(url: string = BMAC_URL): boolean {
  const clean = url.trim();
  if (!clean) return false;
  if (PLACEHOLDER_TOKEN.test(clean)) {
    if (isDevEnvironment()) {
      console.warn(`[DropPDF] BMAC_URL "${clean}" is still a placeholder. Hiding Buy Me a Coffee button.`);
    }
    return false;
  }
  if (!BMAC_URL_REGEX.test(clean)) {
    if (isDevEnvironment()) {
      console.warn(`[DropPDF] Invalid BMAC_URL "${clean}". Must start with https://buymeacoffee.com/ or https://www.buymeacoffee.com/. Hiding Buy Me a Coffee button.`);
    }
    return false;
  }
  return true;
}

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

export function isIndiaTimeZone(timeZone: string = getLocalTimeZone()): boolean {
  return timeZone === 'Asia/Kolkata' || timeZone === 'Asia/Calcutta';
}

export function isUpiIdValid(upiId: string): boolean {
  return UPI_ID_REGEX.test(upiId.trim());
}

export function isUpiConfigured(
  upiId: string = UPI_ID,
  upiName: string = UPI_NAME,
): boolean {
  const cleanId = upiId.trim();
  const cleanName = upiName.trim();
  if (!cleanId || PLACEHOLDER_TOKEN.test(cleanId)) return false;
  if (cleanName && PLACEHOLDER_TOKEN.test(cleanName)) return false;
  if (!UPI_ID_REGEX.test(cleanId)) {
    if (isDevEnvironment()) {
      console.warn(`[DropPDF] Invalid UPI_ID "${cleanId}". Expected format "name@handle". Hiding UPI support.`);
    }
    return false;
  }
  return true;
}

export function isEmailConfigured(email: string = SUPPORT_EMAIL): boolean {
  const clean = email.trim();
  if (!clean || PLACEHOLDER_TOKEN.test(clean)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function buildContactMailto(
  subject: string = CONTACT_MAILTO_SUBJECT,
  email: string = SUPPORT_EMAIL,
): string {
  const cleanEmail = email.trim();
  const cleanSubject = subject.trim();
  if (!cleanSubject) return `mailto:${cleanEmail}`;
  return `mailto:${cleanEmail}?subject=${encodeURIComponent(cleanSubject)}`;
}

export type SocialPlatformId = 'instagram' | 'facebook' | 'x' | 'threads';

export interface SocialLinkItem {
  id: SocialPlatformId;
  name: string;
  labelKey: string;
  url: string;
}

export const SOCIAL_LINKS: readonly SocialLinkItem[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    labelKey: 'Follow DropPDF on Instagram',
    url: 'https://www.instagram.com/droppdf',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    labelKey: 'Follow DropPDF on Facebook',
    url: 'https://www.facebook.com/profile.php?id=61597748262223',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    labelKey: 'Follow DropPDF on X (Twitter)',
    url: 'https://x.com/droppdf/',
  },
  {
    id: 'threads',
    name: 'Threads',
    labelKey: 'Follow DropPDF on Threads',
    url: 'https://www.threads.com/@droppdf',
  },
] as const;

const SOCIAL_ALLOWED_HOSTS: Record<SocialPlatformId, readonly string[]> = {
  instagram: ['instagram.com', 'www.instagram.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'fb.com', 'www.fb.com'],
  x: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'],
  threads: ['threads.com', 'www.threads.com', 'threads.net', 'www.threads.net'],
};

export function isSocialUrlConfigured(
  url: string,
  platformId?: SocialPlatformId,
): boolean {
  const clean = url.trim();
  if (!clean) return false;
  if (PLACEHOLDER_TOKEN.test(clean) || /\bplaceholder\b/i.test(clean)) {
    return false;
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('.')) return false;
    if (parsed.pathname.length <= 1 && parsed.search.length <= 1) {
      return false;
    }
    if (platformId) {
      return SOCIAL_ALLOWED_HOSTS[platformId].includes(host);
    }
    return true;
  } catch {
    return false;
  }
}

export function getConfiguredSocialLinks(
  links: readonly SocialLinkItem[] = SOCIAL_LINKS,
): SocialLinkItem[] {
  return links.filter((item) => isSocialUrlConfigured(item.url, item.id));
}

export function isConfigured(
  method: 'bmac' | 'upi' | 'email',
  overrides?: Partial<SupportConfigValues>,
): boolean {
  const cfg: SupportConfigValues = { ...DEFAULT_CONFIG, ...overrides };
  if (method === 'bmac') return isBmacConfigured(cfg.bmacUrl);
  if (method === 'upi') return isUpiConfigured(cfg.upiId, cfg.upiName);
  return isEmailConfigured(cfg.supportEmail);
}

export function hasAnyDonationMethod(overrides?: Partial<SupportConfigValues>): boolean {
  return isConfigured('bmac', overrides) || isConfigured('upi', overrides);
}

export function buildUpiUri(
  upiId: string = UPI_ID,
  upiName: string = UPI_NAME,
  note = `Support ${SITE_NAME}`,
  amount?: number | null,
): string {
  const params = new URLSearchParams();
  params.set('pa', upiId.trim());
  const cleanName = upiName.trim();
  if (cleanName && !PLACEHOLDER_TOKEN.test(cleanName)) {
    params.set('pn', cleanName);
  } else {
    params.set('pn', SITE_NAME);
  }
  if (typeof amount === 'number' && Number.isFinite(amount) && amount > 0) {
    params.set('am', Number.isInteger(amount) ? String(amount) : amount.toFixed(2));
  }
  params.set('cu', 'INR');
  if (note.trim()) {
    params.set('tn', note.trim());
  }
  // Use %20 instead of + so strict mobile UPI apps display payee name/note cleanly
  return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}

export async function generateUpiQrSvg(
  upiUri: string,
): Promise<string> {
  if (!upiUri || !upiUri.startsWith('upi://')) {
    throw new Error('Invalid UPI URI');
  }
  const { default: QRCode } = await import('qrcode');
  return QRCode.toString(upiUri, {
    type: 'svg',
    margin: 1,
    width: 192,
    color: {
      dark: '#142220',
      light: '#FFFFFF',
    },
  });
}

export async function generateUpiQrDataUrl(
  upiUri: string,
): Promise<string> {
  if (!upiUri || !upiUri.startsWith('upi://')) {
    throw new Error('Invalid UPI URI');
  }
  const { default: QRCode } = await import('qrcode');
  return QRCode.toDataURL(upiUri, {
    margin: 1,
    width: 192,
    color: {
      dark: '#142220',
      light: '#FFFFFF',
    },
  });
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const SUPPORT_NUDGE_DISMISSED_KEY = 'droppdf.supportNudge.dismissed';
export const SUPPORT_NUDGE_SESSION_KEY = 'droppdf.supportNudge.shownSession';

function defaultLocalStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function defaultSessionStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function isSupportNudgeDismissedForever(
  local: StorageLike | null = defaultLocalStorage(),
): boolean {
  try {
    return local?.getItem(SUPPORT_NUDGE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function hasSupportNudgeBeenShownThisSession(
  session: StorageLike | null = defaultSessionStorage(),
): boolean {
  try {
    return session?.getItem(SUPPORT_NUDGE_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function canShowSupportNudge(
  local: StorageLike | null = defaultLocalStorage(),
  session: StorageLike | null = defaultSessionStorage(),
): boolean {
  if (isSupportNudgeDismissedForever(local)) return false;
  if (hasSupportNudgeBeenShownThisSession(session)) return false;
  return true;
}

export function markSupportNudgeShown(
  session: StorageLike | null = defaultSessionStorage(),
): void {
  try {
    session?.setItem(SUPPORT_NUDGE_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function dismissSupportNudgeForever(
  local: StorageLike | null = defaultLocalStorage(),
): void {
  try {
    local?.setItem(SUPPORT_NUDGE_DISMISSED_KEY, '1');
  } catch {
    // ignore storage errors
  }
}
