import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BIG_FILE_GUIDE_ROWS } from '../config/fileLimits';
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
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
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

interface ToolDocDetails {
  whatItDoes: string;
  whenToUse: string[];
  options: string;
  tips: string;
  webVsDesktop: string;
}

const TOOL_DOCS: Record<ToolId, ToolDocDetails> = {
  merge: {
    whatItDoes: 'Combines two or more PDF files into one document in the exact order you arrange.',
    whenToUse: [
      'Joining ID proof, address proof, and application form for a government or job upload.',
      'Combining separate scanned chapters or monthly invoices into one shareable PDF.',
      'Putting cover letter and resume together before emailing.',
    ],
    options: 'Reorder staged files with the Up/Down arrow buttons before processing.',
    tips: 'If combined size exceeds 50 MB in the browser, merge in smaller batches first.',
    webVsDesktop: 'Same pdf-lib engine on web and Windows; Windows app is recommended for daily large merges.',
  },
  split: {
    whatItDoes: 'Extracts specific page ranges, selected thumbnails, or bursts every page into separate PDFs.',
    whenToUse: [
      'Pulling just pages 2–4 out of a long contract or bank statement.',
      'Breaking a huge PDF into smaller parts before compressing or running OCR.',
      'Saving each page of a multi-page receipt pack as its own PDF inside a ZIP.',
    ],
    options: 'Mode: Ranges (e.g. 1-3, 5), Select (click thumbnails), or Every Page (with optional ZIP bundle).',
    tips: 'Use Split first whenever another tool warns that a file is too large for browser memory.',
    webVsDesktop: 'Same engine on both platforms; outputs save cleanly as new files.',
  },
  rotate: {
    whatItDoes: 'Rotates all pages or selected page thumbnails clockwise by 90°, 180°, or 270°.',
    whenToUse: [
      'Fixing upside-down RTO or passport scans from a phone camera.',
      'Rotating a single landscape table page inside a portrait report.',
      'Correcting sideways office scanner batches.',
    ],
    options: 'Choose 90°/180°/270° CW for all pages, or click individual thumbnails for per-page rotation.',
    tips: 'Rotation updates PDF page metadata without re-compressing text or images.',
    webVsDesktop: 'Identical fast vector operation on web and desktop.',
  },
  reorder: {
    whatItDoes: 'Rearranges PDF pages visually using drag-and-drop thumbnails or arrow buttons.',
    whenToUse: [
      'Fixing out-of-order scanned pages from an automatic document feeder.',
      'Moving an executive summary page to the front of a proposal.',
      'Swapping back/front order of scanned ID cards.',
    ],
    options: 'Drag thumbnails into place or tap the move buttons in the grid.',
    tips: 'Original PDF is untouched; DropPDF saves a new _reordered.pdf file.',
    webVsDesktop: 'Identical engine on web and Windows desktop.',
  },
  deletePages: {
    whatItDoes: 'Removes unwanted pages by clicking their thumbnails and saves a clean copy.',
    whenToUse: [
      'Deleting blank back pages from duplex scans.',
      'Removing confidential appendix pages before sharing externally.',
      'Trimming extra instruction sheets from downloaded forms.',
    ],
    options: 'Click any thumbnail to mark it for removal (at least one page must remain).',
    tips: 'Double-check page thumbnails if the document has rotated or scanned pages.',
    webVsDesktop: 'Identical engine on web and Windows desktop.',
  },
  compress: {
    whatItDoes: 'Shrinks PDF file size by rendering pages and re-encoding them at optimized JPEG quality.',
    whenToUse: [
      'Shrinking a scanned certificate or RTO document under a 200 KB or 2 MB portal upload limit.',
      'Reducing heavy photo-filled PDFs so they send quickly over email or chat.',
      'Trimming large presentation exports for mobile viewing.',
    ],
    options: 'Low (high clarity), Medium (balanced), or High (smallest size).',
    tips: 'DropPDF never returns a compressed file larger than your original—if the result grows, it keeps the original copy automatically.',
    webVsDesktop: 'Same engine today; Windows app is recommended for large multi-page PDFs.',
  },
  imagesToPdf: {
    whatItDoes: 'Combines PNG, JPG, or WebP images into a single neatly formatted PDF.',
    whenToUse: [
      'Turning phone photos of receipts, forms, or whiteboards into one PDF application packet.',
      'Creating a printable A4 or Letter PDF from scanned ID front and back photos.',
      'Packaging portfolio images into one document.',
    ],
    options: 'Page size (A4, US Letter, Fit to Image), Orientation (Auto/Portrait/Landscape), and Margin (pt).',
    tips: 'Resize huge camera images (>25 MP) first if combining dozens of photos in a browser.',
    webVsDesktop: 'Same engine on web and Windows desktop.',
  },
  officeToPdf: {
    whatItDoes: 'Converts Word (.docx), Excel (.xlsx/.xls/.csv), and plain text (.txt/.md) files to PDF locally using docx-preview, SheetJS styled parsing, and bundled Noto/Liberation fonts.',
    whenToUse: [
      'Turning a styled Word resume, letter, or bordered table into a PDF without leaving your device.',
      'Exporting a multi-sheet Excel workbook with colors, merged cells, column widths, and fit-to-one-page-wide layout.',
      'Converting Gujarati or Hindi documents (auto-switches pages requiring complex Indic shaping to Exact mode).',
    ],
    options: 'Mode (Selectable Text or Exact Look Image), Page size (A4/Letter), Render DPI (150/200), optional searchable OCR layer, and Excel setup (fit to one page wide, repeat header row, gridlines, orientation, sheet picker).',
    tips: 'Review the Conversion Fidelity Report after running. Any page with complex Indic scripts, rotated text, or CSS gradients automatically switches to Exact mode to keep the appearance intact.',
    webVsDesktop: 'Rendered offline with bundled TTF fonts (zero CDN). A future native Windows LibreOffice engine gives even closer Office theme parity.',
  },
  pdfToImages: {
    whatItDoes: 'Renders PDF pages into crisp PNG or JPG images, optionally bundled into a ZIP.',
    whenToUse: [
      'Uploading a PDF page to a portal or chat app that only accepts JPG/PNG.',
      'Exporting slides or flyers as images for social media or documents.',
      'Saving a single crisp page preview for embedding in a report.',
    ],
    options: 'Format (PNG/JPG), Resolution (72, 150, or 300 DPI), and ZIP bundle toggle.',
    tips: '150 DPI is ideal for screens and most forms. Use 300 DPI only when needed—high DPI on many pages uses significant memory.',
    webVsDesktop: 'Same rendering engine; desktop is more comfortable for long 300 DPI exports.',
  },
  extractText: {
    whatItDoes: 'Extracts embedded selectable text from a PDF into a plain .txt file.',
    whenToUse: [
      'Copying text from a long digital report, invoice, or e-book without formatting clutter.',
      'Archiving meeting notes or legal text in a searchable plain-text file.',
      'Pulling content out to paste into an email or editor.',
    ],
    options: 'Toggle page separator headers (--- Page N ---).',
    tips: 'Works on digital PDFs with selectable text. For scanned image PDFs, use OCR instead.',
    webVsDesktop: 'Identical local pdf.js text extraction on web and desktop.',
  },
  ocr: {
    whatItDoes: 'Recognizes printed text in scanned PDFs or images and outputs a searchable PDF and/or .txt file.',
    whenToUse: [
      'Making scanned English, Hindi, or Gujarati government/RTO documents searchable.',
      'Digitizing printed bills, notices, or textbook pages taken with a phone camera.',
      'Extracting text before converting a scan into Word.',
    ],
    options: 'Language: English, Hindi, Gujarati, English+Hindi, or English+Gujarati. Toggle searchable PDF and .txt outputs.',
    tips: 'Speed is typically ~1–3 seconds per page (longer with dual languages). OCR packs are bundled locally for offline use; straight, crisp, high-contrast scans give the best accuracy.',
    webVsDesktop: 'Same Tesseract WASM engine; Windows app is recommended for large batches.',
  },
  pdfToWord: {
    whatItDoes: 'Converts PDF pages into editable Word (.docx) files using layout-aware modes (Auto, Hybrid, Editable, Exact, Plain) with a Fidelity Report and visual similarity check.',
    whenToUse: [
      'Designed PDFs with colored boxes, logos, borders, or watermarks — choose Hybrid mode (keeps a text-free background layer behind editable text).',
      'Text-heavy reports or simple tables — choose Editable mode for flowing paragraphs, headings, lists, and Word tables.',
      'Scanned or garbled PDFs — Auto mode triggers local OCR while optionally keeping the original scan image.',
    ],
    options: 'Mode selector (Auto/Hybrid/Editable/Exact/Plain), per-page overrides (e.g. 1:hybrid, 2:editable), Keep images as separate editable pictures, Keep scan image behind OCR, and Visual similarity check.',
    tips: 'Word documents cannot always be pixel-perfect inside a browser. Check the Fidelity Report: if similarity is below 90%, retry in Hybrid or Exact mode.',
    webVsDesktop: 'Identical local converter with bundled fonts on web and desktop. A future native Windows engine improves fidelity further.',
  },
  pdfToExcel: {
    whatItDoes: 'Detects row and column alignments from PDF text and exports them into an .xlsx workbook.',
    whenToUse: [
      'Pulling bank statement or invoice line items into Excel for review.',
      'Extracting price lists or schedules from supplier PDFs.',
      'Saving multi-page tabular reports with one sheet per page.',
    ],
    options: 'Toggle whether to create a separate Excel sheet per PDF page.',
    tips: 'Columns are inferred from X/Y text positions—review numbers carefully and run OCR first on scanned tables.',
    webVsDesktop: 'Identical local converter on web and desktop.',
  },
  protect: {
    whatItDoes: 'Encrypts a PDF with AES-256 opening/owner passwords and permission flags using qpdf WASM.',
    whenToUse: [
      'Password-protecting payroll slips, ID scans, or tax PDFs before sharing.',
      'Adding print/copy/modify restrictions to a draft proposal.',
      'Securing personal archives stored on a USB drive.',
    ],
    options: 'Open Password (required), Owner Password (optional), plus Allow Print / Copy / Modify checkboxes.',
    tips: 'Passwords cannot be recovered if lost—store a copy safely outside the file.',
    webVsDesktop: 'Same qpdf WASM engine on web and desktop.',
  },
  unlock: {
    whatItDoes: 'Decrypts a password-protected PDF (using the password you provide) into an open copy.',
    whenToUse: [
      'Removing the open password from your own bank statement so you can merge or print it.',
      'Preparing an unlocked working copy of a form you already have permission to access.',
      'Checking a password before archiving.',
    ],
    options: 'Current PDF Password.',
    tips: 'DropPDF only unlocks files when you supply the valid password; forgotten passwords cannot be cracked.',
    webVsDesktop: 'Same qpdf WASM engine on web and desktop.',
  },
  watermark: {
    whatItDoes: 'Stamps customizable text or PNG/JPG image watermarks across every page.',
    whenToUse: [
      'Marking draft agreements as "CONFIDENTIAL" or "SAMPLE".',
      'Adding a subtle company logo to proposals before sending.',
      'Stamping "COPY" across scanned ID cards for verification submissions.',
    ],
    options: 'Text or image watermark, color, opacity, rotation angle, and placement (center, corners, or tiled grid).',
    tips: 'Lower opacity (20–30%) keeps underlying text easy to read.',
    webVsDesktop: 'Identical local pdf-lib engine on web and desktop.',
  },
  pageNumbers: {
    whatItDoes: 'Adds clean, customizable page numbering in top or bottom margins.',
    whenToUse: [
      'Numbering a merged application packet or court bundle.',
      'Adding "Page 1 of N" footers to printed manuals and study notes.',
      'Starting numbering at a custom offset for chapter appendices.',
    ],
    options: 'Position (top/bottom, left/center/right), Format (number, Page X of Y, - X -), and Start At number.',
    tips: 'Works cleanly on mixed A4 and Letter PDFs without disturbing existing content.',
    webVsDesktop: 'Identical engine on web and desktop.',
  },
  editMetadata: {
    whatItDoes: 'Reads and edits embedded PDF document metadata fields.',
    whenToUse: [
      'Setting a clean Title and Author before publishing a PDF report.',
      'Clearing old software or author tags for privacy before sharing.',
      'Adding searchable Subject and Keyword terms.',
    ],
    options: 'Title, Author, Subject, and comma-separated Keywords.',
    tips: 'Existing fields load automatically when you open a PDF in this tool.',
    webVsDesktop: 'Identical engine on web and desktop.',
  },
  flatten: {
    whatItDoes: 'Bakes interactive AcroForm fields permanently into static page content.',
    whenToUse: [
      'Locking filled-in application forms so values cannot be accidentally altered.',
      'Ensuring filled form values display reliably in every mobile PDF viewer or printer.',
      'Preparing finalized PDFs for archival.',
    ],
    options: 'Toggle flattening interactive AcroForm fields.',
    tips: 'Keep an editable copy before flattening in case you need to fix a typo later.',
    webVsDesktop: 'Identical engine on web and desktop.',
  },
  annotate: {
    whatItDoes: 'Adds drawn signatures, uploaded images, text labels, and highlights anywhere on any PDF page.',
    whenToUse: [
      'Signing a rental agreement, consent form, or declaration locally.',
      'Filling in quick text answers (name, date, "APPROVED") onto a flat PDF form.',
      'Highlighting key clauses before sending a document back for review.',
    ],
    options: 'Text font size (6–120 px, saved accurately in PDF points via preview scale), Helvetica/Times/Courier, bold, color picker, aspect-ratio lock, rotation, zoom (50–200%), arrow-key nudging, and double-click inline editing.',
    tips: 'This places a visual signature image—it is NOT a cryptographic/certified digital signature (DSC/eSign). Uploaded images default to fitting inside 25% page width × 15% page height centered; drawn signature margins trim automatically.',
    webVsDesktop: 'Exact same shared AnnotateEditor component on web and Windows desktop.',
  },
  imageUtilities: {
    whatItDoes: 'Resizes, compresses, converts formats (PNG, JPG, WebP, HEIC), and strips EXIF/GPS metadata from images.',
    whenToUse: [
      'Shrinking passport photos or signatures to exact pixel dimensions for online forms.',
      'Removing camera GPS location tags before uploading photos publicly.',
      'Converting heavy PNG screenshots into smaller WebP or JPG files.',
    ],
    options: 'Tabs for Resize (W/H px + aspect ratio), Compress (target MB + quality), Convert (format + quality), and EXIF strip checkbox.',
    tips: 'HEIC decoding depends on browser support; Safari supports it natively while other browsers may need JPG/PNG input.',
    webVsDesktop: 'Same local browser canvas pipeline on web and desktop.',
  },
  removeBackground: {
    whatItDoes: 'Removes image backgrounds locally using ONNX segmentation with live mask controls and manual touch-up brushes.',
    whenToUse: [
      'Cleaning up a passport-style headshot or product photo without uploading it anywhere.',
      'Restoring faint hair, glasses, or edges that an automated cutout trimmed too tightly.',
      'Exporting transparent PNG/WebP, white/solid background, or blurred-original JPG.',
    ],
    options: 'Quality presets: Fast (isnet_quint8, 42.3 MB bundled offline), Balanced (isnet_fp16, ~80 MB optional pack), High (isnet, ~162 MB optional pack). Preserve original resolution toggle (default ON, EXIF aware). Live threshold, feather, erode/dilate, fill holes, remove specks, defringe. Restore/Erase brushes with hardness, zoom/pan, undo/redo, and Before/After slider.',
    tips: 'Runs inside a Web Worker with Cancel and friendly out-of-memory errors. Optional Balanced/High models download only on demand from Settings or inside the tool.',
    webVsDesktop: 'Same local segmentation & full-resolution mask editor on web and desktop.',
  },
};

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
  } | null>(null);
  const [encodeCatalogOffline, setEncodeCatalogOffline] = useState(false);

  useEffect(() => {
    let active = true;
    import('../encode/encodeCatalog')
      .then((mod) => {
        if (!active) return;
        setEncodeCatalog({ groups: mod.ENCODE_GROUPS, subtools: mod.ENCODE_SUBTOOLS });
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
  const ui = (text: string) => getUiText(language, text);
  const headings = t.docsPage;

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return TOOLS_CATALOG;
    return TOOLS_CATALOG.filter((tool) => {
      const details = TOOL_DOCS[tool.id];
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.id.toLowerCase().includes(q) ||
        details.whatItDoes.toLowerCase().includes(q) ||
        details.whenToUse.some((ex) => ex.toLowerCase().includes(q)) ||
        details.tips.toLowerCase().includes(q)
      );
    });
  }, [search]);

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
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.common.home}</span>
            </button>
            <span className="text-base font-bold tracking-tight">{headings.headerTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <SupportButton variant="ghost" className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={onOpenApp}
              className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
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
                  const details = TOOL_DOCS[tool.id];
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
                    {BIG_FILE_GUIDE_ROWS.map((row) => (
                      <tr key={row.group}>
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
                  <li>{ui("Download")} <code>DropPDF-Setup.exe</code> {ui("(or")} <code>DropPDF-Setup.msi</code>{ui(") from the")} <a href="/download" className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">{ui("Download page")}</a>.</li>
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
                  return (
                    <div key={group.id} className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text)]">
                        {group.label} ({items.length})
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
                            {items.map((item) => (
                              <tr key={item.id}>
                                <td className="px-3 py-2 font-medium text-[var(--color-text)] align-top">
                                  {item.title}
                                </td>
                                <td className="px-3 py-2 align-top">{item.summary}</td>
                                <td className="px-3 py-2 align-top">{item.useCase}</td>
                              </tr>
                            ))}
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
                  ? 'You appear to be offline. The full /encode sub-tool list loads when connected to the internet; all 22 core tools above work offline.'
                  : 'Loading /encode sub-tool list...'}
              </div>
            )}
          </section>

          {/* 8. Privacy & Feedback */}
          <section id="privacy" className="scroll-mt-20 win-card p-6 space-y-3">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s7}</h2>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]"> {ui("DropPDF does")} <strong className="text-[var(--color-text)]">{ui("no tracking")}</strong>{ui(", uses")} <strong className="text-[var(--color-text)]">{ui("no cookies")}</strong>{ui(", requires")} <strong className="text-[var(--color-text)]">{ui("no account")}</strong>{ui(", and performs")} <strong className="text-[var(--color-text)]">{ui("zero file uploads")}</strong>{ui(". All PDF, OCR, Office, and image operations execute locally on your device.")} </p>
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
