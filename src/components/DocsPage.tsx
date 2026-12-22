import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BIG_FILE_GUIDE_ROWS,
  formatToolLimitSummary,
  TOOL_FILE_LIMITS,
} from '../config/fileLimits';
import { APP_VERSION } from '../config/releases';
import { buildContactMailto, isEmailConfigured, SUPPORT_EMAIL } from '../config/support';
import type { EncodeGroupId, EncodeSubToolMeta } from '../encode/encodeCatalog';
import { TOOL_COUNT, TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';
import { type UiLanguage } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { SiteFooter } from './SiteFooter';
import { SupportButton } from './SupportModal';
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

const SECTION_HEADINGS: Record<UiLanguage, {
  title: string;
  subtitle: string;
  s1: string;
  s2: string;
  s3: string;
  s4: string;
  s5: string;
  s6: string;
  sEncode: string;
  s7: string;
}> = {
  en: {
    title: 'DropPDF Documentation',
    subtitle: 'Practical guides, tool limits, installation steps, and troubleshooting—everything runs 100% locally.',
    s1: '1. Quick start',
    s2: `2. All ${TOOL_COUNT} tools`,
    s3: '3. Important things to know',
    s4: '4. Web vs Windows app',
    s5: '5. Install guide',
    s6: '6. Troubleshooting',
    sEncode: '7. Encode (website only)',
    s7: '8. Privacy & feedback',
  },
  gu: {
    title: 'DropPDF માર્ગદર્શિકા (Docs)',
    subtitle: 'ટૂલ્સ, ફાઇલ મર્યાદાઓ, ઇન્સ્ટોલેશન અને સમસ્યા નિવારણ—બધું 100% લોકલ ચાલે છે.',
    s1: '1. ઝડપી શરૂઆત (Quick start)',
    s2: `2. બધા ${TOOL_COUNT} ટૂલ્સ`,
    s3: '3. મહત્વની બાબતો',
    s4: '4. Web vs Windows એપ',
    s5: '5. ઇન્સ્ટોલ માર્ગદર્શિકા',
    s6: '6. સમસ્યા નિવારણ',
    sEncode: '7. Encode (ફક્ત વેબસાઇટ)',
    s7: '8. ગોપનીયતા અને લાઇસન્સ',
  },
  hi: {
    title: 'DropPDF डॉक्यूमेंटेशन (Docs)',
    subtitle: 'उपयोग गाइड, फ़ाइल सीमाएं, इंस्टॉलेशन और समस्या निवारण—सब कुछ 100% लोकल चलता है।',
    s1: '1. त्वरित शुरुआत (Quick start)',
    s2: `2. सभी ${TOOL_COUNT} टूल्स`,
    s3: '3. महत्वपूर्ण बातें',
    s4: '4. Web बनाम Windows ऐप',
    s5: '5. इंस्टॉल गाइड',
    s6: '6. समस्या निवारण',
    sEncode: '7. Encode (केवल वेबसाइट)',
    s7: '8. गोपनीयता और लाइसेंस',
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

  const headings = SECTION_HEADINGS[language] || SECTION_HEADINGS.en;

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
          Skip to content
        </a>
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <span className="text-base font-bold tracking-tight">DropPDF Docs</span>
          </div>
          <div className="flex items-center gap-2">
            <SupportButton variant="ghost" className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={onOpenApp}
              className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Open App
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
            <span>Contents</span>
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
            Contents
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
              <span>100% Local Processing</span>
            </div>
            <p>Version v{APP_VERSION}</p>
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
                <div className="text-xs font-bold text-[var(--color-primary)]">Step 1</div>
                <div className="text-sm font-semibold">Pick up or choose a file</div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Drag any PDF, image, or Office document onto the app window—or click Choose Files.
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
                <div className="text-xs font-bold text-[var(--color-primary)]">Step 2</div>
                <div className="text-sm font-semibold">Use the Radial Ring or grid</div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Dropping a file opens a quick tool ring at your cursor. Press <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">Ctrl+Shift+D</kbd> anytime for quick ring access, then use arrow keys or number keys <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">1</kbd>–<kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">8</kbd> to jump between ring tools and <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">Esc</kbd> to close.
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
                <div className="text-xs font-bold text-[var(--color-primary)]">Step 3</div>
                <div className="text-sm font-semibold">Save the new output copy</div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Originals are never overwritten. On the web, outputs download to your browser Downloads folder (and appear in Recent Results). On Windows desktop, files save next to the original with a clear suffix like <code>_compressed.pdf</code>.
                </p>
              </div>
            </div>
          </section>

          {/* 2. All Tools */}
          <section id="tools" className="scroll-mt-20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s2}</h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Filter ${TOOL_COUNT} tools (e.g. OCR, Word, sign)...`}
                  aria-label="Search tools documentation"
                  className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-3 py-2 text-xs text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)]"
                />
              </div>
            </div>

            {filteredTools.length === 0 ? (
              <div className="win-card p-6 text-center text-xs text-[var(--color-text-muted)]">
                No tools match &ldquo;{search}&rdquo;. Try searching for merge, compress, OCR, Word, or sign.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredTools.map((tool) => {
                  const details = TOOL_DOCS[tool.id];
                  const limitSummary = formatToolLimitSummary(tool.id);
                  const note = TOOL_FILE_LIMITS[tool.id].note;
                  return (
                    <article key={tool.id} className="win-card p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
                            <ToolIcon toolId={tool.id} className="w-4 h-4" />
                          </span>
                          <div>
                            <h3 className="text-sm font-semibold text-[var(--color-text)]">
                              {tool.name}
                            </h3>
                            <p className="text-[11px] text-[var(--color-text-muted)]">
                              Accepts: {tool.acceptKinds.join(', ').toUpperCase()}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenTool(tool.id)}
                          className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:border-[var(--color-primary)] cursor-pointer"
                        >
                          Open tool
                        </button>
                      </div>

                      <div className="space-y-2 text-xs leading-relaxed text-[var(--color-text)]">
                        <p>
                          <strong>What it does:</strong> {details.whatItDoes}
                        </p>
                        <div>
                          <strong>When to use it:</strong>
                          <ul className="list-disc pl-5 mt-1 space-y-0.5 text-[var(--color-text-muted)]">
                            {details.whenToUse.map((ex, i) => (
                              <li key={i}>{ex}</li>
                            ))}
                          </ul>
                        </div>
                        <p>
                          <strong>Options:</strong>{' '}
                          <span className="text-[var(--color-text-muted)]">{details.options}</span>
                        </p>
                        <p>
                          <strong>Tips:</strong>{' '}
                          <span className="text-[var(--color-text-muted)]">{details.tips}</span>
                        </p>
                        <p>
                          <strong>Limits (browser baseline):</strong>{' '}
                          <span className="text-[var(--color-text-muted)] tabular-nums">
                            {limitSummary}
                            {note ? ` — ${note}` : ''}
                          </span>
                        </p>
                        <p>
                          <strong>Web vs Windows app:</strong>{' '}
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
            <ul className="list-disc pl-5 space-y-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
              <li>
                <strong className="text-[var(--color-text)]">100% local &amp; originals untouched:</strong>{' '}
                Your files never leave your computer or phone. Every tool saves a new output copy and never overwrites your original file.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Compress never enlarges:</strong>{' '}
                If a PDF is already heavily compressed and re-encoding produces a larger file, DropPDF keeps the original copy automatically.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">OCR speed, offline packs, and quality:</strong>{' '}
                English, Hindi, and Gujarati traineddata packs are bundled locally. Expect roughly 1–3 seconds per page (longer with multi-language mode). Crisp, upright scans yield much better text accuracy than skewed photos.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Office to PDF is best-effort:</strong>{' '}
                Complex Word formatting, embedded macros, custom fonts, and multi-tab Excel layouts may shift compared to Microsoft Office exports.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Passwords cannot be recovered:</strong>{' '}
                Add Password uses AES-256 encryption via qpdf WASM. If you forget the password, DropPDF cannot recover or bypass it.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Visual signature vs certified digital signature:</strong>{' '}
                Sign &amp; Annotate places a visual signature image, text, or highlight—it is not a cryptographic DSC/eSign certificate.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Very large files depend on device memory:</strong>{' '}
                Browser tabs and WebAssembly engines run entirely in RAM, so the largest PDF, scan, or image you can process smoothly depends on your device&rsquo;s available memory. Close unused tabs or split large PDFs first if a job runs slowly.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Ring keyboard navigation:</strong>{' '}
                When the radial ring is open, press number keys <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">1</kbd>–<kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">8</kbd> or arrow keys to move across tools, <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">Enter</kbd> to run the focused tool, and <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-surface)]">Esc</kbd> to close.
              </li>
            </ul>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Big-file rule-of-thumb table (desktop browser baseline)
              </h3>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Generated directly from <code>src/config/fileLimits.ts</code>. Low-RAM devices (≤2 GB) scale thresholds to 0.5×, 4 GB devices to 0.75×, and mobile browsers without <code>deviceMemory</code> to 0.5×.
              </p>
              <div className="overflow-x-auto rounded-[10px] border border-[var(--color-border)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--color-surface-muted)] text-[var(--color-text)]">
                      <th className="px-3 py-2 font-semibold">Group</th>
                      <th className="px-3 py-2 font-semibold">Comfortable</th>
                      <th className="px-3 py-2 font-semibold">Strong Warning</th>
                      <th className="px-3 py-2 font-semibold">Hard Limit</th>
                      <th className="px-3 py-2 font-semibold">Notes</th>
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
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              Today, both the web app (PWA) and the Windows desktop app run the <strong>same local engines</strong> inside the browser/webview. Native desktop engines are planned for a future release. Even today, the Windows app is recommended for large files and daily use because it stays in your system tray and avoids losing work inside browser tabs.
            </p>
            <div className="overflow-x-auto rounded-[10px] border border-[var(--color-border)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--color-surface-muted)]">
                    <th className="px-3 py-2 font-semibold">Feature</th>
                    <th className="px-3 py-2 font-semibold">Web / PWA</th>
                    <th className="px-3 py-2 font-semibold">Windows Desktop App</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-muted)]">
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">Processing engines</td>
                    <td className="px-3 py-2">pdf-lib, pdf.js, qpdf WASM, Tesseract WASM, ONNX</td>
                    <td className="px-3 py-2">Same engines today (native engines planned)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">System-wide drag ring</td>
                    <td className="px-3 py-2">Inside browser window only</td>
                    <td className="px-3 py-2">Yes — drag from File Explorer / Desktop into tray ring</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">Where outputs save</td>
                    <td className="px-3 py-2">Browser Downloads folder + Recent Results</td>
                    <td className="px-3 py-2">Saved next to original file with clean suffix</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">Offline availability</td>
                    <td className="px-3 py-2">Yes (after Service Worker caches bundles)</td>
                    <td className="px-3 py-2">Yes — bundled directly inside the installer</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[var(--color-text)]">Best fit</td>
                    <td className="px-3 py-2">Occasional quick edits on any device</td>
                    <td className="px-3 py-2">Recommended for large files and daily use</td>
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
                <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1">
                  Windows (Setup .exe / .msi)
                </h3>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>Download <code>DropPDF-Setup.exe</code> (or <code>DropPDF-Setup.msi</code>) from the <a href="/download" className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">Download page</a>.</li>
                  <li>
                    Because the installer is currently unsigned, Windows SmartScreen may show <em>&ldquo;Windows protected your PC&rdquo;</em>. Click <strong>More info</strong> → <strong>Run anyway</strong> to proceed.
                  </li>
                  <li>After install, DropPDF starts in the Windows system tray. To uninstall anytime, open Windows <strong>Settings → Apps → Installed apps → DropPDF → Uninstall</strong>.</li>
                </ol>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1">
                  Linux (AppImage / .deb)
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>AppImage:</strong> Make executable (<code>chmod +x DropPDF.AppImage</code>) and run directly.</li>
                  <li><strong>Debian / Ubuntu (.deb):</strong> Install via <code>sudo dpkg -i DropPDF.deb</code> (requires <code>libwebkit2gtk-4.1-0</code> and <code>libgtk-3-0</code>).</li>
                  <li><strong>File-manager right-click:</strong> Linux file-manager right-click integration is not available yet—press <code>Ctrl+Shift+D</code> to open the Ring or drag and drop files directly onto the DropPDF window.</li>
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1">
                  Progressive Web App (PWA)
                </h3>
                <p>
                  Click <strong>Install App</strong> in the workspace header (or use your browser menu → <em>Install DropPDF</em> / <em>Add to Home Screen</em>) so DropPDF opens in its own standalone window and caches offline assets locally.
                </p>
              </div>
            </div>
          </section>

          {/* 6. Troubleshooting */}
          <section id="troubleshooting" className="scroll-mt-20 win-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.s6}</h2>
            <ul className="space-y-3 text-xs leading-relaxed text-[var(--color-text-muted)]">
              <li>
                <strong className="text-[var(--color-text)]">Page feels slow or freezes:</strong>{' '}
                Close other heavy browser tabs, split large PDFs into smaller parts first, or lower DPI from 300 to 150 in PDF to Images.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Tab crashed or &ldquo;Not enough memory&rdquo; message:</strong>{' '}
                Browsers limit memory per tab (especially on phones and 2–4 GB laptops). Reload, split the document into chunks, or try the Windows desktop app.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">OCR offline pack missing:</strong>{' '}
                Open <strong>Settings → Offline Status</strong> in the app and click <strong>Pre-cache All Offline Assets</strong> while connected once so English, Hindi, and Gujarati traineddata files stay cached offline.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Desktop drag ring does not appear:</strong>{' '}
                Check the system tray icon (near the clock on Windows) to make sure DropPDF is running and Ring is enabled. Open <strong>Settings → Ring</strong> or <strong>About &amp; Safety → Diagnostics</strong> to inspect watcher status. On Linux, file-manager right-click is not available yet and Wayland restricts global drag detection—use the window drop zone or <code>Ctrl+Shift+D</code> instead.
              </li>
              <li>
                <strong className="text-[var(--color-text)]">Where are my saved output files?</strong>{' '}
                On the web, check your browser&rsquo;s <strong>Downloads</strong> folder (or the <strong>Results</strong> drawer in the top bar). On Windows desktop, DropPDF writes each output file right next to the source file with a descriptive suffix (such as <code>_signed.pdf</code>).
              </li>
            </ul>
          </section>

          {/* 7. Encode (website only) */}
          <section id="encode-website" className="scroll-mt-20 win-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[var(--color-text)]">{headings.sEncode}</h2>
              <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                Separate /encode page · Internet required to open
              </span>
            </div>

            <div className="space-y-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
              <p>
                All <strong className="text-[var(--color-text)]">{TOOL_COUNT} core DropPDF tools</strong> work 100% offline. To keep the offline bundle small, the Base64 Toolkit lives on a separate website page at <code>/encode</code> and requires an internet connection to open.
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-[var(--color-text)]">Privacy:</strong>{' '}
                  Every encoder, decoder, validator, repairer, detector, and converter runs locally inside your browser tab (with Web Worker support for files). Nothing is uploaded or stored on any server.
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">HTTP Request (optional):</strong>{' '}
                  The optional <em>HTTP Request (Live)</em> tool sends a request directly from your browser to the URL you enter. Browser CORS rules apply; DropPDF never proxies or logs requests.
                </li>
                <li>
                  <strong className="text-[var(--color-text)]">Large-input warning:</strong>{' '}
                  Base64 expands data by ~33%. Very large inputs (warnings at 20 MB and 50 MB) can slow down or freeze a browser tab, especially on mobile or low-memory devices.
                </li>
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
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[var(--color-surface-muted)] text-[var(--color-text)]">
                              <th className="px-3 py-2 font-semibold w-48">Sub-tool</th>
                              <th className="px-3 py-2 font-semibold">What it does</th>
                              <th className="px-3 py-2 font-semibold">Real use case</th>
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
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
              DropPDF does <strong className="text-[var(--color-text)]">no tracking</strong>, uses <strong className="text-[var(--color-text)]">no cookies</strong>, requires <strong className="text-[var(--color-text)]">no account</strong>, and performs <strong className="text-[var(--color-text)]">zero file uploads</strong>. All PDF, OCR, Office, and image operations execute locally on your device.
            </p>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
              Read the full{' '}
              <a
                href="/privacy"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }
                }}
                className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"
              >
                Privacy Policy
              </a>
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
              >
                Terms of Use
              </a>
              , or reach us on the{' '}
              <a
                href="/contact"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/contact');
                  }
                }}
                className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"
              >
                Contact page
              </a>
              {isEmailConfigured() ? (
                <>
                  {' '}
                  (or email{' '}
                  <a
                    href={buildContactMailto()}
                    className="underline underline-offset-2 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                  )
                </>
              ) : null}{' '}
              to report a bug or share feedback.
            </p>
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
