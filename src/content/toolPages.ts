import { formatToolLimitSummary, TOOL_FILE_LIMITS } from '../config/fileLimits';
import type { ToolRouteEntry } from '../config/routes';
import { absoluteUrl, SITE_NAME } from '../config/site';
import { getToolById } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';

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

export function getToolPageContent(toolId: ToolId): ToolPageContent {
  return TOOL_PAGE_CONTENT[toolId];
}

export const TOOL_PAGE_LOCALIZED_HEADERS: Record<
  'gu' | 'hi',
  Record<ToolId, { h1: string; subtitle: string }>
> = {
  gu: {
    merge: {
      h1: 'PDF ફાઇલો મર્જ કરો (Merge PDF)',
      subtitle: 'એકથી વધુ PDF દસ્તાવેજોને તમારા પસંદ કરેલા ક્રમમાં એક સ્વચ્છ ફાઇલમાં જોડો—સંપૂર્ણપણે તમારા ઉપકરણ પર.',
    },
    split: {
      h1: 'PDF વિભાજિત કરો (Split PDF)',
      subtitle: 'ચોક્કસ પેજ રેન્જ અલગ કરો, થંબનેલ્સ પસંદ કરો અથવા દરેક પેજને અલગ PDF તરીકે સાચવો.',
    },
    rotate: {
      h1: 'PDF પેજ ફેરવો (Rotate PDF)',
      subtitle: 'આડા કે ઊંધા PDF પેજને 90°, 180° અથવા 270° ફેરવીને યોગ્ય દિશામાં કરો.',
    },
    reorder: {
      h1: 'PDF પેજ ક્રમ બદલો (Reorder PDF)',
      subtitle: 'પેજ થંબનેલ્સને ડ્રેગ અને ડ્રોપ કરીને આડાઅવળા PDF પેજને યોગ્ય ક્રમમાં ગોઠવો.',
    },
    deletePages: {
      h1: 'PDF માંથી પેજ કાઢો (Delete Pages)',
      subtitle: 'ખાલી અથવા વધારાના પેજને તેમના થંબનેલ પર ક્લિક કરીને સરળતાથી દૂર કરો.',
    },
    compress: {
      h1: 'PDF ફાઇલ નાની કરો (Compress PDF)',
      subtitle: 'ઓછી, મધ્યમ અથવા ઉચ્ચ ગુણવત્તા વિકલ્પો સાથે મોટી PDF ફાઇલોનું કદ સ્થાનિક રીતે ઘટાડો.',
    },
    imagesToPdf: {
      h1: 'ઇમેજથી PDF બનાવો (Images to PDF)',
      subtitle: 'JPG, PNG અથવા WebP ફોટાને એક વ્યવસ્થિત અને પ્રિન્ટ કરી શકાય તેવી PDF માં જોડો.',
    },
    officeToPdf: {
      h1: 'Word / Excel થી PDF બનાવો',
      subtitle: 'Word (.docx), Excel (.xlsx/.xls/.csv) અને ટેક્સ્ટ ફાઇલોને અપલોડ કર્યા વિના PDF માં ફેરવો.',
    },
    pdfToImages: {
      h1: 'PDF થી ઇમેજ બનાવો (PDF to Images)',
      subtitle: 'દરેક PDF પેજને સ્પષ્ટ PNG અથવા JPG ઇમેજમાં ફેરવો અને વૈકલ્પિક ZIP તરીકે ડાઉનલોડ કરો.',
    },
    extractText: {
      h1: 'PDF માંથી ટેક્સ્ટ કાઢો (Extract Text)',
      subtitle: 'ડિજિટલ PDF પેજમાંથી પસંદ કરી શકાય તેવું ટેક્સ્ટ સ્વચ્છ .txt ફાઇલમાં બહાર કાઢો.',
    },
    ocr: {
      h1: 'PDF અને ઇમેજ OCR (શોધી શકાય તેવી PDF)',
      subtitle: 'અંગ્રેજી, હિન્દી અને ગુજરાતી સ્કેન કરેલી ફાઇલોમાંથી ઑફલાઇન ટેક્સ્ટ ઓળખીને શોધી શકાય તેવી PDF બનાવો.',
    },
    pdfToWord: {
      h1: 'PDF થી Word બનાવો (.docx)',
      subtitle: 'લેઆઉટ સાચવતા મોડ્સ અને ફિડેલિટી રિપોર્ટ સાથે PDF ને સંપાદનયોગ્ય Word ફાઇલમાં ફેરવો.',
    },
    pdfToExcel: {
      h1: 'PDF થી Excel બનાવો (.xlsx)',
      subtitle: 'PDF ટેબલની હરોળ અને કૉલમ ઓળખીને સ્થાનિક રીતે Excel (.xlsx) ફાઇલમાં નિકાસ કરો.',
    },
    protect: {
      h1: 'PDF માં પાસવર્ડ ઉમેરો (Protect PDF)',
      subtitle: 'qpdf WebAssembly વડે AES-256 એન્ક્રિપ્શન અને પરવાનગીઓ સાથે PDF સુરક્ષિત કરો.',
    },
    unlock: {
      h1: 'PDF નો પાસવર્ડ દૂર કરો (Unlock PDF)',
      subtitle: 'તમે જાણતા હો તે પાસવર્ડ દાખલ કરી સુરક્ષિત PDF ની અનલૉક કરેલી નકલ સ્થાનિક રીતે સાચવો.',
    },
    watermark: {
      h1: 'PDF પર વોટરમાર્ક ઉમેરો (Watermark)',
      subtitle: 'પારદર્શિતા અને ખૂણાના નિયંત્રણ સાથે દરેક પેજ પર ટેક્સ્ટ અથવા લોગો વોટરમાર્ક ઉમેરો.',
    },
    pageNumbers: {
      h1: 'PDF પેજ નંબર ઉમેરો (Page Numbers)',
      subtitle: 'હેડર અથવા ફૂટરમાં સ્વચ્છ અને કસ્ટમાઇઝ કરી શકાય તેવા પેજ નંબર ઉમેરો.',
    },
    editMetadata: {
      h1: 'PDF મેટાડેટા સંપાદિત કરો',
      subtitle: 'PDF નું શીર્ષક, લેખક, વિષય અને કીવર્ડ ગુણધર્મો જુઓ, બદલો અથવા સાફ કરો.',
    },
    flatten: {
      h1: 'PDF ફોર્મ ફ્લેટન કરો (Flatten PDF)',
      subtitle: 'ભરેલા ફોર્મ ફીલ્ડ્સ અને એનોટેશનને કાયમી રૂપે સ્થિર PDF પેજમાં સાચવો.',
    },
    annotate: {
      h1: 'PDF પર સહી અને એનોટેશન કરો',
      subtitle: 'કોઈપણ PDF પેજ પર સહી દોરો અથવા અપલોડ કરો, ટેક્સ્ટ ઉમેરો અને હાઇલાઇટ કરો.',
    },
    imageUtilities: {
      h1: 'ઇમેજ ટૂલ્સ (Resize, Compress, Convert)',
      subtitle: 'PNG, JPG અને WebP ઇમેજનું કદ બદલો, કમ્પ્રેસ કરો, ફોર્મેટ બદલો અને EXIF/GPS ડેટા દૂર કરો.',
    },
    removeBackground: {
      h1: 'ઇમેજ બેકગ્રાઉન્ડ દૂર કરો',
      subtitle: 'ગુણવત્તા પ્રીસેટ્સ, માસ્ક સ્લાઇડર્સ અને ટચ-અપ બ્રશ વડે સ્થાનિક રીતે ફોટાનું બેકગ્રાઉન્ડ હટાવો.',
    },
  },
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
  language: 'en' | 'gu' | 'hi',
  fallbackH1: string,
): { h1: string; subtitle: string } {
  if (language === 'gu' || language === 'hi') {
    return TOOL_PAGE_LOCALIZED_HEADERS[language][toolId];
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

export function getToolLimitGuidance(toolId: ToolId): { summary: string; note?: string } {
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
