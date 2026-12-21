import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  Globe,
  Moon,
  ShieldCheck,
  Sun,
  WifiOff,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { APP_VERSION } from '../config/releases';
import { isTauriRuntime } from '../engine/native';
import { TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { ToolCategory, ToolId } from '../engine/types';
import { useLatestVersion } from '../hooks/useLatestVersion';
import { TRANSLATIONS, type UiLanguage } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { DownloadApp } from './DownloadApp';
import type { StoryArtKind } from './LandingIllustrations';
import { RingDemo } from './RingDemo';
import { ToolIcon } from './ToolIcon';

const LazyStoryIllustration = lazy(() =>
  import('./LandingIllustrations').then((m) => ({ default: m.StoryIllustration })),
);
const LazyWindowsRingIllustration = lazy(() =>
  import('./LandingIllustrations').then((m) => ({ default: m.WindowsRingLoopIllustration })),
);

const LANDING_CATEGORIES: { id: ToolCategory; labelKey: string; fallback: string }[] = [
  { id: 'organize', labelKey: 'cat.organize', fallback: 'Organize' },
  { id: 'convert-from-pdf', labelKey: 'cat.convertFromPdf', fallback: 'Convert from PDF' },
  { id: 'convert-to-pdf', labelKey: 'cat.convertToPdf', fallback: 'Convert to PDF' },
  { id: 'edit-secure', labelKey: 'cat.editSecure', fallback: 'Edit & Secure' },
  { id: 'images', labelKey: 'cat.images', fallback: 'Images' },
];

const FEATURE_STORIES: {
  id: string;
  art: StoryArtKind;
  title: string;
  body: string;
  toolId: ToolId;
}[] = [
  {
    id: 'merge',
    art: 'merge',
    title: 'A pile of papers, one PDF',
    body: 'Drop invoices, receipts, and cover sheets together. Drag pages into order and export a clean single PDF in milliseconds without uploading a byte.',
    toolId: 'merge',
  },
  {
    id: 'ocr',
    art: 'ocr',
    title: 'Your scans can talk',
    body: 'Turn phone scans and crooked photos into searchable, selectable PDFs. Bundled English, Hindi, and Gujarati language packs run directly on your CPU.',
    toolId: 'ocr',
  },
  {
    id: 'bg',
    art: 'bg',
    title: 'Background gone',
    body: 'Cut out portraits, stamps, signatures, or product photos with an on-device neural mask model. Save crisp transparent PNGs without uploading photos.',
    toolId: 'removeBackground',
  },
  {
    id: 'split',
    art: 'split',
    title: 'Take only the page you need',
    body: 'Extract page ranges, split every page into separate files, or drop unwanted pages from 150-page packets with lazy thumbnail previews.',
    toolId: 'split',
  },
  {
    id: 'convert',
    art: 'convert',
    title: 'PDF in, Excel out',
    body: 'Move tables cleanly to Excel spreadsheets, turn reports into editable Word files, or convert Office documents back into crisp PDFs.',
    toolId: 'pdfToExcel',
  },
  {
    id: 'lock',
    art: 'lock',
    title: 'Lock it, sign it',
    body: 'Apply real lossless AES-256 PDF encryption via bundled qpdf WebAssembly, or draw and stamp handwritten signatures right onto any page.',
    toolId: 'protect',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Which Windows versions are supported?',
    a: 'DropPDF desktop targets Windows 10 and Windows 11 (64-bit). In the browser, it also runs offline in any modern Edge, Chrome, Firefox, or Safari window and installs as a standalone PWA.',
  },
  {
    q: 'Is it really 100% offline?',
    a: 'Yes. All PDF manipulation, AES-256 encryption (qpdf WASM), Tesseract OCR language packs (English, Hindi, Gujarati), and background removal models are bundled locally inside the app. Turn off Wi-Fi and every tool continues working.',
  },
  {
    q: 'Why does Windows SmartScreen warn on first open?',
    a: 'Independent open desktop builds distributed without a paid enterprise EV signing certificate trigger Microsoft Defender SmartScreen on first launch. Click "More info" and then "Run anyway", or build directly from source.',
  },
  {
    q: 'Where do results go?',
    a: 'In the browser version, processed files stay in local memory until you download them — originals are never touched. In the Windows/Linux desktop build, outputs save cleanly alongside the source file with a descriptive suffix.',
  },
  {
    q: 'Is Linux supported?',
    a: 'Yes. The desktop Tauri target builds native Linux .AppImage and .deb packages sharing the exact same interface, and Linux browsers can also install the offline PWA.',
  },
];

export function LandingPage({
  onOpenApp,
  onOpenTool,
  onOpenDocs,
  onOpenEncode,
}: {
  onOpenApp: () => void;
  onOpenTool: (toolId: ToolId) => void;
  onOpenDocs?: () => void;
  onOpenEncode?: () => void;
}) {
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const t = TRANSLATIONS[language];
  const inTauri = isTauriRuntime();
  const { latestVersion, isUpdateAvailable } = useLatestVersion();
  const footerVersion = inTauri ? APP_VERSION : latestVersion;

  const toggleQuickTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setThemeMode(isCurrentlyDark ? 'light' : 'dark');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[var(--color-text)] hover:text-[var(--color-primary-dark)] dark:hover:text-[var(--color-primary)] whitespace-nowrap shrink-0"
          >
            DropPDF
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--color-text-muted)]"
          >
            <a
              href="#tools"
              className="hover:text-[var(--color-text)] whitespace-nowrap shrink-0"
            >
              {t.navTools}
            </a>
            <a
              href="#demo"
              className="hover:text-[var(--color-text)] whitespace-nowrap shrink-0"
            >
              {t.landing.navDemo}
            </a>
            {!inTauri && (
              <a
                href="#download"
                className="hover:text-[var(--color-text)] whitespace-nowrap shrink-0"
              >
                {t.landing.navDownload}
              </a>
            )}
            <a
              href="#faq"
              className="hover:text-[var(--color-text)] whitespace-nowrap shrink-0"
            >
              {t.landing.navFaq}
            </a>
            <a
              href="/docs"
              onClick={(e) => {
                if (onOpenDocs) {
                  e.preventDefault();
                  onOpenDocs();
                }
              }}
              className="hover:text-[var(--color-text)] whitespace-nowrap shrink-0"
            >
              {t.navDocs}
            </a>
            <a
              href="/encode"
              onClick={(e) => {
                if (onOpenEncode) {
                  e.preventDefault();
                  onOpenEncode();
                }
              }}
              className="hover:text-[var(--color-text)] whitespace-nowrap shrink-0"
            >
              {t.encode.navLabel}
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <label className="sr-only" htmlFor="landing-lang-select">
              Language
            </label>
            <div className="relative flex items-center">
              <Globe className="pointer-events-none absolute left-2.5 w-3.5 h-3.5 text-[var(--color-text-muted)]" />
              <select
                id="landing-lang-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as UiLanguage)}
                aria-label="Select interface language"
                className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] pl-7 pr-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
              >
                <option value="en">English</option>
                <option value="gu">ગુજરાતી</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>

            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle light or dark theme"
              className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>

            <button
              type="button"
              onClick={onOpenApp}
              className="rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              {t.landing.openApp}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 1. HERO */}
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

          <div className="mt-7 flex flex-col items-center gap-4">
            <DownloadApp align="center" showSecondaryLinks={true} />
            <a
              href="#demo"
              className="inline-flex items-center gap-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] transition whitespace-nowrap"
            >
              <span>{t.landing.tryBelow}</span>
              <ArrowDown className="w-4 h-4 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]" />
            </a>
          </div>

          <p className="mt-4 text-xs font-medium text-[var(--color-text-muted)]">
            {t.landing.heroMeta}
          </p>
        </section>

        {/* 2. INTERACTIVE DEMO ("TRY IT: PICK UP THE PAGE") */}
        <section id="demo" className="mx-auto max-w-[1040px] px-4 sm:px-6 py-8">
          <div className="mb-5">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              {t.landing.demoHeading}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              {t.landing.demoSub}
            </p>
          </div>
          <RingDemo />
        </section>

        {/* 3. YOUR FILES NEVER LEAVE YOUR DEVICE */}
        <section className="mx-auto max-w-[1040px] px-4 sm:px-6 py-10">
          <div className="win-card p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>Airplane-mode verified</span>
              </div>
              <h2 className="mt-2 text-xl sm:text-2xl font-bold text-[var(--color-text)]">
                {t.landing.offlineProofTitle}
              </h2>
              <p className="mt-2 text-sm text-[var(--color-text-muted)] leading-relaxed">
                Unplug Ethernet or switch off Wi-Fi after loading. PDF editing, AES-256 qpdf encryption, Tesseract OCR packs, and background removal models live locally on your machine — nothing is ever posted to a server.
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
        </section>

        {/* 4. 6 FEATURE STORY ROWS */}
        <section className="mx-auto max-w-[1040px] px-4 sm:px-6 py-8 space-y-10">
          {FEATURE_STORIES.map((story, idx) => (
            <div
              key={story.id}
              className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 sm:gap-10"
            >
              <div className={`md:col-span-6 ${idx % 2 === 1 ? 'md:order-2' : ''}`}>
                <Suspense
                  fallback={
                    <div className="win-card h-52 w-full bg-[var(--color-surface-muted)]/55" />
                  }
                >
                  <LazyStoryIllustration kind={story.art} />
                </Suspense>
              </div>
              <div className={`md:col-span-6 ${idx % 2 === 1 ? 'md:order-1' : ''}`}>
                <h3 className="text-xl font-bold text-[var(--color-text)]">
                  {story.title}
                </h3>
                <p className="mt-2.5 text-sm text-[var(--color-text-muted)] leading-relaxed">
                  {story.body}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenTool(story.toolId)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 cursor-pointer"
                >
                  <span>Open tool in workspace</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* 5. WORKS FROM ANYWHERE IN WINDOWS (hidden inside Tauri desktop app) */}
        {!inTauri && (
          <section id="download" className="mx-auto max-w-[1040px] px-4 sm:px-6 py-12">
            <div className="win-card p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 items-center gap-8">
              <div className="md:col-span-6 space-y-4">
                <h2 className="text-2xl font-bold text-[var(--color-text)]">
                  Works from anywhere in Windows
                </h2>
                <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                  Summon the radial tool ring without interrupting your folder workflow:
                </p>
                <ul className="space-y-2 text-sm text-[var(--color-text)]">
                  <li>1. Drag any PDF, image, or Office document onto DropPDF</li>
                  <li>
                    2. Press <kbd className="px-1.5 py-0.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] font-mono text-xs">Ctrl+Shift+D</kbd> from any window
                  </li>
                  <li>3. Right-click files in Explorer &rarr; Send to DropPDF</li>
                </ul>
                <div className="pt-2">
                  <DownloadApp align="start" showSecondaryLinks={true} />
                </div>
              </div>
              <div className="md:col-span-6">
                <Suspense
                  fallback={
                    <div className="win-card h-[290px] w-full bg-[var(--color-surface-muted)]/60" />
                  }
                >
                  <LazyWindowsRingIllustration />
                </Suspense>
              </div>
            </div>
          </section>
        )}

        {/* 6. ALL TOOLS GRID BY CATEGORY */}
        <section id="tools" className="mx-auto max-w-[1040px] px-4 sm:px-6 py-10">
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
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => onOpenTool(tool.id)}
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
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 7. SAFE BY DESIGN + 8. FREE */}
        <section className="mx-auto max-w-[1040px] px-4 sm:px-6 py-10 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[var(--color-text)]">
              {t.landing.safeTitle}
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="win-card p-4">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Originals untouched
                </h3>
                <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Source documents are never overwritten. Outputs always write as cleanly named copies.
                </p>
              </div>
              <div className="win-card p-4">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  GPS &amp; EXIF stripped
                </h3>
                <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Remove hidden camera coordinates, device serials, and PDF author tags in one click.
                </p>
              </div>
              <div className="win-card p-4">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Saved next to original
                </h3>
                <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Desktop builds save outputs beside your file; browser builds download directly to disk.
                </p>
              </div>
              <div className="win-card p-4">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Never bloats files
                </h3>
                <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Compression checks output bytes and returns the original unchanged if already optimal.
                </p>
              </div>
            </div>
          </div>

          <div className="win-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[var(--color-text)]">
                {t.landing.freeTitle}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                Free and offline forever. No account, no daily file limits, no watermarks.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenApp}
              className="rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start using DropPDF
            </button>
          </div>
        </section>

        {/* 9. FAQ */}
        <section id="faq" className="mx-auto max-w-[1040px] px-4 sm:px-6 py-10">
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
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed border-t border-[var(--color-border)]/70 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* 10. QUIET FOOTER */}
      <footer className="mt-10 border-t border-[var(--color-border)] bg-[var(--color-surface)]/70">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--color-text-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-[var(--color-text)]">DropPDF</span>
            <span>v{footerVersion}</span>
            {inTauri && isUpdateAvailable && (
              <span>· v{latestVersion} available</span>
            )}
            <span>·</span>
            <span>Privacy: 100% local processing</span>
            <span>·</span>
            <span>Licenses: MIT / Apache-2.0</span>
            <span>·</span>
            <span>No cookies. No tracking.</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="/docs"
              onClick={(e) => {
                if (onOpenDocs) {
                  e.preventDefault();
                  onOpenDocs();
                }
              }}
              className="hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.navDocs}
            </a>
            <a
              href="/encode"
              onClick={(e) => {
                if (onOpenEncode) {
                  e.preventDefault();
                  onOpenEncode();
                }
              }}
              className="hover:text-[var(--color-text)] hover:underline underline-offset-4"
            >
              {t.encode.navLabel}
            </a>
            <button
              type="button"
              onClick={onOpenApp}
              className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 cursor-pointer"
            >
              Launch Workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
