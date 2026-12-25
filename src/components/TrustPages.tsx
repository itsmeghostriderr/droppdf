import { ArrowLeft, Check, Copy, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  buildContactMailto,
  getConfiguredSocialLinks,
  hasAnyDonationMethod,
  isEmailConfigured,
  PRIVACY_LAST_UPDATED,
  SUPPORT_EMAIL,
} from '../config/support';
import { CREATOR_URL } from '../config/site';
import { TOOL_COUNT } from '../engine/toolsCatalog';
import { getComponentCopy } from '../i18n/componentCopy';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { handleExternalAnchorClick } from '../utils/externalLinks';
import { SiteFooter } from './SiteFooter';
import { SocialLinks } from './SocialLinks';
import { SupportMethodsPanel } from './SupportModal';
import { SupportButton } from './SupportButton';

export interface TrustPageProps {
  onNavigate: (path: string) => void;
  onOpenEncode?: () => void;
}

function TrustPageLayout({
  title,
  intro,
  onNavigate,
  onOpenEncode,
  children,
}: {
  title: string;
  intro: string;
  onNavigate: (path: string) => void;
  onOpenEncode?: () => void;
  children: ReactNode;
}) {
  const language = useAppStore((s) => s.language);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const t = getTranslations(language);

  const toggleQuickTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setThemeMode(isCurrentlyDark ? 'light' : 'dark');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
        <a href="#main-content" className="skip-to-content">
          {t.a11y.skipToContent}
        </a>
        <div className="mx-auto max-w-[1040px] px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="text-lg font-bold tracking-tight text-[var(--color-text)] hover:text-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              DropPDF
            </a>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="hidden sm:inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.common.home}</span>
            </a>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SupportButton variant="ghost" className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={t.common.toggleTheme}
              className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>
            <a
              href="/app"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/app');
              }}
              className="rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              {t.common.openApp}
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 mx-auto w-full max-w-[780px] px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.privacyBadge}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text)]">
            {title}
          </h1>
          <p className="text-base text-[var(--color-text-muted)] leading-relaxed">
            {intro}
          </p>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-[var(--color-text-muted)]">
          {children}
        </div>
      </main>

      <SiteFooter
        onNavigate={onNavigate}
        onOpenEncode={onOpenEncode}
        onOpenApp={() => onNavigate('/app')}
      />
    </div>
  );
}

export function PrivacyPage({ onNavigate, onOpenEncode }: TrustPageProps) {
  const language = useAppStore((s) => s.language);
  const copy = getComponentCopy(language);
  const t = getTranslations(language).privacyPage;
  const emailReady = isEmailConfigured();

  return (
    <TrustPageLayout
      title={t.title}
      intro={t.intro}
      onNavigate={onNavigate}
      onOpenEncode={onOpenEncode}
    >
      <div className="rounded-[12px] border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
        {t.policyScope}
      </div>

      <p className="text-xs text-[var(--color-text-muted)]">
        {t.lastUpdatedLabel}: <strong className="text-[var(--color-text)]">{PRIVACY_LAST_UPDATED}</strong>
      </p>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.localProcessingTitle}</h2>
        <p>{t.localProcessingBody.replace('{toolCount}', String(TOOL_COUNT))}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.localStorageTitle}</h2>
        <p>{t.localStorageBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.settingsCookieTitle}</h2>
        <p>{t.settingsCookieBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.encodeTitle}</h2>
        <p>{t.encodeBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.donationsTitle}</h2>
        <p>{t.donationsBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.advertisingTitle}</h2>
        <p>{t.advertisingBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.thirdPartyTitle}</h2>
        <p>{t.thirdPartyBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.childrenTitle}</h2>
        <p>{t.childrenBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.changesTitle}</h2>
        <p>{t.changesBody}</p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{copy.contactHeading}</h2>
        <p>
          {copy.privacyQuestion}{' '}
          {emailReady ? (
            <a
              href={buildContactMailto()}
              onClick={(e) => {
                void handleExternalAnchorClick(e, buildContactMailto());
              }}
              className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
            >
              {SUPPORT_EMAIL}
            </a>
          ) : (
            <span>
              {copy.visitThe}{' '}
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/contact');
                }}
                className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
              >
                {copy.contactPage}
              </a>{' '}
              {copy.onceConfigured}
            </span>
          )}
        </p>
      </section>
    </TrustPageLayout>
  );
}

