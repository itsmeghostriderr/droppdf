import { formatToolLimitSummary, TOOL_FILE_LIMITS } from '../config/fileLimits';
import type { ToolRouteEntry } from '../config/routes';
import { absoluteUrl, SITE_NAME } from '../config/site';
import { getToolById } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';
import { getTranslations, isLanguagePackLoaded, type UiLanguage } from '../i18n/translations';

export interface ToolFaqItem {
  q: string;
  a: string;
}

export interface ToolPageContent {
  subtitle: string;
  howTo: string[];
  tips: string[];
  limitsNote: string;
  faq: ToolFaqItem[];
}

export type ToolPageLocalizedBody = Omit<ToolPageContent, 'subtitle'>;
export type LocalizedToolPageContent = Record<UiLanguage, ToolPageContent>;
export type PublicToolPageUiCopy = {
  fallbackLoading: string;
  fallbackThreshold: string;
  docsLimits: string;
  ringBody: string;
  ringKeysMiddle: string;
  ringKeysEnd: string;
  ringInstallers: string;
};

export const PUBLIC_TOOL_PAGE_UI: Record<UiLanguage, PublicToolPageUiCopy> = {
  en: {
    fallbackLoading: 'Loading',
    fallbackThreshold: 'Threshold guidance scales with your device memory.',
    docsLimits: 'See full file limits table in Docs',
    ringBody: 'Work right from Explorer with zero uploads and instant local saving beside the original file. Press',
    ringKeysMiddle: 'to open the Ring and keys',
    ringKeysEnd: 'to jump between ring tools.',
    ringInstallers: 'See Windows & Linux installers',
  },
  hi: {
    fallbackLoading: 'लोड हो रहा है',
    fallbackThreshold: 'सीमा मार्गदर्शन आपके डिवाइस की मेमोरी के अनुसार बदलता है।',
    docsLimits: 'Docs में पूरी फ़ाइल सीमा तालिका देखें',
    ringBody: 'एक्सप्लोरर से सीधे काम करें—बिना अपलोड और मूल फ़ाइल के साथ तुरंत लोकल सेव करें। दबाएं',
    ringKeysMiddle: 'से रिंग खोलें और',
    ringKeysEnd: 'टूल बदलने के लिए इस्तेमाल करें।',
    ringInstallers: 'Windows और Linux इंस्टॉलर देखें',
  },
  zh: {
    fallbackLoading: '正在加载',
    fallbackThreshold: '限制提示会根据设备内存自动调整。',
    docsLimits: '在文档中查看完整文件限制表',
    ringBody: '直接在资源管理器中工作，零上传，并在原文件旁即时本地保存。按',
    ringKeysMiddle: '打开工具环，按数字键',
    ringKeysEnd: '切换工具环中的工具。',
    ringInstallers: '查看 Windows 和 Linux 安装程序',
  },
  es: {
    fallbackLoading: 'Cargando',
    fallbackThreshold: 'La guía de límites se ajusta a la memoria de tu dispositivo.',
    docsLimits: 'Ver la tabla completa de límites de archivos en la documentación',
    ringBody: 'Trabaja desde el Explorador sin subidas y guarda al instante junto al archivo original. Pulsa',
    ringKeysMiddle: 'para abrir el anillo y las teclas',
    ringKeysEnd: 'para cambiar entre herramientas.',
    ringInstallers: 'Ver instaladores para Windows y Linux',
  },
  fr: {
    fallbackLoading: 'Chargement',
    fallbackThreshold: 'Les seuils s’ajustent à la mémoire disponible sur votre appareil.',
    docsLimits: 'Voir le tableau complet des limites dans la documentation',
    ringBody: 'Travaillez depuis l’Explorateur sans téléchargement et enregistrerez instantanément à côté du fichier original. Appuyez sur',
    ringKeysMiddle: 'pour ouvrir l’anneau et les touches',
    ringKeysEnd: 'pour changer d’outil.',
    ringInstallers: 'Voir les installateurs Windows et Linux',
  },
  ar: {
    fallbackLoading: 'جارٍ التحميل',
    fallbackThreshold: 'تُعدَّل إرشادات الحدود وفقاً لذاكرة جهازك.',
    docsLimits: 'عرض جدول حدود الملفات الكامل في التوثيق',
    ringBody: 'اعمل مباشرةً من مستعرض الملفات بلا رفع، واحفظ محلياً بجوار الملف الأصلي فوراً. اضغط',
    ringKeysMiddle: 'لفتح الحلقة ومفاتيح',
    ringKeysEnd: 'للتنقل بين أدوات الحلقة.',
    ringInstallers: 'عرض برامج التثبيت لـ Windows وLinux',
  },
};

export const TOOL_PAGE_CONTENT: Record<ToolId, ToolPageContent> = {
  merge: {
    subtitle: 'Join multiple PDF documents into one clean file in the exact order you choose.',
    howTo: [
      'Drop two or more PDF files into the area above or click to browse from your device.',
      'Use the Up and Down controls to place each PDF in the exact order you want.',
      'Click Process Files to combine the documents locally in memory.',
      'Preview the merged result or download it as a new PDF file.',
    ],
    tips: [
      'Combine cover letters, ID proofs, and forms into one upload-ready packet before sending.',
      'If a batch exceeds 50 MB in the browser, merge it in two smaller groups first.',
      'Your original PDFs are never changed—DropPDF always creates a fresh output file.',
    ],
    limitsNote: 'Thresholds check the combined size of all selected PDFs and scale down automatically on phones or low-memory devices.',
    faq: [
      {
        q: 'Does merging lower text or image quality?',
        a: 'No. Pages are copied directly with their original vector text, fonts, and images intact.',
      },
      {
        q: 'Can I merge PDFs of different page sizes?',
        a: 'Yes. A4, US Letter, portrait, and landscape pages all keep their own dimensions in the merged output.',
      },
      {
        q: 'Are my PDFs uploaded to a server while merging?',
        a: 'Never. Merging happens completely inside your browser, and it continues working after you turn off Wi-Fi.',
      },
    ],
  },
  split: {
    subtitle: 'Extract exact page ranges, select thumbnails, or save every page as its own PDF.',
    howTo: [
      'Drop a single PDF file into the workspace above.',
      'Pick a split mode: Ranges (for example 1-3, 5), Select (click thumbnails), or Every Page.',
      'Enable the ZIP bundle option if you are splitting many separate pages at once.',
      'Run the tool and download your extracted PDF or ZIP archive.',
    ],
    tips: [
      'Use Split first whenever Compress, OCR, or PDF to Word warns that a document is too large.',
      'Ranges like 1-2, 4, 8-10 let you extract non-adjacent chapters in one pass.',
      'Splitting copies pages directly without re-encoding, so output stays sharp and fast.',
    ],
    limitsNote: 'Works comfortably up to 50 MB in a standard desktop browser. Higher limits apply on machines with more RAM.',
    faq: [
      {
        q: 'Can I extract just one page from a long contract?',
        a: 'Yes. Select Ranges mode and enter that single page number, or click its thumbnail in Select mode.',
      },
      {
        q: 'Will my original PDF be modified?',
        a: 'No. The source file stays untouched on your device and the split pages save as new files.',
      },
      {
        q: 'Can I download all split pages together?',
        a: 'Yes. When splitting into multiple PDFs, you can bundle them inside a single ZIP download.',
      },
    ],
  },
  rotate: {
    subtitle: 'Fix sideways or upside-down PDF pages by rotating them 90°, 180°, or 270°.',
    howTo: [
      'Add one or more PDF files to the tool above.',
      'Choose a rotation angle for all pages or tap individual page thumbnails to rotate only specific sheets.',
      'Click Process Files to update the page orientation metadata.',
      'Download your freshly oriented PDF copy.',
    ],
    tips: [
      'Fixing a single landscape table inside a portrait report takes just one thumbnail click.',
      'Rotation updates PDF page metadata without re-compressing text or images.',
      'You can batch-rotate multiple PDFs in one go when cleaning up scanner folders.',
    ],
    limitsNote: 'Lightweight vector metadata edit; comfortable up to 50 MB per PDF in desktop browsers.',
    faq: [
      {
        q: 'Does rotating blur scanned text?',
        a: 'No. It updates the PDF page rotation flag directly without re-rendering or lowering quality.',
      },
      {
        q: 'Can I rotate only page 3 and leave the rest alone?',
        a: 'Yes. Click the thumbnail for page 3 to rotate just that page independently.',
      },
      {
        q: 'Will the rotation stay permanent in other PDF viewers?',
        a: 'Yes. Standard PDF rotation metadata is saved inside the new file and honored by viewers and printers.',
      },
    ],
  },
  reorder: {
    subtitle: 'Drag and drop page thumbnails to put out-of-order PDF pages back in sequence.',
    howTo: [
      'Drop a PDF into the workspace above to generate lazy page thumbnails.',
      'Drag thumbnails into their new order or use the arrow buttons on touch devices.',
      'Verify the preview sequence from first page to last page.',
      'Click Process Files and download the reordered PDF.',
    ],
    tips: [
      'Ideal for fixing scans that came through a document feeder backwards.',
      'Original fonts, links, and vector graphics stay intact when pages are reordered.',
      'Your original PDF stays untouched so you can always start over if needed.',
    ],
    limitsNote: 'Thumbnails load lazily to keep memory low; comfortable up to 50 MB on desktop browsers.',
    faq: [
      {
        q: 'Does reordering work on phones and touchscreens?',
        a: 'Yes. Along with drag-and-drop, arrow buttons let you move any page left or right easily.',
      },
      {
        q: 'Are original page quality and annotations preserved?',
        a: 'Yes. Pages are copied in your new order without re-compressing the document.',
      },
      {
        q: 'Can I also delete pages while reordering?',
        a: 'Use the Delete Pages tool right after, or reorder first and open Delete Pages—your working file carries over automatically.',
      },
    ],
  },
  deletePages: {
    subtitle: 'Click unwanted PDF page thumbnails to remove blank or extra pages cleanly.',
    howTo: [
      'Drop the PDF you want to trim into the workspace above.',
      'Click any page thumbnail you want to remove to mark it for deletion.',
      'Confirm that at least one page remains selected to keep.',
      'Click Process Files and download the trimmed PDF copy.',
    ],
    tips: [
      'Quickly strip blank back pages produced by double-sided office scanners.',
      'Remove confidential appendix pages before sharing a summary PDF externally.',
      'Your original file is never overwritten—always check the output preview before sharing.',
    ],
    limitsNote: 'Fast page-copy operation; comfortable up to 50 MB on standard desktop browsers.',
    faq: [
      {
        q: 'Can I undo a page selection before saving?',
        a: 'Yes. Click any marked thumbnail again to keep that page before running the tool.',
      },
      {
        q: 'Can I delete every single page in a PDF?',
        a: 'No. At least one page must remain so the output stays a valid PDF document.',
      },
      {
        q: 'Does deleting pages reduce file size?',
        a: 'Usually yes, especially when removing image-heavy or scanned pages.',
      },
    ],
  },
  compress: {
    subtitle: 'Shrink oversized PDFs locally with Low, Medium, or High optimization presets.',
    howTo: [
      'Drop one or more PDF files into the area above.',
      'Pick Low (highest clarity), Medium (balanced), or High (smallest file size).',
      'Click Process Files to re-encode heavy page imagery locally.',
      'Check the before/after file sizes and download the smaller copy.',
    ],
    tips: [
      'DropPDF never returns a larger file: if the compressed result grows, your original copy is kept automatically.',
      'Try Medium first for scanned certificates or emails, then switch to High for strict portal limits.',
      'For PDFs larger than 25 MB or 50 pages, split them into smaller sections first for smoother memory usage.',
    ],
    limitsNote: 'Each page is rendered in browser memory to re-encode imagery; best up to 25 MB or 50 pages per run.',
    faq: [
      {
        q: 'Will Compress ever make my PDF bigger?',
        a: 'No. DropPDF compares the output size against the original and automatically keeps the original if it is already smaller.',
      },
      {
        q: 'Why does a short text-only PDF barely shrink?',
        a: 'Digital vector text PDFs are already very compact; compression helps most on scanned or photo-rich documents.',
      },
      {
        q: 'Does High compression affect readability?',
        a: 'High lowers image quality more aggressively. Always zoom into fine print in the preview before submitting official forms.',
      },
    ],
  },
  imagesToPdf: {
    subtitle: 'Combine JPG, PNG, or WebP photos into a neat, printable multi-page PDF.',
    howTo: [
      'Drop one or more JPG, PNG, or WebP images into the workspace above.',
      'Choose page size (A4, US Letter, or Fit to Image), orientation, and margin.',
      'Arrange the images in the order you want them to appear as PDF pages.',
      'Click Process Files and download your finished PDF.',
    ],
    tips: [
      'Use Fit to Image when preserving exact screenshot dimensions without white borders.',
      'Auto orientation matches each portrait or landscape photo so images fill the page nicely.',
      'Resize huge camera photos (>25 MP) in Image Utilities first if combining dozens at once.',
    ],
    limitsNote: 'Checks combined file size and image count (warn at 100 MB or 50 images) plus a 25 MP check per photo.',
    faq: [
      {
        q: 'Which image formats are accepted?',
        a: 'You can add JPG/JPEG, PNG, and WebP images, including mixed formats in the same PDF.',
      },
      {
        q: 'Will photos be kept in the order I arrange them?',
        a: 'Yes. Each image becomes one PDF page in the exact sequence shown before processing.',
      },
      {
        q: 'Are my photos uploaded anywhere to build the PDF?',
        a: 'No. Every image is embedded into the PDF directly inside your browser.',
      },
    ],
  },
  powerpointToPdf: {
    subtitle: 'Convert PowerPoint (.pptx and .ppt) slide decks into PDF locally—using Microsoft Office or LibreOffice on desktop when installed, or the built-in JS engine.',
    howTo: [
      'Drop a PowerPoint presentation (.pptx or .ppt) into the workspace above.',
      'Choose Page Size (A4 or US Letter), Render DPI (150/200), and Output Mode (Selectable Text or Exact Look).',
      'Click Process Files to export locally on your device without uploading slides.',
      'Preview the generated PDF slides, check the engine badge or Fidelity Report, and download.',
    ],
    tips: [
      'On Windows or Linux desktop, DropPDF automatically uses local Microsoft Office or LibreOffice when installed for crisp slide layout fidelity.',
      'In browser mode or when neither suite is installed, the built-in JS engine converts .pptx decks offline with bundled Noto and Liberation fonts.',
      'Never run macros or external links during conversion—local files stay unmodified on your device.',
    ],
    limitsNote: 'Best up to 20 MB per presentation in the browser; desktop app with Microsoft Office or LibreOffice supports heavier slide decks reliably.',
    faq: [
      {
        q: 'Which PowerPoint formats are supported?',
        a: 'PowerPoint (.pptx) works in both the web app and desktop app. Legacy binary .ppt files require Microsoft Office or LibreOffice installed locally on the desktop app.',
      },
      {
        q: 'Does it use my installed Microsoft Office or LibreOffice?',
        a: 'Yes, on the Windows and Linux desktop app, DropPDF detects local Microsoft Office (Windows) or LibreOffice and exports safely in the background with macros disabled.',
      },
      {
        q: 'What happens if neither Microsoft Office nor LibreOffice is installed?',
        a: 'DropPDF automatically falls back to its built-in offline engine and notes that you can install Microsoft Office or LibreOffice for better layout results.',
      },
    ],
  },
  excelToPdf: {
    subtitle: 'Convert Excel workbooks (.xlsx, .xls, .csv) into clean PDF pages locally—using Microsoft Office or LibreOffice on desktop or the built-in engine.',
    howTo: [
      'Drop an Excel (.xlsx, .xls) or CSV (.csv) spreadsheet into the workspace above.',
      'Pick sheets to export, toggle Fit to one page wide, gridlines, repeating headers, and Page Size or Orientation.',
      'Click Process Files to export locally on your device without uploading workbook data.',
      'Check the rendered PDF preview, engine notice or Fidelity Report, and save your PDF.',
    ],
    tips: [
      'Turn on Fit sheet to one page wide and Landscape orientation for wide financial or attendance tables.',
      'On Windows or Linux desktop, installed Microsoft Office or LibreOffice preserves print areas, charts, and conditional formatting automatically.',
      'In the browser or fallback mode, DropPDF converts sheets offline using SheetJS styling and bundled Noto/Liberation fonts.',
    ],
    limitsNote: 'Best up to 20 MB per workbook in the browser; use Fit sheet to one page wide to prevent awkward column breaks.',
    faq: [
      {
        q: 'Which Excel and spreadsheet formats work?',
        a: 'DropPDF accepts .xlsx, .xls, and .csv spreadsheets directly on your device without uploading financial or personal tables.',
      },
      {
        q: 'Can desktop Excel or LibreOffice be used locally?',
        a: 'Yes. On the non-Store Windows and Linux desktop app, DropPDF exports in the background with local Microsoft Office or LibreOffice while keeping macros and external links off.',
      },
      {
        q: 'What if I am using the web app or have no Office installed?',
        a: 'The built-in local engine handles conversion directly in memory, and shows a note recommending the desktop app with Microsoft Office or LibreOffice for best layout fidelity.',
      },
    ],
  },
  officeToPdf: {
    subtitle: 'Turn Word (.docx), Excel (.xlsx/.xls/.csv), and text (.txt/.md) files into PDFs locally.',
    howTo: [
      'Drop a Word, Excel, CSV, TXT, or Markdown file into the area above.',
      'Choose Selectable Text mode or Exact Look (Image) mode, plus page size (A4 or US Letter).',
      'For Excel files, pick sheets and toggle Fit to one page wide, gridlines, or repeating headers.',
      'Run the conversion and review the Fidelity Report before downloading your PDF.',
    ],
    tips: [
      'Pages with Gujarati or Hindi shaping or complex CSS effects auto-switch to Exact Look to preserve appearance.',
      'All rendering uses bundled offline Noto and Liberation fonts—zero external font CDNs.',
      'Enable the optional searchable OCR layer on Exact Look pages if you still want selectable text.',
    ],
    limitsNote: 'Best up to 20 MB per Office document in the browser; review the Conversion Fidelity Report for any auto-switched pages.',
    faq: [
      {
        q: 'Which Office and text formats work?',
        a: 'DropPDF supports .docx, .xlsx, .xls, .csv, .txt, and .md files directly on your device.',
      },
      {
        q: 'Will complex Excel tables fit cleanly on a page?',
        a: 'Yes. Turn on Fit sheet to one page wide and pick Landscape orientation to prevent awkward column splits.',
      },
      {
        q: 'Does it match desktop Microsoft Office pixel-for-pixel?',
        a: 'Not always for complex Word themes or floating shapes inside a browser; use Exact Look mode and check the Fidelity Report.',
      },
    ],
  },
  pdfToImages: {
    subtitle: 'Render every PDF page into crisp PNG or JPG images with optional ZIP download.',
    howTo: [
      'Drop a single PDF file into the workspace above.',
      'Select PNG (sharp text and line art) or JPG (smaller photos), plus 72, 150, or 300 DPI.',
      'Turn on ZIP bundling if you are exporting a multi-page document.',
      'Click Process Files and save your page images.',
    ],
    tips: [
      '150 DPI is crisp enough for screens, emails, and most web upload forms while staying light on memory.',
      'Use 300 DPI only when printing or archiving fine detail—especially on shorter PDFs.',
      'Choose PNG for sharp black-and-white text, certificates, and diagrams.',
    ],
    limitsNote: 'DPI above 200 uses significantly more browser memory per page; comfortable up to 20 MB or 30 pages.',
    faq: [
      {
        q: 'Should I choose PNG or JPG for a text-heavy page?',
        a: 'PNG keeps text edges crisp without compression artifacts. JPG is better for photo pages when you need smaller files.',
      },
      {
        q: 'Why does 300 DPI take longer on large PDFs?',
        a: 'Doubling DPI quadruples the number of pixels rendered per page inside browser memory.',
      },
      {
        q: 'Can I download all pages in a single file?',
        a: 'Yes. Keep ZIP export enabled to save every rendered page inside one archive.',
      },
    ],
  },
  extractText: {
    subtitle: 'Pull embedded selectable text out of PDF pages into a clean plain-text (.txt) file.',
    howTo: [
      'Drop one or more digital PDF files into the tool above.',
      'Optionally toggle page separator headers (--- Page N ---).',
      'Click Process Files to extract all embedded text locally.',
      'Preview the output or download the .txt file.',
    ],
    tips: [
      'Best for digital PDFs where you can highlight text with your mouse.',
      'If the extracted text is empty, your PDF is likely a scan—open the OCR tool instead.',
      'Page separators make it easy to cite or search page numbers in any text editor.',
    ],
    limitsNote: 'Reads embedded PDF text streams locally; comfortable up to 20 MB or 50 pages in standard browsers.',
    faq: [
      {
        q: 'Why is the extracted .txt file empty on my scanned PDF?',
        a: 'Scanned PDFs store pictures of pages rather than real characters. Use the OCR (Searchable PDF) tool to recognize text from images.',
      },
      {
        q: 'Does this keep fonts, colors, or bold styling?',
        a: 'No. Extract Text outputs clean plain UTF-8 text (.txt). For formatted output, try PDF to Word.',
      },
      {
        q: 'Can I extract text from several PDFs at once?',
        a: 'Yes. Multi-file selection is enabled so you can pull text from multiple documents in one run.',
      },
    ],
  },
  ocr: {
    subtitle: 'Recognize printed text in English, Hindi, and Gujarati scans offline into searchable PDF or TXT.',
    howTo: [
      'Drop a scanned PDF or a JPG, PNG, or WebP photo into the area above.',
      'Select your language pack: English, Hindi, Gujarati, English+Hindi, or English+Gujarati.',
      'Choose whether to export a searchable PDF, a plain .txt file, or both.',
      'Click Process Files and wait locally while recognition finishes (~1–3 seconds per page).',
    ],
    tips: [
      'Bundled English, Hindi, and Gujarati language packs run directly on your CPU with no uploads.',
      'Straight, well-lit, high-contrast scans give the highest recognition accuracy.',
      'Split very long scanned PDFs (>20 pages) first if your phone or browser runs low on memory.',
    ],
    limitsNote: 'Local OCR typically takes ~1–3 seconds per page (longer with two languages selected); comfortable up to 10 MB or 20 pages.',
    faq: [
      {
        q: 'Which languages does DropPDF OCR support?',
        a: 'DropPDF includes local OCR language packs for English, Hindi, and Gujarati, including combined English+Hindi and English+Gujarati modes.',
      },
      {
        q: 'Does OCR work on phone photos as well as PDFs?',
        a: 'Yes. You can drop scanned PDFs as well as PNG, JPG, and WebP images directly into the OCR tool.',
      },
      {
        q: 'Is my scanned document uploaded to a cloud OCR service?',
        a: 'No. Text recognition runs locally in WebAssembly on your device so private IDs, bills, and letters stay private.',
      },
    ],
  },
  pdfToWord: {
    subtitle: 'Convert PDFs into editable Word (.docx) files with layout-aware modes and a fidelity report.',
    howTo: [
      'Drop a PDF file into the workspace above.',
      'Pick a conversion mode: Auto, Editable Layout, Hybrid (Keep Design), Exact Layout, or Plain Text.',
      'Optionally add per-page overrides (for example 1:hybrid, 2:editable) or enable the visual similarity check.',
      'Run the converter, review the Conversion Fidelity Report, and download your .docx file.',
    ],
    tips: [
      'Use Hybrid mode for invoices, flyers, and certificates with colored boxes, logos, borders, or watermarks.',
      'Use Editable mode for reports and articles when you want flowing paragraphs, headings, and Word tables.',
      'Auto mode detects scanned pages and triggers local OCR while optionally keeping the scan image behind text.',
    ],
    limitsNote: 'Hybrid and Exact modes render a 150 DPI background layer per page; comfortable up to 20 MB or 50 pages.',
    faq: [
      {
        q: 'Will the Word document look identical to the PDF?',
        a: 'Browser-based PDF to Word cannot be pixel-perfect for every PDF. Check the Fidelity Report—if similarity is low, switch to Hybrid or Exact mode.',
      },
      {
        q: 'Can it handle scanned PDFs?',
        a: 'Yes. Auto mode runs local OCR on scanned pages so the resulting Word file contains selectable text.',
      },
      {
        q: 'What does Hybrid mode do differently?',
        a: 'Hybrid places a text-free visual background (preserving borders, colors, and logos) behind editable Word text.',
      },
    ],
  },
  pdfToExcel: {
    subtitle: 'Detect row and column alignments in PDF tables and export them to Excel (.xlsx).',
    howTo: [
      'Drop a digital PDF containing tables into the area above.',
      'Choose whether to place each PDF page on its own worksheet inside the workbook.',
      'Click Process Files to detect rows and columns locally from text coordinates.',
      'Download the .xlsx workbook and inspect your numbers in Excel or LibreOffice.',
    ],
    tips: [
      'Works best on crisp digital PDFs such as bank statements, schedules, and invoices.',
      'For scanned paper tables, run the OCR tool first so the text has selectable coordinates.',
      'Always double-check merged cells, negative signs, and totals after importing financial tables.',
    ],
    limitsNote: 'Extracts tabular positions directly in browser memory; best up to 20 MB or 50 pages.',
    faq: [
      {
        q: 'Can it convert multi-page bank statements?',
        a: 'Yes. You can export all pages into one combined sheet or split each PDF page onto its own Excel tab.',
      },
      {
        q: 'Does it work on scanned images of tables?',
        a: 'Not directly. Convert the scan to a searchable PDF with the OCR tool first, then run PDF to Excel.',
      },
      {
        q: 'Is my financial data sent anywhere?',
        a: 'Never. All table detection and .xlsx generation happens locally on your own device.',
      },
    ],
  },
  protect: {
    subtitle: 'Encrypt a PDF with an AES-256 opening password and optional print or copy permissions.',
    howTo: [
      'Drop the PDF you want to secure into the workspace above.',
      'Enter an opening password (and an optional owner password for permission settings).',
      'Toggle whether viewers may print, copy text, or modify the document.',
      'Click Process Files to encrypt locally with bundled qpdf WebAssembly and download.',
    ],
    tips: [
      'Store a copy of your password safely outside the file—forgotten passwords cannot be recovered.',
      'Passwords are never logged, saved to settings, or transmitted anywhere.',
      'Encrypt payroll slips, ID scans, and tax returns before emailing or archiving on USB drives.',
    ],
    limitsNote: 'Runs locally via qpdf WebAssembly; comfortable up to 100 MB (hard cap 400 MB on desktop browsers).',
    faq: [
      {
        q: 'What encryption strength is used?',
        a: 'DropPDF applies AES-256 PDF encryption locally using bundled qpdf WebAssembly.',
      },
      {
        q: 'Can you recover my PDF if I forget the password?',
        a: 'No. Because there is no server and no password storage, lost passwords cannot be recovered.',
      },
      {
        q: 'Does locking a PDF stop screenshots?',
        a: 'No PDF permission flag can stop someone from photographing or screenshotting a screen they can already view.',
      },
    ],
  },
  unlock: {
    subtitle: 'Remove an open password you already know and save a decrypted copy locally.',
    howTo: [
      'Drop your password-protected PDF into the area above.',
      'Enter the valid password required to open the file.',
      'Click Process Files to decrypt the PDF locally via qpdf WebAssembly.',
      'Download the unlocked copy for merging, printing, or archiving.',
    ],
    tips: [
      'Useful for bank statements or bills that ask for the same password every time you open them.',
      'Your password is used only in local memory for this single operation and is never saved.',
      'Keep your original locked copy as a backup if the document contains sensitive information.',
    ],
    limitsNote: 'Runs locally via qpdf WebAssembly; comfortable up to 100 MB (hard cap 400 MB on desktop browsers).',
    faq: [
      {
        q: 'Can DropPDF unlock a PDF if I forgot the password?',
        a: 'No. You must supply the valid password—DropPDF does not crack or bypass unknown PDF passwords.',
      },
      {
        q: 'Does unlocking change page quality or fonts?',
        a: 'No. Decryption is lossless and keeps all original text, vector artwork, and images intact.',
      },
      {
        q: 'Is my password ever sent to a server?',
        a: 'Never. Both your PDF and password stay completely inside your browser.',
      },
    ],
  },
  watermark: {
    subtitle: 'Stamp custom text or logo watermarks across every page with opacity and angle controls.',
    howTo: [
      'Drop one or more PDFs into the workspace above.',
      'Choose a text watermark (such as CONFIDENTIAL or COPY) or upload a PNG/JPG logo.',
      'Adjust opacity, color, rotation angle, and placement (center, corner, or tiled grid).',
      'Click Process Files and download your watermarked PDF.',
    ],
    tips: [
      'Keep opacity around 20–30% so underlying text stays crisp and easy to read.',
      'Stamping purpose-specific COPY text over ID scans helps protect documents submitted for verification.',
      'Use batch mode to apply the same logo watermark to several proposals at once.',
    ],
    limitsNote: 'Direct pdf-lib overlay; comfortable up to 50 MB per PDF on desktop browsers.',
    faq: [
      {
        q: 'Can I use an image logo instead of text?',
        a: 'Yes. Upload a PNG or JPG logo image and place it at any opacity across all pages.',
      },
      {
        q: 'Can I tile a watermark across the entire page?',
        a: 'Yes. Select the tiled grid placement option for repeated diagonal stamps.',
      },
      {
        q: 'Will the watermark alter my original file?',
        a: 'No. A new watermarked PDF copy is created while your original stays untouched.',
      },
    ],
  },
  pageNumbers: {
    subtitle: 'Insert clean, customizable page numbers in top or bottom headers and footers.',
    howTo: [
      'Drop one or more PDFs into the workspace above.',
      'Pick a placement position (top or bottom; left, center, or right).',
      'Select a numbering format (such as 1, Page 1 of N, or - 1 -) and your starting number.',
      'Click Process Files and download the numbered PDF.',
    ],
    tips: [
      'Use a custom Start At number when numbering appendices or separate chapters of a larger report.',
      'Clean numbering works smoothly on mixed A4 and US Letter page sizes.',
      'Bottom-right or bottom-center "Page X of Y" is easiest to reference during printed reviews.',
    ],
    limitsNote: 'Lightweight vector text stamp; comfortable up to 50 MB per PDF in desktop browsers.',
    faq: [
      {
        q: 'Can I start numbering at page 5 instead of 1?',
        a: 'Yes. Set the Start At value to any starting number before processing.',
      },
      {
        q: 'Will page numbers cover existing footer text?',
        a: 'Choose a top or side corner position if your document already has dense footer content.',
      },
      {
        q: 'Does it work on multiple PDFs at once?',
        a: 'Yes. Drop multiple PDFs to apply consistent numbering across them.',
      },
    ],
  },
  editMetadata: {
    subtitle: 'View, update, or clear PDF Title, Author, Subject, and Keyword properties.',
    howTo: [
      'Drop a PDF file into the workspace above to read its current metadata fields.',
      'Edit Title, Author, Subject, or comma-separated Keywords—or clear them for privacy.',
      'Click Process Files to save the updated metadata into a new PDF copy.',
      'Download the updated file.',
    ],
    tips: [
      'Clean up generic names like "Document1.docx" before publishing manuals or resumes.',
      'Clearing the Author field removes personal names embedded by word processors.',
      'Existing page content, annotations, and visual quality remain completely unchanged.',
    ],
    limitsNote: 'Fast metadata rewrite; comfortable up to 50 MB on standard desktop browsers.',
    faq: [
      {
        q: 'Does clearing metadata change how pages look?',
        a: 'No. Only hidden PDF document info fields are modified.',
      },
      {
        q: 'Can I see what metadata is currently stored?',
        a: 'Yes. Current Title, Author, Subject, and Keywords load automatically as soon as you add a PDF.',
      },
      {
        q: 'Does this remove camera GPS data from photos?',
        a: 'For image EXIF/GPS tags, use the Image Utilities tool instead.',
      },
    ],
  },
  flatten: {
    subtitle: 'Bake interactive form fields and annotations permanently into static PDF pages.',
    howTo: [
      'Drop one or more filled PDF forms into the workspace above.',
      'Keep interactive AcroForm flattening enabled.',
      'Click Process Files to merge field values into static page content.',
      'Download the flattened PDF and check that every answer renders cleanly.',
    ],
    tips: [
      'Always keep an editable copy before flattening in case you spot a typo later.',
      'Flattening prevents mobile PDF viewers and printers from hiding typed form entries.',
      'Useful right before archiving completed applications or consent forms.',
    ],
    limitsNote: 'Direct pdf-lib flattening; comfortable up to 50 MB per PDF in desktop browsers.',
    faq: [
      {
        q: 'Can I still edit form fields after flattening?',
        a: 'No. Flattening intentionally converts fillable fields into static page graphics.',
      },
      {
        q: 'Why do flattened forms print more reliably?',
        a: 'Some viewers fail to print dynamic form layers; flattened values are part of the page itself.',
      },
      {
        q: 'Does flattening work on multiple forms at once?',
        a: 'Yes. Add several PDFs to flatten them all in a single batch.',
      },
    ],
  },
  annotate: {
    subtitle: 'Draw or upload a signature, add sized text stamps, and highlight any PDF page.',
    howTo: [
      'Drop a single PDF file into the area above to open the live page editor.',
      'Draw a signature, upload a signature/logo image, add text, or place highlights directly on the page.',
      'Adjust text size (6–120 px matched to PDF points), font (Helvetica, Times, or Courier), bold, color, zoom, or arrow-key nudging.',
      'Save to download a new signed and annotated PDF copy.',
    ],
    tips: [
      'Signatures added here are visual images—not cryptographic DSC/eSign digital certificates.',
      'Uploaded images default to fitting neatly inside 25% page width × 15% page height centered on the page.',
      'Text size matches what you see on the preview using the exact preview scale when saved to PDF points.',
    ],
    limitsNote: 'Same shared AnnotateEditor on web and desktop; comfortable up to 50 MB per PDF.',
    faq: [
      {
        q: 'Is this a legally certified cryptographic digital signature?',
        a: 'No. It places a visual handwritten signature or image onto the page—it is not a DSC or certified cryptographic eSign.',
      },
      {
        q: 'Will my text stay the exact same size after saving?',
        a: 'Yes. Preview px sizes convert accurately into PDF points using the active preview scale so saved text matches the preview.',
      },
      {
        q: 'Can I double-click text to edit it after placing it?',
        a: 'Yes. Double-click any placed text item to edit it inline, or nudge selected items with arrow keys.',
      },
    ],
  },
  imageUtilities: {
    subtitle: 'Resize, compress, convert PNG/JPG/WebP, and strip hidden EXIF/GPS tags locally.',
    howTo: [
      'Drop one or more PNG, JPG, WebP, or HEIC images into the tool above.',
      'Choose Resize (pixel dimensions), Compress (quality/target size), or Convert (PNG, JPG, WebP).',
      'Keep the EXIF strip checkbox enabled to remove camera GPS coordinates and device metadata.',
      'Click Process Files and download your cleaned images.',
    ],
    tips: [
      'Stripping EXIF/GPS data before posting photos online removes hidden home or office coordinates.',
      'Converting large PNG screenshots to WebP often cuts file size dramatically with crisp edges.',
      'HEIC decoding depends on browser support—Safari supports HEIC natively, while other browsers may require JPG or PNG.',
    ],
    limitsNote: 'Checked per image by pixel resolution (warn above 30 MP, strong warning above 60 MP).',
    faq: [
      {
        q: 'Does it really remove GPS location tags from photos?',
        a: 'Yes. Re-encoding images cleanly with EXIF stripping enabled drops GPS coordinates, camera model tags, and capture metadata.',
      },
      {
        q: 'Can I resize photos to exact width and height for a form?',
        a: 'Yes. Enter exact pixel dimensions and toggle aspect-ratio lock if you need fixed width and height.',
      },
      {
        q: 'Do HEIC photos from iPhones work everywhere?',
        a: 'HEIC decoding depends on your browser. Safari supports HEIC directly; other browsers may need JPG or PNG input.',
      },
    ],
  },
  removeBackground: {
    subtitle: 'Erase image backgrounds on your device with quality presets, mask sliders, and touch-up brushes.',
    howTo: [
      'Drop a JPG, PNG, or WebP photo into the tool above.',
      'Pick a quality preset (Fast bundled offline, or optional Balanced/High model packs) and click Remove Background.',
      'Refine edges with Threshold, Feather, Edge shift, Fill holes, Remove specks, and Defringe sliders—or paint manually with Restore/Erase brushes.',
      'Export as transparent PNG/WebP, white/solid color, or blurred-original JPG at full original resolution.',
    ],
    tips: [
      'Preserve original resolution is ON by default so the mask upscales onto full-res pixels while honoring EXIF orientation.',
      'Use the Before / After slider, zoom/pan, and Undo/Redo while cleaning up fine hair or glasses.',
      'The Fast model (isnet_quint8) is bundled offline; optional Balanced and High packs download only if you choose them.',
    ],
    limitsNote: 'Runs in a Web Worker with friendly out-of-memory handling; warns above 10 MP and strongly above 25 MP.',
    faq: [
      {
        q: 'Does removing a background shrink my photo resolution?',
        a: 'No. With Preserve original resolution enabled (the default), the mask is applied onto your original full-resolution pixels.',
      },
      {
        q: 'Can I fix spots the automatic cutout missed?',
        a: 'Yes. Use the Restore and Erase brushes with adjustable size and hardness, plus zoom, pan, Undo, and Redo.',
      },
      {
        q: 'Does the background removal model work offline?',
        a: 'Yes. The Fast segmentation pack is bundled locally so cutouts run without uploading your photo anywhere.',
      },
    ],
  },
};

