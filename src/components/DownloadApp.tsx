import { AlertCircle, CheckCircle2, Download, Laptop } from 'lucide-react';
import { useState } from 'react';
import {
  formatReleaseBytes,
  GITHUB_REPO,
  isRepoConfigured,
  linuxAppImageUrl,
  linuxDebUrl,
  windowsExeUrl,
  windowsMsiUrl,
} from '../config/releases';
import { isTauriRuntime } from '../engine/native';
import { useLatestVersion } from '../hooks/useLatestVersion';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { Portal } from './Portal';

export interface DownloadAppProps {
  label?: string;
  className?: string;
  align?: 'center' | 'start';
  showSecondaryLinks?: boolean;
}

export function DownloadApp({
  label = 'Download for Windows',
  className = '',
  align = 'center',
  showSecondaryLinks = true,
}: DownloadAppProps) {
  const configured = isRepoConfigured();
  const inTauri = isTauriRuntime();
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { release, latestVersion, refreshLatestRelease } = useLatestVersion();

  const [releaseNotReady, setReleaseNotReady] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Inside Tauri desktop app, hide the entire installer download section
  if (inTauri) return null;

  const handleDirectDownloadClick = async (
    e: React.MouseEvent<HTMLAnchorElement>,
    url: string,
    filename: string,
    knownAvailable: boolean,
  ) => {
    setReleaseNotReady(false);
    if (knownAvailable) {
      // Allow native <a href download> directly
      return;
    }

    // Release metadata returned null or lacked this asset — verify before navigating to 404
    e.preventDefault();
    try {
      const apiResp = await fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
        { headers: { Accept: 'application/vnd.github+json' } },
      );
      if (apiResp.status === 404) {
        setReleaseNotReady(true);
        return;
      }
      if (apiResp.ok) {
        const refreshed = await refreshLatestRelease();
        const hasAsset =
          (filename.endsWith('.exe') && refreshed?.assets.exeBytes !== null) ||
          (filename.endsWith('.msi') && refreshed?.assets.msiBytes !== null) ||
          (filename.endsWith('.AppImage') && refreshed?.assets.appImageBytes !== null) ||
          (filename.endsWith('.deb') && refreshed?.assets.debBytes !== null);
        if (!hasAsset) {
          setReleaseNotReady(true);
          return;
        }
      }
    } catch {
      // Network/CORS blocked: still attempt the direct download link
    }

    const tempLink = document.createElement('a');
    tempLink.href = url;
    tempLink.download = filename;
    document.body.appendChild(tempLink);
    tempLink.click();
    tempLink.remove();
  };

  const exeSizeLabel = formatReleaseBytes(release?.assets.exeBytes);
  const msiSizeLabel = formatReleaseBytes(release?.assets.msiBytes);
  const appImageSizeLabel = formatReleaseBytes(release?.assets.appImageBytes);
  const debSizeLabel = formatReleaseBytes(release?.assets.debBytes);

  const alignItemsClass = align === 'center' ? 'items-center text-center' : 'items-start text-start';
  const justifyClass = align === 'center' ? 'justify-center' : 'justify-start';

  return (
    <div className={`flex flex-col ${alignItemsClass} gap-2.5`}>
      {/* Primary Windows Installer CTA */}
      <div className={`flex flex-wrap items-center ${justifyClass} gap-3`}>
        {!configured ? (
          <button
            type="button"
            disabled
            title={ui('Desktop installer is not configured yet')}
            className={`inline-flex max-w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--color-surface-muted)] border border-[var(--color-border)] px-5 py-3 text-sm font-semibold text-[var(--color-text-muted)] cursor-not-allowed text-center ${className}`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{ui('Coming soon')}</span>
          </button>
        ) : (
          <a
            href={windowsExeUrl}
            download="DropPDF-Setup.exe"
            onClick={(e) =>
              handleDirectDownloadClick(
                e,
                windowsExeUrl,
                'DropPDF-Setup.exe',
                Boolean(release && release.assets.exeBytes !== null),
              )
            }
            className={`inline-flex max-w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--color-accent)] hover:brightness-95 px-5 py-3 text-sm font-semibold text-[#1B2A2A] shadow-sm transition text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${className}`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </a>
        )}

        <span className="text-xs font-medium text-[var(--color-text-muted)] tabular-nums">
          v{latestVersion}
          {exeSizeLabel ? ` · ${exeSizeLabel}` : ''}
        </span>
      </div>

      {/* Friendly 404 / unpublished release notice */}
      {releaseNotReady && (
        <div
          role="status"
          className="inline-flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
        >
          <AlertCircle className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
          <span>{ui('Installer is being prepared, check back soon.')}</span>
          <a
            href="/download"
            className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
          >
            {ui('View downloads')}
          </a>
        </div>
      )}

      {/* Secondary installer links + Install as web app */}
      {showSecondaryLinks && (
        <div className={`flex flex-wrap items-center ${justifyClass} gap-x-3 gap-y-1.5 text-xs text-[var(--color-text-muted)]`}>
          {configured && (
            <>
              <a
                href={windowsMsiUrl}
                download="DropPDF-Setup.msi"
                onClick={(e) =>
                  handleDirectDownloadClick(
                    e,
                    windowsMsiUrl,
                    'DropPDF-Setup.msi',
                    Boolean(release && release.assets.msiBytes !== null),
                  )
                }
                className="hover:text-[var(--color-text)] hover:underline underline-offset-4 tabular-nums"
              >
                .msi{msiSizeLabel ? ` (${msiSizeLabel})` : ''}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={linuxAppImageUrl}
                download="DropPDF.AppImage"
                onClick={(e) =>
                  handleDirectDownloadClick(
                    e,
                    linuxAppImageUrl,
                    'DropPDF.AppImage',
                    Boolean(release && release.assets.appImageBytes !== null),
                  )
                }
                className="hover:text-[var(--color-text)] hover:underline underline-offset-4 tabular-nums"
              >
                Linux AppImage{appImageSizeLabel ? ` (${appImageSizeLabel})` : ''}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={linuxDebUrl}
                download="DropPDF.deb"
                onClick={(e) =>
                  handleDirectDownloadClick(
                    e,
                    linuxDebUrl,
                    'DropPDF.deb',
                    Boolean(release && release.assets.debBytes !== null),
                  )
                }
                className="hover:text-[var(--color-text)] hover:underline underline-offset-4 tabular-nums"
              >
                Linux .deb{debSizeLabel ? ` (${debSizeLabel})` : ''}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/download"
                className="hover:text-[var(--color-text)] hover:underline underline-offset-4"
              >
                {ui('All downloads')}
              </a>
            </>
          )}

          {isInstallable && (
            <>
              {configured && <span aria-hidden="true">·</span>}
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-1 font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 cursor-pointer"
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>{ui('Install as web app')}</span>
              </button>
            </>
          )}

          {isIOS && !isInstallable && !isInstalled && (
            <>
              {configured && <span aria-hidden="true">·</span>}
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="inline-flex items-center gap-1 font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 cursor-pointer"
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>{ui('Install as web app')}</span>
              </button>
            </>
          )}

          {isInstalled && (
            <>
              {configured && <span aria-hidden="true">·</span>}
              <span className="inline-flex items-center gap-1 font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{ui('Web app installed')}</span>
              </span>
            </>
          )}
        </div>
      )}

      {/* Honest SmartScreen note (no build commands exposed to visitors) */}
      <p className="text-[11px] text-[var(--color-text-muted)]">
        {ui('Windows may warn because the app is not code-signed yet. Click More info → Run anyway.')}
      </p>

      {showIOSGuide && (
        <Portal>
          <div
            className="fixed inset-0 z-[9995] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4 text-start"
            onClick={() => setShowIOSGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-label={ui('Install DropPDF as web app on iOS')}
          >
            <div className="win-card my-auto w-full max-w-sm max-h-[calc(100dvh-24px)] overflow-y-auto p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-base font-semibold text-[var(--color-text)] break-words">
                {ui('Install DropPDF as web app')}
              </h3>
              <p className="mt-2 text-xs text-[var(--color-text-muted)] leading-relaxed break-words">
                {ui('1. Tap')} <strong>{ui('Share')}</strong> {ui('in Safari.')}<br />
                {ui('2. Tap')} <strong>{ui('Add to Home Screen')}</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-[10px] bg-[var(--color-primary-dark)] py-2 text-xs font-semibold text-white cursor-pointer"
              >
                {ui('Close')}
              </button>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
