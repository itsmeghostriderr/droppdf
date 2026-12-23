import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Laptop,
  Monitor,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useState } from 'react';
import { POPULAR_TOOL_ROUTES, TOOL_ROUTES } from '../config/routes';
import {
  formatReleaseBytes,
  type LatestReleaseInfo,
  linuxAppImageUrl,
  linuxDebUrl,
  windowsExeUrl,
  windowsMsiUrl,
} from '../config/releases';
import { useLatestVersion } from '../hooks/useLatestVersion';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

export interface DownloadPageProps {
  onNavigate: (path: string) => void;
  onOpenEncode?: () => void;
  releaseOverride?: LatestReleaseInfo | null;
  lookupFailedOverride?: boolean;
  latestVersionOverride?: string;
}

interface InstallerCardSpec {
  id: 'exe' | 'msi' | 'appimage' | 'deb';
  platform: 'Windows' | 'Linux';
  title: string;
  subtitle: string;
  filename: string;
  url: string;
  bytes: number | null | undefined;
  sha256: string | null | undefined;
}

function formatPublishedDate(iso: string | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return parsed.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function SmartScreenIllustration() {
  return (
    <svg
      viewBox="0 0 320 180"
      role="img"
      aria-label="Stylized illustration showing clicking More info and then Run anyway on a desktop security prompt"
      className="w-full max-w-[320px] h-auto rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)]"
    >
      <rect x="18" y="18" width="284" height="144" rx="12" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="1.5" />
      <rect x="18" y="18" width="284" height="32" rx="12" fill="var(--color-surface-muted)" />
      <rect x="18" y="38" width="284" height="12" fill="var(--color-surface-muted)" />
      <path d="M40 31l8-3 8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11v-6z" fill="var(--color-primary)" />
      <rect x="64" y="30" width="96" height="8" rx="4" fill="var(--color-text-muted)" opacity="0.55" />

      <rect x="34" y="66" width="212" height="10" rx="5" fill="var(--color-text)" opacity="0.22" />
      <rect x="34" y="84" width="172" height="8" rx="4" fill="var(--color-text-muted)" opacity="0.28" />

      {/* Step 1: More info */}
      <rect x="34" y="106" width="84" height="22" rx="6" fill="none" stroke="var(--color-primary)" strokeWidth="1.5" strokeDasharray="3 2" />
      <text x="76" y="121" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--color-primary)">
        1. More info
      </text>

      {/* Arrow */}
      <path d="M126 117h18m0 0l-4-4m4 4l-4 4" stroke="var(--color-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Step 2: Run anyway */}
      <rect x="152" y="104" width="114" height="26" rx="7" fill="var(--color-primary-dark)" />
      <text x="209" y="121" textAnchor="middle" fontSize="10" fontWeight="600" fill="#FFFFFF">
        2. Run anyway
      </text>
    </svg>
  );
}

