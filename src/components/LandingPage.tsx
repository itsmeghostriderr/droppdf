import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Code2,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { ENCODE_SUBTOOL_ROUTES, getToolRouteById } from '../config/routes';
import { buildContactMailto, isEmailConfigured, SUPPORT_EMAIL } from '../config/support';
import { isTauriRuntime } from '../engine/native';
import { TOOLS_CATALOG, type ToolCategoryLabelKey } from '../engine/toolsCatalog';
import type { ToolCategory, ToolId } from '../engine/types';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { DownloadApp } from './DownloadApp';
import { RingDemo } from './RingDemo';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { ToolIcon } from './ToolIcon';

const LANDING_CATEGORIES: { id: ToolCategory; labelKey: ToolCategoryLabelKey; fallback: string }[] = [
  { id: 'organize', labelKey: 'cat.organize', fallback: 'Organize' },
  { id: 'convert-to-pdf', labelKey: 'cat.convertToPdf', fallback: 'Convert to PDF' },
  { id: 'convert-from-pdf', labelKey: 'cat.convertFromPdf', fallback: 'Convert from PDF' },
  { id: 'edit-secure', labelKey: 'cat.editSecure', fallback: 'Edit & Secure' },
  { id: 'images', labelKey: 'cat.images', fallback: 'Images' },
];

interface LandingFaqItem {
  q: string;
  a: string;
  link?: {
    href: string;
    label: string;
  };
}

const FAQ_ITEMS: LandingFaqItem[] = [
  {
    q: 'Which Windows versions are supported?',
    a: 'DropPDF desktop targets Windows 10 and Windows 11 (64-bit). In the browser, it also runs offline in any modern Edge, Chrome, Firefox, or Safari window and installs as a standalone web app.',
  },
  {
    q: 'Is it really 100% offline?',
    a: 'Yes. All PDF manipulation, AES-256 encryption (qpdf WASM), Tesseract OCR language packs (English, Hindi, Gujarati), and background removal models are bundled locally inside the app. Turn off Wi-Fi and every tool continues working.',
  },
  {
    q: 'Why does Windows SmartScreen warn on first open?',
    a: 'Independent desktop builds distributed without a paid enterprise EV signing certificate trigger Microsoft Defender SmartScreen on first launch. Click "More info" and then "Run anyway".',
  },
  {
    q: 'Where do results go?',
    a: 'In the browser version, processed files stay in local memory until you download them — originals are never touched. In the Windows/Linux desktop build, outputs save cleanly alongside the source file with a descriptive suffix.',
  },
  {
    q: 'Is Linux supported?',
    a: 'Yes. The desktop Tauri target builds native Linux .AppImage and .deb packages sharing the exact same interface, and Linux browsers can also install the offline web app.',
  },
  {
    q: 'Is it really free?',
    a: 'Yes. All 22 offline PDF and image tools are free to use with no account, no daily file limit, and no watermarks. Optional support helps keep the project going.',
  },
  {
    q: 'Which file sizes work?',
    a: 'Everyday PDFs and photos run smoothly right in the browser, with smart warnings scaled to your device memory before heavy jobs start. See the full per-tool guide for exact thresholds and desktop tips.',
    link: {
      href: '/docs#important',
      label: 'Read file size limits',
    },
  },
  {
    q: 'Is there a Mac version?',
    a: 'The website works in Mac browsers (Safari, Chrome, Edge, and Firefox) and can be installed as an offline web app. There is no standalone Mac desktop app yet.',
  },
  {
    q: 'How do I report a bug?',
    a: isEmailConfigured()
      ? `Email ${SUPPORT_EMAIL} with the tool name, what happened, and your browser or Windows version. Please do not attach personal or sensitive files.`
      : 'Send a short note describing what happened, your browser or Windows version, and any error message. Please avoid attaching private files unless you have removed sensitive details.',
    link: {
      href: isEmailConfigured() ? buildContactMailto() : '/contact',
      label: isEmailConfigured() ? `Email ${SUPPORT_EMAIL}` : 'Go to Contact page',
    },
  },
];

