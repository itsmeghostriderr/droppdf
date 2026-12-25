import { Heart } from 'lucide-react';
import { APP_VERSION } from '../config/releases';
import { isTauriRuntime } from '../engine/native';
import { useLatestVersion } from '../hooks/useLatestVersion';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { AdSlot } from './AdSlot';
import { CREATOR_URL } from '../config/site';
import { handleExternalAnchorClick } from '../utils/externalLinks';
import { SocialLinks } from './SocialLinks';

export interface SiteFooterProps {
  onNavigate?: (path: string) => void;
  onOpenEncode?: () => void;
  onOpenApp?: () => void;
  maxWidthClass?: string;
}

export function SiteFooter({
  onNavigate,
  onOpenEncode,
  onOpenApp,
  maxWidthClass = 'max-w-[1040px]',
}: SiteFooterProps) {
  const language = useAppStore((s) => s.language);
  const setSupportOpen = useAppStore((s) => s.setSupportOpen);
  const t = getTranslations(language);
  const inTauri = isTauriRuntime();
  const { latestVersion, isUpdateAvailable } = useLatestVersion();
  const footerVersion = inTauri ? APP_VERSION : latestVersion;

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <footer className="mt-10 border-t border-[var(--color-border)] bg-[var(--color-surface)]/70">
      <AdSlot placement="footer" />
      <div
        className={`mx-auto ${maxWidthClass} px-4 sm:px-6 py-6 flex flex-col gap-4 text-[13px] leading-relaxed text-[var(--color-text-muted)]`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <span className="font-semibold text-[var(--color-text)]">DropPDF</span>
            <span className="tabular-nums">v{footerVersion}</span>
            {inTauri && isUpdateAvailable && (
              <span className="tabular-nums">· v{latestVersion} {t.common.versionAvailable}</span>
            )}
            <span aria-hidden="true">·</span>
            <span>{t.footer.localLine}</span>
            <span aria-hidden="true">·</span>
            <span>{t.footer.noTrackingLine}</span>
            <span aria-hidden="true">·</span>
            <span>
              {t.footer.projectBy}{' '}
              <a
                href={CREATOR_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  void handleExternalAnchorClick(e, CREATOR_URL);
                }}
                className="font-medium text-[var(--color-text)] hover:underline underline-offset-4"
              >
                Aryan Virani
              </a>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 self-start sm:self-auto font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.support.buttonLabel}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[var(--color-border)]/70 pt-3">
          <nav
            aria-label={t.common.footerNavAria}
            className="flex flex-wrap items-center gap-x-5 gap-y-1 min-w-0"
          >
            <a
              href="/about"
              onClick={(e) => handleLink(e, '/about')}
              className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.footer.about}
            </a>
            <a
              href="/privacy"
              onClick={(e) => handleLink(e, '/privacy')}
              className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.footer.privacy}
            </a>
            <a
              href="/terms"
              onClick={(e) => handleLink(e, '/terms')}
              className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.footer.terms}
            </a>
            <a
              href="/contact"
              onClick={(e) => handleLink(e, '/contact')}
              className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.footer.contact}
            </a>
            {!inTauri && (
              <a
                href="/download"
                onClick={(e) => handleLink(e, '/download')}
                className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--color-text)] hover:underline underline-offset-4"
              >
                {t.landing.navDownload}
              </a>
            )}
            <a
              href="/docs"
              onClick={(e) => handleLink(e, '/docs')}
              className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.navDocs}
            </a>
            <a
              href="/encode"
              onClick={(e) => {
                if (onOpenEncode) {
                  e.preventDefault();
                  onOpenEncode();
                } else {
                  handleLink(e, '/encode');
                }
              }}
              className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.encode.navLabel}
            </a>
            {onOpenApp && (
              <button
                type="button"
                onClick={onOpenApp}
                className="inline-flex items-center min-h-[44px] sm:min-h-0 font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 cursor-pointer text-start"
              >
                {t.common.launchWorkspace}
              </button>
            )}
          </nav>

          <SocialLinks includeEmail className="shrink-0" />
        </div>
      </div>
    </footer>
  );
}
