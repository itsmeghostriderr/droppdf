import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { APP_VERSION } from '../config/releases';
import { buildContactMailto, isEmailConfigured, SUPPORT_EMAIL } from '../config/support';
import type { EncodeGroupId, EncodeSubToolMeta } from '../encode/encodeCatalog';
import { TOOL_COUNT, TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';
import {
  formatComponentToolLimitSummary,
  getComponentCopy,
  getComponentToolLimitNote,
} from '../i18n/componentCopy';
import { BIG_FILE_ROW_IDS, getDocsBundle } from '../i18n/docs';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { handleExternalAnchorClick } from '../utils/externalLinks';
import { SiteFooter } from './SiteFooter';
import { SupportButton } from './SupportButton';
import { ToolIcon } from './ToolIcon';

interface DocsPageProps {
  onBackHome: () => void;
  onOpenApp: () => void;
  onOpenTool: (toolId: ToolId) => void;
  onNavigate?: (path: string) => void;
  onOpenEncode?: () => void;
}

export function DocsPage({
  onBackHome,
  onOpenApp,
  onOpenTool,
  onNavigate,
  onOpenEncode,
}: DocsPageProps) {
  const language = useAppStore((s) => s.language);
  const [search, setSearch] = useState('');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [encodeCatalog, setEncodeCatalog] = useState<{
    groups: Array<{ id: EncodeGroupId; label: string }>;
    subtools: EncodeSubToolMeta[];
    getTranslations?: (lang: typeof language) => {
      groups: Record<EncodeGroupId, string>;
      tools: Record<string, { title: string; summary: string; useCase: string }>;
    };
  } | null>(null);
  const [encodeCatalogOffline, setEncodeCatalogOffline] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      import('../encode/encodeCatalog'),
      import('../encode/encodeLocalization'),
    ])
      .then(([catalogMod, locMod]) => {
        if (!active) return;
        setEncodeCatalog({
          groups: catalogMod.ENCODE_GROUPS,
          subtools: catalogMod.ENCODE_SUBTOOLS,
          getTranslations: locMod.getEncodeTranslations,
        });
        setEncodeCatalogOffline(false);
      })
      .catch(() => {
        if (!active) return;
        setEncodeCatalogOffline(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const t = getTranslations(language);
  const uiCopy = getComponentCopy(language);
  const docsBundle = useMemo(() => getDocsBundle(language), [language]);
  const ui = (text: string) => getUiText(language, text);
  const headings = t.docsPage;

  const localizedEncode = useMemo(
    () => (encodeCatalog?.getTranslations ? encodeCatalog.getTranslations(language) : null),
    [encodeCatalog, language],
  );

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return TOOLS_CATALOG;
    return TOOLS_CATALOG.filter((tool) => {
      const details = docsBundle.tools[tool.id];
      const localizedTool = t.tools[tool.id];
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        (localizedTool?.name || '').toLowerCase().includes(q) ||
        (localizedTool?.description || '').toLowerCase().includes(q) ||
        tool.id.toLowerCase().includes(q) ||
        details.whatItDoes.toLowerCase().includes(q) ||
        details.whenToUse.some((ex) => ex.toLowerCase().includes(q)) ||
        details.tips.toLowerCase().includes(q)
      );
    });
  }, [search, docsBundle, t.tools]);

  const tocItems = [
    { id: 'quick-start', label: headings.s1 },
    { id: 'tools', label: headings.s2 },
    { id: 'important', label: headings.s3 },
    { id: 'web-vs-windows', label: headings.s4 },
    { id: 'install', label: headings.s5 },
    { id: 'troubleshooting', label: headings.s6 },
    { id: 'encode-website', label: headings.sEncode },
    { id: 'privacy', label: headings.s7 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
        <a href="#main-content" className="skip-to-content">
          {t.a11y.skipToContent}
        </a>
        <div className="mx-auto max-w-[1280px] px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.common.home}</span>
            </button>
            <span className="text-sm sm:text-base font-bold tracking-tight truncate min-w-0">{headings.headerTitle}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SupportButton variant="ghost" className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={onOpenApp}
              className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3 sm:px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.common.openApp}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Mobile Collapsible TOC */}
        <div className="lg:hidden win-card p-3">
          <button
            type="button"
            onClick={() => setMobileTocOpen((o) => !o)}
            className="w-full flex items-center justify-between text-xs font-semibold text-[var(--color-text)] cursor-pointer"
          >
            <span>{t.common.contents}</span>
            {mobileTocOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {mobileTocOpen && (
            <nav className="mt-3 pt-2 border-t border-[var(--color-border)] flex flex-col gap-1.5 text-xs">
              {tocItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setMobileTocOpen(false)}
                  className="py-1 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
        </div>

        {/* Sticky Desktop Left TOC */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 win-card p-4 space-y-4">
          <div className="text-xs font-semibold text-[var(--color-text)] uppercase tracking-wide">
            {t.common.contents}
          </div>
          <nav className="flex flex-col gap-1.5 text-sm">
            {tocItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-[var(--color-border)] text-[11px] text-[var(--color-text-muted)] space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{headings.localBadge}</span>
            </div>
            <p>v{APP_VERSION}</p>
          </div>
        </aside>

        {/* Main Content */}
        <main id="main-content" tabIndex={-1} className="lg:col-span-9 space-y-10 min-w-0">
          {/* Intro */}
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text)]">
              {headings.title}
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] max-w-2xl leading-relaxed">
              {headings.subtitle}
            </p>
          </div>

          {/* 1. Quick Start */}
          <section id="quick-start" className="scroll-mt-20 win-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s1}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
                <div className="text-xs font-bold text-[var(--color-primary)]">{uiCopy.landingStepLabel.replace('{number}', '1')}</div>
                <div className="text-sm font-semibold">{uiCopy.docsQuick1Title}</div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  {uiCopy.docsQuick1Body}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
                <div className="text-xs font-bold text-[var(--color-primary)]">{uiCopy.landingStepLabel.replace('{number}', '2')}</div>
                <div className="text-sm font-semibold">{uiCopy.docsQuick2Title}</div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  {uiCopy.docsQuick2Body}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
                <div className="text-xs font-bold text-[var(--color-primary)]">{uiCopy.landingStepLabel.replace('{number}', '3')}</div>
                <div className="text-sm font-semibold">{uiCopy.docsQuick3Title}</div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  {uiCopy.docsQuick3Body}
                </p>
              </div>
            </div>
          </section>

          {/* 2. All Tools */}
          <section id="tools" className="scroll-mt-20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s2}</h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={headings.searchPlaceholder}
                  aria-label={headings.searchPlaceholder}
                  className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] ps-9 pe-3 py-2 text-xs text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)]"
                />
              </div>
            </div>

            {filteredTools.length === 0 ? (
              <div className="win-card p-6 text-center text-xs text-[var(--color-text-muted)]">
                {headings.noMatches}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredTools.map((tool) => {
                  const details = docsBundle.tools[tool.id];
                  const limitSummary = formatComponentToolLimitSummary(language, tool.id);
                  const note = getComponentToolLimitNote(language, tool.id);
                  return (
                    <article key={tool.id} className="win-card p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
                            <ToolIcon toolId={tool.id} className="w-4 h-4" />
                          </span>
                          <div>
                            <h3 className="text-sm font-semibold text-[var(--color-text)]">
                              {t.tools[tool.id]?.name || tool.name}
                            </h3>
                            <p className="text-[11px] text-[var(--color-text-muted)]">
                              {headings.acceptsLabel}: {tool.acceptKinds.join(', ').toUpperCase()}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenTool(tool.id)}
                          className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:border-[var(--color-primary)] cursor-pointer"
                        >
                          {t.common.openTool}
                        </button>
                      </div>

                      <div className="space-y-2 text-xs leading-relaxed text-[var(--color-text)]">
                        <p>
                          <strong>{headings.whatItDoes}</strong> {details.whatItDoes}
                        </p>
                        <div>
                          <strong>{headings.whenToUse}</strong>
                          <ul className="list-disc ps-5 mt-1 space-y-0.5 text-[var(--color-text-muted)]">
                            {details.whenToUse.map((ex, i) => (
                              <li key={i}>{ex}</li>
                            ))}
                          </ul>
                        </div>
                        <p>
                          <strong>{headings.options}</strong>{' '}
                          <span className="text-[var(--color-text-muted)]">{details.options}</span>
                        </p>
                        <p>
                          <strong>{headings.tips}</strong>{' '}
                          <span className="text-[var(--color-text-muted)]">{details.tips}</span>
                        </p>
                        <p>
                          <strong>{headings.limits}</strong>{' '}
                          <span className="text-[var(--color-text-muted)] tabular-nums">
                            {limitSummary}
                            {note ? ` — ${note}` : ''}
                          </span>
                        </p>
                        <p>
                          <strong>{headings.webVsDesktop}</strong>{' '}
                          <span className="text-[var(--color-text-muted)]">{details.webVsDesktop}</span>
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Important Things to Know */}
          <section id="important" className="scroll-mt-20 win-card p-6 space-y-5">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s3}</h2>
            <ul className="list-disc ps-5 space-y-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
              <li>
                <strong className="text-[var(--color-text)]">{ui("100% local & originals untouched:")}</strong>{' '} {ui("Your files never leave your computer or phone. Every tool saves a new output copy and never overwrites your original file.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Compress never enlarges:")}</strong>{' '} {ui("If a PDF is already heavily compressed and re-encoding produces a larger file, DropPDF keeps the original copy automatically.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("OCR speed, offline packs, and quality:")}</strong>{' '} {ui("English, Hindi, and Gujarati traineddata packs are bundled locally. Expect roughly 1–3 seconds per page (longer with multi-language mode). Crisp, upright scans yield much better text accuracy than skewed photos.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Office to PDF is best-effort:")}</strong>{' '} {ui("Complex Word formatting, embedded macros, custom fonts, and multi-tab Excel layouts may shift compared to Microsoft Office exports.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Passwords cannot be recovered:")}</strong>{' '} {ui("Add Password uses AES-256 encryption via qpdf WASM. If you forget the password, DropPDF cannot recover or bypass it.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Visual signature vs certified digital signature:")}</strong>{' '} {ui("Sign & Annotate places a visual signature image, text, or highlight—it is not a cryptographic DSC/eSign certificate.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Very large files depend on device memory:")}</strong>{' '} {ui("Browser tabs and WebAssembly engines run entirely in RAM, so the largest PDF, scan, or image you can process smoothly depends on your device’s available memory. Close unused tabs or split large PDFs first if a job runs slowly.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Ring keyboard navigation:")}</strong>{' '} {ui("When the radial ring is open, press number keys")} <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">1</kbd>–<kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">8</kbd> {ui("or arrow keys to move across tools,")} <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">Enter</kbd> {ui("to run the focused tool, and")} <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">Esc</kbd> {ui("to close.")} </li>
            </ul>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--color-text)]"> {ui("Big-file rule-of-thumb table (desktop browser baseline)")} </h3>
              <p className="text-[11px] text-[var(--color-text-muted)]"> {ui("Generated directly from")} <code>src/config/fileLimits.ts</code>{ui(". Low-RAM devices (≤2 GB) scale thresholds to 0.5×, 4 GB devices to 0.75×, and mobile browsers without")} <code>deviceMemory</code> {ui("to 0.5×.")} </p>
              <div className="overflow-x-auto rounded-[10px] border border-[var(--color-border)]">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] text-[var(--color-text)]">
                      <th className="px-3 py-2 font-semibold">{ui("Group")}</th>
                      <th className="px-3 py-2 font-semibold">{ui("Comfortable")}</th>
                      <th className="px-3 py-2 font-semibold">{ui("Strong Warning")}</th>
                      <th className="px-3 py-2 font-semibold">{ui("Hard Limit")}</th>
                      <th className="px-3 py-2 font-semibold">{ui("Notes")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {docsBundle.bigFileRows.map((row, idx) => (
                      <tr key={BIG_FILE_ROW_IDS[idx] ?? idx}>
                        <td className="px-3 py-2 font-medium text-[var(--color-text)]">{row.group}</td>
                        <td className="px-3 py-2 text-[var(--color-text-muted)] tabular-nums">{row.comfortable}</td>
                        <td className="px-3 py-2 text-[var(--color-text-muted)] tabular-nums">{row.strongWarn}</td>
                        <td className="px-3 py-2 text-[var(--color-text-muted)] tabular-nums">{row.hardLimit}</td>
                        <td className="px-3 py-2 text-[var(--color-text-muted)]">{row.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 4. Web vs Windows App */}
          <section id="web-vs-windows" className="scroll-mt-20 win-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s4}</h2>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed"> {ui("Today, both the web app (PWA) and the Windows desktop app run the")} <strong>{ui("same local engines")}</strong> {ui("inside the browser/webview. Native desktop engines are planned for a future release. Even today, the Windows app is recommended for large files and daily use because it stays in your system tray and avoids losing work inside browser tabs.")} </p>
            <div className="overflow-x-auto rounded-[10px] border border-[var(--color-border)]">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--color-surface-muted)]">
                    <th className="px-3 py-2 font-semibold">{ui("Feature")}</th>
                    <th className="px-3 py-2 font-semibold">{ui("Web / PWA")}</th>
                    <th className="px-3 py-2 font-semibold">{ui("Windows Desktop App")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-muted)]">
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">{ui("Processing engines")}</td>
                    <td className="px-3 py-2">pdf-lib, pdf.js, qpdf WASM, Tesseract WASM, ONNX</td>
                    <td className="px-3 py-2">{ui("Same engines today (native engines planned)")}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">{ui("System-wide drag ring")}</td>
                    <td className="px-3 py-2">{ui("Inside browser window only")}</td>
                    <td className="px-3 py-2">{ui("Yes — drag from File Explorer / Desktop into tray ring")}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">{ui("Where outputs save")}</td>
                    <td className="px-3 py-2">{ui("Browser Downloads folder + Recent Results")}</td>
                    <td className="px-3 py-2">{ui("Saved next to original file with clean suffix")}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">{ui("Offline availability")}</td>
                    <td className="px-3 py-2">{ui("Yes (after Service Worker caches bundles)")}</td>
                    <td className="px-3 py-2">{ui("Yes — bundled directly inside the installer")}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">{ui("Best fit")}</td>
                    <td className="px-3 py-2">{ui("Occasional quick edits on any device")}</td>
                    <td className="px-3 py-2">{ui("Recommended for large files and daily use")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 5. Install Guide */}
          <section id="install" className="scroll-mt-20 win-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s5}</h2>
            <div className="space-y-4 text-xs leading-relaxed text-[var(--color-text-muted)]">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1"> {ui("Windows (Setup .exe / .msi)")} </h3>
                <ol className="list-decimal ps-5 space-y-1">
                  <li>{ui("Download")} <code>DropPDF-Setup.exe</code> {ui("(or")} <code>DropPDF-Setup.msi</code>{ui(") from the")} <a href="/download" onClick={(e) => { if (onNavigate) { e.preventDefault(); onNavigate('/download'); } }} className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">{ui("Download page")}</a>.</li>
                  <li> {ui("Because the installer is currently unsigned, Windows SmartScreen may show")} <em>{ui("“Windows protected your PC”")}</em>{ui(". Click")} <strong>{ui("More info")}</strong> → <strong>{ui("Run anyway")}</strong> {ui("to proceed.")} </li>
                  <li>{ui("After install, DropPDF starts in the Windows system tray. To uninstall anytime, open Windows")} <strong>{ui("Settings → Apps → Installed apps → DropPDF → Uninstall")}</strong>.</li>
                </ol>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1"> {ui("Linux (AppImage / .deb)")} </h3>
                <ul className="list-disc ps-5 space-y-1">
                  <li><strong>AppImage:</strong> {ui("Make executable (")}<code>chmod +x DropPDF.AppImage</code>{ui(") and run directly.")}</li>
                  <li><strong>Debian / Ubuntu (.deb):</strong> {ui("Install via")} <code>sudo dpkg -i DropPDF.deb</code> {ui("(requires")} <code>libwebkit2gtk-4.1-0</code> {ui("and")} <code>libgtk-3-0</code>).</li>
                  <li><strong>{ui("File-manager right-click:")}</strong> {ui("Linux file-manager right-click integration is not available yet—press")} <code>Ctrl+Shift+D</code> {ui("to open the Ring or drag and drop files directly onto the DropPDF window.")}</li>
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1"> {ui("Progressive Web App (PWA)")} </h3>
                <p> {ui("Click")} <strong>{ui("Install App")}</strong> {ui("in the workspace header (or use your browser menu →")} <em>{ui("Install DropPDF")}</em> / <em>{ui("Add to Home Screen")}</em>{ui(") so DropPDF opens in its own standalone window and caches offline assets locally.")} </p>
              </div>
            </div>
          </section>

          {/* 6. Troubleshooting */}
          <section id="troubleshooting" className="scroll-mt-20 win-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s6}</h2>
            <ul className="space-y-3 text-xs leading-relaxed text-[var(--color-text-muted)]">
              <li>
                <strong className="text-[var(--color-text)]">{ui("Page feels slow or freezes:")}</strong>{' '} {ui("Close other heavy browser tabs, split large PDFs into smaller parts first, or lower DPI from 300 to 150 in PDF to Images.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Tab crashed or “Not enough memory” message:")}</strong>{' '} {ui("Browsers limit memory per tab (especially on phones and 2–4 GB laptops). Reload, split the document into chunks, or try the Windows desktop app.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("OCR offline pack missing:")}</strong>{' '} {ui("Open")} <strong>{ui("Settings → Offline Status")}</strong> {ui("in the app and click")} <strong>{ui("Pre-cache All Offline Assets")}</strong> {ui("while connected once so English, Hindi, and Gujarati traineddata files stay cached offline.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Desktop drag ring does not appear:")}</strong>{' '} {ui("Check the system tray icon (near the clock on Windows) to make sure DropPDF is running and Ring is enabled. Open")} <strong>{ui("Settings → Ring")}</strong> {ui("or")} <strong>{ui("About & Safety → Diagnostics")}</strong> {ui("to inspect watcher status. On Linux, file-manager right-click is not available yet and Wayland restricts global drag detection—use the window drop zone or")} <code>Ctrl+Shift+D</code> {ui("instead.")} </li>
              <li>
                <strong className="text-[var(--color-text)]">{ui("Where are my saved output files?")}</strong>{' '} {ui("On the web, check your browser’s")} <strong>{ui("Downloads")}</strong> {ui("folder (or the")} <strong>{ui("Results")}</strong> {ui("drawer in the top bar). On Windows desktop, DropPDF writes each output file right next to the source file with a descriptive suffix (such as")} <code>_signed.pdf</code>).
              </li>
            </ul>
          </section>

          {/* 7. Encode (website only) */}
          <section id="encode-website" className="scroll-mt-20 win-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.sEncode}</h2>
              <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]"> {ui("Separate /encode page · Internet required to open")} </span>
            </div>

            <div className="space-y-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
              <p> {ui("All")} <strong className="text-[var(--color-text)]">{TOOL_COUNT} {ui("core DropPDF tools")}</strong> {ui("work 100% offline. To keep the offline bundle small, the Base64 Toolkit lives on a separate website page at")} <code>/encode</code> {ui("and requires an internet connection to open.")} </p>
              <ul className="list-disc ps-5 space-y-1">
                <li>
                  <strong className="text-[var(--color-text)]">{ui("Privacy:")}</strong>{' '} {ui("Every encoder, decoder, validator, repairer, detector, and converter runs locally inside your browser tab (with Web Worker support for files). Nothing is uploaded or stored on any server.")} </li>
                <li>
                  <strong className="text-[var(--color-text)]">{ui("HTTP Request (optional):")}</strong>{' '} {ui("The optional")} <em>{ui("HTTP Request (Live)")}</em> {ui("tool sends a request directly from your browser to the URL you enter. Browser CORS rules apply; DropPDF never proxies or logs requests.")} </li>
                <li>
                  <strong className="text-[var(--color-text)]">{ui("Large-input warning:")}</strong>{' '} {ui("Base64 expands data by ~33%. Very large inputs (warnings at 20 MB and 50 MB) can slow down or freeze a browser tab, especially on mobile or low-memory devices.")} </li>
              </ul>
            </div>

            {encodeCatalog ? (
              <div className="space-y-4">
                {encodeCatalog.groups.map((group) => {
                  const items = encodeCatalog.subtools.filter((s) => s.group === group.id);
                  const groupLabel = localizedEncode?.groups[group.id] || group.label;
                  return (
                    <div key={group.id} className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text)]">
                        {groupLabel} ({items.length})
                      </h3>
                      <div className="overflow-x-auto rounded-[10px] border border-[var(--color-border)]">
                        <table className="w-full text-start border-collapse text-xs">
                          <thead>
                            <tr className="bg-[var(--color-surface-muted)] text-[var(--color-text)]">
                              <th className="px-3 py-2 font-semibold w-48">{ui("Sub-tool")}</th>
                              <th className="px-3 py-2 font-semibold">{ui("What it does")}</th>
                              <th className="px-3 py-2 font-semibold">{ui("Real use case")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-muted)]">
                            {items.map((item) => {
                              const locItem = localizedEncode?.tools[item.id];
                              return (
                                <tr key={item.id}>
                                  <td className="px-3 py-2 font-medium text-[var(--color-text)] align-top">
                                    {locItem?.title || item.title}
                                  </td>
                                  <td className="px-3 py-2 align-top">{locItem?.summary || item.summary}</td>
                                  <td className="px-3 py-2 align-top">{locItem?.useCase || item.useCase}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-xs text-[var(--color-text-muted)]">
                {encodeCatalogOffline
                  ? ui('You appear to be offline. The full /encode sub-tool list loads when connected to the internet; all 22 core tools above work offline.')
                  : ui('Loading /encode sub-tool list...')}
              </div>
            )}
          </section>

          {/* 8. Privacy & Feedback */}
          <section id="privacy" className="scroll-mt-20 win-card p-6 space-y-3">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s7}</h2>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]"> {ui("DropPDF requires")} <strong className="text-[var(--color-text)]">{ui("no account")}</strong>{ui(" and performs")} <strong className="text-[var(--color-text)]">{ui("zero file uploads")}</strong>{ui(". All PDF, OCR, Office, and image operations execute locally on your device.")} {ui("Public web pages load Google AdSense (which may use cookies), and optional web preference sync uses a signed settings cookie. The offline /app workspace does not load ads.")} </p>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]"> {ui("Read the full")}{' '}
              <a
                href="/privacy"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }
                }}
                className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"
              > {ui("Privacy Policy")} </a>
              ,{' '}
              <a
                href="/terms"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/terms');
                  }
                }}
                className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"
              > {ui("Terms of Use")} </a> {ui(", or reach us on the")}{' '}
              <a
                href="/contact"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/contact');
                  }
                }}
                className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"
              > {ui("Contact page")} </a>
              {isEmailConfigured() ? (
                <>
                  {' '} {ui("(or email")}{' '}
                  <a
                    href={buildContactMailto()}
                    onClick={(e) => {
                      void handleExternalAnchorClick(e, buildContactMailto());
                    }}
                    className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                  )
                </>
              ) : null}{' '} {ui("to report a bug or share feedback.")} </p>
          </section>
        </main>
      </div>

      <SiteFooter
        maxWidthClass="max-w-[1280px]"
        onNavigate={onNavigate}
        onOpenEncode={onOpenEncode}
        onOpenApp={onOpenApp}
      />
    </div>
  );
}