const localizedBody = (
  howTo: string[],
  tips: string[],
  limitsNote: string,
  faq: ToolFaqItem[],
): ToolPageLocalizedBody => ({ howTo, tips, limitsNote, faq });

const PROCESS_LABEL: Record<Exclude<UiLanguage, 'en'>, string> = {
  hi: '“फ़ाइलें प्रोसेस करें”',
  zh: '“处理文件”',
  es: '«Procesar archivos»',
  fr: '« Traiter les fichiers »',
  ar: '«معالجة الملفات»',
};
const PROCESS_ACTION_LABEL: Record<Exclude<UiLanguage, 'en'>, string> = {
  hi: '“प्रोसेस करें”',
  zh: '“处理”',
  es: '«Procesar»',
  fr: '« Traiter »',
  ar: '«معالجة»',
};
const SAVE_ACTION_LABEL: Record<Exclude<UiLanguage, 'en'>, string> = {
  hi: '“सेव करें”',
  zh: '“保存”',
  es: '«Guardar»',
  fr: '« Enregistrer »',
  ar: '«حفظ»',
};

const TOOL_PAGE_BODY_TRANSLATIONS: Record<
  Exclude<UiLanguage, 'en'>,
  Record<ToolId, ToolPageLocalizedBody>
> = {
  hi: {
    merge: localizedBody(
      ['ऊपर दो या अधिक PDF जोड़ें या डिवाइस से चुनें।', 'ऊपर/नीचे नियंत्रण से PDF का इच्छित क्रम तय करें।', `${PROCESS_LABEL.hi} चुनकर दस्तावेज़ों को डिवाइस की मेमोरी में जोड़ें।`, 'मर्ज किए गए परिणाम का पूर्वावलोकन करें या नई PDF डाउनलोड करें।'],
      ['कवर लेटर, पहचान प्रमाण और फ़ॉर्म को भेजने से पहले एक PDF में जोड़ें।', 'ब्राउज़र में कुल फ़ाइलें 50 MB से बड़ी हों तो दो छोटे समूहों में मर्ज करें।', 'मूल PDF अपरिवर्तित रहते हैं; हमेशा नई आउटपुट फ़ाइल बनती है।'],
      'सीमा सभी चुनी गई PDF के संयुक्त आकार पर लागू होती है और फ़ोन या कम मेमोरी वाले डिवाइस पर स्वतः घटती है।',
      [{ q: 'क्या मर्ज करने से टेक्स्ट या चित्र की गुणवत्ता घटती है?', a: 'नहीं। मूल वेक्टर टेक्स्ट, फ़ॉन्ट और चित्रों सहित पेज सीधे कॉपी किए जाते हैं।' }, { q: 'क्या अलग-अलग पेज आकार वाली PDF जोड़ी जा सकती हैं?', a: 'हाँ। A4, US Letter, पोर्ट्रेट और लैंडस्केप पेज अपने मूल आयाम बनाए रखते हैं।' }, { q: 'क्या मर्ज करते समय PDF सर्वर पर अपलोड होती हैं?', a: 'नहीं। मर्जिंग ब्राउज़र में होती है और Wi-Fi बंद होने पर भी जारी रह सकती है।' }],
    ),
    split: localizedBody(
      ['ऊपर के वर्कस्पेस में एक PDF जोड़ें।', 'Ranges (जैसे 1-3, 5), Select (थंबनेल चुनें) या Every Page मोड चुनें।', 'एक साथ कई पेज अलग करने पर ZIP bundle विकल्प चालू करें।', `${PROCESS_LABEL.hi} चुनें और निकाली गई PDF या ZIP डाउनलोड करें।`],
      ['Compress, OCR या PDF to Word में फ़ाइल बड़ी बताई जाए तो पहले Split करें।', '1-2, 4, 8-10 जैसी रेंज से अलग-अलग अध्याय एक बार में निकालें।', 'पेज बिना दोबारा एन्कोड किए कॉपी होते हैं, इसलिए तेज़ी से और स्पष्ट रहते हैं।'],
      'सामान्य डेस्कटॉप ब्राउज़र में 50 MB तक आराम से काम करता है; अधिक RAM वाले कंप्यूटर पर सीमा बढ़ सकती है।',
      [{ q: 'क्या लंबे अनुबंध से केवल एक पेज निकाल सकते हैं?', a: 'हाँ। Ranges में पेज नंबर लिखें या Select मोड में उसका थंबनेल चुनें।' }, { q: 'क्या मूल PDF बदलेगी?', a: 'नहीं। स्रोत फ़ाइल डिवाइस पर जस की तस रहती है; चुने पेज नई फ़ाइलों में सेव होते हैं।' }, { q: 'क्या अलग किए सभी पेज एक साथ डाउनलोड कर सकते हैं?', a: 'हाँ। कई PDF बनाते समय उन्हें एक ZIP डाउनलोड में शामिल करें।' }],
    ),
    rotate: localizedBody(
      ['ऊपर टूल में एक या अधिक PDF जोड़ें।', 'सभी पेजों के लिए कोण चुनें या केवल विशिष्ट पेज घुमाने के लिए उनके थंबनेल चुनें।', `${PROCESS_LABEL.hi} चुनकर पेज के ओरिएंटेशन मेटाडेटा अपडेट करें।`, 'नई दिशा वाली PDF कॉपी डाउनलोड करें।'],
      ['पोर्ट्रेट रिपोर्ट के बीच एक लैंडस्केप तालिका को सिर्फ उसके थंबनेल से ठीक करें।', 'रोटेशन टेक्स्ट या चित्रों को फिर से कंप्रेस किए बिना पेज मेटाडेटा बदलता है।', 'स्कैनर फ़ोल्डर साफ़ करते समय कई PDF एक साथ घुमाएं।'],
      'यह हल्का वेक्टर-मेटाडेटा बदलाव है; डेस्कटॉप ब्राउज़र में प्रति PDF 50 MB तक उपयुक्त है।',
      [{ q: 'क्या घुमाने से स्कैन किया टेक्स्ट धुंधला होता है?', a: 'नहीं। गुणवत्ता घटाए या पेज फिर से रेंडर किए बिना PDF रोटेशन फ़्लैग बदला जाता है।' }, { q: 'क्या केवल पेज 3 घुमा सकते हैं?', a: 'हाँ। सिर्फ उसी पेज को अलग से घुमाने के लिए उसका थंबनेल चुनें।' }, { q: 'क्या दूसरे PDF दर्शकों में भी रोटेशन रहेगा?', a: 'हाँ। मानक रोटेशन मेटाडेटा नई फ़ाइल में सेव होता है और दर्शक तथा प्रिंटर इसे मानते हैं।' }],
    ),
    reorder: localizedBody(
      ['थंबनेल बनाने के लिए ऊपर वर्कस्पेस में PDF जोड़ें।', 'थंबनेल खींचकर नए क्रम में रखें या टच डिवाइस पर तीर बटन इस्तेमाल करें।', 'पहले से आख़िरी पेज तक पूर्वावलोकन का क्रम जाँचें।', `${PROCESS_LABEL.hi} चुनें और पुनर्व्यवस्थित PDF डाउनलोड करें।`],
      ['दस्तावेज़ फ़ीडर से उल्टे क्रम में आए स्कैन ठीक करने के लिए उपयोगी।', 'क्रम बदलने पर मूल फ़ॉन्ट, लिंक और वेक्टर ग्राफ़िक्स सुरक्षित रहते हैं।', 'मूल PDF नहीं बदलती, इसलिए ज़रूरत पड़ने पर फिर से शुरू कर सकते हैं।'],
      'मेमोरी कम रखने के लिए थंबनेल धीरे-धीरे लोड होते हैं; डेस्कटॉप ब्राउज़र में 50 MB तक उपयुक्त है।',
      [{ q: 'क्या फ़ोन और टचस्क्रीन पर पेज क्रम बदल सकते हैं?', a: 'हाँ। खींचने के अलावा तीर बटन से कोई भी पेज आसानी से आगे या पीछे करें।' }, { q: 'क्या पेज की गुणवत्ता और टिप्पणियाँ बनी रहती हैं?', a: 'हाँ। दस्तावेज़ को फिर से कंप्रेस किए बिना पेज नए क्रम में कॉपी होते हैं।' }, { q: 'क्या इसी दौरान पेज मिटा भी सकते हैं?', a: 'पहले या बाद में Delete Pages खोलें; कार्यरत फ़ाइल अपने आप साथ उपलब्ध रहती है।' }],
    ),
    deletePages: localizedBody(
      ['जिस PDF को छोटा करना है उसे ऊपर वर्कस्पेस में डालें।', 'हटाने वाले हर पेज का थंबनेल चुनकर उसे मिटाने के लिए चिह्नित करें।', 'जाँचें कि रखने के लिए कम-से-कम एक पेज बचा है।', `${PROCESS_LABEL.hi} चुनें और संपादित PDF डाउनलोड करें।`],
      ['डुप्लेक्स ऑफिस स्कैनर से बने खाली पिछले पेज जल्दी हटाएं।', 'बाहरी लोगों से सारांश साझा करने से पहले गोपनीय परिशिष्ट हटाएं।', 'मूल फ़ाइल कभी ओवरराइट नहीं होती; साझा करने से पहले आउटपुट देखें।'],
      'पेज कॉपी करने का तेज़ ऑपरेशन; सामान्य डेस्कटॉप ब्राउज़र में 50 MB तक उपयुक्त है।',
      [{ q: 'सेव करने से पहले पेज चुनना रद्द कर सकते हैं?', a: 'हाँ। टूल चलाने से पहले चिह्नित थंबनेल फिर चुनें ताकि पेज रखा जाए।' }, { q: 'क्या PDF के सभी पेज मिटा सकते हैं?', a: 'नहीं। वैध PDF आउटपुट के लिए कम-से-कम एक पेज रखना ज़रूरी है।' }, { q: 'क्या पेज हटाने से फ़ाइल छोटी होती है?', a: 'अक्सर हाँ, विशेषकर बड़े चित्रों या स्कैन वाले पेज हटाने पर।' }],
    ),
    compress: localizedBody(
      ['ऊपर एक या अधिक PDF जोड़ें।', 'Low (सबसे स्पष्ट), Medium (संतुलित) या High (सबसे छोटी फ़ाइल) चुनें।', `${PROCESS_LABEL.hi} चुनें ताकि भारी पेज चित्र स्थानीय रूप से दोबारा एन्कोड हों।`, 'पहले और बाद का आकार देखें और छोटी कॉपी डाउनलोड करें।'],
      ['कंप्रेस की गई फ़ाइल बड़ी हो तो DropPDF अपने-आप मूल कॉपी रखता है।', 'स्कैन प्रमाणपत्र या ईमेल के लिए Medium आज़माएं; पोर्टल की सख्त सीमा पर High चुनें।', '25 MB या 50 पेज से बड़ी PDF को बेहतर मेमोरी उपयोग के लिए पहले बाँटें।'],
      'चित्रों को दोबारा एन्कोड करने हेतु हर पेज ब्राउज़र मेमोरी में रेंडर होता है; प्रति रन 25 MB या 50 पेज तक बेहतर है।',
      [{ q: 'क्या Compress से PDF बड़ी हो सकती है?', a: 'नहीं। DropPDF आकार की तुलना करता है और मूल छोटी हो तो उसे अपने-आप रखता है।' }, { q: 'केवल टेक्स्ट वाली छोटी PDF कम क्यों नहीं होती?', a: 'डिजिटल वेक्टर टेक्स्ट पहले से छोटा होता है; स्कैन या फ़ोटो वाले दस्तावेज़ों में अधिक कमी आती है।' }, { q: 'क्या High कंप्रेशन से पढ़ना कठिन हो सकता है?', a: 'High में चित्र गुणवत्ता अधिक घटती है। आधिकारिक फ़ॉर्म भेजने से पहले पूर्वावलोकन में छोटा टेक्स्ट ज़ूम करके देखें।' }],
    ),
    imagesToPdf: localizedBody(
      ['ऊपर JPG, PNG या WebP की एक या अधिक इमेज डालें।', 'पेज आकार (A4, US Letter या Fit to Image), दिशा और मार्जिन चुनें।', 'इमेज को PDF पेजों में दिखने वाले इच्छित क्रम में रखें।', `${PROCESS_LABEL.hi} चुनें और तैयार PDF डाउनलोड करें।`],
      ['सफेद किनारों के बिना स्क्रीनशॉट का सटीक आकार रखने के लिए Fit to Image चुनें।', 'Auto orientation हर पोर्ट्रेट या लैंडस्केप फ़ोटो को पेज पर सही बैठाता है।', 'एक साथ कई फ़ोटो जोड़ने से पहले 25 MP से बड़ी फ़ोटो को Image Utilities में छोटा करें।'],
      'संयुक्त फ़ाइल आकार और इमेज संख्या (100 MB या 50 इमेज पर चेतावनी) जाँची जाती है; हर फ़ोटो पर 25 MP जाँच भी होती है।',
      [{ q: 'कौन-से इमेज फ़ॉर्मेट स्वीकार किए जाते हैं?', a: 'JPG/JPEG, PNG और WebP स्वीकार हैं; एक PDF में मिश्रित फ़ॉर्मेट भी जोड़ सकते हैं।' }, { q: 'क्या फ़ोटो मेरे तय किए क्रम में रहेंगी?', a: 'हाँ। प्रोसेसिंग से पहले दिखाए क्रम में हर इमेज एक PDF पेज बनेगी।' }, { q: 'PDF बनाने के लिए क्या फ़ोटो कहीं अपलोड होती हैं?', a: 'नहीं। हर इमेज सीधे आपके ब्राउज़र में PDF में जोड़ी जाती है।' }],
    ),
    powerpointToPdf: localizedBody(
      ['ऊपर वर्कस्पेस में PowerPoint (.pptx या .ppt) प्रस्तुति जोड़ें।', 'पेज आकार (A4 या US Letter), रेंडर DPI (150/200) और आउटपुट मोड चुनें।', `बिना स्लाइड अपलोड किए डिवाइस पर बदलने के लिए ${PROCESS_LABEL.hi} चुनें।`, 'तैयार PDF स्लाइड देखें, प्रयुक्त इंजन या फ़िडेलिटी रिपोर्ट जांचें और डाउनलोड करें।'],
      ['Windows या Linux डेस्कटॉप पर इंस्टॉल होने पर Microsoft Office या LibreOffice स्वतः उच्च-निष्ठा लेआउट देता है।', 'ब्राउज़र या फ़ॉलबैक मोड में अंतर्निर्मित इंजन बंडल Noto और Liberation फ़ॉन्ट से .pptx बदलता है।', 'रूपांतरण के दौरान मैक्रो व बाहरी लिंक बंद रहते हैं और मूल फ़ाइल कभी नहीं बदलती।'],
      'ब्राउज़र में प्रति प्रेज़ेंटेशन 20 MB तक बेहतर है; Microsoft Office या LibreOffice वाले डेस्कटॉप ऐप पर भारी डेक भी आसानी से चलते हैं।',
      [{ q: 'कौन-से PowerPoint फ़ॉर्मेट काम करते हैं?', a: 'वेब और डेस्कटॉप दोनों में .pptx चलता है; पुरानी .ppt फ़ाइलों के लिए डेस्कटॉप पर स्थानीय Microsoft Office या LibreOffice आवश्यक है।' }, { q: 'क्या यह इंस्टॉल किए Microsoft Office या LibreOffice को उपयोग करता है?', a: 'हाँ, Windows और Linux डेस्कटॉप ऐप मैक्रो बंद रखकर बैकग्राउंड में स्थानीय Microsoft Office या LibreOffice से PDF बनाता है।' }, { q: 'यदि दोनों में से कोई इंस्टॉल न हो तो क्या होगा?', a: 'DropPDF स्वतः अंतर्निर्मित बेसिक इंजन से कन्वर्ट करता है और बेहतर लेआउट के लिए Microsoft Office या LibreOffice इंस्टॉल करने का सुझाव दिखाता है।' }],
    ),
    excelToPdf: localizedBody(
      ['ऊपर वर्कस्पेस में Excel (.xlsx, .xls) या CSV (.csv) फ़ाइल जोड़ें।', 'शीट चुनें और एक पेज चौड़ाई में फ़िट, ग्रिडलाइन, दोहराए हेडर तथा दिशा चुनें।', `डेटा अपलोड किए बिना स्थानीय रूप से निर्यात करने के लिए ${PROCESS_LABEL.hi} चुनें।`, 'रेंडर की गई PDF जांचें, इंजन सूचना या फ़िडेलिटी रिपोर्ट देखें और PDF सेव करें।'],
      ['चौड़ी वित्तीय या उपस्थिति तालिकाओं के लिए Fit to one page wide और Landscape चुनें।', 'Windows और Linux डेस्कटॉप पर स्थानीय Microsoft Office या LibreOffice प्रिंट क्षेत्र व चार्ट सुरक्षित रखते हैं।', 'ब्राउज़र या बेसिक मोड में SheetJS और बंडल Noto/Liberation फ़ॉन्ट से ऑफ़लाइन निर्यात होता है।'],
      'ब्राउज़र में प्रति कार्यपुस्तिका 20 MB तक बेहतर है; कॉलम कटने से रोकने हेतु Fit to one page wide आज़माएं।',
      [{ q: 'कौन-से Excel और स्प्रेडशीट फ़ॉर्मेट समर्थित हैं?', a: 'DropPDF डिवाइस पर सीधे .xlsx, .xls और .csv फ़ाइलें बिना अपलोड किए बदलता है।' }, { q: 'क्या डेस्कटॉप पर स्थानीय Excel या LibreOffice चल सकता है?', a: 'हाँ, मानक Windows और Linux डेस्कटॉप ऐप मैक्रो व बाहरी लिंक बंद रखकर स्थानीय Microsoft Office या LibreOffice उपयोग करता है।' }, { q: 'वेब ऐप या बिना Office वाले सिस्टम में क्या होता है?', a: 'अंतर्निर्मित स्थानीय इंजन सीधे मेमोरी में कन्वर्ट करता है और बेहतर लेआउट के लिए डेस्कटॉप ऐप की सलाह देता है।' }],
    ),
    officeToPdf: localizedBody(
      ['ऊपर Word, Excel, CSV, TXT या Markdown फ़ाइल जोड़ें।', 'Selectable Text या Exact Look (Image) मोड और A4 या US Letter आकार चुनें।', 'Excel में शीट चुनें और Fit to one page wide, gridlines या repeating headers सेट करें।', 'कन्वर्ज़न चलाएं और PDF डाउनलोड करने से पहले Fidelity Report देखें।'],
      ['गुजराती/हिंदी टेक्स्ट या जटिल CSS प्रभाव वाले पेज रूप सुरक्षित रखने के लिए Exact Look में बदलते हैं।', 'रेंडरिंग में बंडल किए Noto और Liberation फ़ॉन्ट इस्तेमाल होते हैं—बाहरी फ़ॉन्ट CDN नहीं।', 'Exact Look पेज पर वैकल्पिक searchable OCR परत चालू करके टेक्स्ट चयन योग्य रखें।'],
      'ब्राउज़र में प्रति Office दस्तावेज़ 20 MB तक बेहतर है; अपने-आप बदले पेजों के लिए Conversion Fidelity Report देखें।',
      [{ q: 'कौन-से Office और टेक्स्ट फ़ॉर्मेट चलते हैं?', a: 'DropPDF डिवाइस पर सीधे .docx, .xlsx, .xls, .csv, .txt और .md स्वीकार करता है।' }, { q: 'क्या बड़ी Excel तालिका पेज पर ठीक बैठेगी?', a: 'Fit sheet to one page wide चालू करें और कॉलम के अनचाहे विभाजन रोकने के लिए Landscape चुनें।' }, { q: 'क्या नतीजा Microsoft Office जैसा बिल्कुल समान होगा?', a: 'जटिल Word थीम या फ़्लोटिंग आकृतियों में हमेशा नहीं; Exact Look चुनें और Fidelity Report जाँचें।' }],
    ),
    pdfToImages: localizedBody(
      ['ऊपर वर्कस्पेस में एक PDF जोड़ें।', 'PNG (स्पष्ट टेक्स्ट/रेखाएँ) या JPG (छोटी फ़ोटो फ़ाइल) और 72, 150 या 300 DPI चुनें।', 'बहु-पृष्ठ दस्तावेज़ निर्यात करने पर ZIP bundling चालू करें।', `${PROCESS_LABEL.hi} चुनें और पेज इमेज सेव करें।`],
      ['कम मेमोरी में स्क्रीन, ईमेल और अधिकांश वेब फ़ॉर्म के लिए 150 DPI स्पष्ट है।', '300 DPI केवल प्रिंट या बारीक विवरण संग्रहित करने के लिए चुनें, खासकर छोटी PDF पर।', 'काले-सफेद टेक्स्ट, प्रमाणपत्र और आरेख के लिए PNG चुनें।'],
      '200 से अधिक DPI पर हर पेज के लिए ब्राउज़र मेमोरी काफी बढ़ती है; 20 MB या 30 पेज तक उपयुक्त है।',
      [{ q: 'टेक्स्ट वाले पेज के लिए PNG चुनें या JPG?', a: 'PNG बिना compression artifacts के टेक्स्ट किनारे स्पष्ट रखता है; छोटी फ़ोटो फ़ाइलों के लिए JPG बेहतर है।' }, { q: 'बड़ी PDF पर 300 DPI धीमा क्यों है?', a: 'DPI दोगुना होने पर ब्राउज़र मेमोरी में हर पेज के पिक्सेल चार गुना रेंडर होते हैं।' }, { q: 'क्या सभी पेज एक फ़ाइल में डाउनलोड कर सकते हैं?', a: 'हाँ। हर रेंडर किए पेज को एक archive में रखने के लिए ZIP निर्यात चालू रखें।' }],
    ),
    extractText: localizedBody(
      ['ऊपर टूल में एक या अधिक डिजिटल PDF जोड़ें।', 'ज़रूरत हो तो पेज सेपरेटर शीर्षक (--- Page N ---) चालू करें।', `${PROCESS_LABEL.hi} चुनकर एम्बेड किया टेक्स्ट स्थानीय रूप से निकालें।`, 'नतीजे का पूर्वावलोकन करें या .txt फ़ाइल डाउनलोड करें।'],
      ['यह उन डिजिटल PDF के लिए बेहतर है जिनका टेक्स्ट माउस से चुना जा सकता है।', 'निकाला टेक्स्ट खाली हो तो संभवतः PDF स्कैन है—OCR टूल इस्तेमाल करें।', 'पेज सेपरेटर किसी टेक्स्ट एडिटर में पेज नंबर ढूँढना और उद्धृत करना आसान बनाते हैं।'],
      'एम्बेड किए PDF टेक्स्ट स्ट्रीम स्थानीय रूप से पढ़ता है; सामान्य ब्राउज़र में 20 MB या 50 पेज तक उपयुक्त है।',
      [{ q: 'स्कैन PDF से बनी .txt फ़ाइल खाली क्यों है?', a: 'स्कैन PDF में अक्षरों के बजाय पेज की तस्वीरें होती हैं। छवि से टेक्स्ट पहचानने के लिए OCR (Searchable PDF) चलाएं।' }, { q: 'क्या फ़ॉन्ट, रंग या बोल्ड शैली बनी रहती है?', a: 'नहीं। Extract Text साफ़ UTF-8 सादा टेक्स्ट (.txt) देता है; फ़ॉर्मेटिंग के लिए PDF to Word आज़माएं।' }, { q: 'क्या एक साथ कई PDF से टेक्स्ट निकाल सकते हैं?', a: 'हाँ। एक रन में अनेक दस्तावेज़ों के लिए multi-file चयन चालू है।' }],
    ),
    ocr: localizedBody(
      ['स्कैन PDF या JPG, PNG, WebP फ़ोटो ऊपर जोड़ें।', 'English, Hindi, Gujarati, English+Hindi या English+Gujarati भाषा पैक चुनें।', 'Searchable PDF, सादा .txt या दोनों में से निर्यात चुनें।', `${PROCESS_LABEL.hi} चुनें और डिवाइस पर पहचान पूरी होने तक प्रतीक्षा करें (~1–3 सेकंड प्रति पेज)।`],
      ['बंडल किए English, Hindi और Gujarati पैक बिना अपलोड CPU पर चलते हैं।', 'सीधे, अच्छी रोशनी वाले और स्पष्ट कंट्रास्ट के स्कैन से पहचान बेहतर होती है।', 'फ़ोन या ब्राउज़र की मेमोरी कम हो तो 20 पेज से लंबे स्कैन पहले बाँटें।'],
      'स्थानीय OCR में आम तौर पर प्रति पेज ~1–3 सेकंड लगते हैं (दो भाषाएँ चुनने पर अधिक); 10 MB या 20 पेज तक उपयुक्त है।',
      [{ q: 'DropPDF OCR किन भाषाओं को पहचानता है?', a: 'स्थानीय पैक English, Hindi और Gujarati के लिए हैं; English+Hindi और English+Gujarati मिश्रित मोड भी उपलब्ध हैं।' }, { q: 'क्या OCR फ़ोन की फ़ोटो पर भी काम करता है?', a: 'हाँ। स्कैन PDF के साथ PNG, JPG और WebP इमेज भी सीधे OCR टूल में जोड़ें।' }, { q: 'क्या स्कैन दस्तावेज़ cloud OCR पर भेजा जाता है?', a: 'नहीं। पहचान WebAssembly में आपके डिवाइस पर होती है; निजी पहचान पत्र, बिल और पत्र निजी रहते हैं।' }],
    ),
    pdfToWord: localizedBody(
      ['ऊपर वर्कस्पेस में PDF जोड़ें।', 'Auto, Editable Layout, Hybrid (Keep Design), Exact Layout या Plain Text मोड चुनें।', 'वैकल्पिक प्रति-पेज override (जैसे 1:hybrid, 2:editable) या visual similarity जाँच चालू करें।', 'कन्वर्ट करें, Conversion Fidelity Report देखें और .docx डाउनलोड करें।'],
      ['रंगीन बॉक्स, लोगो, बॉर्डर या वॉटरमार्क वाले इनवॉइस, फ़्लायर और प्रमाणपत्र के लिए Hybrid चुनें।', 'बहते पैराग्राफ़, शीर्षक और Word तालिकाओं वाले लेख के लिए Editable चुनें।', 'Auto स्कैन पेज पहचानकर स्थानीय OCR चलाता है और चाहे तो स्कैन चित्र को टेक्स्ट के पीछे रखता है।'],
      'Hybrid और Exact हर पेज पर 150 DPI बैकग्राउंड रेंडर करते हैं; 20 MB या 50 पेज तक उपयुक्त है।',
      [{ q: 'क्या Word दस्तावेज़ PDF जैसा ही दिखेगा?', a: 'ब्राउज़र कन्वर्ज़न हर PDF को बिल्कुल समान नहीं बना सकता। Fidelity Report देखें; समानता कम हो तो Hybrid या Exact चुनें।' }, { q: 'क्या स्कैन PDF भी संभाल सकता है?', a: 'हाँ। Auto स्कैन पेज पर स्थानीय OCR चलाता है ताकि Word फ़ाइल में चयन योग्य टेक्स्ट हो।' }, { q: 'Hybrid मोड अलग क्या करता है?', a: 'यह बॉर्डर, रंग और लोगो बचाने वाला टेक्स्ट-रहित बैकग्राउंड, संपादन योग्य Word टेक्स्ट के पीछे रखता है।' }],
    ),
    pdfToExcel: localizedBody(
      ['ऊपर तालिकाओं वाली डिजिटल PDF जोड़ें।', 'चुनें कि हर PDF पेज workbook में अलग worksheet पर रखा जाए या नहीं।', `${PROCESS_LABEL.hi} चुनें ताकि टेक्स्ट निर्देशांकों से पंक्ति और कॉलम स्थानीय रूप से पहचाने जाएँ।`, '.xlsx workbook डाउनलोड करें और Excel या LibreOffice में संख्याएँ जाँचें।'],
      ['बैंक स्टेटमेंट, समय-सारणी और इनवॉइस जैसी स्पष्ट डिजिटल PDF पर बेहतर काम करता है।', 'स्कैन कागज़ी तालिका के लिए पहले OCR चलाएं ताकि टेक्स्ट के चयन योग्य निर्देशांक बनें।', 'वित्तीय तालिका आयात करने के बाद merged cells, ऋण चिह्न और कुल दोबारा जाँचें।'],
      'ब्राउज़र मेमोरी में तालिका स्थितियाँ निकालता है; 20 MB या 50 पेज तक बेहतर है।',
      [{ q: 'क्या कई पेज वाले बैंक स्टेटमेंट कन्वर्ट कर सकते हैं?', a: 'हाँ। सभी पेज एक शीट में जोड़ें या हर PDF पेज को अलग Excel टैब पर रखें।' }, { q: 'क्या स्कैन तालिका की तस्वीर से काम करता है?', a: 'सीधे नहीं। पहले OCR से स्कैन को searchable PDF बनाएं, फिर PDF to Excel चलाएं।' }, { q: 'क्या मेरा वित्तीय डेटा कहीं भेजा जाता है?', a: 'नहीं। तालिका पहचान और .xlsx बनाना आपके डिवाइस पर स्थानीय रूप से होता है।' }],
    ),
    protect: localizedBody(
      ['जिस PDF को सुरक्षित करना है उसे ऊपर जोड़ें।', 'खोलने का पासवर्ड दें; अनुमति सेटिंग के लिए वैकल्पिक owner password भी दें।', 'दर्शकों को प्रिंट, टेक्स्ट कॉपी या दस्तावेज़ संशोधित करने की अनुमति चुनें।', `Bundled qpdf WebAssembly से स्थानीय एन्क्रिप्शन के लिए ${PROCESS_ACTION_LABEL.hi} चुनें और फ़ाइल डाउनलोड करें।`],
      ['पासवर्ड की प्रति फ़ाइल से अलग सुरक्षित रखें—भूला पासवर्ड वापस नहीं पाया जा सकता।', 'पासवर्ड लॉग, सेटिंग में सेव या कहीं भेजे नहीं जाते।', 'ईमेल या USB संग्रह से पहले वेतन पर्ची, ID स्कैन और टैक्स रिटर्न एन्क्रिप्ट करें।'],
      'qpdf WebAssembly के ज़रिए स्थानीय रूप से चलता है; 100 MB तक बेहतर (डेस्कटॉप ब्राउज़र पर हार्ड सीमा 400 MB)।',
      [{ q: 'कौन-सी एन्क्रिप्शन मज़बूती इस्तेमाल होती है?', a: 'DropPDF bundled qpdf WebAssembly से AES-256 PDF एन्क्रिप्शन स्थानीय रूप से लागू करता है।' }, { q: 'पासवर्ड भूल जाऊँ तो PDF वापस मिल सकती है?', a: 'नहीं। सर्वर या पासवर्ड स्टोरेज नहीं होने के कारण खोया पासवर्ड वापस नहीं पाया जा सकता।' }, { q: 'क्या PDF लॉक करने से स्क्रीनशॉट रुकते हैं?', a: 'नहीं। PDF अनुमति फ़्लैग ऐसी स्क्रीन की फ़ोटो या screenshot रोक नहीं सकता जिसे कोई देख सकता हो।' }],
    ),
    unlock: localizedBody(
      ['पासवर्ड से सुरक्षित PDF ऊपर जोड़ें।', 'फ़ाइल खोलने के लिए मान्य पासवर्ड दर्ज करें।', 'qpdf WebAssembly से PDF स्थानीय रूप से decrypt करने के लिए “फ़ाइलें प्रोसेस करें” चुनें।', 'मर्ज, प्रिंट या संग्रह के लिए अनलॉक कॉपी डाउनलोड करें।'],
      ['बैंक स्टेटमेंट या बिल खोलते समय हर बार एक ही पासवर्ड माँगने पर उपयोगी।', 'पासवर्ड केवल इस क्रिया के लिए स्थानीय मेमोरी में रहता है और सेव नहीं होता।', 'संवेदनशील दस्तावेज़ हो तो मूल लॉक कॉपी बैकअप के रूप में रखें।'],
      'qpdf WebAssembly के ज़रिए स्थानीय रूप से चलता है; 100 MB तक बेहतर (डेस्कटॉप ब्राउज़र पर हार्ड सीमा 400 MB)।',
      [{ q: 'क्या पासवर्ड भूलने पर DropPDF PDF अनलॉक कर सकता है?', a: 'नहीं। आपको मान्य पासवर्ड देना होगा; DropPDF अज्ञात PDF पासवर्ड तोड़ता या बायपास नहीं करता।' }, { q: 'क्या अनलॉक करने से पेज गुणवत्ता या फ़ॉन्ट बदलेंगे?', a: 'नहीं। Decryption lossless है और मूल टेक्स्ट, वेक्टर आर्ट और चित्र सुरक्षित रखता है।' }, { q: 'क्या पासवर्ड कभी सर्वर पर भेजा जाता है?', a: 'कभी नहीं। PDF और पासवर्ड दोनों पूरी तरह ब्राउज़र में रहते हैं।' }],
    ),
    watermark: localizedBody(
      ['ऊपर एक या अधिक PDF जोड़ें।', 'CONFIDENTIAL या COPY जैसा टेक्स्ट वॉटरमार्क चुनें या PNG/JPG लोगो अपलोड करें।', 'Opacity, रंग, घुमाव कोण और जगह (बीच, कोना या टाइल ग्रिड) समायोजित करें।', `${PROCESS_LABEL.hi} चुनें और वॉटरमार्क वाली PDF डाउनलोड करें।`],
      ['पारदर्शिता लगभग 20–30% रखें ताकि नीचे का टेक्स्ट स्पष्ट पढ़ा जा सके।', 'ID स्कैन पर उद्देश्य सहित COPY लिखने से सत्यापन हेतु भेजे दस्तावेज़ सुरक्षित रखने में मदद मिलती है।', 'कई प्रस्तावों पर एक जैसा लोगो लगाने के लिए batch mode चुनें।'],
      'सीधा pdf-lib overlay; डेस्कटॉप ब्राउज़र में प्रति PDF 50 MB तक उपयुक्त है।',
      [{ q: 'क्या टेक्स्ट की जगह चित्र लोगो लगा सकते हैं?', a: 'हाँ। PNG या JPG लोगो अपलोड करके सभी पेजों पर मनचाही opacity से रखें।' }, { q: 'क्या वॉटरमार्क पूरे पेज पर दोहरा सकते हैं?', a: 'हाँ। बार-बार तिरछे निशान लगाने के लिए tiled grid स्थान चुनें।' }, { q: 'क्या वॉटरमार्क मूल फ़ाइल बदलेगा?', a: 'नहीं। मूल फ़ाइल जस की तस रहती है और नई वॉटरमार्क PDF बनती है।' }],
    ),
    pageNumbers: localizedBody(
      ['ऊपर एक या अधिक PDF जोड़ें।', 'स्थान चुनें (ऊपर/नीचे और बाएँ/बीच/दाएँ)।', 'नंबर फ़ॉर्मेट (जैसे 1, Page 1 of N या - 1 -) और शुरुआती संख्या चुनें।', `${PROCESS_LABEL.hi} चुनें और नंबर वाली PDF डाउनलोड करें।`],
      ['बड़े रिपोर्ट के परिशिष्ट या अलग अध्याय नंबर करने के लिए Start At में अपनी संख्या दें।', 'A4 और US Letter मिश्रित पेजों पर भी नंबरिंग ठीक रहती है।', 'प्रिंट समीक्षा में संदर्भ के लिए नीचे-दायाँ या नीचे-बीच “Page X of Y” चुनें।'],
      'हल्का वेक्टर टेक्स्ट स्टैम्प; डेस्कटॉप ब्राउज़र में प्रति PDF 50 MB तक उपयुक्त है।',
      [{ q: 'क्या नंबरिंग 1 के बजाय पेज 5 से शुरू हो सकती है?', a: 'हाँ। प्रोसेसिंग से पहले Start At में कोई भी शुरुआती संख्या रखें।' }, { q: 'क्या पेज नंबर मौजूदा footer टेक्स्ट ढकेंगे?', a: 'दस्तावेज़ के footer में घना टेक्स्ट हो तो ऊपर या किनारे का कोना चुनें।' }, { q: 'क्या एक साथ कई PDF पर काम करता है?', a: 'हाँ। कई PDF डालकर सभी पर एक जैसी नंबरिंग लागू करें।' }],
    ),
    editMetadata: localizedBody(
      ['वर्तमान मेटाडेटा पढ़ने के लिए ऊपर PDF जोड़ें।', 'Title, Author, Subject या comma-separated Keywords बदलें अथवा गोपनीयता के लिए साफ़ करें।', `अपडेटेड मेटाडेटा नई PDF कॉपी में सेव करने हेतु ${PROCESS_ACTION_LABEL.hi} चुनें।`, 'अपडेट की गई फ़ाइल डाउनलोड करें।'],
      ['मैनुअल या रिज़्यूमे प्रकाशित करने से पहले “Document1.docx” जैसे सामान्य नाम बदलें।', 'Author फ़ील्ड हटाने से word processor द्वारा जोड़े निजी नाम निकल जाते हैं।', 'मौजूदा पेज सामग्री, एनोटेशन और दृश्य गुणवत्ता में कोई बदलाव नहीं आता।'],
      'तेज़ मेटाडेटा पुनर्लेखन; सामान्य डेस्कटॉप ब्राउज़र में 50 MB तक उपयुक्त है।',
      [{ q: 'मेटाडेटा साफ़ करने से पेज का रूप बदलेगा?', a: 'नहीं। केवल PDF के छिपे दस्तावेज़ जानकारी फ़ील्ड बदलते हैं।' }, { q: 'क्या अभी सेव मेटाडेटा देख सकता हूँ?', a: 'हाँ। PDF जोड़ते ही वर्तमान Title, Author, Subject और Keywords अपने-आप लोड होते हैं।' }, { q: 'क्या इससे फ़ोटो का GPS डेटा भी हटता है?', a: 'इमेज EXIF/GPS टैग हटाने के लिए Image Utilities टूल इस्तेमाल करें।' }],
    ),
    flatten: localizedBody(
      ['भरे हुए एक या अधिक PDF फ़ॉर्म ऊपर जोड़ें।', 'Interactive AcroForm flattening चालू रखें।', `फ़ील्ड मानों को स्थिर पेज सामग्री में मिलाने के लिए ${PROCESS_ACTION_LABEL.hi} चुनें।`, 'Flatten की गई PDF डाउनलोड करें और जाँचें कि हर उत्तर साफ़ दिखता है।'],
      ['बाद में टाइपो दिखे तो संपादन योग्य प्रति के लिए flatten करने से पहले बैकअप रखें।', 'Flatten करने से मोबाइल दर्शक और प्रिंटर टाइप किए फ़ॉर्म उत्तर छिपा नहीं पाते।', 'भरे आवेदन या सहमति फ़ॉर्म संग्रहित करने से ठीक पहले उपयोगी।'],
      'सीधा pdf-lib flattening; डेस्कटॉप ब्राउज़र में प्रति PDF 50 MB तक उपयुक्त है।',
      [{ q: 'Flatten करने के बाद फ़ॉर्म फ़ील्ड संपादित कर सकता हूँ?', a: 'नहीं। Flattening भरने योग्य फ़ील्ड को जानबूझकर स्थिर पेज ग्राफ़िक्स में बदलता है।' }, { q: 'Flatten फ़ॉर्म अधिक भरोसेमंद तरीके से क्यों प्रिंट होते हैं?', a: 'कुछ दर्शक गतिशील फ़ॉर्म परतें प्रिंट नहीं करते; flatten मान पेज का हिस्सा बन जाते हैं।' }, { q: 'क्या कई फ़ॉर्म एक साथ flatten कर सकते हैं?', a: 'हाँ। एक batch में flatten करने के लिए कई PDF जोड़ें।' }],
    ),
    annotate: localizedBody(
      ['लाइव पेज एडिटर खोलने के लिए ऊपर एक PDF जोड़ें।', 'पेज पर हस्ताक्षर बनाएं/अपलोड करें, टेक्स्ट जोड़ें या सीधे हाइलाइट करें।', 'टेक्स्ट आकार (6–120 px, PDF points के अनुरूप), फ़ॉन्ट, bold, रंग, zoom या arrow-key nudging समायोजित करें।', `नई हस्ताक्षरित और annotated PDF डाउनलोड करने के लिए ${SAVE_ACTION_LABEL.hi} चुनें।`],
      ['यहाँ के हस्ताक्षर दृश्य चित्र हैं—cryptographic DSC/eSign प्रमाणपत्र नहीं।', 'अपलोड चित्र डिफ़ॉल्ट रूप से पेज चौड़ाई के 25% × ऊँचाई के 15% में केंद्र पर फिट होते हैं।', 'सेव करते समय preview scale से वही टेक्स्ट आकार PDF points में बदला जाता है।'],
      'वेब और डेस्कटॉप पर वही साझा AnnotateEditor चलता है; प्रति PDF 50 MB तक उपयुक्त है।',
      [{ q: 'क्या यह कानूनी रूप से प्रमाणित cryptographic digital signature है?', a: 'नहीं। यह पेज पर दृश्य हस्तलिखित हस्ताक्षर या चित्र रखता है; DSC या प्रमाणित cryptographic eSign नहीं है।' }, { q: 'सेव करने पर टेक्स्ट का आकार बिल्कुल वही रहेगा?', a: 'हाँ। Preview px आकार सक्रिय scale से PDF points में बदलते हैं ताकि सेव किया टेक्स्ट पूर्वावलोकन से मेल खाए।' }, { q: 'क्या रखे गए टेक्स्ट पर double-click करके संपादित कर सकता हूँ?', a: 'हाँ। inline संपादन के लिए रखे टेक्स्ट पर double-click करें या चुनी वस्तु तीर कुंजियों से खिसकाएँ।' }],
    ),
    imageUtilities: localizedBody(
      ['ऊपर PNG, JPG, WebP या HEIC इमेज जोड़ें।', 'Resize (पिक्सेल आयाम), Compress (गुणवत्ता/लक्षित आकार) या Convert (PNG, JPG, WebP) चुनें।', 'कैमरा GPS निर्देशांक और डिवाइस मेटाडेटा हटाने के लिए EXIF strip चेकबॉक्स चालू रखें।', `${PROCESS_LABEL.hi} चुनें और साफ़ की गई इमेज डाउनलोड करें।`],
      ['ऑनलाइन फ़ोटो पोस्ट करने से पहले EXIF/GPS हटाने पर छिपे घर या कार्यालय निर्देशांक निकल जाते हैं।', 'बड़े PNG स्क्रीनशॉट को WebP में बदलने से स्पष्ट किनारों के साथ आकार काफी घट सकता है।', 'HEIC डिकोडिंग ब्राउज़र पर निर्भर है—Safari में मूल समर्थन है; अन्य में JPG या PNG लग सकता है।'],
      'हर इमेज का पिक्सेल रिज़ॉल्यूशन जाँचा जाता है (30 MP से ऊपर चेतावनी, 60 MP से ऊपर कड़ी चेतावनी)।',
      [{ q: 'क्या फ़ोटो से GPS स्थान टैग सच में हटते हैं?', a: 'हाँ। EXIF strip चालू रखकर दोबारा एन्कोड करने से GPS, कैमरा मॉडल और capture मेटाडेटा हटते हैं।' }, { q: 'क्या फ़ॉर्म के लिए सटीक चौड़ाई और ऊँचाई कर सकता हूँ?', a: 'हाँ। सटीक पिक्सेल आयाम दर्ज करें और निश्चित अनुपात चाहिए तो aspect-ratio lock चालू करें।' }, { q: 'क्या iPhone की HEIC फ़ोटो हर जगह चलेंगी?', a: 'यह ब्राउज़र पर निर्भर है। Safari सीधे HEIC पढ़ता है; अन्य ब्राउज़र को JPG या PNG चाहिए हो सकता है।' }],
    ),
    removeBackground: localizedBody(
      ['टूल में JPG, PNG या WebP फ़ोटो डालें।', 'गुणवत्ता preset चुनें (Fast ऑफ़लाइन बंडल है; Balanced/High वैकल्पिक model packs हैं) और “बैकग्राउंड हटाएं” चुनें।', 'Threshold, Feather, Edge shift, Fill holes, Remove specks और Defringe स्लाइडर से किनारे ठीक करें या Restore/Erase ब्रश से पेंट करें।', 'मूल पूर्ण रिज़ॉल्यूशन पर transparent PNG/WebP, सफ़ेद/ठोस रंग या blurred-original JPG निर्यात करें।'],
      ['Preserve original resolution डिफ़ॉल्ट रूप से ON है; EXIF दिशा मानकर mask पूर्ण रिज़ॉल्यूशन पिक्सेल पर बड़ा होता है।', 'बाल या चश्मा साफ़ करते समय Before / After, zoom/pan और Undo/Redo इस्तेमाल करें।', 'Fast मॉडल (isnet_quint8) ऑफ़लाइन बंडल है; Balanced/High पैक केवल चुनने पर डाउनलोड होते हैं।'],
      'Web Worker में चलता है और out-of-memory स्थिति संभालता है; 10 MP से ऊपर चेतावनी तथा 25 MP से ऊपर कड़ी चेतावनी देता है।',
      [{ q: 'क्या बैकग्राउंड हटाने से फ़ोटो का रिज़ॉल्यूशन घटता है?', a: 'नहीं। Preserve original resolution (डिफ़ॉल्ट) चालू हो तो mask मूल पूर्ण-रिज़ॉल्यूशन पिक्सेल पर लगता है।' }, { q: 'क्या ऑटो कटआउट से छूटे धब्बे ठीक कर सकता हूँ?', a: 'हाँ। आकार और hardness समायोजित Restore/Erase ब्रश के साथ zoom, pan, Undo और Redo इस्तेमाल करें।' }, { q: 'क्या background removal मॉडल ऑफ़लाइन चलता है?', a: 'हाँ। Fast segmentation pack स्थानीय बंडल है, इसलिए फ़ोटो अपलोड किए बिना cutout चलता है।' }],
    ),
  },
  zh: {
    merge: localizedBody(
      ['在上方区域添加至少两个 PDF，或从设备中选择。', '使用“上移”和“下移”控件调整 PDF 顺序。', `点击${PROCESS_LABEL.zh}，在设备内存中合并文档。`, '预览合并结果，或下载新的 PDF。'],
      ['发送前可将求职信、身份证明和表格合并成一份待提交文件。', '浏览器中所选文件总计超过 50 MB 时，先分成两批合并。', '原始 PDF 不会被更改；DropPDF 始终创建新的输出文件。'],
      '限制按所选 PDF 的合计大小计算；在手机或内存较少的设备上会自动调低。',
      [{ q: '合并会降低文字或图像质量吗？', a: '不会。页面直接复制，原有矢量文字、字体和图像均保留。' }, { q: '可以合并不同页面尺寸的 PDF 吗？', a: '可以。A4、US Letter、纵向和横向页面都会保留各自尺寸。' }, { q: '合并时 PDF 会上传到服务器吗？', a: '不会。合并完全在浏览器内进行，关闭 Wi-Fi 后也能继续。' }],
    ),
    split: localizedBody(
      ['将一个 PDF 添加到上方工作区。', '选择 Ranges（例如 1-3, 5）、Select（点选缩略图）或 Every Page 模式。', '一次拆分许多页面时，启用 ZIP bundle 选项。', `点击${PROCESS_LABEL.zh}，下载提取出的 PDF 或 ZIP。`],
      ['Compress、OCR 或 PDF to Word 提示文档过大时，先用 Split 拆分。', '输入 1-2、4、8-10 等范围，一次提取不连续章节。', '拆分页直接复制而不重新编码，因此清晰且速度快。'],
      '标准桌面浏览器中处理 50 MB 以内较为顺畅；内存更大的电脑可处理更多。',
      [{ q: '能从长合同中只提取一页吗？', a: '可以。在 Ranges 输入单页页码，或在 Select 模式点选该页缩略图。' }, { q: '原 PDF 会被修改吗？', a: '不会。源文件保留在设备上，拆分页面另存为新文件。' }, { q: '能把拆出的所有页面一起下载吗？', a: '可以。拆成多个 PDF 时，可将它们打包到一个 ZIP 下载。' }],
    ),
    rotate: localizedBody(
      ['在上方工具中添加一个或多个 PDF。', '为所有页面选择旋转角度，或点选缩略图只旋转指定页面。', `点击${PROCESS_LABEL.zh}，更新页面方向元数据。`, '下载方向调整后的新 PDF。'],
      ['只需点选缩略图，就能修正纵向报告中一张横向表格。', '旋转只更新 PDF 页面元数据，不会重新压缩文字或图像。', '整理扫描仪文件夹时可一次批量旋转多个 PDF。'],
      '这是轻量的矢量元数据编辑；桌面浏览器中每个 PDF 处理 50 MB 以内较为合适。',
      [{ q: '旋转会让扫描文字变模糊吗？', a: '不会。它直接更新 PDF 页面旋转标记，不重新渲染，也不降低质量。' }, { q: '可以只旋转第 3 页吗？', a: '可以。点选第 3 页缩略图即可单独旋转该页。' }, { q: '其他 PDF 阅读器也会保留旋转方向吗？', a: '会。标准旋转元数据保存在新文件中，阅读器和打印机都会识别。' }],
    ),
    reorder: localizedBody(
      ['将 PDF 放入上方工作区以生成页面缩略图。', '拖动缩略图调整顺序；触屏设备可使用箭头按钮。', '从第一页到最后一页检查预览顺序。', `点击${PROCESS_LABEL.zh}并下载重新排序后的 PDF。`],
      ['适合修正文档进纸器倒序扫描的文件。', '调整顺序时会保留原字体、链接和矢量图形。', '原 PDF 不会改变，需要时可重新开始。'],
      '缩略图按需加载以减少内存占用；桌面浏览器中 50 MB 以内较为合适。',
      [{ q: '手机和触屏上能调整页面顺序吗？', a: '可以。除了拖放，也可用箭头按钮轻松向左或向右移动页面。' }, { q: '原页面质量和批注会保留吗？', a: '会。页面按新顺序复制，不会重新压缩文档。' }, { q: '调整顺序时也能删除页面吗？', a: '可以先后使用 Delete Pages；工作文件会自动沿用。' }],
    ),
    deletePages: localizedBody(
      ['将要整理的 PDF 放入上方工作区。', '点击要删除的页面缩略图，将其标记为删除。', '确认至少保留一页。', `点击${PROCESS_LABEL.zh}并下载删减后的 PDF。`],
      ['快速移除双面办公扫描仪生成的空白背页。', '对外分享摘要 PDF 前，删除包含机密信息的附录页。', '原文件不会被覆盖；分享前请检查输出预览。'],
      '页面直接复制，处理速度快；标准桌面浏览器中 50 MB 以内较为合适。',
      [{ q: '保存前可以撤销页面选择吗？', a: '可以。运行工具前再次点击已标记的缩略图即可保留该页。' }, { q: '能删除 PDF 中的所有页面吗？', a: '不能。至少需要保留一页，才能生成有效的 PDF 文档。' }, { q: '删除页面会减小文件体积吗？', a: '通常会，尤其是删除图像较多或扫描页面时。' }],
    ),
    compress: localizedBody(
      ['在上方添加一个或多个 PDF。', '选择 Low（清晰度最高）、Medium（均衡）或 High（文件最小）。', `点击${PROCESS_LABEL.zh}，在本地重新编码占空间较大的页面图像。`, '比较处理前后的文件大小并下载较小版本。'],
      ['如果压缩后文件反而变大，DropPDF 会自动保留原文件。', '扫描证书或邮件先试 Medium；门户限制严格时再改用 High。', '超过 25 MB 或 50 页的 PDF，先拆分以降低内存压力。'],
      '每页会在浏览器内存中渲染并重新编码图像；单次处理建议不超过 25 MB 或 50 页。',
      [{ q: 'Compress 会让 PDF 变大吗？', a: '不会。DropPDF 会比较输出大小；原文件更小时会自动保留原件。' }, { q: '为什么纯文字短 PDF 几乎没有变小？', a: '数字矢量文字 PDF 本来就很紧凑；扫描件或照片较多的文档压缩效果更明显。' }, { q: 'High 压缩会影响可读性吗？', a: 'High 会更明显地降低图像质量。提交正式表格前，请在预览中放大检查小字。' }],
    ),
    imagesToPdf: localizedBody(
      ['在上方工作区添加一个或多个 JPG、PNG 或 WebP 图像。', '选择页面尺寸（A4、US Letter 或 Fit to Image）、方向和边距。', '按希望出现在 PDF 中的顺序排列图像。', `点击${PROCESS_LABEL.zh}并下载生成的 PDF。`],
      ['要保留截图原始尺寸且不加白边，请选 Fit to Image。', 'Auto orientation 会根据纵向或横向照片自动匹配页面。', '一次合并数十张照片前，先用 Image Utilities 缩小超过 25 MP 的大图。'],
      '会检查总文件大小和图像数量（100 MB 或 50 张时警告），每张照片另检查 25 MP。',
      [{ q: '支持哪些图像格式？', a: '支持 JPG/JPEG、PNG 和 WebP，同一 PDF 中也可混用格式。' }, { q: '照片会按我排列的顺序保留吗？', a: '会。每张图像会按处理前显示的顺序成为一个 PDF 页面。' }, { q: '生成 PDF 时照片会上传到哪里吗？', a: '不会。每张图像都直接在浏览器中嵌入 PDF。' }],
    ),
    powerpointToPdf: localizedBody(
      ['在上方工作区添加 PowerPoint（.pptx 或 .ppt）演示文稿。', '选择页面尺寸（A4 或 US Letter）、渲染 DPI（150/200）和输出模式。', `点击${PROCESS_LABEL.zh}，在不上传幻灯片的情况下在本地转换。`, '预览生成的 PDF 页面，查看引擎标识或 Fidelity Report 后下载。'],
      ['在 Windows 或 Linux 桌面端安装 Microsoft Office 或 LibreOffice 时，会自动获得更高的版面还原度。', '在浏览器或回退模式下，内置引擎会使用内置 Noto 与 Liberation 字体离线转换 .pptx。', '转换过程会禁用宏与外部链接，且绝不修改原始文件。'],
      '浏览器中每份演示文稿建议不超过 20 MB；安装了 Microsoft Office 或 LibreOffice 的桌面应用可更稳妥地处理大型幻灯片。',
      [{ q: '支持哪些 PowerPoint 格式？', a: '网页版和桌面版均支持 .pptx；旧版二进制 .ppt 需在桌面端配合本地 Microsoft Office 或 LibreOffice。' }, { q: '会调用本机已安装的 Microsoft Office 或 LibreOffice 吗？', a: '会的，Windows 和 Linux 桌面版会在禁用宏的情况下在后台安全调用本地 Microsoft Office 或 LibreOffice。' }, { q: '如果电脑未安装这两款软件怎么办？', a: 'DropPDF 会自动回退到内置基础引擎，并提示您可安装 Microsoft Office 或 LibreOffice 以获得更好排版。' }],
    ),
    excelToPdf: localizedBody(
      ['在上方工作区添加 Excel（.xlsx、.xls）或 CSV（.csv）表格文件。', '选择要导出的工作表，设置适应单页宽度、网格线、重复表头和纸张方向。', `点击${PROCESS_LABEL.zh}，在本地完成转换而无需上传数据。`, '预览导出的 PDF，查看所用引擎或 Fidelity Report 并保存文件。'],
      ['较宽的财务表或考勤表建议启用适应单页宽度并选择横向页面。', '在 Windows 和 Linux 桌面端，已安装的 Microsoft Office 或 LibreOffice 可更好保留打印区域和图表。', '在浏览器或基础模式下，将使用 SheetJS 与内置 Noto/Liberation 字体离线渲染。'],
      '浏览器中每份工作簿建议不超过 20 MB；请开启适应单页宽度防止列被意外拆分。',
      [{ q: '支持哪些 Excel 和电子表格格式？', a: 'DropPDF 可直接在设备上本地处理 .xlsx、.xls 和 .csv 文件。' }, { q: '桌面版可以使用本地 Excel 或 LibreOffice 吗？', a: '可以，标准 Windows 和 Linux 桌面版会在后台安全调用本地 Microsoft Office 或 LibreOffice，且禁用宏与外部链接。' }, { q: '在网页版或未安装 Office 时如何使用？', a: '内置本地引擎会直接在内存中完成转换，并建议在安装 Microsoft Office 或 LibreOffice 的桌面端使用以获得更佳排版。' }],
    ),
    officeToPdf: localizedBody(
      ['在上方添加 Word、Excel、CSV、TXT 或 Markdown 文件。', '选择 Selectable Text 或 Exact Look (Image) 模式，以及 A4 或 US Letter 页面尺寸。', '处理 Excel 时选择工作表，并设置 Fit to one page wide、网格线或重复表头。', '运行转换，查看 Fidelity Report 后再下载 PDF。'],
      ['含古吉拉特语/印地语字形或复杂 CSS 效果的页面会自动切换到 Exact Look 以保留外观。', '渲染使用内置 Noto 和 Liberation 字体，不依赖外部字体 CDN。', 'Exact Look 页面可启用可选 searchable OCR 图层，以保留可选文字。'],
      '浏览器中每个 Office 文档建议不超过 20 MB；请在 Conversion Fidelity Report 中查看自动切换的页面。',
      [{ q: '支持哪些 Office 和文本格式？', a: 'DropPDF 可直接在设备上处理 .docx、.xlsx、.xls、.csv、.txt 和 .md。' }, { q: '宽大的 Excel 表格能整齐放进页面吗？', a: '启用 Fit sheet to one page wide 并选择横向，以避免列被不自然地拆开。' }, { q: '效果能与桌面版 Microsoft Office 完全一致吗？', a: '复杂 Word 主题或浮动图形不一定完全一致；请用 Exact Look 并检查 Fidelity Report。' }],
    ),
    pdfToImages: localizedBody(
      ['在上方工作区添加一个 PDF。', '选择 PNG（文字和线条清晰）或 JPG（照片文件更小），以及 72、150 或 300 DPI。', '导出多页文档时启用 ZIP bundling。', `点击${PROCESS_LABEL.zh}并保存页面图像。`],
      ['150 DPI 足以应对屏幕、邮件和大多数网页表单，同时较省内存。', '仅在打印或存档细节时用 300 DPI，尤其适合页数较少的 PDF。', '黑白文字、证书和示意图选择 PNG。'],
      'DPI 高于 200 时每页会显著占用更多浏览器内存；建议不超过 20 MB 或 30 页。',
      [{ q: '文字较多的页面该选 PNG 还是 JPG？', a: 'PNG 可避免压缩瑕疵并保持文字边缘清晰；需要更小照片文件时用 JPG。' }, { q: '为什么大型 PDF 用 300 DPI 更慢？', a: 'DPI 翻倍后，浏览器内存中每页渲染的像素数会变为四倍。' }, { q: '可以把所有页面打包成一个文件吗？', a: '可以。保持 ZIP 导出启用，即可将渲染出的页面保存到一个压缩包。' }],
    ),
    extractText: localizedBody(
      ['在工具中添加一个或多个数字 PDF。', '需要时启用页面分隔标题（--- Page N ---）。', `点击${PROCESS_LABEL.zh}，在本地提取所有嵌入文字。`, '预览输出或下载 .txt 文件。'],
      ['适合可用鼠标选中文字的数字 PDF。', '提取结果为空通常表示 PDF 是扫描件；请改用 OCR 工具。', '页面分隔符便于在文本编辑器中引用或查找页码。'],
      '在本地读取 PDF 中嵌入的文字流；标准浏览器中 20 MB 或 50 页以内较为合适。',
      [{ q: '扫描 PDF 提取出的 .txt 为什么是空的？', a: '扫描 PDF 保存的是页面图像，而不是真正字符。请用 OCR (Searchable PDF) 从图像识别文字。' }, { q: '字体、颜色或粗体样式会保留吗？', a: '不会。Extract Text 输出 UTF-8 纯文本 (.txt)；需要格式化内容可尝试 PDF to Word。' }, { q: '可以一次从多个 PDF 提取文字吗？', a: '可以。已启用多文件选择，可在一次运行中提取多个文档。' }],
    ),
    ocr: localizedBody(
      ['在上方添加扫描 PDF 或 JPG、PNG、WebP 照片。', '选择语言包：English、Hindi、Gujarati、English+Hindi 或 English+Gujarati。', '选择导出 searchable PDF、纯文本 .txt，或两者都导出。', `点击${PROCESS_LABEL.zh}，等待本地识别完成（每页约 1–3 秒）。`],
      ['内置 English、Hindi 和 Gujarati 语言包由 CPU 本地运行，不会上传文件。', '扫描画面平直、光线充足且对比度高时，识别准确率更好。', '手机或浏览器内存不足时，先拆分超过 20 页的长扫描文档。'],
      '本地 OCR 通常每页约需 1–3 秒（同时选择两种语言会更久）；建议不超过 10 MB 或 20 页。',
      [{ q: 'DropPDF OCR 支持哪些语言？', a: '内置 English、Hindi、Gujarati OCR 包，也支持 English+Hindi 和 English+Gujarati 组合模式。' }, { q: 'OCR 能识别手机拍摄的照片吗？', a: '可以。扫描 PDF 以及 PNG、JPG、WebP 图像都可直接添加到 OCR 工具。' }, { q: '扫描文档会上传到云端 OCR 服务吗？', a: '不会。文字识别通过 WebAssembly 在设备本地运行，私人证件、账单和信件不会外传。' }],
    ),
    pdfToWord: localizedBody(
      ['在上方工作区添加 PDF。', '选择 Auto、Editable Layout、Hybrid (Keep Design)、Exact Layout 或 Plain Text 转换模式。', '可选设置逐页覆盖（例如 1:hybrid、2:editable）或启用视觉相似度检查。', '运行转换器，查看 Conversion Fidelity Report 并下载 .docx。'],
      ['带彩色框、徽标、边框或水印的发票、传单和证书适合 Hybrid 模式。', '报告、文章需要流式段落、标题和 Word 表格时选 Editable。', 'Auto 会检测扫描页并运行本地 OCR，也可把扫描图像保留在文字下方。'],
      'Hybrid 和 Exact 模式会为每页渲染 150 DPI 背景层；建议不超过 20 MB 或 50 页。',
      [{ q: 'Word 文档看起来会与 PDF 完全相同吗？', a: '浏览器转换无法让所有 PDF 像素级一致。查看 Fidelity Report；相似度低时改用 Hybrid 或 Exact。' }, { q: '能处理扫描 PDF 吗？', a: '可以。Auto 会对扫描页面运行本地 OCR，使 Word 输出包含可选文字。' }, { q: 'Hybrid 模式有何不同？', a: 'Hybrid 将保留边框、颜色和徽标的无文字视觉背景置于可编辑 Word 文字下方。' }],
    ),
    pdfToExcel: localizedBody(
      ['在上方添加包含表格的数字 PDF。', '选择是否将每个 PDF 页面放入工作簿中的独立工作表。', `点击${PROCESS_LABEL.zh}，根据文字坐标在本地识别行和列。`, '下载 .xlsx 工作簿，并在 Excel 或 LibreOffice 中检查数字。'],
      ['适用于银行对账单、日程表和发票等清晰的数字 PDF。', '纸质表格扫描件先运行 OCR，让文字具有可选坐标。', '导入财务表格后，务必核对合并单元格、负号和合计数。'],
      '直接在浏览器内存中提取表格位置；建议不超过 20 MB 或 50 页。',
      [{ q: '可以转换多页银行对账单吗？', a: '可以。可将所有页面导入一个合并工作表，或让每页单独放在 Excel 标签页中。' }, { q: '它能处理表格扫描图像吗？', a: '不能直接处理。先用 OCR 将扫描件转为 searchable PDF，再运行 PDF to Excel。' }, { q: '财务数据会被发送到其他地方吗？', a: '不会。表格识别和 .xlsx 生成都在你的设备本地完成。' }],
    ),
    protect: localizedBody(
      ['将要加密的 PDF 放入上方工作区。', '输入打开密码；如需权限设置，再输入可选的 owner password。', '设置阅读者是否可打印、复制文字或修改文档。', '使用内置 qpdf WebAssembly 在本地加密并下载。'],
      ['请在文件之外妥善保存密码；忘记的密码无法找回。', '密码不会记录日志、保存到设置或传输到任何地方。', '通过邮件发送或存入 U 盘前，可加密工资单、证件扫描件和纳税申报表。'],
      '通过 qpdf WebAssembly 在本地运行；建议不超过 100 MB（桌面浏览器硬上限 400 MB）。',
      [{ q: '使用哪种加密强度？', a: 'DropPDF 使用内置 qpdf WebAssembly 在本地应用 AES-256 PDF 加密。' }, { q: '忘记密码后能恢复 PDF 吗？', a: '不能。没有服务器也不存储密码，因此无法恢复遗失的密码。' }, { q: '锁定 PDF 能阻止截图吗？', a: '不能。任何 PDF 权限标记都无法阻止他人拍摄或截取其已能查看的屏幕。' }],
    ),
    unlock: localizedBody(
      ['将受密码保护的 PDF 放入上方区域。', '输入打开文件所需的有效密码。', '通过 qpdf WebAssembly 在本地解密 PDF，点击“处理文件”。', '下载解锁后的副本，用于合并、打印或存档。'],
      ['适用于每次打开都要求相同密码的银行对账单或账单。', '密码只在本次操作期间保留于本地内存，不会保存。', '文档包含敏感信息时，请保留原加密文件作为备份。'],
      '通过 qpdf WebAssembly 在本地运行；建议不超过 100 MB（桌面浏览器硬上限 400 MB）。',
      [{ q: '忘记密码时 DropPDF 能解锁 PDF 吗？', a: '不能。必须提供有效密码；DropPDF 不会破解或绕过未知的 PDF 密码。' }, { q: '解锁会改变页面质量或字体吗？', a: '不会。解密无损，原有文字、矢量图和图像都会保留。' }, { q: '密码会发送到服务器吗？', a: '绝不会。PDF 和密码都完全留在浏览器内。' }],
    ),
    watermark: localizedBody(
      ['在上方工作区添加一个或多个 PDF。', '选择 CONFIDENTIAL 或 COPY 等文字水印，或上传 PNG/JPG 徽标。', '调整不透明度、颜色、旋转角度和位置（中央、角落或平铺网格）。', `点击${PROCESS_LABEL.zh}并下载带水印的 PDF。`],
      ['不透明度保持约 20–30%，让底层文字仍清晰易读。', '在证件扫描件上加用途专属的 COPY 字样，有助于保护提交验证的文件。', '批量模式可一次给多份提案添加相同徽标水印。'],
      '直接使用 pdf-lib 叠加；桌面浏览器中每个 PDF 处理 50 MB 以内较为合适。',
      [{ q: '能用图像徽标代替文字吗？', a: '可以。上传 PNG 或 JPG 徽标，并以任意不透明度放置到所有页面。' }, { q: '可以让水印铺满整页吗？', a: '可以。选择平铺网格位置即可重复添加斜向水印。' }, { q: '水印会改动原始文件吗？', a: '不会。原 PDF 保持不变，工具会创建一份带水印的新副本。' }],
    ),
    pageNumbers: localizedBody(
      ['在上方工作区添加一个或多个 PDF。', '选择位置（顶部或底部，以及左侧、居中或右侧）。', '选择编号格式（如 1、Page 1 of N 或 - 1 -）和起始数字。', `点击${PROCESS_LABEL.zh}并下载已编号的 PDF。`],
      ['为大型报告的附录或独立章节编号时，可自定义 Start At。', '混合 A4 和 US Letter 尺寸的页面也能顺利编号。', '打印审阅时，右下角或底部居中的“Page X of Y”便于引用。'],
      '轻量矢量文字印章；桌面浏览器中每个 PDF 处理 50 MB 以内较为合适。',
      [{ q: '编号能从第 5 页而不是 1 开始吗？', a: '可以。处理前将 Start At 设为任意起始数字。' }, { q: '页码会盖住已有页脚文字吗？', a: '文档页脚内容较密时，请选顶部或侧边角落位置。' }, { q: '能同时处理多个 PDF 吗？', a: '可以。添加多个 PDF，即可统一应用编号。' }],
    ),
    editMetadata: localizedBody(
      ['在上方添加 PDF，读取当前元数据字段。', '编辑 Title、Author、Subject 或逗号分隔的 Keywords，也可清除它们以保护隐私。', `点击${PROCESS_ACTION_LABEL.zh}，将更新后的元数据写入新的 PDF 副本。`, '下载更新后的文件。'],
      ['发布手册或简历前，可将“Document1.docx”等通用名称改为合适标题。', '清除 Author 字段可移除文字处理软件嵌入的个人姓名。', '现有页面内容、批注和视觉质量都不会改变。'],
      '快速重写元数据；标准桌面浏览器中 50 MB 以内较为合适。',
      [{ q: '清除元数据会改变页面外观吗？', a: '不会。只会修改 PDF 隐藏的文档信息字段。' }, { q: '能查看当前保存的元数据吗？', a: '可以。添加 PDF 后会自动加载当前 Title、Author、Subject 和 Keywords。' }, { q: '这也会删除照片中的 GPS 数据吗？', a: '要清除图像 EXIF/GPS 标签，请使用 Image Utilities 工具。' }],
    ),
    flatten: localizedBody(
      ['在上方工作区添加一个或多个已填写的 PDF 表单。', '保持 interactive AcroForm flattening 启用。', `点击${PROCESS_ACTION_LABEL.zh}，将字段值合并到静态页面内容中。`, '下载扁平化 PDF，并确认每个答案都能正确显示。'],
      ['扁平化前保留可编辑副本，以便之后发现拼写错误时修改。', '扁平化后，手机阅读器和打印机不易隐藏已填写的表单内容。', '归档已完成的申请或同意书前可使用此工具。'],
      '直接使用 pdf-lib 扁平化；桌面浏览器中每个 PDF 处理 50 MB 以内较为合适。',
      [{ q: '扁平化后还能编辑表单字段吗？', a: '不能。扁平化会将可填写字段有意转换成静态页面图形。' }, { q: '为什么扁平化表单打印更可靠？', a: '有些阅读器无法打印动态表单图层；扁平化后字段值成为页面本身的一部分。' }, { q: '能一次扁平化多个表单吗？', a: '可以。添加多个 PDF 即可在一次批处理中全部处理。' }],
    ),
    annotate: localizedBody(
      ['在上方添加一个 PDF，打开实时页面编辑器。', '在页面上绘制或上传签名/徽标图像、添加文字或直接高亮。', '调整文字大小（6–120 px，对应 PDF points）、字体、粗体、颜色、缩放或方向键微移。', `点击${SAVE_ACTION_LABEL.zh}并下载新的签名批注版 PDF。`],
      ['此处添加的是可见图像签名，不是加密 DSC/eSign 数字证书。', '上传图像默认居中适配页面宽度 25% × 高度 15% 的区域。', '保存时会按实际预览比例换算为 PDF points，使文字大小与预览一致。'],
      '网页和桌面端共用 AnnotateEditor；每个 PDF 处理 50 MB 以内较为合适。',
      [{ q: '这是法律认证的加密数字签名吗？', a: '不是。它会在页面放置手写签名图像，不属于 DSC 或认证加密 eSign。' }, { q: '保存后文字大小会完全一致吗？', a: '会。预览 px 大小按当前比例准确换算为 PDF points，因此保存效果与预览匹配。' }, { q: '放置后能双击文字进行编辑吗？', a: '可以。双击已放置文字可直接编辑，也可用方向键微调选中对象。' }],
    ),
    imageUtilities: localizedBody(
      ['在上方添加一个或多个 PNG、JPG、WebP 或 HEIC 图像。', '选择 Resize（像素尺寸）、Compress（质量/目标大小）或 Convert（PNG、JPG、WebP）。', '保持 EXIF strip 复选框启用，以删除相机 GPS 坐标和设备元数据。', `点击${PROCESS_LABEL.zh}并下载清理后的图像。`],
      ['在线发布照片前清除 EXIF/GPS，可移除隐藏的家庭或办公室坐标。', '将大型 PNG 截图转成 WebP，通常能大幅减小体积并保持边缘清晰。', 'HEIC 解码取决于浏览器：Safari 原生支持，其他浏览器可能需要 JPG 或 PNG。'],
      '按每张图像的像素分辨率检查（超过 30 MP 警告，超过 60 MP 强警告）。',
      [{ q: '真的会删除照片中的 GPS 位置标签吗？', a: '会。启用 EXIF strip 后重新编码图像会移除 GPS 坐标、相机型号标签和拍摄元数据。' }, { q: '能为表单调整到精确宽高吗？', a: '可以。输入准确像素尺寸；需要固定宽高时启用纵横比锁定。' }, { q: 'iPhone 的 HEIC 照片在哪里都能用吗？', a: '取决于浏览器。Safari 可直接读取 HEIC；其他浏览器可能需要 JPG 或 PNG。' }],
    ),
    removeBackground: localizedBody(
      ['在上方添加 JPG、PNG 或 WebP 照片。', '选择质量预设（离线内置 Fast，或可选 Balanced/High 模型包），然后点击“移除背景”。', '使用 Threshold、Feather、Edge shift、Fill holes、Remove specks、Defringe 滑块修边，或用 Restore/Erase 画笔手动涂改。', '以原始完整分辨率导出透明 PNG/WebP、白色/纯色背景，或模糊原图 JPG。'],
      ['Preserve original resolution 默认开启；蒙版会放大到完整分辨率像素，并遵循 EXIF 方向。', '清理细发丝或眼镜时，可使用 Before / After、缩放/平移和 Undo/Redo。', 'Fast 模型 (isnet_quint8) 已离线内置；仅在选择时才下载可选 Balanced/High 模型。'],
      '在 Web Worker 中运行并处理内存不足情况；超过 10 MP 警告，超过 25 MP 强警告。',
      [{ q: '移除背景会降低照片分辨率吗？', a: '不会。默认启用 Preserve original resolution，蒙版会应用到原始完整分辨率像素。' }, { q: '能修复自动抠图遗漏的区域吗？', a: '可以。使用可调大小和硬度的 Restore、Erase 画笔，并配合缩放、平移、Undo 和 Redo。' }, { q: '背景移除模型能离线运行吗？', a: '可以。Fast 分割包已本地内置，无需上传照片即可抠图。' }],
    ),
  },
  es: {
    merge: localizedBody(
      ['Añade dos o más PDF en el área superior o selecciónalos en tu dispositivo.', 'Usa los controles Arriba y Abajo para fijar el orden exacto.', `Pulsa ${PROCESS_LABEL.es} para unir los documentos en la memoria local.`, 'Previsualiza el resultado o descarga un PDF nuevo.'],
      ['Reúne cartas de presentación, documentos de identidad y formularios en un solo envío.', 'Si el lote supera 50 MB en el navegador, divídelo en dos grupos antes de unirlo.', 'Los PDF originales no cambian: DropPDF siempre crea un archivo nuevo.'],
      'El umbral suma el tamaño de todos los PDF seleccionados y se reduce automáticamente en móviles o equipos con poca memoria.',
      [{ q: '¿La unión reduce la calidad del texto o las imágenes?', a: 'No. Las páginas se copian directamente y conservan texto vectorial, fuentes e imágenes originales.' }, { q: '¿Puedo unir PDF con páginas de distintos tamaños?', a: 'Sí. A4, US Letter, vertical y horizontal conservan sus propias dimensiones.' }, { q: '¿Se suben los PDF al unirlos?', a: 'Nunca. La unión ocurre en el navegador y sigue funcionando sin Wi-Fi.' }],
    ),
    split: localizedBody(
      ['Añade un PDF al espacio de trabajo superior.', 'Elige Ranges (por ejemplo, 1-3, 5), Select (miniaturas) o Every Page.', 'Activa ZIP bundle si vas a separar muchas páginas a la vez.', `Pulsa ${PROCESS_LABEL.es} y descarga el PDF extraído o el archivo ZIP.`],
      ['Usa Split antes si Compress, OCR o PDF to Word avisa de que el documento es demasiado grande.', 'Con rangos como 1-2, 4, 8-10 extraes capítulos no consecutivos en una sola operación.', 'Las páginas se copian sin volver a codificarse, así que el resultado queda nítido y rápido.'],
      'Funciona cómodamente hasta 50 MB en un navegador de escritorio estándar; más RAM permite trabajar con archivos mayores.',
      [{ q: '¿Puedo extraer una sola página de un contrato largo?', a: 'Sí. Indica su número en Ranges o pulsa su miniatura en modo Select.' }, { q: '¿Se modificará el PDF original?', a: 'No. El archivo fuente permanece intacto en tu dispositivo; las páginas se guardan como archivos nuevos.' }, { q: '¿Puedo descargar juntas todas las páginas separadas?', a: 'Sí. Al crear varios PDF, puedes incluirlos en una única descarga ZIP.' }],
    ),
    rotate: localizedBody(
      ['Añade uno o varios PDF en la herramienta superior.', 'Elige un ángulo para todas las páginas o pulsa miniaturas para girar solo algunas.', `Pulsa ${PROCESS_LABEL.es} para actualizar los metadatos de orientación.`, 'Descarga la nueva copia con la orientación corregida.'],
      ['Corrige una tabla apaisada dentro de un informe vertical con un solo clic en su miniatura.', 'La rotación actualiza metadatos de página sin recomprimir texto ni imágenes.', 'Gira varios PDF juntos al ordenar carpetas de escaneos.'],
      'Edición ligera de metadatos vectoriales; adecuado hasta 50 MB por PDF en navegadores de escritorio.',
      [{ q: '¿Girar difumina el texto escaneado?', a: 'No. Cambia directamente el indicador de rotación del PDF sin volver a renderizar ni perder calidad.' }, { q: '¿Puedo girar solo la página 3?', a: 'Sí. Pulsa la miniatura de la página 3 para girarla de forma independiente.' }, { q: '¿Se conserva el giro en otros lectores PDF?', a: 'Sí. Los metadatos estándar se guardan en el nuevo archivo y los reconocen lectores e impresoras.' }],
    ),
    reorder: localizedBody(
      ['Añade un PDF al espacio superior para generar miniaturas de página.', 'Arrastra las miniaturas a su nueva posición o usa las flechas en pantallas táctiles.', 'Comprueba la secuencia de la primera página a la última.', `Pulsa ${PROCESS_LABEL.es} y descarga el PDF reordenado.`],
      ['Ideal para corregir escaneos que el alimentador de documentos guardó al revés.', 'Al cambiar el orden se conservan las fuentes, enlaces y gráficos vectoriales originales.', 'El PDF original queda intacto para que puedas volver a empezar.'],
      'Las miniaturas se cargan bajo demanda para reducir memoria; adecuado hasta 50 MB en escritorio.',
      [{ q: '¿Funciona en teléfonos y pantallas táctiles?', a: 'Sí. Además de arrastrar, los botones de flecha mueven cualquier página fácilmente.' }, { q: '¿Se conservan la calidad y las anotaciones originales?', a: 'Sí. Las páginas se copian en el nuevo orden sin recomprimir el documento.' }, { q: '¿También puedo borrar páginas mientras las reordeno?', a: 'Abre Delete Pages antes o después; el archivo de trabajo se conserva automáticamente.' }],
    ),
    deletePages: localizedBody(
      ['Añade al espacio superior el PDF que quieras recortar.', 'Pulsa cada miniatura que quieras quitar para marcarla.', 'Comprueba que quede al menos una página.', `Pulsa ${PROCESS_LABEL.es} y descarga el PDF recortado.`],
      ['Quita páginas finales en blanco creadas por escáneres de oficina a doble cara.', 'Elimina apéndices confidenciales antes de compartir un resumen externo.', 'El original nunca se sobrescribe; revisa la vista previa antes de compartir.'],
      'Operación rápida de copia de páginas; adecuado hasta 50 MB en navegadores de escritorio estándar.',
      [{ q: '¿Puedo deshacer una selección antes de guardar?', a: 'Sí. Vuelve a pulsar la miniatura marcada para conservar esa página antes de ejecutar la herramienta.' }, { q: '¿Puedo borrar todas las páginas de un PDF?', a: 'No. Debe quedar al menos una página para que el resultado siga siendo un PDF válido.' }, { q: '¿Borrar páginas reduce el tamaño del archivo?', a: 'Normalmente sí, sobre todo al quitar páginas escaneadas o con muchas imágenes.' }],
    ),
    compress: localizedBody(
      ['Añade uno o varios PDF en el área superior.', 'Elige Low (máxima nitidez), Medium (equilibrado) o High (archivo más pequeño).', `Pulsa ${PROCESS_LABEL.es} para volver a codificar localmente las imágenes pesadas.`, 'Compara los tamaños antes y después y descarga la copia menor.'],
      ['DropPDF nunca entrega un archivo mayor: conserva el original automáticamente si el resultado crece.', 'Prueba Medium con certificados escaneados o correos; usa High si el portal impone un límite estricto.', 'Divide primero los PDF de más de 25 MB o 50 páginas para reducir el uso de memoria.'],
      'Cada página se renderiza en la memoria del navegador para recodificar imágenes; mejor hasta 25 MB o 50 páginas por ejecución.',
      [{ q: '¿Compress puede aumentar el tamaño del PDF?', a: 'No. DropPDF compara el resultado y conserva automáticamente el original si ya es más pequeño.' }, { q: '¿Por qué apenas se reduce un PDF corto solo de texto?', a: 'El texto vectorial digital ya ocupa poco; la compresión ayuda más con escaneos y documentos con fotos.' }, { q: '¿High afecta a la legibilidad?', a: 'High reduce más la calidad de imagen. Amplía la letra pequeña en la vista previa antes de enviar formularios oficiales.' }],
    ),
    imagesToPdf: localizedBody(
      ['Añade una o varias imágenes JPG, PNG o WebP al espacio superior.', 'Elige tamaño de página (A4, US Letter o Fit to Image), orientación y margen.', 'Ordena las imágenes como quieres que aparezcan en las páginas PDF.', `Pulsa ${PROCESS_LABEL.es} y descarga el PDF creado.`],
      ['Elige Fit to Image para mantener las dimensiones exactas de una captura sin bordes blancos.', 'Auto orientation adapta cada foto vertical u horizontal a la página.', 'Reduce primero en Image Utilities las fotos de más de 25 MP si vas a combinar muchas.'],
      'Comprueba el tamaño total y la cantidad (aviso en 100 MB o 50 imágenes), además de 25 MP por foto.',
      [{ q: '¿Qué formatos de imagen se aceptan?', a: 'JPG/JPEG, PNG y WebP; puedes mezclar formatos en el mismo PDF.' }, { q: '¿Se conservará el orden de las fotos?', a: 'Sí. Cada imagen se convierte en una página según el orden mostrado antes del proceso.' }, { q: '¿Se suben mis fotos para crear el PDF?', a: 'No. Cada imagen se inserta en el PDF directamente en tu navegador.' }],
    ),
    powerpointToPdf: localizedBody(
      ['Añade arriba una presentación PowerPoint (.pptx o .ppt).', 'Elige tamaño de página (A4 o US Letter), DPI (150/200) y modo de salida.', `Pulsa ${PROCESS_LABEL.es} para exportar localmente sin subir diapositivas.`, 'Revisa la vista previa del PDF, el motor usado o Fidelity Report y descarga el archivo.'],
      ['En escritorio Windows o Linux, si Microsoft Office o LibreOffice están instalados, se usan automáticamente para mayor fidelidad visual.', 'En navegador o modo básico, el motor integrado convierte .pptx sin conexión con fuentes Noto y Liberation incluidas.', 'Las macros y enlaces externos quedan desactivados y el archivo original nunca se modifica.'],
      'En el navegador, mejor hasta 20 MB por presentación; la app de escritorio con Microsoft Office o LibreOffice maneja mejor presentaciones pesadas.',
      [{ q: '¿Qué formatos de PowerPoint funcionan?', a: 'El formato .pptx funciona en web y escritorio; los archivos antiguos .ppt requieren Microsoft Office o LibreOffice locales en escritorio.' }, { q: '¿Usa Microsoft Office o LibreOffice si están instalados?', a: 'Sí, en la app de escritorio para Windows y Linux los ejecuta localmente en segundo plano con las macros desactivadas.' }, { q: '¿Qué ocurre si ninguno está instalado?', a: 'DropPDF cambia automáticamente al motor básico integrado e indica que puedes instalar Microsoft Office o LibreOffice para mejorar el diseño.' }],
    ),
    excelToPdf: localizedBody(
      ['Añade arriba una hoja de cálculo Excel (.xlsx, .xls) o CSV (.csv).', 'Elige las hojas y configura ajustar a una página de ancho, cuadrícula, encabezados repetidos y orientación.', `Pulsa ${PROCESS_LABEL.es} para convertir localmente sin subir tus datos.`, 'Comprueba el PDF generado, el aviso de motor o Fidelity Report y guarda el resultado.'],
      ['Activa ajustar a una página de ancho y orientación horizontal para tablas anchas.', 'En escritorio Windows o Linux, Microsoft Office o LibreOffice conservan áreas de impresión y gráficos.', 'En el navegador o modo básico, SheetJS y las fuentes Noto/Liberation generan el PDF sin conexión.'],
      'En el navegador, mejor hasta 20 MB por libro; activa ajustar a una página de ancho para evitar cortes de columnas.',
      [{ q: '¿Qué formatos de Excel funcionan?', a: 'DropPDF procesa .xlsx, .xls y .csv directamente en tu equipo sin subir hojas de cálculo.' }, { q: '¿Se puede usar Excel o LibreOffice locales en escritorio?', a: 'Sí, en la app de escritorio estándar para Windows y Linux se usan en segundo plano manteniendo desactivadas las macros y enlaces externos.' }, { q: '¿Qué pasa en el navegador o sin Office instalado?', a: 'El motor básico local realiza la conversión en memoria y recomienda la app de escritorio con Office o LibreOffice para mejores resultados.' }],
    ),
    officeToPdf: localizedBody(
      ['Añade arriba un archivo Word, Excel, CSV, TXT o Markdown.', 'Elige Selectable Text o Exact Look (Image), además de A4 o US Letter.', 'En Excel selecciona hojas y configura Fit to one page wide, cuadrícula o encabezados repetidos.', 'Ejecuta la conversión y revisa Fidelity Report antes de descargar el PDF.'],
      ['Las páginas con escritura gujarati o hindi, o efectos CSS complejos, pasan a Exact Look para conservar su aspecto.', 'El renderizado usa fuentes Noto y Liberation incluidas; no consulta CDN externos.', 'Activa la capa OCR searchable opcional en páginas Exact Look si necesitas texto seleccionable.'],
      'En el navegador, mejor hasta 20 MB por documento Office; consulta Conversion Fidelity Report para ver páginas cambiadas automáticamente.',
      [{ q: '¿Qué formatos de Office y texto funcionan?', a: 'DropPDF admite directamente en tu dispositivo .docx, .xlsx, .xls, .csv, .txt y .md.' }, { q: '¿Las tablas grandes de Excel cabrán bien?', a: 'Activa Fit sheet to one page wide y elige orientación horizontal para evitar cortes extraños de columnas.' }, { q: '¿Queda idéntico a Microsoft Office de escritorio?', a: 'No siempre con temas Word complejos o formas flotantes; usa Exact Look y revisa Fidelity Report.' }],
    ),
    pdfToImages: localizedBody(
      ['Añade un PDF al espacio superior.', 'Elige PNG (texto y líneas nítidos) o JPG (fotos más pequeñas), y 72, 150 o 300 DPI.', 'Activa ZIP bundling para exportar documentos de varias páginas.', `Pulsa ${PROCESS_LABEL.es} y guarda las imágenes de las páginas.`],
      ['150 DPI basta para pantallas, correos y la mayoría de formularios web con poco consumo de memoria.', 'Usa 300 DPI solo para imprimir o archivar detalles, sobre todo en PDF cortos.', 'Elige PNG para texto blanco y negro, certificados y diagramas.'],
      'Más de 200 DPI consume bastante más memoria por página; adecuado hasta 20 MB o 30 páginas.',
      [{ q: '¿Elijo PNG o JPG para una página con mucho texto?', a: 'PNG conserva bordes nítidos sin artefactos; JPG conviene para fotos cuando necesitas menos tamaño.' }, { q: '¿Por qué 300 DPI tarda más con PDF grandes?', a: 'Al duplicar DPI se cuadruplica el número de píxeles renderizados por página en la memoria.' }, { q: '¿Puedo descargar todas las páginas en un solo archivo?', a: 'Sí. Mantén ZIP activado para guardar todas las páginas renderizadas en un archivo.' }],
    ),
    extractText: localizedBody(
      ['Añade uno o varios PDF digitales a la herramienta.', 'Si quieres, activa encabezados separadores (--- Page N ---).', `Pulsa ${PROCESS_LABEL.es} para extraer localmente todo el texto incrustado.`, 'Previsualiza el resultado o descarga el archivo .txt.'],
      ['Es ideal para PDF digitales cuyo texto puedes seleccionar con el ratón.', 'Si el .txt sale vacío, probablemente el PDF es un escaneo: usa OCR.', 'Los separadores de página facilitan citar y buscar números de página en editores de texto.'],
      'Lee localmente los flujos de texto incrustados del PDF; adecuado hasta 20 MB o 50 páginas en navegadores estándar.',
      [{ q: '¿Por qué el .txt queda vacío con un PDF escaneado?', a: 'Un PDF escaneado guarda imágenes, no caracteres reales. Usa OCR (Searchable PDF) para reconocer el texto de las imágenes.' }, { q: '¿Conserva fuentes, colores o negrita?', a: 'No. Extract Text genera texto UTF-8 sin formato (.txt); para conservar formato, prueba PDF to Word.' }, { q: '¿Puedo extraer texto de varios PDF a la vez?', a: 'Sí. La selección múltiple permite extraer varios documentos en una sola ejecución.' }],
    ),
    ocr: localizedBody(
      ['Añade arriba un PDF escaneado o una foto JPG, PNG o WebP.', 'Elige English, Hindi, Gujarati, English+Hindi o English+Gujarati.', 'Decide si exportas un PDF searchable, un .txt sin formato o ambos.', `Pulsa ${PROCESS_LABEL.es} y espera a que termine el reconocimiento local (~1–3 s por página).`],
      ['Los paquetes incluidos de English, Hindi y Gujarati se ejecutan en la CPU sin subir archivos.', 'Los escaneos rectos, bien iluminados y con buen contraste ofrecen mayor precisión.', 'Divide primero los escaneos de más de 20 páginas si el móvil o navegador tiene poca memoria.'],
      'El OCR local suele tardar ~1–3 segundos por página (más si eliges dos idiomas); adecuado hasta 10 MB o 20 páginas.',
      [{ q: '¿Qué idiomas reconoce el OCR de DropPDF?', a: 'Incluye paquetes locales English, Hindi y Gujarati, además de los modos combinados English+Hindi y English+Gujarati.' }, { q: '¿Funciona con fotos del móvil además de PDF?', a: 'Sí. Añade al OCR tanto PDF escaneados como imágenes PNG, JPG y WebP.' }, { q: '¿Se envía el escaneo a un servicio OCR en la nube?', a: 'No. El reconocimiento se ejecuta localmente en WebAssembly y mantiene privados documentos, facturas y cartas.' }],
    ),
    pdfToWord: localizedBody(
      ['Añade un PDF al espacio de trabajo superior.', 'Elige Auto, Editable Layout, Hybrid (Keep Design), Exact Layout o Plain Text.', 'Opcionalmente configura modos por página (por ejemplo, 1:hybrid, 2:editable) o la comprobación visual.', 'Convierte, revisa Conversion Fidelity Report y descarga el .docx.'],
      ['Usa Hybrid para facturas, folletos y certificados con bloques de color, logotipos, bordes o marcas de agua.', 'Usa Editable en informes y artículos que necesitan párrafos fluidos, títulos y tablas Word.', 'Auto detecta páginas escaneadas y ejecuta OCR local, con opción de conservar la imagen bajo el texto.'],
      'Hybrid y Exact renderizan una capa de fondo a 150 DPI por página; adecuado hasta 20 MB o 50 páginas.',
      [{ q: '¿El Word se verá igual que el PDF?', a: 'La conversión en navegador no es pixel-perfect para todos los PDF. Mira Fidelity Report y cambia a Hybrid o Exact si la similitud es baja.' }, { q: '¿Puede manejar PDF escaneados?', a: 'Sí. Auto ejecuta OCR local para que el Word resultante contenga texto seleccionable.' }, { q: '¿Qué hace distinto el modo Hybrid?', a: 'Coloca tras el texto editable un fondo visual sin texto que conserva bordes, colores y logotipos.' }],
    ),
    pdfToExcel: localizedBody(
      ['Añade arriba un PDF digital que contenga tablas.', 'Elige si cada página del PDF debe ir a una hoja distinta del libro.', `Pulsa ${PROCESS_LABEL.es} para detectar filas y columnas localmente a partir de coordenadas de texto.`, 'Descarga el libro .xlsx y revisa los datos en Excel o LibreOffice.'],
      ['Funciona mejor con PDF digitales nítidos, como extractos bancarios, horarios y facturas.', 'Para tablas escaneadas, usa OCR primero para que el texto tenga coordenadas seleccionables.', 'Revisa siempre celdas combinadas, signos negativos y totales al importar datos financieros.'],
      'Extrae posiciones tabulares directamente en memoria del navegador; mejor hasta 20 MB o 50 páginas.',
      [{ q: '¿Puede convertir extractos bancarios de varias páginas?', a: 'Sí. Exporta todas las páginas a una hoja combinada o separa cada página en una pestaña de Excel.' }, { q: '¿Funciona con imágenes escaneadas de tablas?', a: 'No directamente. Primero convierte el escaneo en searchable PDF con OCR y luego ejecuta PDF to Excel.' }, { q: '¿Se envían mis datos financieros?', a: 'Nunca. La detección de tablas y la creación de .xlsx se realizan localmente en tu dispositivo.' }],
    ),
    protect: localizedBody(
      ['Añade al espacio superior el PDF que quieras proteger.', 'Introduce una contraseña de apertura y, si quieres permisos, una contraseña owner opcional.', 'Indica si los lectores pueden imprimir, copiar texto o modificar el documento.', 'Cifra localmente con qpdf WebAssembly incluido y descarga el resultado.'],
      ['Guarda la contraseña fuera del archivo; no se pueden recuperar las contraseñas olvidadas.', 'Las contraseñas no se registran, guardan en ajustes ni transmiten.', 'Cifra nóminas, identificaciones escaneadas y declaraciones de impuestos antes de enviarlas o archivarlas.'],
      'Se ejecuta localmente mediante qpdf WebAssembly; mejor hasta 100 MB (límite máximo 400 MB en escritorio).',
      [{ q: '¿Qué nivel de cifrado se usa?', a: 'DropPDF aplica cifrado PDF AES-256 localmente con qpdf WebAssembly incluido.' }, { q: '¿Se puede recuperar el PDF si olvido la contraseña?', a: 'No. Sin servidor ni almacenamiento de contraseñas, no se pueden recuperar las perdidas.' }, { q: '¿Bloquear el PDF impide hacer capturas?', a: 'No. Ningún permiso PDF puede impedir fotografiar o capturar una pantalla que alguien ya puede ver.' }],
    ),
    unlock: localizedBody(
      ['Añade arriba el PDF protegido con contraseña.', 'Escribe la contraseña válida necesaria para abrirlo.', 'Pulsa “Procesar archivos” para descifrarlo localmente con qpdf WebAssembly.', 'Descarga la copia desbloqueada para unirla, imprimirla o archivarla.'],
      ['Útil para extractos bancarios o facturas que piden la misma contraseña cada vez.', 'La contraseña solo permanece en memoria local durante esta operación y no se guarda.', 'Conserva el original bloqueado como copia de seguridad si contiene información sensible.'],
      'Se ejecuta localmente mediante qpdf WebAssembly; mejor hasta 100 MB (límite máximo 400 MB en escritorio).',
      [{ q: '¿DropPDF puede desbloquear un PDF si olvidé la contraseña?', a: 'No. Debes proporcionar la contraseña válida; DropPDF no descifra ni elude contraseñas desconocidas.' }, { q: '¿Desbloquear cambia la calidad o las fuentes?', a: 'No. El descifrado no pierde calidad y conserva texto, gráficos vectoriales e imágenes.' }, { q: '¿Se envía alguna vez mi contraseña a un servidor?', a: 'Nunca. Tanto el PDF como la contraseña permanecen dentro del navegador.' }],
    ),
    watermark: localizedBody(
      ['Añade uno o varios PDF al espacio superior.', 'Elige una marca de texto como CONFIDENTIAL o COPY, o sube un logotipo PNG/JPG.', 'Ajusta opacidad, color, ángulo y posición (centro, esquina o cuadrícula repetida).', `Pulsa ${PROCESS_LABEL.es} y descarga el PDF con marca de agua.`],
      ['Mantén la opacidad cerca de 20–30% para que el texto de debajo siga legible.', 'Añadir COPY con un propósito concreto a un escaneo de identidad ayuda a protegerlo al verificarlo.', 'Usa el modo por lotes para aplicar el mismo logotipo a varias propuestas.'],
      'Superposición directa con pdf-lib; adecuado hasta 50 MB por PDF en navegadores de escritorio.',
      [{ q: '¿Puedo usar un logotipo en imagen en lugar de texto?', a: 'Sí. Sube un logo PNG o JPG y colócalo en todas las páginas con la opacidad que quieras.' }, { q: '¿Puedo repetir la marca por toda la página?', a: 'Sí. Elige la cuadrícula repetida para estamparla varias veces en diagonal.' }, { q: '¿La marca cambia el archivo original?', a: 'No. El original queda intacto y se crea un nuevo PDF con marca de agua.' }],
    ),
    pageNumbers: localizedBody(
      ['Añade uno o varios PDF al espacio superior.', 'Elige ubicación arriba o abajo y alineación izquierda, centro o derecha.', 'Selecciona un formato (por ejemplo, 1, Page 1 of N o - 1 -) y el número inicial.', `Pulsa ${PROCESS_LABEL.es} y descarga el PDF numerado.`],
      ['Usa Start At para numerar apéndices o capítulos separados de un informe mayor.', 'La numeración funciona bien con páginas A4 y US Letter mezcladas.', '“Page X of Y” abajo a la derecha o centrado facilita las referencias en revisiones impresas.'],
      'Sello ligero de texto vectorial; adecuado hasta 50 MB por PDF en navegadores de escritorio.',
      [{ q: '¿Puedo empezar en la página 5 en lugar de 1?', a: 'Sí. Antes de procesar, define cualquier número inicial en Start At.' }, { q: '¿Los números taparán el texto del pie existente?', a: 'Si el pie ya contiene mucho texto, elige una esquina superior o lateral.' }, { q: '¿Funciona con varios PDF a la vez?', a: 'Sí. Añade varios PDF para aplicar la misma numeración en todos.' }],
    ),
    editMetadata: localizedBody(
      ['Añade un PDF para leer sus campos de metadatos actuales.', 'Edita Title, Author, Subject o Keywords separados por comas, o bórralos por privacidad.', `Pulsa ${PROCESS_ACTION_LABEL.es} para guardar los metadatos actualizados en una copia nueva.`, 'Descarga el archivo actualizado.'],
      ['Cambia nombres genéricos como “Document1.docx” antes de publicar manuales o currículos.', 'Borrar Author elimina nombres personales incrustados por procesadores de texto.', 'El contenido de las páginas, las anotaciones y la calidad visual no cambian.'],
      'Reescritura rápida de metadatos; adecuado hasta 50 MB en navegadores de escritorio estándar.',
      [{ q: '¿Borrar metadatos cambia el aspecto de las páginas?', a: 'No. Solo se modifican campos ocultos de información del documento PDF.' }, { q: '¿Puedo ver qué metadatos están guardados?', a: 'Sí. Title, Author, Subject y Keywords se cargan al añadir el PDF.' }, { q: '¿También elimina el GPS de las fotos?', a: 'Para quitar etiquetas EXIF/GPS de imágenes, usa Image Utilities.' }],
    ),
    flatten: localizedBody(
      ['Añade al espacio superior uno o varios formularios PDF ya rellenados.', 'Mantén activado el aplanado interactivo de AcroForm.', `Pulsa ${PROCESS_ACTION_LABEL.es} para integrar los valores de los campos en el contenido estático.`, 'Descarga el PDF aplanado y comprueba que todas las respuestas se vean bien.'],
      ['Conserva una copia editable antes de aplanar por si después detectas un error.', 'Aplanar evita que lectores PDF móviles o impresoras oculten las respuestas escritas.', 'Es útil justo antes de archivar solicitudes o formularios de consentimiento completos.'],
      'Aplanado directo con pdf-lib; adecuado hasta 50 MB por PDF en navegadores de escritorio.',
      [{ q: '¿Puedo editar los campos después de aplanar?', a: 'No. El aplanado convierte intencionadamente los campos rellenables en gráficos estáticos.' }, { q: '¿Por qué se imprimen mejor los formularios aplanados?', a: 'Algunos lectores no imprimen capas dinámicas; los valores aplanados forman parte de la página.' }, { q: '¿Puedo aplanar varios formularios a la vez?', a: 'Sí. Añade varios PDF para procesarlos en un solo lote.' }],
    ),
    annotate: localizedBody(
      ['Añade un PDF arriba para abrir el editor en directo.', 'Dibuja o sube una firma/imagen, añade texto o resalta directamente en la página.', 'Ajusta tamaño (6–120 px equivalentes a puntos PDF), fuente, negrita, color, zoom o desplazamiento con flechas.', `Pulsa ${SAVE_ACTION_LABEL.es} para descargar una nueva copia firmada y anotada.`],
      ['Las firmas son imágenes visuales, no certificados digitales criptográficos DSC/eSign.', 'Las imágenes subidas se ajustan por defecto al centro dentro del 25% del ancho × 15% del alto de página.', 'Al guardar, el tamaño de texto se convierte a puntos PDF según la escala exacta de vista previa.'],
      'Usa el mismo AnnotateEditor en web y escritorio; adecuado hasta 50 MB por PDF.',
      [{ q: '¿Es una firma digital criptográfica certificada legalmente?', a: 'No. Coloca una firma manuscrita o imagen visible; no es una DSC ni un eSign criptográfico certificado.' }, { q: '¿El texto conservará exactamente el mismo tamaño?', a: 'Sí. Los píxeles de vista previa se convierten a puntos PDF según la escala activa para que coincidan.' }, { q: '¿Puedo editar texto con doble clic después de colocarlo?', a: 'Sí. Haz doble clic para editarlo en línea o usa las flechas para mover elementos seleccionados.' }],
    ),
    imageUtilities: localizedBody(
      ['Añade una o varias imágenes PNG, JPG, WebP o HEIC.', 'Elige Resize (dimensiones en píxeles), Compress (calidad/tamaño objetivo) o Convert (PNG, JPG, WebP).', 'Deja marcada la opción EXIF strip para borrar coordenadas GPS y metadatos del dispositivo.', `Pulsa ${PROCESS_LABEL.es} y descarga las imágenes limpias.`],
      ['Quitar EXIF/GPS antes de publicar fotos elimina coordenadas ocultas de casa o trabajo.', 'Convertir capturas PNG grandes a WebP suele reducir mucho el tamaño y mantener bordes nítidos.', 'La lectura de HEIC depende del navegador: Safari lo admite de forma nativa; otros pueden necesitar JPG o PNG.'],
      'Se comprueba la resolución en píxeles de cada imagen (aviso por encima de 30 MP, aviso fuerte sobre 60 MP).',
      [{ q: '¿De verdad se eliminan las etiquetas GPS?', a: 'Sí. Al recodificar con EXIF strip se quitan coordenadas GPS, modelo de cámara y metadatos de captura.' }, { q: '¿Puedo fijar ancho y alto exactos para un formulario?', a: 'Sí. Indica las dimensiones en píxeles y activa el bloqueo de proporción si necesitas ambas medidas fijas.' }, { q: '¿Las fotos HEIC de iPhone funcionan en todos los navegadores?', a: 'Depende del navegador. Safari lee HEIC directamente; otros pueden necesitar JPG o PNG.' }],
    ),
    removeBackground: localizedBody(
      ['Añade una foto JPG, PNG o WebP en la herramienta.', 'Elige calidad (Fast incluido sin conexión o paquetes opcionales Balanced/High) y pulsa “Quitar fondo”.', 'Ajusta bordes con Threshold, Feather, Edge shift, Fill holes, Remove specks y Defringe, o pinta con Restore/Erase.', 'Exporta PNG/WebP transparente, fondo blanco/color sólido o JPG original difuminado a resolución completa.'],
      ['Preserve original resolution está activado por defecto: la máscara se amplía a píxeles completos respetando la orientación EXIF.', 'Usa Before / After, zoom/pan y Undo/Redo para retocar cabellos finos o gafas.', 'Fast (isnet_quint8) viene incluido sin conexión; los paquetes Balanced y High solo se descargan si los eliges.'],
      'Se ejecuta en un Web Worker con gestión de memoria insuficiente; avisa sobre 10 MP y con fuerza sobre 25 MP.',
      [{ q: '¿Quitar el fondo reduce la resolución de la foto?', a: 'No. Con Preserve original resolution activado (valor inicial), la máscara se aplica a los píxeles originales completos.' }, { q: '¿Puedo arreglar zonas que el recorte automático omitió?', a: 'Sí. Usa Restore y Erase con tamaño y dureza ajustables, además de zoom, desplazamiento, Undo y Redo.' }, { q: '¿El modelo de eliminación funciona sin conexión?', a: 'Sí. El paquete Fast viene incluido localmente y recorta sin subir ninguna foto.' }],
    ),
  },
  fr: {
    merge: localizedBody(
      ['Ajoutez au moins deux PDF dans la zone ci-dessus ou choisissez-les sur votre appareil.', 'Utilisez les commandes Haut et Bas pour définir leur ordre exact.', `Cliquez sur ${PROCESS_LABEL.fr} pour fusionner les documents dans la mémoire locale.`, 'Prévisualisez le résultat ou téléchargez un nouveau PDF.'],
      ['Réunissez lettres de motivation, justificatifs d’identité et formulaires dans un seul dossier à envoyer.', 'Si le lot dépasse 50 MB dans le navigateur, fusionnez-le en deux groupes.', 'Les PDF d’origine restent inchangés : DropPDF crée toujours un nouveau fichier.'],
      'Le seuil porte sur la taille cumulée des PDF sélectionnés et diminue automatiquement sur téléphone ou appareil peu doté en mémoire.',
      [{ q: 'La fusion réduit-elle la qualité du texte ou des images ?', a: 'Non. Les pages sont copiées directement avec leurs textes vectoriels, polices et images d’origine.' }, { q: 'Puis-je fusionner des PDF de tailles de page différentes ?', a: 'Oui. A4, US Letter, portrait et paysage gardent leurs propres dimensions.' }, { q: 'Mes PDF sont-ils envoyés à un serveur pendant la fusion ?', a: 'Jamais. La fusion se fait dans le navigateur et continue même sans Wi-Fi.' }],
    ),
    split: localizedBody(
      ['Ajoutez un PDF dans l’espace de travail ci-dessus.', 'Choisissez Ranges (par exemple 1-3, 5), Select (vignettes) ou Every Page.', 'Activez ZIP bundle si vous séparez de nombreuses pages en une fois.', `Cliquez sur ${PROCESS_LABEL.fr} puis téléchargez le PDF extrait ou l’archive ZIP.`],
      ['Utilisez Split en premier si Compress, OCR ou PDF to Word signale un document trop volumineux.', 'Les plages 1-2, 4, 8-10 extraient en une fois des chapitres non consécutifs.', 'Les pages sont copiées sans réencodage : le résultat reste net et rapide.'],
      'Fonctionne confortablement jusqu’à 50 MB dans un navigateur de bureau standard ; davantage de RAM autorise des fichiers plus grands.',
      [{ q: 'Puis-je extraire une seule page d’un long contrat ?', a: 'Oui. Indiquez son numéro dans Ranges ou cliquez sur sa vignette en mode Select.' }, { q: 'Le PDF d’origine sera-t-il modifié ?', a: 'Non. Le fichier source reste intact sur votre appareil et les pages extraites sont de nouveaux fichiers.' }, { q: 'Puis-je télécharger ensemble toutes les pages séparées ?', a: 'Oui. Lors de la création de plusieurs PDF, regroupez-les dans un téléchargement ZIP.' }],
    ),
    rotate: localizedBody(
      ['Ajoutez un ou plusieurs PDF dans l’outil ci-dessus.', 'Choisissez un angle pour toutes les pages ou cliquez sur les vignettes à pivoter individuellement.', `Cliquez sur ${PROCESS_LABEL.fr} pour actualiser les métadonnées d’orientation.`, 'Téléchargez la nouvelle copie correctement orientée.'],
      ['Corrigez une seule table en paysage dans un rapport portrait en cliquant sur sa vignette.', 'La rotation modifie les métadonnées de page sans recompresser texte ni images.', 'Faites pivoter plusieurs PDF à la fois pour ranger des dossiers de scans.'],
      'Modification légère de métadonnées vectorielles ; convient jusqu’à 50 MB par PDF sur ordinateur.',
      [{ q: 'La rotation floute-t-elle le texte numérisé ?', a: 'Non. Elle modifie directement le drapeau de rotation du PDF sans nouveau rendu ni perte de qualité.' }, { q: 'Puis-je ne faire pivoter que la page 3 ?', a: 'Oui. Cliquez sur la vignette de la page 3 pour la faire pivoter seule.' }, { q: 'La rotation sera-t-elle conservée dans d’autres lecteurs PDF ?', a: 'Oui. Les métadonnées standard sont enregistrées dans le nouveau fichier et reconnues par lecteurs et imprimantes.' }],
    ),
    reorder: localizedBody(
      ['Déposez un PDF dans l’espace de travail pour créer les vignettes des pages.', 'Faites glisser les vignettes ou utilisez les flèches sur écran tactile.', 'Vérifiez l’ordre de la première à la dernière page.', `Cliquez sur ${PROCESS_LABEL.fr} et téléchargez le PDF réorganisé.`],
      ['Idéal pour remettre à l’endroit les scans passés à l’envers dans un chargeur de documents.', 'Les polices, liens et graphiques vectoriels restent intacts après réorganisation.', 'Le PDF d’origine n’est pas touché : vous pouvez recommencer à tout moment.'],
      'Les vignettes se chargent à la demande pour limiter la mémoire ; convient jusqu’à 50 MB sur ordinateur.',
      [{ q: 'La réorganisation fonctionne-t-elle sur téléphone et écran tactile ?', a: 'Oui. En plus du glisser-déposer, les flèches déplacent facilement chaque page.' }, { q: 'La qualité d’origine et les annotations sont-elles conservées ?', a: 'Oui. Les pages sont copiées dans le nouvel ordre sans recompresser le document.' }, { q: 'Puis-je aussi supprimer des pages pendant le tri ?', a: 'Ouvrez Delete Pages avant ou après ; le fichier de travail est repris automatiquement.' }],
    ),
    deletePages: localizedBody(
      ['Déposez dans l’espace de travail le PDF à élaguer.', 'Cliquez sur chaque vignette à retirer pour la marquer.', 'Vérifiez qu’il reste au moins une page à conserver.', `Cliquez sur ${PROCESS_LABEL.fr} et téléchargez le PDF élagué.`],
      ['Supprimez rapidement les pages arrière blanches des scanners recto verso de bureau.', 'Retirez les annexes confidentielles avant de partager un résumé à l’extérieur.', 'L’original n’est jamais écrasé ; vérifiez l’aperçu avant de partager.'],
      'Copie rapide de pages ; convient jusqu’à 50 MB dans un navigateur de bureau standard.',
      [{ q: 'Puis-je annuler une sélection avant l’enregistrement ?', a: 'Oui. Cliquez à nouveau sur la vignette marquée pour conserver la page avant de lancer l’outil.' }, { q: 'Puis-je supprimer toutes les pages d’un PDF ?', a: 'Non. Il faut en conserver au moins une pour produire un PDF valide.' }, { q: 'La suppression de pages réduit-elle la taille du fichier ?', a: 'Généralement oui, surtout si vous retirez des pages numérisées ou riches en images.' }],
    ),
    compress: localizedBody(
      ['Ajoutez un ou plusieurs PDF dans la zone ci-dessus.', 'Choisissez Low (meilleure netteté), Medium (équilibré) ou High (fichier minimal).', `Cliquez sur ${PROCESS_LABEL.fr} pour réencoder localement les images volumineuses.`, 'Comparez les tailles avant/après et téléchargez la copie la plus petite.'],
      ['DropPDF ne fournit jamais un fichier plus gros : l’original est conservé si le résultat augmente.', 'Essayez Medium pour les certificats numérisés ou les courriels, puis High pour une limite stricte de portail.', 'Pour les PDF de plus de 25 MB ou 50 pages, séparez-les d’abord pour réduire l’usage mémoire.'],
      'Chaque page est rendue en mémoire dans le navigateur pour réencoder les images ; idéalement 25 MB ou 50 pages maximum par traitement.',
      [{ q: 'Compress peut-il agrandir mon PDF ?', a: 'Non. DropPDF compare les tailles et garde automatiquement l’original s’il est plus petit.' }, { q: 'Pourquoi un court PDF texte diminue-t-il si peu ?', a: 'Le texte vectoriel numérique est déjà compact ; la compression aide surtout les scans et documents riches en photos.' }, { q: 'Le niveau High nuit-il à la lisibilité ?', a: 'High réduit davantage la qualité des images. Zoomez sur les petits caractères dans l’aperçu avant un envoi officiel.' }],
    ),
    imagesToPdf: localizedBody(
      ['Ajoutez une ou plusieurs images JPG, PNG ou WebP dans l’espace ci-dessus.', 'Choisissez le format de page (A4, US Letter ou Fit to Image), l’orientation et la marge.', 'Ordonnez les images comme vous souhaitez les voir dans le PDF.', `Cliquez sur ${PROCESS_LABEL.fr} et téléchargez le PDF obtenu.`],
      ['Choisissez Fit to Image pour conserver les dimensions exactes d’une capture sans bordure blanche.', 'Auto orientation adapte chaque photo portrait ou paysage à la page.', 'Réduisez d’abord dans Image Utilities les photos de plus de 25 MP si vous en assemblez des dizaines.'],
      'Vérifie la taille cumulée et le nombre d’images (alerte à 100 MB ou 50 images), ainsi que 25 MP par photo.',
      [{ q: 'Quels formats d’image sont acceptés ?', a: 'JPG/JPEG, PNG et WebP sont acceptés, même mélangés dans le même PDF.' }, { q: 'Les photos garderont-elles l’ordre choisi ?', a: 'Oui. Chaque image devient une page selon l’ordre affiché avant le traitement.' }, { q: 'Mes photos sont-elles envoyées pour créer le PDF ?', a: 'Non. Chaque image est intégrée directement au PDF dans votre navigateur.' }],
    ),
    powerpointToPdf: localizedBody(
      ['Déposez ci-dessus une présentation PowerPoint (.pptx ou .ppt).', 'Choisissez le format (A4 ou US Letter), la résolution DPI (150/200) et le mode de sortie.', `Cliquez sur ${PROCESS_LABEL.fr} pour exporter localement sans rien téléverser.`, 'Vérifiez l’aperçu PDF, le moteur utilisé ou Fidelity Report puis téléchargez.'],
      ['Sur ordinateur Windows ou Linux, Microsoft Office ou LibreOffice locaux sont utilisés automatiquement pour une fidélité optimale.', 'Dans le navigateur ou en mode de secours, le moteur intégré convertit les .pptx hors ligne avec les polices Noto et Liberation.', 'Les macros et liens externes sont désactivés et le fichier source reste intact.'],
      'Dans le navigateur, privilégiez 20 Mo maximum par présentation ; l’application bureau avec Microsoft Office ou LibreOffice gère mieux les gros diaporamas.',
      [{ q: 'Quels formats PowerPoint sont pris en charge ?', a: 'Le format .pptx fonctionne sur web et bureau ; les anciens .ppt nécessitent Microsoft Office ou LibreOffice locaux sur bureau.' }, { q: 'Utilise-t-il Microsoft Office ou LibreOffice installés ?', a: 'Oui, l’application bureau Windows et Linux exécute localement Microsoft Office ou LibreOffice en arrière-plan sans macros.' }, { q: 'Et si aucun des deux n’est installé ?', a: 'DropPDF bascule automatiquement sur le moteur de base intégré et indique qu’installer Office ou LibreOffice améliore la mise en page.' }],
    ),
    excelToPdf: localizedBody(
      ['Déposez ci-dessus un classeur Excel (.xlsx, .xls) ou CSV (.csv).', 'Sélectionnez les feuilles, puis réglez l’ajustement sur une page en largeur, le quadrillage, les en-têtes répétés et l’orientation.', `Cliquez sur ${PROCESS_LABEL.fr} pour convertir localement sans envoyer vos tableaux.`, 'Contrôlez le PDF obtenu, le moteur affiché ou Fidelity Report et enregistrez-le.'],
      ['Activez l’ajustement sur une page de large et le mode Paysage pour les tableaux financiers larges.', 'Sur ordinateur Windows ou Linux, Microsoft Office ou LibreOffice préservent zones d’impression et graphiques.', 'Sur le web ou en mode de base, SheetJS et les polices Noto/Liberation génèrent le PDF hors ligne.'],
      'Dans le navigateur, privilégiez 20 Mo maximum par classeur ; ajustez sur une page de large pour éviter la coupure des colonnes.',
      [{ q: 'Quels formats Excel sont acceptés ?', a: 'DropPDF traite .xlsx, .xls et .csv directement sur votre appareil.' }, { q: 'Excel ou LibreOffice locaux sont-ils utilisables sur bureau ?', a: 'Oui, l’app bureau standard Windows et Linux les exécute en arrière-plan avec macros et liens externes désactivés.' }, { q: 'Que se passe-t-il sur le web ou sans Office ?', a: 'Le moteur local de base assure la conversion en mémoire et recommande l’application bureau avec Office ou LibreOffice pour un meilleur rendu.' }],
    ),
    officeToPdf: localizedBody(
      ['Déposez ci-dessus un fichier Word, Excel, CSV, TXT ou Markdown.', 'Choisissez Selectable Text ou Exact Look (Image), ainsi que A4 ou US Letter.', 'Pour Excel, sélectionnez les feuilles et réglez Fit to one page wide, le quadrillage ou les en-têtes répétés.', 'Lancez la conversion et consultez Fidelity Report avant de télécharger le PDF.'],
      ['Les pages contenant des caractères gujarati ou hindi, ou des effets CSS complexes, passent en Exact Look pour préserver leur apparence.', 'Le rendu utilise les polices Noto et Liberation intégrées, sans CDN externe.', 'Activez la couche OCR searchable facultative sur les pages Exact Look si vous voulez garder du texte sélectionnable.'],
      'Dans le navigateur, privilégiez 20 MB maximum par document Office ; consultez Conversion Fidelity Report pour les pages basculées automatiquement.',
      [{ q: 'Quels formats Office et texte fonctionnent ?', a: 'DropPDF prend en charge directement sur l’appareil .docx, .xlsx, .xls, .csv, .txt et .md.' }, { q: 'Les grandes tables Excel tiennent-elles correctement sur une page ?', a: 'Activez Fit sheet to one page wide et choisissez paysage pour éviter les coupures de colonnes.' }, { q: 'Le résultat correspond-il exactement à Microsoft Office ?', a: 'Pas toujours pour les thèmes Word complexes ou les formes flottantes ; utilisez Exact Look et vérifiez Fidelity Report.' }],
    ),
    pdfToImages: localizedBody(
      ['Déposez un PDF dans l’espace de travail ci-dessus.', 'Choisissez PNG (texte et traits nets) ou JPG (photos plus légères), puis 72, 150 ou 300 DPI.', 'Activez ZIP bundling pour exporter un document de plusieurs pages.', `Cliquez sur ${PROCESS_LABEL.fr} et enregistrez les images des pages.`],
      ['150 DPI suffit pour écrans, courriels et la plupart des formulaires Web tout en économisant la mémoire.', 'Réservez 300 DPI à l’impression ou à l’archivage des détails, surtout pour les PDF courts.', 'Choisissez PNG pour le texte noir et blanc, les certificats et les schémas.'],
      'Au-delà de 200 DPI, chaque page utilise nettement plus de mémoire navigateur ; convient jusqu’à 20 MB ou 30 pages.',
      [{ q: 'Pour une page très textuelle, choisir PNG ou JPG ?', a: 'PNG garde des contours nets sans artefacts ; JPG convient aux photos si vous voulez des fichiers plus petits.' }, { q: 'Pourquoi 300 DPI est-il plus lent sur les grands PDF ?', a: 'Doubler le DPI quadruple le nombre de pixels rendus par page en mémoire.' }, { q: 'Puis-je télécharger toutes les pages dans un seul fichier ?', a: 'Oui. Laissez l’export ZIP activé pour réunir toutes les pages rendues dans une archive.' }],
    ),
    extractText: localizedBody(
      ['Ajoutez un ou plusieurs PDF numériques dans l’outil.', 'Vous pouvez activer les titres séparateurs (--- Page N ---).', `Cliquez sur ${PROCESS_LABEL.fr} pour extraire localement tout le texte intégré.`, 'Prévisualisez le résultat ou téléchargez le fichier .txt.'],
      ['Convient surtout aux PDF numériques dont le texte peut être sélectionné à la souris.', 'Si le texte extrait est vide, le PDF est probablement un scan : utilisez OCR.', 'Les séparateurs facilitent la citation et la recherche des numéros de page dans un éditeur de texte.'],
      'Lit localement les flux de texte intégrés au PDF ; convient jusqu’à 20 MB ou 50 pages dans les navigateurs standard.',
      [{ q: 'Pourquoi le .txt est-il vide avec mon PDF numérisé ?', a: 'Les PDF numérisés contiennent des images de pages, pas de vrais caractères. Utilisez OCR (Searchable PDF) pour les reconnaître.' }, { q: 'Les polices, couleurs et caractères gras sont-ils conservés ?', a: 'Non. Extract Text fournit du texte UTF-8 brut (.txt) ; essayez PDF to Word pour un résultat formaté.' }, { q: 'Puis-je extraire le texte de plusieurs PDF à la fois ?', a: 'Oui. La sélection multiple permet d’extraire plusieurs documents en un traitement.' }],
    ),
    ocr: localizedBody(
      ['Ajoutez une numérisation PDF ou une photo JPG, PNG ou WebP ci-dessus.', 'Choisissez le pack English, Hindi, Gujarati, English+Hindi ou English+Gujarati.', 'Choisissez un PDF searchable, un fichier .txt brut, ou les deux.', `Cliquez sur ${PROCESS_LABEL.fr} et attendez la reconnaissance locale (~1–3 s par page).`],
      ['Les packs English, Hindi et Gujarati intégrés tournent sur le CPU sans téléversement.', 'Des scans droits, bien éclairés et contrastés offrent la meilleure reconnaissance.', 'Séparez d’abord les scans de plus de 20 pages si la mémoire du téléphone ou du navigateur est limitée.'],
      'L’OCR local prend généralement ~1–3 secondes par page (davantage avec deux langues) ; convient jusqu’à 10 MB ou 20 pages.',
      [{ q: 'Quelles langues l’OCR DropPDF reconnaît-il ?', a: 'Les packs locaux couvrent English, Hindi et Gujarati, avec les modes combinés English+Hindi et English+Gujarati.' }, { q: 'L’OCR fonctionne-t-il sur les photos de téléphone ?', a: 'Oui. Ajoutez au choix un PDF numérisé ou des images PNG, JPG et WebP.' }, { q: 'Le document est-il envoyé à un service OCR cloud ?', a: 'Non. La reconnaissance tourne localement en WebAssembly ; pièces d’identité, factures et lettres restent privées.' }],
    ),
    pdfToWord: localizedBody(
      ['Ajoutez un PDF dans l’espace de travail.', 'Choisissez Auto, Editable Layout, Hybrid (Keep Design), Exact Layout ou Plain Text.', 'Configurez éventuellement des modes par page (par exemple 1:hybrid, 2:editable) ou la vérification visuelle.', 'Lancez la conversion, consultez Conversion Fidelity Report et téléchargez le .docx.'],
      ['Choisissez Hybrid pour les factures, prospectus et certificats avec blocs colorés, logos, bordures ou filigranes.', 'Utilisez Editable pour les rapports et articles avec paragraphes fluides, titres et tableaux Word.', 'Auto détecte les pages scannées et lance l’OCR local, avec option de garder l’image derrière le texte.'],
      'Hybrid et Exact rendent une couche d’arrière-plan à 150 DPI par page ; convient jusqu’à 20 MB ou 50 pages.',
      [{ q: 'Le document Word sera-t-il identique au PDF ?', a: 'La conversion dans le navigateur ne peut pas être parfaite pour chaque PDF. Consultez Fidelity Report et choisissez Hybrid ou Exact si la similitude est faible.' }, { q: 'Peut-il traiter les PDF numérisés ?', a: 'Oui. Auto lance l’OCR local pour que le document Word obtenu contienne du texte sélectionnable.' }, { q: 'Que fait le mode Hybrid différemment ?', a: 'Il place un fond visuel sans texte, qui préserve bordures, couleurs et logos, derrière le texte Word modifiable.' }],
    ),
    pdfToExcel: localizedBody(
      ['Ajoutez ci-dessus un PDF numérique contenant des tableaux.', 'Choisissez si chaque page doit occuper sa propre feuille dans le classeur.', `Cliquez sur ${PROCESS_LABEL.fr} pour détecter localement lignes et colonnes grâce aux coordonnées du texte.`, 'Téléchargez le classeur .xlsx et vérifiez les nombres dans Excel ou LibreOffice.'],
      ['Fonctionne mieux avec des PDF numériques nets : relevés bancaires, horaires et factures.', 'Pour un tableau numérisé, lancez OCR d’abord afin de rendre les coordonnées sélectionnables.', 'Vérifiez les cellules fusionnées, signes négatifs et totaux après l’import des données financières.'],
      'Extrait les positions des tableaux dans la mémoire du navigateur ; idéalement jusqu’à 20 MB ou 50 pages.',
      [{ q: 'Peut-il convertir des relevés bancaires de plusieurs pages ?', a: 'Oui. Exportez toutes les pages dans une feuille ou placez chaque page dans un onglet Excel distinct.' }, { q: 'Fonctionne-t-il sur les images numérisées de tableaux ?', a: 'Pas directement. Convertissez d’abord le scan en PDF searchable avec OCR, puis lancez PDF to Excel.' }, { q: 'Mes données financières sont-elles envoyées ailleurs ?', a: 'Jamais. La détection des tableaux et la création du .xlsx restent sur votre appareil.' }],
    ),
    protect: localizedBody(
      ['Déposez le PDF à protéger dans l’espace supérieur.', 'Saisissez un mot de passe d’ouverture et, facultativement, un mot de passe owner pour les permissions.', 'Choisissez si les lecteurs peuvent imprimer, copier le texte ou modifier le document.', 'Chiffrez localement avec qpdf WebAssembly intégré, puis téléchargez le résultat.'],
      ['Conservez le mot de passe ailleurs que dans le fichier : un mot de passe oublié est irrécupérable.', 'Les mots de passe ne sont ni journalisés, ni enregistrés dans les paramètres, ni transmis.', 'Chiffrez fiches de paie, scans d’identité et déclarations fiscales avant envoi ou archivage sur clé USB.'],
      'Fonctionne localement avec qpdf WebAssembly ; idéalement jusqu’à 100 MB (limite stricte de 400 MB sur ordinateur).',
      [{ q: 'Quel niveau de chiffrement est utilisé ?', a: 'DropPDF applique localement le chiffrement PDF AES-256 avec qpdf WebAssembly intégré.' }, { q: 'Puis-je récupérer le PDF si j’oublie le mot de passe ?', a: 'Non. Sans serveur ni stockage du mot de passe, les mots de passe perdus ne peuvent pas être récupérés.' }, { q: 'Verrouiller le PDF empêche-t-il les captures d’écran ?', a: 'Non. Aucun droit PDF n’empêche de photographier ou capturer un écran déjà visible.' }],
    ),
    unlock: localizedBody(
      ['Déposez ci-dessus le PDF protégé par mot de passe.', 'Saisissez le mot de passe valide nécessaire pour ouvrir le fichier.', 'Cliquez sur « Traiter les fichiers » pour le déchiffrer localement avec qpdf WebAssembly.', 'Téléchargez la copie déverrouillée pour la fusionner, l’imprimer ou l’archiver.'],
      ['Pratique pour les relevés bancaires ou factures qui demandent le même mot de passe à chaque ouverture.', 'Le mot de passe reste uniquement en mémoire locale le temps de cette opération et n’est pas enregistré.', 'Gardez la copie verrouillée d’origine en sauvegarde si le document est sensible.'],
      'Fonctionne localement avec qpdf WebAssembly ; idéalement jusqu’à 100 MB (limite stricte de 400 MB sur ordinateur).',
      [{ q: 'DropPDF peut-il déverrouiller un PDF si j’ai oublié son mot de passe ?', a: 'Non. Vous devez fournir le mot de passe valide ; DropPDF ne casse ni ne contourne les mots de passe inconnus.' }, { q: 'Le déverrouillage change-t-il la qualité ou les polices ?', a: 'Non. Le déchiffrement est sans perte et conserve textes, éléments vectoriels et images.' }, { q: 'Mon mot de passe est-il envoyé à un serveur ?', a: 'Jamais. Le PDF et son mot de passe restent entièrement dans votre navigateur.' }],
    ),
    watermark: localizedBody(
      ['Ajoutez un ou plusieurs PDF dans l’espace supérieur.', 'Choisissez un filigrane texte (CONFIDENTIAL ou COPY, par exemple) ou importez un logo PNG/JPG.', 'Réglez opacité, couleur, angle et emplacement (centre, coin ou grille répétée).', `Cliquez sur ${PROCESS_LABEL.fr} pour télécharger le PDF filigrané.`],
      ['Gardez une opacité d’environ 20–30 % pour laisser le texte sous-jacent lisible.', 'Un texte COPY lié à l’usage prévu protège les scans d’identité envoyés pour vérification.', 'Le mode par lot applique le même logo à plusieurs propositions.'],
      'Superposition directe avec pdf-lib ; convient jusqu’à 50 MB par PDF sur ordinateur.',
      [{ q: 'Puis-je utiliser un logo image plutôt que du texte ?', a: 'Oui. Importez un logo PNG ou JPG et placez-le sur toutes les pages avec l’opacité souhaitée.' }, { q: 'Puis-je répéter le filigrane sur toute la page ?', a: 'Oui. Choisissez la grille répétée pour disposer plusieurs marques diagonales.' }, { q: 'Le filigrane modifie-t-il mon original ?', a: 'Non. L’original reste intact et une nouvelle copie filigranée est créée.' }],
    ),
    pageNumbers: localizedBody(
      ['Ajoutez un ou plusieurs PDF dans l’espace supérieur.', 'Choisissez l’emplacement (haut ou bas ; gauche, centre ou droite).', 'Choisissez le format (1, Page 1 of N ou - 1 -) et le premier numéro.', `Cliquez sur ${PROCESS_LABEL.fr} et téléchargez le PDF numéroté.`],
      ['Réglez Start At pour numéroter les annexes ou chapitres distincts d’un rapport plus vaste.', 'La numérotation reste adaptée aux pages A4 et US Letter mélangées.', '« Page X of Y » en bas à droite ou au centre facilite les références sur papier.'],
      'Tampon léger de texte vectoriel ; convient jusqu’à 50 MB par PDF sur ordinateur.',
      [{ q: 'Puis-je commencer la numérotation à 5 plutôt qu’à 1 ?', a: 'Oui. Définissez le nombre de départ souhaité dans Start At avant le traitement.' }, { q: 'Les numéros masqueront-ils le texte du pied de page ?', a: 'Si le pied de page est déjà dense, choisissez un coin supérieur ou latéral.' }, { q: 'Fonctionne-t-il sur plusieurs PDF à la fois ?', a: 'Oui. Ajoutez plusieurs PDF pour appliquer une numérotation cohérente.' }],
    ),
    editMetadata: localizedBody(
      ['Ajoutez un PDF dans l’espace supérieur pour lire ses métadonnées actuelles.', 'Modifiez Title, Author, Subject ou Keywords séparés par des virgules, ou effacez-les pour protéger la vie privée.', `Cliquez sur ${PROCESS_ACTION_LABEL.fr} pour enregistrer les métadonnées dans une nouvelle copie PDF.`, 'Téléchargez le fichier actualisé.'],
      ['Remplacez les noms génériques comme « Document1.docx » avant de publier un manuel ou un CV.', 'Effacer Author supprime les noms personnels intégrés par les traitements de texte.', 'Le contenu des pages, les annotations et la qualité visuelle restent inchangés.'],
      'Réécriture rapide des métadonnées ; convient jusqu’à 50 MB dans les navigateurs de bureau standard.',
      [{ q: 'Effacer les métadonnées change-t-il l’apparence des pages ?', a: 'Non. Seuls les champs d’information invisibles du document PDF sont modifiés.' }, { q: 'Puis-je voir les métadonnées actuellement enregistrées ?', a: 'Oui. Title, Author, Subject et Keywords se chargent dès que vous ajoutez un PDF.' }, { q: 'Cela supprime-t-il aussi les coordonnées GPS des photos ?', a: 'Pour les balises EXIF/GPS d’image, utilisez Image Utilities.' }],
    ),
    flatten: localizedBody(
      ['Ajoutez un ou plusieurs formulaires PDF remplis dans l’espace supérieur.', 'Laissez activé l’aplatissement interactif AcroForm.', `Cliquez sur ${PROCESS_ACTION_LABEL.fr} pour intégrer les valeurs des champs au contenu statique des pages.`, 'Téléchargez le PDF aplati et vérifiez que chaque réponse s’affiche correctement.'],
      ['Gardez une copie modifiable avant l’aplatissement pour corriger une éventuelle coquille.', 'L’aplatissement évite que les lecteurs PDF mobiles et imprimantes masquent les champs remplis.', 'Utile juste avant d’archiver des demandes ou formulaires de consentement terminés.'],
      'Aplatissement direct avec pdf-lib ; convient jusqu’à 50 MB par PDF sur ordinateur.',
      [{ q: 'Puis-je modifier les champs après aplatissement ?', a: 'Non. L’aplatissement convertit volontairement les champs remplissables en éléments statiques de page.' }, { q: 'Pourquoi les formulaires aplatis s’impriment-ils mieux ?', a: 'Certains lecteurs n’impriment pas les couches dynamiques ; les valeurs aplaties font partie de la page.' }, { q: 'Puis-je aplatir plusieurs formulaires en même temps ?', a: 'Oui. Ajoutez plusieurs PDF pour les traiter dans un seul lot.' }],
    ),
    annotate: localizedBody(
      ['Ajoutez un PDF dans la zone ci-dessus pour ouvrir l’éditeur de page.', 'Dessinez ou importez une signature/image, ajoutez du texte ou surlignez directement la page.', 'Réglez la taille (6–120 px correspondant aux points PDF), la police, le gras, la couleur, le zoom ou le déplacement par flèches.', `Cliquez sur ${SAVE_ACTION_LABEL.fr} pour télécharger une nouvelle copie signée et annotée.`],
      ['Les signatures ajoutées sont des images visibles, pas des certificats numériques cryptographiques DSC/eSign.', 'Les images importées tiennent par défaut au centre dans 25 % de la largeur × 15 % de la hauteur de page.', 'À l’enregistrement, la taille du texte est convertie en points PDF selon l’échelle exacte de l’aperçu.'],
      'Même AnnotateEditor partagé sur le Web et le bureau ; convient jusqu’à 50 MB par PDF.',
      [{ q: 'Est-ce une signature numérique cryptographique certifiée par la loi ?', a: 'Non. Elle place une signature manuscrite visible ou une image ; ce n’est ni une DSC ni un eSign cryptographique certifié.' }, { q: 'La taille du texte restera-t-elle identique après l’enregistrement ?', a: 'Oui. Les pixels de l’aperçu sont convertis précisément en points PDF selon l’échelle active.' }, { q: 'Puis-je double-cliquer sur un texte posé pour le modifier ?', a: 'Oui. Double-cliquez pour le modifier en ligne ou déplacez les éléments sélectionnés avec les flèches.' }],
    ),
    imageUtilities: localizedBody(
      ['Ajoutez une ou plusieurs images PNG, JPG, WebP ou HEIC dans l’outil.', 'Choisissez Resize (dimensions en pixels), Compress (qualité/taille cible) ou Convert (PNG, JPG, WebP).', 'Laissez cochée l’option EXIF strip pour supprimer coordonnées GPS et métadonnées de l’appareil.', `Cliquez sur ${PROCESS_LABEL.fr} et téléchargez les images nettoyées.`],
      ['Supprimer EXIF/GPS avant publication enlève les coordonnées cachées de votre domicile ou bureau.', 'Convertir de grandes captures PNG en WebP réduit souvent beaucoup la taille tout en gardant des bords nets.', 'Le décodage HEIC dépend du navigateur : Safari le prend en charge nativement ; les autres peuvent nécessiter JPG ou PNG.'],
      'Contrôle la résolution en pixels de chaque image (alerte au-dessus de 30 MP, alerte forte au-dessus de 60 MP).',
      [{ q: 'Les balises de localisation GPS sont-elles vraiment supprimées ?', a: 'Oui. Le réencodage avec EXIF strip supprime coordonnées GPS, modèle d’appareil et métadonnées de capture.' }, { q: 'Puis-je imposer une largeur et une hauteur exactes pour un formulaire ?', a: 'Oui. Saisissez les dimensions en pixels et verrouillez les proportions si les deux mesures doivent être fixes.' }, { q: 'Les photos HEIC d’iPhone fonctionnent-elles partout ?', a: 'Cela dépend du navigateur. Safari lit HEIC directement ; d’autres peuvent nécessiter JPG ou PNG.' }],
    ),
    removeBackground: localizedBody(
      ['Ajoutez une photo JPG, PNG ou WebP dans l’outil ci-dessus.', 'Choisissez la qualité (Fast intégré hors ligne ou packs Balanced/High facultatifs), puis cliquez sur « Supprimer l’arrière-plan ».', 'Affinez les bords avec Threshold, Feather, Edge shift, Fill holes, Remove specks et Defringe, ou peignez avec Restore/Erase.', 'Exportez en PNG/WebP transparent, fond blanc/couleur unie ou JPG original flouté à la résolution complète.'],
      ['Preserve original resolution est activé par défaut : le masque s’agrandit aux pixels pleine résolution en respectant l’orientation EXIF.', 'Utilisez Before / After, zoom/pan et Undo/Redo pour retoucher cheveux fins ou lunettes.', 'Le modèle Fast (isnet_quint8) est intégré hors ligne ; les packs Balanced et High ne sont téléchargés que sur demande.'],
      'Fonctionne dans un Web Worker avec gestion des erreurs mémoire ; avertit au-dessus de 10 MP et fortement au-dessus de 25 MP.',
      [{ q: 'La suppression du fond réduit-elle la résolution de ma photo ?', a: 'Non. Avec Preserve original resolution activé (par défaut), le masque s’applique aux pixels originaux pleine résolution.' }, { q: 'Puis-je corriger les zones oubliées par le détourage automatique ?', a: 'Oui. Utilisez les pinceaux Restore et Erase réglables, avec zoom, déplacement, Undo et Redo.' }, { q: 'Le modèle de suppression d’arrière-plan fonctionne-t-il hors ligne ?', a: 'Oui. Le pack de segmentation Fast est fourni localement et découpe sans envoyer votre photo.' }],
    ),
  },
  ar: {
    merge: localizedBody(
      ['أضف ملفي PDF أو أكثر في المنطقة أعلاه أو اخترها من جهازك.', 'استخدم زري الأعلى والأسفل لضبط الترتيب المطلوب.', `انقر ${PROCESS_LABEL.ar} لدمج المستندات في ذاكرة الجهاز.`, 'عاين النتيجة أو نزّل ملف PDF جديداً.'],
      ['اجمع خطاب التقديم وإثباتات الهوية والنماذج في ملف واحد جاهز للإرسال.', 'إذا تجاوزت المجموعة 50 MB في المتصفح، فادمجها على دفعتين أصغر.', 'لا تتغير ملفات PDF الأصلية؛ ينشئ DropPDF ملفاً ناتجاً جديداً دائماً.'],
      'يُحسب الحد من الحجم الإجمالي لملفات PDF المختارة ويُخفض تلقائياً على الهواتف أو الأجهزة ذات الذاكرة المحدودة.',
      [{ q: 'هل يقلل الدمج جودة النص أو الصور؟', a: 'لا. تُنسخ الصفحات مباشرة مع الحفاظ على النص المتجهي والخطوط والصور الأصلية.' }, { q: 'هل يمكن دمج ملفات PDF بأحجام صفحات مختلفة؟', a: 'نعم. تحتفظ صفحات A4 وUS Letter والعمودية والأفقية بأبعادها.' }, { q: 'هل تُرفع ملفات PDF إلى خادم أثناء الدمج؟', a: 'أبداً. يجري الدمج بالكامل في المتصفح ويستمر حتى عند إيقاف Wi-Fi.' }],
    ),
    split: localizedBody(
      ['أضف ملف PDF واحداً إلى مساحة العمل أعلاه.', 'اختر Ranges (مثل 1-3, 5) أو Select (الصور المصغرة) أو Every Page.', 'فعّل ZIP bundle إذا كنت تفصل صفحات كثيرة في مرة واحدة.', `انقر ${PROCESS_LABEL.ar} ونزّل ملف PDF المستخرج أو أرشيف ZIP.`],
      ['استخدم Split أولاً إذا حذّرت Compress أو OCR أو PDF to Word من كبر المستند.', 'تتيح نطاقات مثل 1-2, 4, 8-10 استخراج فصول غير متجاورة دفعة واحدة.', 'تُنسخ الصفحات بلا إعادة ترميز، لذا تبقى واضحة وسريعة.'],
      'يعمل بسلاسة حتى 50 MB في متصفح سطح مكتب عادي؛ وتسمح الذاكرة الأكبر بملفات أكبر.',
      [{ q: 'هل يمكن استخراج صفحة واحدة من عقد طويل؟', a: 'نعم. أدخل رقمها في Ranges أو انقر صورتها المصغرة في وضع Select.' }, { q: 'هل سيتغير ملف PDF الأصلي؟', a: 'لا. يبقى الملف المصدر على جهازك وتُحفظ الصفحات المفصولة كملفات جديدة.' }, { q: 'هل يمكن تنزيل كل الصفحات المفصولة معاً؟', a: 'نعم. عند إنشاء عدة ملفات PDF، اجمعها في تنزيل ZIP واحد.' }],
    ),
    rotate: localizedBody(
      ['أضف ملف PDF واحداً أو أكثر إلى الأداة أعلاه.', 'اختر زاوية لجميع الصفحات أو انقر الصور المصغرة لتدوير صفحات محددة فقط.', `انقر ${PROCESS_LABEL.ar} لتحديث بيانات اتجاه الصفحات.`, 'نزّل نسخة PDF الجديدة بالاتجاه المصحح.'],
      ['صحح جدولاً أفقياً واحداً داخل تقرير عمودي بالنقر على صورته المصغرة.', 'يحدّث التدوير بيانات صفحة PDF دون إعادة ضغط النص أو الصور.', 'دوّر عدة ملفات PDF معاً عند ترتيب مجلدات الماسح الضوئي.'],
      'تعديل خفيف لبيانات المتجهات؛ مناسب حتى 50 MB لكل PDF في متصفحات سطح المكتب.',
      [{ q: 'هل يؤدي التدوير إلى ضبابية النص الممسوح ضوئياً؟', a: 'لا. يُحدّث علامة تدوير الصفحة مباشرة دون إعادة العرض أو خفض الجودة.' }, { q: 'هل أستطيع تدوير الصفحة 3 وحدها؟', a: 'نعم. انقر الصورة المصغرة للصفحة 3 لتدويرها بصورة مستقلة.' }, { q: 'هل يبقى التدوير في برامج عرض PDF الأخرى؟', a: 'نعم. تُحفظ بيانات التدوير القياسية في الملف الجديد وتتعرف عليها العوارض والطابعات.' }],
    ),
    reorder: localizedBody(
      ['أفلت ملف PDF في مساحة العمل لتوليد صور الصفحات المصغرة.', 'اسحب الصور إلى ترتيبها الجديد أو استخدم الأسهم على شاشات اللمس.', 'تحقق من التسلسل من الصفحة الأولى حتى الأخيرة.', `انقر ${PROCESS_LABEL.ar} ونزّل ملف PDF المعاد ترتيبه.`],
      ['مفيد لتصحيح المسح الذي خرج بترتيب عكسي من مغذي المستندات.', 'تبقى الخطوط والروابط والرسوم المتجهة الأصلية كما هي عند إعادة الترتيب.', 'لا يتغير الملف الأصلي ويمكنك البدء من جديد متى شئت.'],
      'تُحمّل الصور المصغرة عند الحاجة لتقليل الذاكرة؛ مناسب حتى 50 MB على سطح المكتب.',
      [{ q: 'هل تعمل إعادة الترتيب على الهواتف وشاشات اللمس؟', a: 'نعم. تتيح أزرار الأسهم، إلى جانب السحب والإفلات، نقل أي صفحة بسهولة.' }, { q: 'هل تُحفظ جودة الصفحة والتعليقات التوضيحية؟', a: 'نعم. تُنسخ الصفحات بترتيبها الجديد دون إعادة ضغط المستند.' }, { q: 'هل يمكن حذف صفحات أثناء إعادة الترتيب؟', a: 'افتح Delete Pages قبلها أو بعدها؛ وسيُتابع ملف العمل تلقائياً.' }],
    ),
    deletePages: localizedBody(
      ['أفلت ملف PDF المراد تقليمه في مساحة العمل أعلاه.', 'انقر كل صورة مصغرة تريد إزالتها لتحديدها للحذف.', 'تأكد من بقاء صفحة واحدة على الأقل.', `انقر ${PROCESS_LABEL.ar} ونزّل ملف PDF بعد التقليم.`],
      ['أزل بسرعة الصفحات الخلفية الفارغة التي تنتجها ماسحات المكتب مزدوجة الوجه.', 'احذف الملاحق السرية قبل مشاركة نسخة موجزة خارجياً.', 'لا يُستبدل الملف الأصلي؛ راجع المعاينة قبل المشاركة.'],
      'عملية نسخ صفحات سريعة؛ مناسبة حتى 50 MB في متصفحات سطح المكتب القياسية.',
      [{ q: 'هل يمكن التراجع عن تحديد صفحة قبل الحفظ؟', a: 'نعم. انقر الصورة المحددة مرة أخرى للإبقاء عليها قبل تشغيل الأداة.' }, { q: 'هل يمكن حذف كل صفحات PDF؟', a: 'لا. يجب أن تبقى صفحة واحدة على الأقل ليظل الناتج مستند PDF صالحاً.' }, { q: 'هل يؤدي حذف الصفحات إلى تقليل حجم الملف؟', a: 'غالباً نعم، خصوصاً عند إزالة صفحات ممسوحة ضوئياً أو غنية بالصور.' }],
    ),
    compress: localizedBody(
      ['أضف ملف PDF واحداً أو أكثر في المنطقة أعلاه.', 'اختر Low (أعلى وضوح) أو Medium (متوازن) أو High (أصغر حجم).', `انقر ${PROCESS_LABEL.ar} لإعادة ترميز صور الصفحات الكبيرة محلياً.`, 'قارن الحجم قبل المعالجة وبعدها ونزّل النسخة الأصغر.'],
      ['لا ينتج DropPDF ملفاً أكبر؛ إذ يحتفظ بالأصل تلقائياً إذا زاد حجم الناتج.', 'جرّب Medium للشهادات الممسوحة أو رسائل البريد، ثم High لحدود البوابات الصارمة.', 'قسّم ملفات PDF الأكبر من 25 MB أو 50 صفحة أولاً لتخفيف استهلاك الذاكرة.'],
      'تُعرض كل صفحة في ذاكرة المتصفح لإعادة ترميز الصور؛ الأنسب حتى 25 MB أو 50 صفحة في العملية.',
      [{ q: 'هل يمكن أن يجعل Compress ملف PDF أكبر؟', a: 'لا. يقارن DropPDF حجم الناتج بالأصل ويحتفظ بالأصل تلقائياً إذا كان أصغر.' }, { q: 'لماذا لا يصغر PDF قصير يحتوي نصاً فقط كثيراً؟', a: 'النص المتجهي الرقمي مضغوط أصلاً؛ ويكون الضغط أفيد للمسح الضوئي والوثائق كثيرة الصور.' }, { q: 'هل يؤثر ضغط High في وضوح القراءة؟', a: 'يخفض High جودة الصور بدرجة أكبر. كبّر النص الدقيق في المعاينة قبل إرسال النماذج الرسمية.' }],
    ),
    imagesToPdf: localizedBody(
      ['أضف صورة واحدة أو أكثر بصيغة JPG أو PNG أو WebP في مساحة العمل.', 'اختر حجم الصفحة (A4 أو US Letter أو Fit to Image) والاتجاه والهوامش.', 'رتب الصور بحسب ظهورها المرغوب كصفحات PDF.', `انقر ${PROCESS_LABEL.ar} ونزّل ملف PDF الناتج.`],
      ['اختر Fit to Image للحفاظ على أبعاد لقطة الشاشة دون هوامش بيضاء.', 'يطابق Auto orientation كل صورة عمودية أو أفقية مع الصفحة.', 'صغّر الصور الأكبر من 25 MP في Image Utilities قبل جمع عشرات الصور.'],
      'يفحص الحجم الإجمالي وعدد الصور (تحذير عند 100 MB أو 50 صورة)، إضافة إلى فحص 25 MP لكل صورة.',
      [{ q: 'ما تنسيقات الصور المقبولة؟', a: 'تُقبل JPG/JPEG وPNG وWebP، ويمكن خلطها في ملف PDF واحد.' }, { q: 'هل تبقى الصور بالترتيب الذي أختاره؟', a: 'نعم. تصبح كل صورة صفحة وفق التسلسل المعروض قبل المعالجة.' }, { q: 'هل تُرفع صوري لإنشاء ملف PDF؟', a: 'لا. تُضمّن كل صورة في PDF مباشرة داخل متصفحك.' }],
    ),
    powerpointToPdf: localizedBody(
      ['أضف عرض PowerPoint التقديمي (.pptx أو .ppt) في المساحة أعلاه.', 'اختر حجم الصفحة (A4 أو US Letter) والدقة (150/200 DPI) ووضع الإخراج.', `انقر ${PROCESS_LABEL.ar} للتصدير محلياً دون رفع الشرائح إلى أي خادم.`, 'عاين ملف PDF الناتج وتفقّد شارة المحرك أو Fidelity Report ثم نزّل الملف.'],
      ['على سطح مكتب Windows أو Linux، يُستخدم Microsoft Office أو LibreOffice المحليان تلقائياً عند توفرهما لدقة أعلى في التخطيط.', 'في المتصفح أو وضع الطوارئ، يحوّل المحرك المدمج ملفات .pptx دون اتصال مع خطوط Noto وLiberation المضمّنة.', 'تُعطّل وحدات الماكرو والروابط الخارجية دائماً ولا يُمس الملف الأصلي مطلقاً.'],
      'الأفضل حتى 20 م.ب لكل عرض في المتصفح؛ يدعم تطبيق سطح المكتب مع Microsoft Office أو LibreOffice العروض الكبيرة بثبات أفضل.',
      [{ q: 'ما تنسيقات PowerPoint المدعومة؟', a: 'يعمل تنسيق .pptx في الويب وسطح المكتب؛ بينما تتطلب ملفات .ppt القديمة وجود Microsoft Office أو LibreOffice محلياً على سطح المكتب.' }, { q: 'هل يستخدم Microsoft Office أو LibreOffice المثبتين؟', a: 'نعم، في تطبيق سطح المكتب لنظامي Windows وLinux يشغّلهما محلياً في الخلفية مع تعطيل الماكرو.' }, { q: 'ماذا يحدث إذا لم يكن أي منهما مثبتاً؟', a: 'ينتقل DropPDF تلقائياً إلى المحرك الأساسي المدمج ويعرض تنبيهاً بإمكانية تثبيت Microsoft Office أو LibreOffice لنتائج أدق.' }],
    ),
    excelToPdf: localizedBody(
      ['أضف ملف Excel (.xlsx أو .xls) أو CSV (.csv) في المساحة أعلاه.', 'اختر الأوراق واضبط الملاءمة لعرض صفحة واحدة وخطوط الشبكة وتكرار العناوين والاتجاه.', `انقر ${PROCESS_LABEL.ar} للتحويل محلياً دون رفع بياناتك.`, 'راجع معاينة PDF ومؤشر المحرك أو Fidelity Report ثم احفظ الملف.'],
      ['فعّل الملاءمة لعرض صفحة واحدة والاتجاه الأفقي للجداول المالية العريضة.', 'على سطح مكتب Windows وLinux، يحفظ Microsoft Office أو LibreOffice مناطق الطباعة والمخططات تلقائياً.', 'في المتصفح أو الوضع الأساسي، يحوّل SheetJS مع خطوط Noto/Liberation الجداول محلياً دون اتصال.'],
      'الأفضل حتى 20 م.ب لكل مصنف في المتصفح؛ استخدم الملاءمة لعرض صفحة واحدة لتفادي انقسام الأعمدة.',
      [{ q: 'ما تنسيقات Excel والجداول المقبولة؟', a: 'يدعم DropPDF ملفات .xlsx و.xls و.csv مباشرة على جهازك دون رفع البيانات.' }, { q: 'هل يمكن استخدام Excel أو LibreOffice المحليين على سطح المكتب؟', a: 'نعم، في تطبيق سطح المكتب القياسي لـ Windows وLinux يعملان في الخلفية مع تعطيل الماكرو والروابط الخارجية.' }, { q: 'ماذا في المتصفح أو عند عدم تثبيت Office؟', a: 'ينفّذ المحرك المحلي الأساسي التحويل داخل الذاكرة ويوصي بتطبيق سطح المكتب مع Office أو LibreOffice لتنسيق أفضل.' }],
    ),
    officeToPdf: localizedBody(
      ['أضف ملف Word أو Excel أو CSV أو TXT أو Markdown أعلاه.', 'اختر Selectable Text أو Exact Look (Image)، وحجم A4 أو US Letter.', 'في Excel، اختر الأوراق واضبط Fit to one page wide أو خطوط الشبكة أو العناوين المتكررة.', 'نفّذ التحويل وراجع Fidelity Report قبل تنزيل PDF.'],
      ['تنتقل الصفحات ذات تشكيل Gujarati أو Hindi أو تأثيرات CSS المعقدة إلى Exact Look للحفاظ على مظهرها.', 'يستخدم العرض خطوط Noto وLiberation المضمنة دون CDN خارجي.', 'فعّل طبقة OCR searchable الاختيارية لصفحات Exact Look إذا أردت نصاً قابلاً للتحديد.'],
      'الأفضل حتى 20 MB لكل مستند Office في المتصفح؛ راجع Conversion Fidelity Report للصفحات التي تغير وضعها تلقائياً.',
      [{ q: 'ما تنسيقات Office والنص المدعومة؟', a: 'يدعم DropPDF مباشرة على الجهاز .docx و.xlsx و.xls و.csv و.txt و.md.' }, { q: 'هل تلائم جداول Excel الكبيرة الصفحة جيداً؟', a: 'فعّل Fit sheet to one page wide واختر Landscape لتجنب تقسيم الأعمدة بشكل مزعج.' }, { q: 'هل يطابق Microsoft Office المكتبي تماماً؟', a: 'ليس دائماً مع سمات Word المعقدة أو الأشكال العائمة؛ استخدم Exact Look وراجع Fidelity Report.' }],
    ),
    pdfToImages: localizedBody(
      ['أضف ملف PDF واحداً إلى مساحة العمل أعلاه.', 'اختر PNG (نص وخطوط حادة) أو JPG (صور أصغر)، ثم 72 أو 150 أو 300 DPI.', 'فعّل ZIP bundling عند تصدير مستند متعدد الصفحات.', `انقر ${PROCESS_LABEL.ar} واحفظ صور الصفحات.`],
      ['يكفي 150 DPI للشاشات والبريد ومعظم نماذج الويب مع استهلاك أقل للذاكرة.', 'استخدم 300 DPI للطباعة أو حفظ التفاصيل فقط، خصوصاً للملفات القصيرة.', 'اختر PNG للنص الأسود والأبيض والشهادات والرسوم التخطيطية.'],
      'يستهلك DPI الأعلى من 200 ذاكرة متصفح أكبر بكثير لكل صفحة؛ المناسب حتى 20 MB أو 30 صفحة.',
      [{ q: 'أأختار PNG أم JPG لصفحة كثيرة النص؟', a: 'يحافظ PNG على حواف النص دون آثار ضغط؛ يناسب JPG صفحات الصور عند الحاجة إلى حجم أقل.' }, { q: 'لماذا يستغرق 300 DPI وقتاً أطول مع PDF كبير؟', a: 'مضاعفة DPI تزيد عدد البكسلات المعروضة لكل صفحة إلى أربعة أمثالها في الذاكرة.' }, { q: 'هل يمكن تنزيل كل الصفحات في ملف واحد؟', a: 'نعم. اترك تصدير ZIP مفعلاً لحفظ كل الصفحات المعروضة في أرشيف واحد.' }],
    ),
    extractText: localizedBody(
      ['أضف ملف PDF رقمياً واحداً أو أكثر إلى الأداة.', 'يمكنك تفعيل عناوين فواصل الصفحات (--- Page N ---).', `انقر ${PROCESS_LABEL.ar} لاستخراج النص المضمن محلياً.`, 'عاين الناتج أو نزّل ملف .txt.'],
      ['الأفضل لملفات PDF الرقمية التي يمكن تحديد نصها بالماوس.', 'إذا كان النص المستخرج فارغاً فغالباً الملف ممسوح ضوئياً؛ استخدم OCR.', 'تسهّل فواصل الصفحات الاقتباس والبحث عن أرقامها في محرر النصوص.'],
      'يقرأ تدفقات النص المضمنة في PDF محلياً؛ مناسب حتى 20 MB أو 50 صفحة في المتصفحات العادية.',
      [{ q: 'لماذا يكون ملف .txt فارغاً مع PDF ممسوح ضوئياً؟', a: 'يحتوي المسح على صور صفحات لا أحرف حقيقية. استخدم OCR (Searchable PDF) للتعرف على النص من الصور.' }, { q: 'هل يحتفظ بالخطوط والألوان والتنسيق العريض؟', a: 'لا. ينتج Extract Text نص UTF-8 عادياً (.txt)؛ جرّب PDF to Word للمخرجات المنسقة.' }, { q: 'هل يمكن استخراج النص من عدة ملفات PDF معاً؟', a: 'نعم. يتيح تحديد ملفات متعددة لاستخراج النص من عدة مستندات في تشغيل واحد.' }],
    ),
    ocr: localizedBody(
      ['أضف PDF ممسوحاً أو صورة JPG أو PNG أو WebP في المنطقة أعلاه.', 'اختر حزمة English أو Hindi أو Gujarati أو English+Hindi أو English+Gujarati.', 'حدد تصدير PDF searchable أو ملف .txt عادي أو كليهما.', `انقر ${PROCESS_LABEL.ar} وانتظر انتهاء التعرف محلياً (~1–3 ثوانٍ لكل صفحة).`],
      ['تعمل حزم English وHindi وGujarati المضمنة على CPU دون رفع الملفات.', 'تحقق أفضل دقة مع المسح المستقيم والإضاءة الجيدة والتباين الواضح.', 'قسّم المستندات الممسوحة التي تتجاوز 20 صفحة إذا قلت ذاكرة الهاتف أو المتصفح.'],
      'يستغرق OCR المحلي عادةً ~1–3 ثوانٍ لكل صفحة (أطول عند اختيار لغتين)؛ مناسب حتى 10 MB أو 20 صفحة.',
      [{ q: 'ما اللغات التي يدعمها OCR في DropPDF؟', a: 'يتضمن حزم OCR محلية لـ English وHindi وGujarati، مع وضعي English+Hindi وEnglish+Gujarati.' }, { q: 'هل يعمل OCR على صور الهاتف أيضاً؟', a: 'نعم. أضف PDF ممسوحاً أو صور PNG وJPG وWebP مباشرة إلى أداة OCR.' }, { q: 'هل يُرفع المستند الممسوح إلى خدمة OCR سحابية؟', a: 'لا. يعمل التعرف محلياً بـ WebAssembly، فتبقى الهويات والفواتير والرسائل خاصة.' }],
    ),
    pdfToWord: localizedBody(
      ['أضف ملف PDF إلى مساحة العمل أعلاه.', 'اختر Auto أو Editable Layout أو Hybrid (Keep Design) أو Exact Layout أو Plain Text.', 'اختياريّاً اضبط نمطاً لكل صفحة (مثل 1:hybrid, 2:editable) أو فعّل فحص التشابه البصري.', 'شغّل التحويل وراجع Conversion Fidelity Report ونزّل .docx.'],
      ['اختر Hybrid للفواتير والمنشورات والشهادات ذات المربعات الملونة أو الشعارات أو الحدود أو العلامات المائية.', 'استخدم Editable للتقارير والمقالات التي تحتاج فقرات متدفقة وعناوين وجداول Word.', 'يكشف Auto الصفحات الممسوحة ويشغّل OCR محلياً، مع إمكانية إبقاء صورة المسح خلف النص.'],
      'يعرض Hybrid وExact خلفية بدقة 150 DPI لكل صفحة؛ مناسب حتى 20 MB أو 50 صفحة.',
      [{ q: 'هل سيبدو مستند Word مطابقاً لـ PDF؟', a: 'لا يمكن للتحويل في المتصفح أن يطابق كل PDF تماماً. راجع Fidelity Report وانتقل إلى Hybrid أو Exact إذا كان التشابه منخفضاً.' }, { q: 'هل يتعامل مع ملفات PDF الممسوحة؟', a: 'نعم. يشغّل Auto OCR محلياً للصفحات الممسوحة كي يحتوي Word الناتج نصاً قابلاً للتحديد.' }, { q: 'ما المختلف في وضع Hybrid؟', a: 'يضع خلف النص القابل للتحرير خلفية مرئية خالية من النص تحفظ الحدود والألوان والشعارات.' }],
    ),
    pdfToExcel: localizedBody(
      ['أضف PDF رقمياً يحتوي جداول في المنطقة أعلاه.', 'اختر وضع كل صفحة PDF في ورقة عمل مستقلة داخل المصنف أم لا.', `انقر ${PROCESS_LABEL.ar} لاكتشاف الصفوف والأعمدة محلياً من إحداثيات النص.`, 'نزّل مصنف .xlsx وراجع الأرقام في Excel أو LibreOffice.'],
      ['يعمل أفضل مع PDF رقمية واضحة مثل كشوف الحساب والجداول الزمنية والفواتير.', 'للجداول الورقية الممسوحة، شغّل OCR أولاً ليصبح للنص إحداثيات قابلة للتحديد.', 'راجع الخلايا المدمجة والإشارات السالبة والمجاميع بعد استيراد الجداول المالية.'],
      'يستخرج مواقع الجداول مباشرة في ذاكرة المتصفح؛ الأفضل حتى 20 MB أو 50 صفحة.',
      [{ q: 'هل يمكنه تحويل كشوف حساب متعددة الصفحات؟', a: 'نعم. صدّر الصفحات كلها في ورقة واحدة أو ضع كل صفحة في علامة تبويب Excel مستقلة.' }, { q: 'هل يعمل على صور الجداول الممسوحة؟', a: 'ليس مباشرة. حوّل المسح أولاً إلى PDF searchable عبر OCR ثم شغّل PDF to Excel.' }, { q: 'هل تُرسل بياناتي المالية إلى أي مكان؟', a: 'أبداً. يجري اكتشاف الجداول وإنشاء .xlsx محلياً على جهازك.' }],
    ),
    protect: localizedBody(
      ['أضف ملف PDF المراد تأمينه إلى مساحة العمل أعلاه.', 'أدخل كلمة مرور الفتح، وكلمة مرور owner اختيارية لإعداد الأذونات.', 'حدد إمكانية طباعة المستند أو نسخ نصه أو تعديله.', 'شفّر محلياً باستخدام qpdf WebAssembly المضمن ثم نزّل الملف.'],
      ['احتفظ بنسخة من كلمة المرور خارج الملف؛ لا يمكن استعادة كلمة مرور منسية.', 'لا تُسجل كلمات المرور ولا تُحفظ في الإعدادات ولا تُرسل إلى أي جهة.', 'شفّر قسائم الرواتب وهويات المسح والإقرارات الضريبية قبل إرسالها أو أرشفتها على USB.'],
      'يعمل محلياً عبر qpdf WebAssembly؛ الأفضل حتى 100 MB (حد أقصى صارم 400 MB على متصفحات سطح المكتب).',
      [{ q: 'ما قوة التشفير المستخدمة؟', a: 'يطبق DropPDF تشفير PDF AES-256 محلياً باستخدام qpdf WebAssembly المضمن.' }, { q: 'هل يمكن استعادة PDF إذا نسيت كلمة المرور؟', a: 'لا. لعدم وجود خادم أو تخزين لكلمة المرور، لا يمكن استعادة كلمات المرور المفقودة.' }, { q: 'هل يمنع قفل PDF لقطات الشاشة؟', a: 'لا. لا يمنع أي إذن PDF تصوير أو التقاط شاشة يستطيع الشخص رؤيتها بالفعل.' }],
    ),
    unlock: localizedBody(
      ['أضف ملف PDF المحمي بكلمة مرور إلى المنطقة أعلاه.', 'أدخل كلمة المرور الصحيحة اللازمة لفتح الملف.', 'انقر «معالجة الملفات» لفك تشفير PDF محلياً عبر qpdf WebAssembly.', 'نزّل النسخة المفتوحة للدمج أو الطباعة أو الأرشفة.'],
      ['مفيد لكشوف الحساب أو الفواتير التي تطلب كلمة المرور نفسها عند كل فتح.', 'تُستخدم كلمة المرور في الذاكرة المحلية لهذه العملية فقط ولا تُحفظ.', 'احتفظ بالنسخة الأصلية المقفلة كنسخة احتياطية إذا كان المستند حساساً.'],
      'يعمل محلياً عبر qpdf WebAssembly؛ الأفضل حتى 100 MB (حد أقصى صارم 400 MB على متصفحات سطح المكتب).',
      [{ q: 'هل يستطيع DropPDF فتح PDF إذا نسيت كلمة المرور؟', a: 'لا. يجب توفير كلمة المرور الصحيحة؛ لا يكسر DropPDF كلمات مرور PDF المجهولة ولا يتجاوزها.' }, { q: 'هل يغير فك القفل جودة الصفحات أو الخطوط؟', a: 'لا. فك التشفير بلا فقد ويحافظ على النص والرسوم المتجهة والصور الأصلية.' }, { q: 'هل تُرسل كلمة مروري إلى خادم؟', a: 'أبداً. يبقى كل من PDF وكلمة المرور داخل المتصفح بالكامل.' }],
    ),
    watermark: localizedBody(
      ['أضف ملف PDF واحداً أو أكثر في مساحة العمل أعلاه.', 'اختر علامة نصية مثل CONFIDENTIAL أو COPY أو ارفع شعار PNG/JPG.', 'اضبط الشفافية واللون والزاوية والموقع (الوسط أو الزاوية أو شبكة متكررة).', `انقر ${PROCESS_LABEL.ar} ونزّل PDF ذي العلامة المائية.`],
      ['اجعل الشفافية نحو 20–30% كي يبقى النص أسفل العلامة واضحاً.', 'تساعد علامة COPY مع توضيح الغرض على حماية ملفات الهوية المقدمة للتحقق.', 'استخدم المعالجة المجمعة لتطبيق الشعار نفسه على عدة عروض.'],
      'طبقة مباشرة عبر pdf-lib؛ مناسبة حتى 50 MB لكل PDF على متصفحات سطح المكتب.',
      [{ q: 'هل يمكن وضع شعار صورة بدلاً من النص؟', a: 'نعم. ارفع شعار PNG أو JPG وضعه على جميع الصفحات بأي مستوى شفافية.' }, { q: 'هل يمكن تكرار العلامة على كامل الصفحة؟', a: 'نعم. اختر شبكة متكررة لوضع علامات مائلة متعددة.' }, { q: 'هل تغير العلامة المائية الملف الأصلي؟', a: 'لا. يبقى الأصل دون تغيير وتُنشأ نسخة PDF جديدة بعلامة مائية.' }],
    ),
    pageNumbers: localizedBody(
      ['أضف ملف PDF واحداً أو أكثر إلى مساحة العمل.', 'اختر الموضع أعلى أو أسفل والمحاذاة يساراً أو وسطاً أو يميناً.', 'حدد تنسيق الرقم (مثل 1 أو Page 1 of N أو - 1 -) ورقم البداية.', `انقر ${PROCESS_LABEL.ar} ونزّل PDF المرقّم.`],
      ['استخدم Start At لترقيم ملاحق أو فصول منفصلة من تقرير أكبر.', 'تعمل الترقيمات بسلاسة مع أحجام A4 وUS Letter المختلطة.', 'يسهل “Page X of Y” أسفل اليمين أو الوسط الرجوع إلى الصفحات في المراجعات المطبوعة.'],
      'ختم نص متجهي خفيف؛ مناسب حتى 50 MB لكل PDF في متصفحات سطح المكتب.',
      [{ q: 'هل يمكن بدء الترقيم من الصفحة 5 بدلاً من 1؟', a: 'نعم. اضبط Start At على أي رقم بداية قبل المعالجة.' }, { q: 'هل ستغطي أرقام الصفحات نص التذييل الموجود؟', a: 'اختر زاوية علوية أو جانبية إذا كان التذييل يحتوي نصاً كثيفاً.' }, { q: 'هل يعمل على عدة ملفات PDF معاً؟', a: 'نعم. أضف ملفات متعددة لتطبيق ترقيم موحد عليها.' }],
    ),
    editMetadata: localizedBody(
      ['أضف ملف PDF إلى مساحة العمل لقراءة حقول بياناته الحالية.', 'عدّل Title أو Author أو Subject أو Keywords مفصولة بفواصل، أو امسحها للخصوصية.', `انقر ${PROCESS_ACTION_LABEL.ar} لحفظ البيانات المحدّثة في نسخة PDF جديدة.`, 'نزّل الملف المحدّث.'],
      ['استبدل أسماء عامة مثل “Document1.docx” قبل نشر الأدلة أو السير الذاتية.', 'إزالة Author تحذف الأسماء الشخصية التي أدرجتها برامج معالجة النصوص.', 'لا يتغير محتوى الصفحات أو التعليقات التوضيحية أو الجودة المرئية.'],
      'إعادة كتابة سريعة للبيانات الوصفية؛ مناسبة حتى 50 MB في متصفحات سطح المكتب العادية.',
      [{ q: 'هل يغير مسح البيانات الوصفية مظهر الصفحات؟', a: 'لا. تتغير حقول معلومات مستند PDF المخفية فقط.' }, { q: 'هل يمكنني رؤية البيانات الوصفية المحفوظة حالياً؟', a: 'نعم. تُحمّل Title وAuthor وSubject وKeywords تلقائياً بمجرد إضافة PDF.' }, { q: 'هل يزيل هذا بيانات GPS من الصور؟', a: 'لإزالة وسوم EXIF/GPS من الصور، استخدم Image Utilities.' }],
    ),
    flatten: localizedBody(
      ['أضف نموذج PDF واحداً أو أكثر بعد تعبئته إلى مساحة العمل.', 'اترك تسطيح AcroForm التفاعلي مفعلاً.', `انقر ${PROCESS_ACTION_LABEL.ar} لدمج قيم الحقول في محتوى الصفحة الثابت.`, 'نزّل PDF المسطح وتحقق من ظهور كل إجابة بوضوح.'],
      ['احتفظ بنسخة قابلة للتحرير قبل التسطيح تحسباً لاكتشاف خطأ لاحقاً.', 'يمنع التسطيح عوارض PDF على الهواتف والطابعات من إخفاء إجابات النماذج المكتوبة.', 'مفيد قبل أرشفة الطلبات أو نماذج الموافقة المكتملة مباشرةً.'],
      'تسطيح مباشر عبر pdf-lib؛ مناسب حتى 50 MB لكل PDF في متصفحات سطح المكتب.',
      [{ q: 'هل يمكن تعديل حقول النموذج بعد التسطيح؟', a: 'لا. يحول التسطيح الحقول القابلة للتعبئة عمداً إلى رسومات ثابتة على الصفحة.' }, { q: 'لماذا تُطبع النماذج المسطحة بموثوقية أكبر؟', a: 'قد لا تطبع بعض العوارض طبقات النماذج الديناميكية؛ أما القيم المسطحة فتكون جزءاً من الصفحة.' }, { q: 'هل يمكن تسطيح عدة نماذج دفعة واحدة؟', a: 'نعم. أضف ملفات PDF متعددة لمعالجتها في دفعة واحدة.' }],
    ),
    annotate: localizedBody(
      ['أضف ملف PDF واحداً في المنطقة أعلاه لفتح محرر الصفحة المباشر.', 'ارسم توقيعاً أو ارفع صورة توقيع/شعار، وأضف نصاً أو تمييزاً على الصفحة.', 'اضبط الحجم (6–120 px بما يطابق نقاط PDF) والخط والعريض واللون والتكبير أو التحريك بالأسهم.', `انقر ${SAVE_ACTION_LABEL.ar} لتنزيل نسخة PDF جديدة موقعة ومعلّقاً عليها.`],
      ['التواقيع هنا صور مرئية وليست شهادات رقمية مشفرة DSC/eSign.', 'تتلاءم الصور المرفوعة افتراضياً في الوسط ضمن 25% من عرض الصفحة × 15% من ارتفاعها.', 'يتحول حجم النص عند الحفظ بدقة من مقياس المعاينة إلى نقاط PDF.'],
      'يستخدم AnnotateEditor المشترك نفسه على الويب وسطح المكتب؛ مناسب حتى 50 MB لكل PDF.',
      [{ q: 'هل هذا توقيع رقمي مشفر معتمد قانونياً؟', a: 'لا. يضع توقيعاً بخط اليد أو صورة مرئية على الصفحة؛ وليس DSC أو eSign مشفراً معتمداً.' }, { q: 'هل يبقى حجم النص نفسه تماماً بعد الحفظ؟', a: 'نعم. تتحول أحجام px في المعاينة بدقة إلى نقاط PDF باستخدام مقياس العرض النشط.' }, { q: 'هل يمكنني النقر المزدوج على نص موضوع لتحريره؟', a: 'نعم. انقره مرتين لتحريره مباشرة أو حرّك العناصر المحددة بمفاتيح الأسهم.' }],
    ),
    imageUtilities: localizedBody(
      ['أضف صورة PNG أو JPG أو WebP أو HEIC واحدة أو أكثر إلى الأداة.', 'اختر Resize (أبعاد البكسل) أو Compress (الجودة/الحجم المستهدف) أو Convert (PNG أو JPG أو WebP).', 'اترك مربع EXIF strip محدداً لإزالة إحداثيات GPS وبيانات الجهاز.', `انقر ${PROCESS_LABEL.ar} ونزّل الصور المنقحة.`],
      ['إزالة EXIF/GPS قبل نشر الصور تحذف إحداثيات المنزل أو المكتب المخفية.', 'غالباً ما يقلل تحويل لقطات PNG الكبيرة إلى WebP الحجم كثيراً مع الحفاظ على الحواف الواضحة.', 'يعتمد فك HEIC على المتصفح: يدعمه Safari أصلياً وقد تتطلب المتصفحات الأخرى JPG أو PNG.'],
      'يُفحص كل ملف حسب دقة البكسل (تحذير فوق 30 MP وتحذير شديد فوق 60 MP).',
      [{ q: 'هل تُزال فعلاً وسوم موقع GPS من الصور؟', a: 'نعم. تؤدي إعادة الترميز مع EXIF strip إلى حذف الإحداثيات وطراز الكاميرا وبيانات الالتقاط.' }, { q: 'هل يمكن ضبط عرض وارتفاع دقيقين لنموذج؟', a: 'نعم. أدخل أبعاد البكسل الدقيقة وفعّل قفل نسبة الأبعاد إذا أردت تثبيت القياسين.' }, { q: 'هل تعمل صور HEIC من iPhone في كل مكان؟', a: 'يعتمد ذلك على المتصفح. يدعم Safari HEIC مباشرة وقد تحتاج المتصفحات الأخرى JPG أو PNG.' }],
    ),
    removeBackground: localizedBody(
      ['أضف صورة JPG أو PNG أو WebP إلى الأداة أعلاه.', 'اختر الجودة (Fast مضمن دون اتصال أو حزم Balanced/High الاختيارية)، ثم انقر «إزالة الخلفية».', 'حسّن الحواف عبر منزلقات Threshold وFeather وEdge shift وFill holes وRemove specks وDefringe، أو استخدم Restore/Erase للرسم يدوياً.', 'صدّر PNG/WebP شفافاً أو خلفية بيضاء/بلون ثابت أو JPG للصورة الأصلية المموهة بالدقة الكاملة.'],
      ['يكون Preserve original resolution مفعلاً افتراضياً لتطبيق القناع على الدقة الكاملة مع مراعاة اتجاه EXIF.', 'استخدم Before / After والتكبير/التحريك وUndo/Redo لتنظيف الشعر الدقيق أو النظارات.', 'نموذج Fast (isnet_quint8) مضمن دون اتصال؛ ولا تُنزّل حزم Balanced وHigh الاختيارية إلا عند اختيارها.'],
      'يعمل داخل Web Worker مع معالجة ملائمة لنفاد الذاكرة؛ يحذر فوق 10 MP ويشدد التحذير فوق 25 MP.',
      [{ q: 'هل تقل دقة الصورة عند إزالة الخلفية؟', a: 'لا. عند تفعيل Preserve original resolution (افتراضياً)، يطبق القناع على وحدات البكسل الأصلية كاملة الدقة.' }, { q: 'هل يمكن إصلاح مواضع أخفق القص التلقائي في تحديدها؟', a: 'نعم. استخدم فرش Restore وErase القابلة لضبط الحجم والصلابة، مع التكبير والتحريك وUndo وRedo.' }, { q: 'هل يعمل نموذج إزالة الخلفية دون اتصال؟', a: 'نعم. حزمة Fast مجمعة محلياً، فتتم إزالة الخلفية دون رفع الصورة.' }],
    ),
  },
};