export function DownloadPage({
  onNavigate,
  onOpenEncode,
  releaseOverride,
  lookupFailedOverride,
  latestVersionOverride,
}: DownloadPageProps) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).downloadPage;
  const latestHook = useLatestVersion();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const release = releaseOverride !== undefined ? releaseOverride : latestHook.release;
  const lookupFailed =
    lookupFailedOverride !== undefined ? lookupFailedOverride : latestHook.lookupFailed;
  const version = latestVersionOverride || latestHook.latestVersion;
  const publishedDate = formatPublishedDate(release?.publishedAt);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const installers: InstallerCardSpec[] = [
    {
      id: 'exe',
      platform: 'Windows',
      title: 'Windows Installer (.exe)',
      subtitle: 'Recommended for Windows 10 & 11 (64-bit)',
      filename: 'DropPDF-Setup.exe',
      url: windowsExeUrl,
      bytes: release?.assets.exeBytes,
      sha256: release?.digests?.exeSha256,
    },
    {
      id: 'msi',
      platform: 'Windows',
      title: 'Windows MSI (.msi)',
      subtitle: 'Standard enterprise installer package (64-bit)',
      filename: 'DropPDF-Setup.msi',
      url: windowsMsiUrl,
      bytes: release?.assets.msiBytes,
      sha256: release?.digests?.msiSha256,
    },
    {
      id: 'appimage',
      platform: 'Linux',
      title: 'Linux AppImage (.AppImage)',
      subtitle: 'Portable executable — run chmod +x to launch',
      filename: 'DropPDF.AppImage',
      url: linuxAppImageUrl,
      bytes: release?.assets.appImageBytes,
      sha256: release?.digests?.appImageSha256,
    },
    {
      id: 'deb',
      platform: 'Linux',
      title: 'Linux Debian (.deb)',
      subtitle: 'For Ubuntu, Debian, Linux Mint, and derivatives',
      filename: 'DropPDF.deb',
      url: linuxDebUrl,
      bytes: release?.assets.debBytes,
      sha256: release?.digests?.debSha256,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <SiteHeader
        maxWidthClass="max-w-[1040px]"
        activePath="/download"
        onNavigate={onNavigate}
        onOpenApp={() => onNavigate('/app')}
        onOpenTool={(toolId) => {
          const found = TOOL_ROUTES.find((r) => r.id === toolId);
          if (found) onNavigate(found.path);
        }}
        onOpenEncode={onOpenEncode}
        onOpenDocs={() => onNavigate('/docs')}
        onOpenDownload={() => onNavigate('/download')}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 mx-auto w-full max-w-[960px] px-4 sm:px-6 py-10 sm:py-12 space-y-10">
        {/* Hero */}
        <section className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
            <ShieldCheck className="w-4 h-4" />
            <span>100% Local Processing</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text)]">
            {t.title}
          </h1>
          <p className="mx-auto max-w-2xl text-sm sm:text-base text-[var(--color-text-muted)] leading-relaxed">
            {t.body}
          </p>
          <p className="text-xs font-medium text-[var(--color-text-muted)] tabular-nums">
            Version v{version}
            {publishedDate ? ` · Released ${publishedDate}` : ''}
          </p>

          {lookupFailed && (
            <div
              role="status"
              className="mx-auto inline-flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs text-[var(--color-text)]"
            >
              <AlertCircle className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              <span>Installer links may take a moment. Direct download links are listed below.</span>
            </div>
          )}
        </section>

        {/* All 4 Installers */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[var(--color-text)]">
            {t.installersHeading}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {installers.map((item) => {
              const sizeLabel = formatReleaseBytes(item.bytes);
              const isCopied = copiedKey === `sha-${item.id}`;
              return (
                <div key={item.id} className="win-card p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                        {item.platform}
                      </span>
                      {sizeLabel && (
                        <span className="text-xs font-medium text-[var(--color-text-muted)] tabular-nums">
                          {sizeLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[var(--color-text)]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {item.subtitle}
                    </p>
                  </div>

                  {item.sha256 && (
                    <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                          SHA-256
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText(`sha-${item.id}`, item.sha256!)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline cursor-pointer"
                        >
                          {isCopied ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <code className="block text-[11px] font-mono text-[var(--color-text)] break-all leading-snug">
                        {item.sha256}
                      </code>
                    </div>
                  )}

                  <a
                    href={item.url}
                    download={item.filename}
                    className={`inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold transition whitespace-nowrap ${
                      item.id === 'exe'
                        ? 'bg-[var(--color-accent)] hover:brightness-95 text-[#1B2A2A]'
                        : 'border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] text-[var(--color-text)]'
                    }`}
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Download {item.filename}</span>
                  </a>
                </div>
              );
            })}
          </div>
        </section>

        {/* Install as web app */}
        <section className="win-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
              <Laptop className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
              <span>{t.webAppHeading}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
              Adds DropPDF to your desktop or Home Screen so it opens in its own window without browser bars and works offline in Chrome, Edge, Firefox, or Safari—including on macOS and Linux.
            </p>
          </div>

          <div className="shrink-0">
            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Web app installed</span>
              </span>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                Install as web app
              </button>
            ) : isIOS ? (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--color-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--color-text)] whitespace-nowrap cursor-pointer"
              >
                Install on iPhone / iPad
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/app')}
                className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--color-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--color-text)] whitespace-nowrap cursor-pointer"
              >
                Open web app
              </button>
            )}
          </div>
        </section>

        {/* How to verify SHA-256 checksum */}
        <section className="win-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[var(--color-text)] flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
            <span>{t.verifyHeading}</span>
          </h2>
          <ol className="space-y-3 text-sm text-[var(--color-text-muted)]">
            <li className="space-y-1.5">
              <p className="font-medium text-[var(--color-text)]">
                1. On Windows, open PowerShell in your Downloads folder and run:
              </p>
              <code className="block rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs font-mono text-[var(--color-text)] overflow-x-auto">
                Get-FileHash .\DropPDF-Setup.exe -Algorithm SHA256
              </code>
            </li>
            <li className="space-y-1.5">
              <p className="font-medium text-[var(--color-text)]">
                2. On Linux, open a terminal in your Downloads folder and run:
              </p>
              <code className="block rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs font-mono text-[var(--color-text)] overflow-x-auto">
                sha256sum DropPDF.AppImage
              </code>
            </li>
            <li>
              <p className="font-medium text-[var(--color-text)]">
                3. Compare the printed 64-character value with the SHA-256 checksum shown on the installer card above (when published for that release).
              </p>
            </li>
          </ol>
        </section>

        {/* SmartScreen guide with original inline SVG illustration */}
        <section className="win-card p-6 grid grid-cols-1 md:grid-cols-12 items-center gap-6">
          <div className="md:col-span-7 space-y-3">
            <h2 className="text-lg font-bold text-[var(--color-text)]">
              {t.smartScreenHeading}
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
              Independent desktop apps without a paid enterprise EV certificate trigger a standard Windows prompt the first time they open.
            </p>
            <ol className="space-y-2 text-sm text-[var(--color-text)]">
              <li>1. If you see <strong>&ldquo;Windows protected your PC&rdquo;</strong>, click <strong>More info</strong>.</li>
              <li>2. Check that the filename matches the installer you downloaded here.</li>
              <li>3. Click <strong>Run anyway</strong> to complete installation.</li>
            </ol>
          </div>
          <div className="md:col-span-5 flex justify-center md:justify-end">
            <SmartScreenIllustration />
          </div>
        </section>

        {/* Requirements */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="win-card p-6 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
              <Monitor className="w-4 h-4 text-[var(--color-primary)]" />
              <span>{t.desktopTitle}</span>
            </h2>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
              Windows 10 or Windows 11 (64-bit). Includes the global <code className="font-mono">Ctrl+Shift+D</code> radial ring, Explorer &ldquo;Send to DropPDF&rdquo; shortcut, and automatic saving beside originals.
            </p>
          </div>
          <div className="win-card p-6 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--color-primary)]" />
              <span>Linux requirements</span>
            </h2>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
              64-bit Linux desktop with WebKitGTK (<code className="font-mono">libwebkit2gtk-4.1-0</code> and <code className="font-mono">libgtk-3-0</code> on Ubuntu/Debian). For the portable AppImage, run <code className="font-mono">chmod +x DropPDF.AppImage</code> first.
            </p>
          </div>
        </section>

        <section className="win-card p-6 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">{t.popularToolsTitle}</h2>
          <div className="flex flex-wrap gap-2">
            {POPULAR_TOOL_ROUTES.map((tool) => (
              <a
                key={tool.id}
                href={tool.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(tool.path);
                }}
                className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
              >
                {tool.name}
              </a>
            ))}
          </div>
        </section>
      </main>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 text-left"
          onClick={() => setShowIOSGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install DropPDF as web app on iOS"
        >
          <div className="win-card w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold text-[var(--color-text)]">
              Install DropPDF as web app
            </h3>
            <p className="mt-2 text-xs text-[var(--color-text-muted)] leading-relaxed">
              1. Tap <strong>Share</strong> in Safari.<br />
              2. Tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-[10px] bg-[var(--color-primary-dark)] py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <SiteFooter
        onNavigate={onNavigate}
        onOpenEncode={onOpenEncode}
        onOpenApp={() => onNavigate('/app')}
      />
    </div>
  );
}
