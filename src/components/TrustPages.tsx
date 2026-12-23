import { ArrowLeft, Check, Copy, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  ADS_ENABLED,
  buildContactMailto,
  hasAnyDonationMethod,
  isEmailConfigured,
  PRIVACY_LAST_UPDATED,
  SUPPORT_EMAIL,
} from '../config/support';
import { TOOL_COUNT } from '../engine/toolsCatalog';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { SiteFooter } from './SiteFooter';
import { SupportButton, SupportMethodsPanel } from './SupportModal';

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
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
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
        {t.templateNotice}
      </div>

      <p className="text-xs text-[var(--color-text-muted)]">
        {t.lastUpdatedLabel}: <strong className="text-[var(--color-text)]">{PRIVACY_LAST_UPDATED}</strong>
      </p>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Your files never leave your device</h2>
        <p>
          All {TOOL_COUNT} core DropPDF tools run directly on your computer, tablet, or phone. PDFs, images, spreadsheets, and Word documents are processed inside local memory and never uploaded to DropPDF or any external server. Originals are never overwritten; outputs are saved as new copies.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">What is stored locally</h2>
        <p>DropPDF stores only small preferences on your own device so the app feels consistent when you return:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Interface preferences such as light/dark theme, language, and auto-download toggles.</li>
          <li>Whether you dismissed the onboarding guide or selected &ldquo;Don&rsquo;t show again&rdquo; on the support line.</li>
          <li>Desktop app only: recent file names and paths (never copies of your files) and drag-ring settings, stored locally on your machine.</li>
          <li>Offline cache: browser-cached engine files (WASM, OCR language packs, and optional background-removal model packs) so tools work without internet.</li>
        </ul>
        <p>
          Passwords entered for Encrypt or Unlock PDF tools are never saved, remembered, or written to logs.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">The Encode (Base64) page</h2>
        <p>
          The separate <code>/encode</code> page needs an internet connection to open so the offline bundle stays compact. Once loaded, what you type, paste, or drop into the Encode tools is processed locally inside your browser and is not stored or uploaded by DropPDF. If you explicitly use the optional live HTTP Request tool, your browser sends that request directly to the URL you entered.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">No analytics or tracking by default</h2>
        <p>
          DropPDF does not include analytics scripts, advertising pixels, behavioral tracking, or account cookies. Your usage stays private.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.donationsTitle}</h2>
        <p>{t.donationsBody}</p>
      </section>

      {ADS_ENABLED && (
        <section className="win-card p-6 space-y-2.5">
          <h2 className="text-lg font-semibold text-[var(--color-text)]">{t.advertisingTitle}</h2>
          <p>
            This site may display non-intrusive ads provided by third-party advertising partners. Those partners may use cookies or similar technologies as described in their respective privacy policies. Document contents processed inside DropPDF are never shared with advertising networks.
          </p>
        </section>
      )}

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Contact</h2>
        <p>
          Questions about this policy?{' '}
          {emailReady ? (
            <a
              href={buildContactMailto()}
              className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
            >
              {SUPPORT_EMAIL}
            </a>
          ) : (
            <span>
              Visit the{' '}
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/contact');
                }}
                className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
              >
                Contact page
              </a>{' '}
              once the public contact address is configured.
            </span>
          )}
        </p>
      </section>
    </TrustPageLayout>
  );
}