export type LocalizedToolPageContentByTool = Record<
  ToolId,
  Record<UiLanguage, ToolPageLocalizedBody>
>;

export const TOOL_PAGE_LOCALIZED_CONTENT: Record<
  ToolId,
  Record<UiLanguage, ToolPageLocalizedBody>
> = Object.fromEntries(
  (Object.keys(TOOL_PAGE_CONTENT) as ToolId[]).map((toolId) => [
    toolId,
    {
      en: {
        howTo: TOOL_PAGE_CONTENT[toolId].howTo,
        tips: TOOL_PAGE_CONTENT[toolId].tips,
        limitsNote: TOOL_PAGE_CONTENT[toolId].limitsNote,
        faq: TOOL_PAGE_CONTENT[toolId].faq,
      },
      ...Object.fromEntries(
        (Object.keys(TOOL_PAGE_BODY_TRANSLATIONS) as Exclude<UiLanguage, 'en'>[]).map((language) => [
          language,
          TOOL_PAGE_BODY_TRANSLATIONS[language][toolId],
        ]),
      ),
    },
  ]),
) as Record<ToolId, Record<UiLanguage, ToolPageLocalizedBody>>;

export function getToolPageContent(toolId: ToolId, language: UiLanguage = 'en'): ToolPageContent {
  if (language === 'en') return TOOL_PAGE_CONTENT[toolId];
  if (!isLanguagePackLoaded(language)) {
    throw new Error(`Tool page locale "${language}" must be loaded before content is requested.`);
  }
  const localized = TOOL_PAGE_LOCALIZED_CONTENT[toolId]?.[language];
  const toolCopy = getTranslations(language).tools[toolId];
  if (!localized || !toolCopy?.description) {
    throw new Error(`Missing required ${language} tool page content for "${toolId}".`);
  }
  return {
    ...localized,
    subtitle: toolCopy.description,
  };
}