export function TermsPage({ onNavigate, onOpenEncode }: TrustPageProps) {
  const language = useAppStore((s) => s.language);
  const copy = getComponentCopy(language);
  const t = getTranslations(language).termsPage;

  return (
    <TrustPageLayout
      title={t.title}
      intro={t.intro}
      onNavigate={onNavigate}
      onOpenEncode={onOpenEncode}
    >
      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{copy.providedAsIs}</h2>
        <p>
          {copy.providedAsIsBody}
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{copy.keepBackups}</h2>
        <p>
          {copy.keepBackupsBody}
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{copy.visualSignatures}</h2>
        <p>
          {copy.visualSignaturesBody}
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{copy.acceptableUse}</h2>
        <p>
          {copy.acceptableUseBody}
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.fileLimitsTitle}</h2>
        <p>{t.fileLimitsBody}</p>
        <a
          href="/docs#important"
          onClick={(event) => {
            event.preventDefault();
            onNavigate('/docs');
          }}
          className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
        >
          {getTranslations(language).navDocs}
        </a>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.copyrightTitle}</h2>
        <p>{t.copyrightBody}</p>
      </section>

      {isEmailConfigured() && (
        <section className="win-card p-6 space-y-2.5">
          <h2 className="text-lg font-semibold text-[var(--color-text)]">{copy.termsQuestionHeading}</h2>
          <p>
            {copy.termsQuestion}{' '}
            <a
              href={buildContactMailto()}
              onClick={(e) => {
                void handleExternalAnchorClick(e, buildContactMailto());
              }}
              className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>
      )}
    </TrustPageLayout>
  );
}

export function AboutPage({ onNavigate, onOpenEncode }: TrustPageProps) {
  const language = useAppStore((s) => s.language);
  const copy = getComponentCopy(language);
  const t = getTranslations(language).aboutPage;

  return (
    <TrustPageLayout
      title={t.title}
      intro={t.intro}
      onNavigate={onNavigate}
      onOpenEncode={onOpenEncode}
    >
      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.projectHeading}</h2>
        <p>
          {t.projectBefore}
          <a
            href={CREATOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              void handleExternalAnchorClick(e, CREATOR_URL);
            }}
            className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
          >
            Aryan Virani
          </a>
          {t.projectAfter}
        </p>
      </section>

      <section className="win-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-text)]">{copy.keepFree}</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {copy.noPressure}
          </p>
        </div>
        <SupportButton variant="primary" />
      </section>

      {isEmailConfigured() && (
        <section className="win-card p-6 space-y-2">
          <h2 className="text-base font-semibold text-[var(--color-text)]">{copy.contactHeading}</h2>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
            {copy.contactIntro}{' '}
            <a
              href={buildContactMailto()}
              onClick={(e) => {
                void handleExternalAnchorClick(e, buildContactMailto());
              }}
              className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>
      )}
    </TrustPageLayout>
  );
}

export function ContactPage({ onNavigate, onOpenEncode }: TrustPageProps) {
  const language = useAppStore((s) => s.language);
  const copy = getComponentCopy(language);
  const t = getTranslations(language).contactPage;
  const emailReady = isEmailConfigured();
  const hasSocialLinks = getConfiguredSocialLinks().length > 0;
  const hasDonations = hasAnyDonationMethod();
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <TrustPageLayout
      title={t.title}
      intro={t.intro}
      onNavigate={onNavigate}
      onOpenEncode={onOpenEncode}
    >
      <section className="win-card p-6 space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
          <Mail className="w-4 h-4 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
          <h2>{t.emailHeading}</h2>
        </div>
        {emailReady ? (
          <div className="space-y-4">
            <p>{t.emailIntro}</p>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={buildContactMailto()}
                onClick={(e) => {
                  void handleExternalAnchorClick(e, buildContactMailto());
                }}
                className="inline-flex max-w-full items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:border-[var(--color-primary)] break-all"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{SUPPORT_EMAIL}</span>
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-text)] cursor-pointer"
              >
                {copiedEmail ? (
                  <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedEmail ? t.copied : t.copyEmail}</span>
              </button>
            </div>

            <div className="border-t border-[var(--color-border)]/70 pt-3.5 space-y-2">
              <h3 className="text-xs font-semibold text-[var(--color-text)] uppercase tracking-wide">
                {t.whatToWriteHeading}
              </h3>
              <ul className="list-disc ps-5 space-y-1 text-xs sm:text-sm text-[var(--color-text-muted)]">
                {t.whatToWriteItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="text-xs text-[var(--color-text-muted)] pt-1">{t.replyTimeNote}</p>
            </div>
          </div>
        ) : (
          <p>{t.emailPlaceholderNote}</p>
        )}
      </section>

      {hasSocialLinks && (
        <section className="win-card p-6 space-y-3">
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            {getUiText(language, 'Social media')}
          </h2>
          <SocialLinks includeEmail={false} />
        </section>
      )}

      <section className="win-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--color-text)]">{t.supportHeading}</h2>
          <SupportButton variant="outline" />
        </div>
        {hasDonations ? (
          <SupportMethodsPanel compact />
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">
            {copy.supportMethodsFinalizing}
          </p>
        )}
      </section>
    </TrustPageLayout>
  );
}