export function LandingPage({
  onOpenApp,
  onOpenTool,
  onOpenDocs,
  onOpenEncode,
  onOpenDownload,
  onNavigate,
}: {
  onOpenApp: () => void;
  onOpenTool: (toolId: ToolId) => void;
  onOpenDocs?: () => void;
  onOpenEncode?: () => void;
  onOpenDownload?: () => void;
  onNavigate?: (path: string) => void;
}) {
  const language = useAppStore((s) => s.language);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const t = getTranslations(language);
  const inTauri = isTauriRuntime();
  const encodeCount = ENCODE_SUBTOOL_ROUTES.length;

  const handleNavigate = (path: string) => {
    if (path === '/docs' && onOpenDocs) onOpenDocs();
    else if (path === '/download' && onOpenDownload) onOpenDownload();
    else if (path === '/encode' && onOpenEncode) onOpenEncode();
    else if (path === '/app') onOpenApp();
    else if (onNavigate) onNavigate(path);
    else if (typeof window !== 'undefined') window.location.assign(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <SiteHeader
        activePath="/"
        onNavigate={handleNavigate}
        onOpenApp={onOpenApp}
        onOpenTool={onOpenTool}
        onOpenDocs={onOpenDocs}
        onOpenEncode={onOpenEncode}
        onOpenDownload={onOpenDownload}
      />

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* a) HERO */}
        <section className="mx-auto max-w-[1040px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{t.privacyBadge}</span>
          </div>

          <h1 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight text-[var(--color-text)]">
            {t.landing.heroTitle}
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base sm:text-lg text-[var(--color-text-muted)] leading-relaxed">
            {t.landing.heroSub}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="/app"
              onClick={(e) => {
                e.preventDefault();
                onOpenApp();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-[12px] bg-[var(--color-primary-dark)] hover:brightness-110 px-6 py-3 text-sm font-semibold text-white shadow-sm transition whitespace-nowrap"
            >
              <span>{t.landing.primaryCta}</span>
              <ArrowRight className="w-4 h-4" />
            </a>

            {!inTauri && (
              <a
                href="#ring"
                className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-[var(--color-text)] transition whitespace-nowrap"
              >
                <span>{t.landing.secondaryCta}</span>
                <ArrowDown className="w-4 h-4 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]" />
              </a>
            )}
          </div>

          <p className="mt-4 text-xs font-medium text-[var(--color-text-muted)]">
            {t.landing.heroMeta}
          </p>
        </section>

        {/* b) TOOL GRID (all 22 tools, every card links to /tools/<slug> with unique aria-label) */}
        <section id="tools" className="scroll-mt-20 mx-auto max-w-[1040px] px-4 sm:px-6 py-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[var(--color-text)]">
                {t.landing.toolsSectionTitle}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                {t.encode.landingOfflineNote}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenApp}
              className="text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 cursor-pointer"
            >
              Open full workspace &rarr;
            </button>
          </div>

          <div className="space-y-8">
            {LANDING_CATEGORIES.map((cat) => {
              const items = TOOLS_CATALOG.filter((tool) => tool.category === cat.id);
              return (
                <div key={cat.id}>
                  <h3 className="text-sm font-semibold text-[var(--color-text-muted)] mb-3">
                    {t.categories[cat.labelKey] || cat.fallback}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {items.map((tool) => {
                      const label = t.tools[tool.id]?.name || tool.name;
                      const desc = t.tools[tool.id]?.description || tool.description;
                      const toolRoute = getToolRouteById(tool.id);
                      return (
                        <a
                          key={tool.id}
                          href={toolRoute.path}
                          aria-label={`Open ${tool.name}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenTool(tool.id);
                          }}
                          className="win-card win-card-hover p-4 text-left flex items-start gap-3 cursor-pointer"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-surface-muted)] text-[var(--color-primary)]">
                            <ToolIcon toolId={tool.id} className="w-4 h-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-[var(--color-text)]">
                              {label}
                            </span>
                            <span className="mt-0.5 block text-xs text-[var(--color-text-muted)] line-clamp-2">
                              {desc}
                            </span>
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* c) RING SECTION */}
        <section id="ring" className="scroll-mt-20 mx-auto max-w-[1040px] px-4 sm:px-6 py-10 space-y-6">
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
                {t.landing.ringHeading}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                {t.landing.demoSub}
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <li className="win-card p-4">
                <div className="text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                  Step 1
                </div>
                <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                  Right-click a file in Explorer &rarr; Send to DropPDF, or press{' '}
                  <kbd className="px-1.5 py-0.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] font-mono text-xs">
                    Ctrl+Shift+D
                  </kbd>
                  .
                </p>
              </li>
              <li className="win-card p-4">
                <div className="text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                  Step 2
                </div>
                <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                  A radial ring of matching tools opens right around your pointer.
                </p>
              </li>
              <li className="win-card p-4">
                <div className="text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                  Step 3
                </div>
                <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                  Pick one tool and the result saves beside the original, which is never changed.
                </p>
              </li>
            </ol>
          </div>

          <div id="demo" className="scroll-mt-20">
            <RingDemo />
          </div>

          {!inTauri && (
            <div id="download" className="scroll-mt-20 win-card p-6 sm:p-8 flex flex-col items-center text-center gap-3">
              <DownloadApp align="center" showSecondaryLinks={true} />
            </div>
          )}
        </section>

        {/* d) WHY IT IS PRIVATE */}
        <section className="mx-auto max-w-[1040px] px-4 sm:px-6 py-10">
          <div className="win-card p-6 sm:p-8 space-y-4">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>{t.landing.privacyEyebrow}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--color-text)]">
                  {t.landing.offlineProofTitle}
                </h2>
                <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                  PDF editing, AES-256 encryption (qpdf WebAssembly), OCR language packs (English, Hindi, Gujarati), and background removal models all run directly on your device. There is no upload queue, no server copy, and no account required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="shrink-0 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--color-text)] cursor-pointer whitespace-nowrap"
              >
                Inspect Offline Status
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Test 1: Turn off Wi-Fi
                </h3>
                <p className="mt-1 text-xs text-[var(--color-text-muted)] leading-relaxed">
                  After the first load finishes, disconnect Wi-Fi or switch to airplane mode. Merge, split, OCR, compress, and sign continue working normally.
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Test 2: Open your browser network tab
                </h3>
                <p className="mt-1 text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Press F12, open the Network tab, and process a file. You will see zero file uploads leaving your browser.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* e) ENCODE BLOCK (count computed dynamically from ENCODE_SUBTOOL_ROUTES.length) */}
        <section className="mx-auto max-w-[1040px] px-4 sm:px-6 py-4">
          <div className="win-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <Code2 className="w-4 h-4 shrink-0" />
                <span>{t.encode.navLabel}</span>
              </div>
              <h2 className="text-xl font-bold text-[var(--color-text)]">
                Also: {encodeCount} free Base64 and encoding tools
              </h2>
              <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                Encode, decode, validate, inspect, and convert text or files locally inside the dedicated Encode toolkit website page.
              </p>
            </div>
            <a
              href="/encode"
              onClick={(e) => {
                if (onOpenEncode) {
                  e.preventDefault();
                  onOpenEncode();
                } else if (onNavigate) {
                  e.preventDefault();
                  onNavigate('/encode');
                }
              }}
              className="shrink-0 inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] whitespace-nowrap transition"
            >
              <span>Open Encode Toolkit</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </section>

        {/* f) SAFE BY DESIGN */}
        <section className="mx-auto max-w-[1040px] px-4 sm:px-6 py-10">
          <h2 className="text-2xl font-bold text-[var(--color-text)]">
            {t.landing.safeTitle}
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="win-card p-4">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Originals untouched
              </h3>
              <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                Source documents are never overwritten. Every run creates a cleanly named new output copy.
              </p>
            </div>
            <div className="win-card p-4">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                EXIF location data removed
              </h3>
              <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                Strip hidden camera GPS coordinates, device tags, and PDF author metadata before sharing.
              </p>
            </div>
            <div className="win-card p-4">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Output beside the original
              </h3>
              <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                Desktop builds save results right beside the source file; browsers download cleanly to disk.
              </p>
            </div>
            <div className="win-card p-4">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Compress never enlarges
              </h3>
              <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                Compression compares output bytes and automatically keeps the original if it is already smaller.
              </p>
            </div>
          </div>
        </section>

        {/* g) FAQ */}
        <section id="faq" className="scroll-mt-20 mx-auto max-w-[1040px] px-4 sm:px-6 py-10">
          <h2 className="text-2xl font-bold text-[var(--color-text)] mb-5">
            {t.landing.faqTitle}
          </h2>
          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="win-card overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-[var(--color-text)]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[var(--color-text-muted)] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <div
                    className={`px-5 pb-4 text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed border-t border-[var(--color-border)]/70 pt-3 space-y-2 ${
                      isOpen ? '' : 'hidden'
                    }`}
                  >
                    <p>{item.a}</p>
                    {item.link && (
                      <a
                        href={item.link.href}
                        onClick={(e) => {
                          if (
                            item.link!.href.includes('#') ||
                            item.link!.href.startsWith('mailto:')
                          ) {
                            return;
                          }
                          e.preventDefault();
                          handleNavigate(item.link!.href);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
                      >
                        <span>{item.link.label}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* h) FOOTER */}
      <SiteFooter
        onNavigate={handleNavigate}
        onOpenEncode={onOpenEncode}
        onOpenApp={onOpenApp}
      />
    </div>
  );
}