export const TOOL_PAGE_LOCALIZED_HEADERS: Record<
  'hi',
  Record<ToolId, { h1: string; subtitle: string }>
> = {
  hi: {
    merge: {
      h1: 'PDF फ़ाइलें मर्ज करें (Merge PDF)',
      subtitle: 'कई PDF दस्तावेज़ों को अपने पसंदीदा क्रम में एक साफ़ फ़ाइल में जोड़ें—पूरी तरह आपके डिवाइस पर।',
    },
    split: {
      h1: 'PDF विभाजित करें (Split PDF)',
      subtitle: 'ज़रूरी पेज रेंज निकालें, थंबनेल चुनें या हर पेज को अलग PDF के रूप में सेव करें।',
    },
    rotate: {
      h1: 'PDF पेज घुमाएं (Rotate PDF)',
      subtitle: 'टेढ़े या उल्टे PDF पेज को 90°, 180° या 270° घुमाकर सही दिशा में करें।',
    },
    reorder: {
      h1: 'PDF पेज का क्रम बदलें (Reorder PDF)',
      subtitle: 'पेज थंबनेल को ड्रैग और ड्रॉप करके आगे-पीछे हुए PDF पेज को सही क्रम में लगाएं।',
    },
    deletePages: {
      h1: 'PDF से पेज हटाएं (Delete Pages)',
      subtitle: 'खाली या अतिरिक्त पेज को उनके थंबनेल पर क्लिक करके आसानी से हटाएं।',
    },
    compress: {
      h1: 'PDF फ़ाइल छोटी करें (Compress PDF)',
      subtitle: 'लो, मीडियम या हाई क्वालिटी विकल्प के साथ बड़ी PDF फ़ाइलों का आकार लोकल रूप से कम करें।',
    },
    imagesToPdf: {
      h1: 'इमेज से PDF बनाएं (Images to PDF)',
      subtitle: 'JPG, PNG या WebP फ़ोटो को एक साफ़ और प्रिंट करने योग्य PDF में जोड़ें।',
    },
    powerpointToPdf: {
      h1: 'PowerPoint से PDF बनाएं (.pptx/.ppt)',
      subtitle: 'PowerPoint (.pptx और .ppt) प्रस्तुतियों को बिना अपलोड किए स्थानीय रूप से PDF में बदलें।',
    },
    excelToPdf: {
      h1: 'Excel से PDF बनाएं (.xlsx/.xls)',
      subtitle: 'Excel (.xlsx, .xls, .csv) स्प्रेडशीट को बिना अपलोड किए साफ़ PDF में बदलें।',
    },
    officeToPdf: {
      h1: 'Word / Excel से PDF बनाएं',
      subtitle: 'Word (.docx), Excel (.xlsx/.xls/.csv) और टेक्स्ट फ़ाइलों को बिना अपलोड किए PDF में बदलें।',
    },
    pdfToImages: {
      h1: 'PDF से इमेज बनाएं (PDF to Images)',
      subtitle: 'हर PDF पेज को साफ़ PNG या JPG इमेज में बदलें और वैकल्पिक ZIP में डाउनलोड करें।',
    },
    extractText: {
      h1: 'PDF से टेक्स्ट निकालें (Extract Text)',
      subtitle: 'डिजिटल PDF पेज से चयन करने योग्य टेक्स्ट को साफ़ .txt फ़ाइल में निकालें।',
    },
    ocr: {
      h1: 'PDF और इमेज OCR (खोजने योग्य PDF)',
      subtitle: 'अंग्रेज़ी, हिंदी और गुजराती स्कैन फ़ाइलों से ऑफ़लाइन टेक्स्ट पहचानकर खोजने योग्य PDF बनाएं।',
    },
    pdfToWord: {
      h1: 'PDF से Word बनाएं (.docx)',
      subtitle: 'लेआउट सुरक्षित रखने वाले मोड और फ़िडेलिटी रिपोर्ट के साथ PDF को संपादन योग्य Word फ़ाइल में बदलें।',
    },
    pdfToExcel: {
      h1: 'PDF से Excel बनाएं (.xlsx)',
      subtitle: 'PDF टेबल की पंक्ति और कॉलम पहचानकर लोकल रूप से Excel (.xlsx) फ़ाइल में निर्यात करें।',
    },
    protect: {
      h1: 'PDF में पासवर्ड लगाएं (Protect PDF)',
      subtitle: 'qpdf WebAssembly से AES-256 एन्क्रिप्शन और अनुमतियों के साथ PDF सुरक्षित करें।',
    },
    unlock: {
      h1: 'PDF से पासवर्ड हटाएं (Unlock PDF)',
      subtitle: 'अपना ज्ञात पासवर्ड डालकर सुरक्षित PDF की अनलॉक कॉपी लोकल रूप से सेव करें।',
    },
    watermark: {
      h1: 'PDF पर वॉटरमार्क जोड़ें (Watermark)',
      subtitle: 'पारदर्शिता और कोण नियंत्रण के साथ हर पेज पर टेक्स्ट या लोगो वॉटरमार्क लगाएं।',
    },
    pageNumbers: {
      h1: 'PDF पेज नंबर जोड़ें (Page Numbers)',
      subtitle: 'हेडर या फ़ूटर में साफ़ और कस्टमाइज़ होने वाले पेज नंबर जोड़ें।',
    },
    editMetadata: {
      h1: 'PDF मेटाडेटा संपादित करें',
      subtitle: 'PDF का शीर्षक, लेखक, विषय और कीवर्ड गुण देखें, बदलें या साफ़ करें।',
    },
    flatten: {
      h1: 'PDF फ़ॉर्म फ़्लैटन करें (Flatten PDF)',
      subtitle: 'भरे हुए फ़ॉर्म फ़ील्ड और एनोटेशन को स्थायी रूप से स्थिर PDF पेज में बदलें।',
    },
    annotate: {
      h1: 'PDF पर साइन और एनोटेशन करें',
      subtitle: 'किसी भी PDF पेज पर हस्ताक्षर बनाएं या अपलोड करें, टेक्स्ट जोड़ें और हाइलाइट करें।',
    },
    imageUtilities: {
      h1: 'इमेज टूल्स (Resize, Compress, Convert)',
      subtitle: 'PNG, JPG और WebP इमेज का आकार बदलें, कंप्रेस करें, फ़ॉर्मेट बदलें और EXIF/GPS डेटा हटाएं।',
    },
    removeBackground: {
      h1: 'इमेज बैकग्राउंड हटाएं',
      subtitle: 'क्वालिटी प्रीसेट, मास्क स्लाइडर और टच-अप ब्रश से लोकल रूप से फ़ोटो का बैकग्राउंड हटाएं।',
    },
  },
};