export function TermsPage({ onNavigate, onOpenEncode }: TrustPageProps) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).termsPage;

  return (
    <TrustPageLayout
      title={t.title}
      intro={t.intro}
      onNavigate={onNavigate}
      onOpenEncode={onOpenEncode}
    >
      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Provided &ldquo;as is&rdquo;, without warranty</h2>
        <p>
          DropPDF is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of any kind, whether express or implied. While every tool is built with care, software can have bugs, browser memory limits, or layout quirks on unusual documents.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Keep your own backups</h2>
        <p>
          DropPDF always creates new output copies instead of overwriting originals, but you remain responsible for keeping backups of important documents and verifying processed outputs—especially before deleting originals, printing, or submitting official forms.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Signatures are visual only</h2>
        <p>
          The Sign &amp; Annotate tool places a visual image of a handwritten signature, text, or highlight onto a PDF page. It does <strong>not</strong> create a cryptographic, certificate-backed, or legally certified digital signature. Check with the recipient whenever a certified e-signature is required.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Your responsibility &amp; acceptable use</h2>
        <p>
          Only process files you have the right to edit, convert, decrypt, or share. The Unlock PDF tool only removes passwords that you already supply—it never cracks or bypasses unknown passwords.
        </p>
      </section>

      {isEmailConfigured() && (
        <section className="win-card p-6 space-y-2.5">
          <h2 className="text-lg font-semibold text-[var(--color-text)]">Questions</h2>
          <p>
            Questions about these terms? Email{' '}
            <a
              href={buildContactMailto()}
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
  const t = getTranslations(language).aboutPage;

  return (
    <TrustPageLayout
      title={t.title}
      intro={t.intro}
      onNavigate={onNavigate}
      onOpenEncode={onOpenEncode}
    >
      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Why DropPDF exists</h2>
        <p>
          Most online document tools ask you to upload tax forms, ID scans, bank statements, and contracts to remote servers just to rotate a page or merge two PDFs. DropPDF moves the entire workshop onto your own device so quick edits stay quick and private.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">The offline promise</h2>
        <p>
          Every one of the {TOOL_COUNT} core PDF, OCR, Office, and image tools runs locally using bundled browser and WebAssembly engines. After initial load (or inside the desktop installer), you can turn off Wi-Fi and keep working with no accounts, no daily quotas, and no watermarks.
        </p>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Honest limits of the browser version</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Very large PDFs or high-DPI exports can hit per-tab browser memory limits, especially on phones or older laptops.</li>
          <li>Browser-based Word/Excel conversions are best-effort; complex Office themes, macros, and custom fonts may shift slightly.</li>
          <li>Background removal and OCR run on your CPU, so large batches take longer than cloud server farms.</li>
          <li>The separate <code>/encode</code> toolkit needs an internet connection to open so the offline core stays lean.</li>
        </ul>
      </section>

      <section className="win-card p-6 space-y-2.5">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">What the Windows desktop app adds</h2>
        <p>
          The desktop app runs the same local toolkit inside a dedicated window and adds conveniences designed for everyday folder work:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>System-wide radial drag ring triggered straight from File Explorer or the Desktop.</li>
          <li>Global shortcut (<code>Ctrl+Shift+D</code>) and system tray access without hunting for a browser tab.</li>
          <li>Outputs saved cleanly next to the original file with descriptive suffixes.</li>
          <li>More comfortable headroom for large, recurring documents and bundled offline assets out of the box.</li>
        </ul>
      </section>

      <section className="win-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-text)]">Keep DropPDF free</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            No account, no subscription, no pressure.
          </p>
        </div>
        <SupportButton variant="primary" />
      </section>

      {isEmailConfigured() && (
        <section className="win-card p-6 space-y-2">
          <h2 className="text-base font-semibold text-[var(--color-text)]">Contact</h2>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
            Questions, feedback, or bug reports? Email{' '}
            <a
              href={buildContactMailto()}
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
  const t = getTranslations(language).contactPage;
  const emailReady = isEmailConfigured();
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
                className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:border-[var(--color-primary)]"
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
              <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-[var(--color-text-muted)]">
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

      <section className="win-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--color-text)]">{t.supportHeading}</h2>
          <SupportButton variant="outline" />
        </div>
        {hasDonations ? (
          <SupportMethodsPanel compact />
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">
            Optional support methods are currently being finalized. Thank you for using DropPDF.
          </p>
        )}
      </section>
    </TrustPageLayout>
  );
}