export function getToolPageLocalizedHeader(
  toolId: ToolId,
  language: UiLanguage,
  fallbackH1: string,
): { h1: string; subtitle: string } {
  if (language === 'hi') {
    return TOOL_PAGE_LOCALIZED_HEADERS.hi[toolId];
  }
  if (language !== 'en') {
    if (!isLanguagePackLoaded(language)) {
      throw new Error(`Tool page locale "${language}" must be loaded before its header is requested.`);
    }
    const toolCopy = getTranslations(language).tools[toolId];
    if (!toolCopy?.name || !toolCopy.description) {
      throw new Error(`Missing required ${language} tool page header for "${toolId}".`);
    }
    return {
      h1: toolCopy.name,
      subtitle: toolCopy.description,
    };
  }
  return {
    h1: fallbackH1,
    subtitle: TOOL_PAGE_CONTENT[toolId].subtitle,
  };
}

export function formatAcceptedTypes(toolId: ToolId): string {
  const accepts = getToolById(toolId).accepts;
  const exts = Array.from(
    new Set(
      accepts
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.startsWith('.'))
        .map((s) => s.slice(1).toUpperCase()),
    ),
  );
  if (exts.length === 0) return 'Supported local files';
  return exts.join(', ');
}

export function getToolLimitGuidance(
  toolId: ToolId,
  language: UiLanguage = 'en',
): { summary: string; note?: string } {
  if (language !== 'en') {
    const cfg = TOOL_FILE_LIMITS[toolId];
    const parts: string[] = [];
    const copy = {
      hi: { warn: 'चेतावनी', strong: 'सख्त चेतावनी', max: 'अधिकतम', file: 'फ़ाइल', total: 'कुल', pages: 'पेज', images: 'इमेज', mp: 'MP' },
      zh: { warn: '警告', strong: '强警告', max: '上限', file: '文件', total: '合计', pages: '页', images: '张图片', mp: 'MP' },
      es: { warn: 'Aviso', strong: 'aviso alto', max: 'máximo', file: 'archivo', total: 'total', pages: 'páginas', images: 'imágenes', mp: 'MP' },
      fr: { warn: 'Alerte', strong: 'alerte forte', max: 'maximum', file: 'fichier', total: 'total', pages: 'pages', images: 'images', mp: 'MP' },
      ar: { warn: 'تحذير', strong: 'تحذير قوي', max: 'الحد الأقصى', file: 'ملف', total: 'الإجمالي', pages: 'صفحات', images: 'صور', mp: 'MP' },
    }[language];
    if (cfg.warnMB !== undefined) {
      let s = `${copy.warn} ${cfg.warnMB} MB`;
      if (cfg.strongMB !== undefined) s += ` · ${copy.strong} ${cfg.strongMB} MB`;
      if (cfg.hardMB !== undefined) s += ` · ${copy.max} ${cfg.hardMB} MB`;
      parts.push(`${s} (${cfg.checkTotalSize ? copy.total : copy.file})`);
    }
    if (cfg.warnPages !== undefined) parts.push(`${copy.warn} ${cfg.warnPages} ${copy.pages}${cfg.strongPages !== undefined ? ` · ${copy.strong} ${cfg.strongPages} ${copy.pages}` : ''}`);
    if (cfg.warnCount !== undefined) parts.push(`${copy.warn} ${cfg.warnCount} ${copy.images}${cfg.strongCount !== undefined ? ` · ${copy.strong} ${cfg.strongCount} ${copy.images}` : ''}`);
    if (cfg.warnMegapixels !== undefined) parts.push(`${copy.warn} >${cfg.warnMegapixels} ${copy.mp}${cfg.strongMegapixels !== undefined ? ` · ${copy.strong} >${cfg.strongMegapixels} ${copy.mp}` : ''}`);
    return { summary: parts.join(' · '), note: undefined };
  }
  return {
    summary: formatToolLimitSummary(toolId),
    note: TOOL_FILE_LIMITS[toolId].note,
  };
}

export function buildToolJsonLd(routeEntry: ToolRouteEntry): Record<string, unknown> {
  const content = TOOL_PAGE_CONTENT[routeEntry.id];
  const canonical = absoluteUrl(routeEntry.path);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: `${routeEntry.name} — ${SITE_NAME}`,
        url: canonical,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        description: routeEntry.description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'HowTo',
        name: `How to use ${routeEntry.name} in ${SITE_NAME}`,
        description: content.subtitle,
        step: content.howTo.map((text, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          text,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: content.faq.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };
}
