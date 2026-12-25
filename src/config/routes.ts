import { ENCODE_SUBTOOLS, type EncodeGroupId } from '../encode/encodeCatalog';
import type { ToolCategory, ToolId } from '../engine/types';

export interface ToolRouteEntry {
  id: ToolId;
  slug: string;
  path: string;
  appPath: string;
  category: ToolCategory;
  name: string;
  title: string;
  description: string;
  h1: string;
  popular?: boolean;
}

export interface EncodeRouteEntry {
  id: string;
  slug: string;
  path: string;
  group: EncodeGroupId;
  name: string;
  title: string;
  description: string;
  h1: string;
}

export interface PageRouteEntry {
  id: 'home' | 'docs' | 'encode' | 'download' | 'privacy' | 'terms' | 'about' | 'contact';
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
}

export interface SearchableRoute {
  path: string;
  name: string;
  description: string;
  kind: 'page' | 'tool' | 'encode';
}

export const TOOL_ROUTES: ToolRouteEntry[] = [
  {
    id: 'merge',
    slug: 'merge-pdf',
    path: '/tools/merge-pdf',
    appPath: '/app/merge-pdf',
    category: 'organize',
    name: 'Merge PDFs',
    title: 'Merge PDF Online Free, No Upload | DropPDF',
    description: 'Combine multiple PDF files into one document in your browser. Free, fast, works offline, and your files never leave your device.',
    h1: 'Merge PDF Files Online',
    popular: true,
  },
  {
    id: 'split',
    slug: 'split-pdf',
    path: '/tools/split-pdf',
    appPath: '/app/split-pdf',
    category: 'organize',
    name: 'Split PDF',
    title: 'Split PDF Online Free, No Upload | DropPDF',
    description: 'Extract page ranges or burst every PDF page into separate files locally. Free, works offline, and your files never leave your device.',
    h1: 'Split PDF Pages Online',
    popular: true,
  },
  {
    id: 'rotate',
    slug: 'rotate-pdf',
    path: '/tools/rotate-pdf',
    appPath: '/app/rotate-pdf',
    category: 'organize',
    name: 'Rotate Pages',
    title: 'Rotate PDF Pages Free, No Upload | DropPDF',
    description: 'Rotate individual or all PDF pages by 90, 180, or 270 degrees in your browser. Works offline and your files never leave your device.',
    h1: 'Rotate PDF Pages',
  },
  {
    id: 'reorder',
    slug: 'reorder-pdf',
    path: '/tools/reorder-pdf',
    appPath: '/app/reorder-pdf',
    category: 'organize',
    name: 'Reorder Pages',
    title: 'Reorder PDF Pages Free, No Upload | DropPDF',
    description: 'Rearrange PDF pages visually with drag-and-drop thumbnails right in your browser. Works offline and your files never leave your device.',
    h1: 'Reorder PDF Pages',
  },
  {
    id: 'deletePages',
    slug: 'delete-pdf-pages',
    path: '/tools/delete-pdf-pages',
    appPath: '/app/delete-pdf-pages',
    category: 'organize',
    name: 'Delete Pages',
    title: 'Delete PDF Pages Free, No Upload | DropPDF',
    description: 'Remove unwanted pages from any PDF using quick visual thumbnails. Free, works offline, and your private files never leave your device.',
    h1: 'Delete PDF Pages',
  },
  {
    id: 'compress',
    slug: 'compress-pdf',
    path: '/tools/compress-pdf',
    appPath: '/app/compress-pdf',
    category: 'organize',
    name: 'Compress PDF',
    title: 'Compress PDF Free, No Upload | DropPDF',
    description: 'Reduce PDF file size with Low, Medium, or High quality settings directly in your browser. Works offline and files never leave your device.',
    h1: 'Compress PDF File Size',
    popular: true,
  },
  {
    id: 'imagesToPdf',
    slug: 'images-to-pdf',
    path: '/tools/images-to-pdf',
    appPath: '/app/images-to-pdf',
    category: 'convert-to-pdf',
    name: 'Images to PDF',
    title: 'Images to PDF Free, No Upload | DropPDF',
    description: 'Turn JPG, PNG, or WebP photos into a clean multi-page PDF locally in your browser. Works offline and your files never leave your device.',
    h1: 'Convert Images to PDF',
    popular: true,
  },
  {
    id: 'powerpointToPdf',
    slug: 'powerpoint-to-pdf',
    path: '/tools/powerpoint-to-pdf',
    appPath: '/app/powerpoint-to-pdf',
    category: 'convert-to-pdf',
    name: 'PowerPoint to PDF',
    title: 'PowerPoint to PDF Free, No Upload | DropPDF',
    description: 'Convert PowerPoint (.pptx) presentations into clean PDF documents locally without uploading. Works offline and files never leave your device.',
    h1: 'Convert PowerPoint to PDF',
    popular: true,
  },
  {
    id: 'excelToPdf',
    slug: 'excel-to-pdf',
    path: '/tools/excel-to-pdf',
    appPath: '/app/excel-to-pdf',
    category: 'convert-to-pdf',
    name: 'Excel to PDF',
    title: 'Excel to PDF Free, No Upload | DropPDF',
    description: 'Convert Excel (.xlsx/.xls/.csv) spreadsheets into formatted PDF pages locally in your browser. Works offline and files never leave your device.',
    h1: 'Convert Excel to PDF',
    popular: true,
  },
  {
    id: 'officeToPdf',
    slug: 'office-to-pdf',
    path: '/tools/office-to-pdf',
    appPath: '/app/office-to-pdf',
    category: 'convert-to-pdf',
    name: 'Office to PDF',
    title: 'Word & Excel to PDF, No Upload | DropPDF',
    description: 'Convert Word (.docx), Excel (.xlsx/.csv), and text files into PDFs locally in your browser. Works offline and files never leave your device.',
    h1: 'Convert Word & Excel to PDF',
  },
  {
    id: 'pdfToImages',
    slug: 'pdf-to-images',
    path: '/tools/pdf-to-images',
    appPath: '/app/pdf-to-images',
    category: 'convert-from-pdf',
    name: 'PDF to Images',
    title: 'PDF to JPG & PNG Free, No Upload | DropPDF',
    description: 'Render PDF pages into crisp PNG or JPG images with ZIP download directly in your browser. Works offline and files never leave your device.',
    h1: 'Convert PDF to Images',
  },
  {
    id: 'extractText',
    slug: 'extract-pdf-text',
    path: '/tools/extract-pdf-text',
    appPath: '/app/extract-pdf-text',
    category: 'convert-from-pdf',
    name: 'Extract Text',
    title: 'Extract Text from PDF, No Upload | DropPDF',
    description: 'Pull selectable text from PDF documents into a clean .txt file right in your browser. Works offline and your files never leave your device.',
    h1: 'Extract Text from PDF',
  },
  {
    id: 'ocr',
    slug: 'ocr-pdf',
    path: '/tools/ocr-pdf',
    appPath: '/app/ocr-pdf',
    category: 'convert-from-pdf',
    name: 'OCR (Searchable PDF)',
    title: 'OCR PDF Free Offline, No Upload | DropPDF',
    description: 'Recognize English, Hindi, and Gujarati text in scanned PDFs and images locally. Free, works offline, and your files never leave your device.',
    h1: 'OCR PDF to Searchable Text',
    popular: true,
  },
  {
    id: 'pdfToWord',
    slug: 'pdf-to-word',
    path: '/tools/pdf-to-word',
    appPath: '/app/pdf-to-word',
    category: 'convert-from-pdf',
    name: 'PDF to Word',
    title: 'PDF to Word Free, No Upload | DropPDF',
    description: 'Convert PDFs into editable Word (.docx) files with layout-aware modes right in your browser. Works offline and files never leave your device.',
    h1: 'Convert PDF to Word',
    popular: true,
  },
  {
    id: 'pdfToExcel',
    slug: 'pdf-to-excel',
    path: '/tools/pdf-to-excel',
    appPath: '/app/pdf-to-excel',
    category: 'convert-from-pdf',
    name: 'PDF to Excel',
    title: 'PDF to Excel Free, No Upload | DropPDF',
    description: 'Extract tables from PDFs into editable Excel (.xlsx) workbooks locally in your browser. Works offline and your files never leave your device.',
    h1: 'Convert PDF to Excel',
  },
  {
    id: 'protect',
    slug: 'protect-pdf',
    path: '/tools/protect-pdf',
    appPath: '/app/protect-pdf',
    category: 'edit-secure',
    name: 'Add Password',
    title: 'Protect PDF with Password Free | DropPDF',
    description: 'Encrypt PDFs with AES-256 open passwords and permission flags directly in your browser. Works offline and your files never leave your device.',
    h1: 'Password Protect PDF',
    popular: true,
  },
  {
    id: 'unlock',
    slug: 'unlock-pdf',
    path: '/tools/unlock-pdf',
    appPath: '/app/unlock-pdf',
    category: 'edit-secure',
    name: 'Remove Password',
    title: 'Unlock PDF Free, No Upload | DropPDF',
    description: 'Remove a PDF password you already know and save an unlocked copy locally in your browser. Works offline and files never leave your device.',
    h1: 'Unlock Password-Protected PDF',
  },
  {
    id: 'watermark',
    slug: 'watermark-pdf',
    path: '/tools/watermark-pdf',
    appPath: '/app/watermark-pdf',
    category: 'edit-secure',
    name: 'Watermark',
    title: 'Add Watermark to PDF, No Upload | DropPDF',
    description: 'Stamp custom text or image watermarks with opacity, angle, and placement in your browser. Works offline and your files never leave your device.',
    h1: 'Add Watermark to PDF',
  },
  {
    id: 'pageNumbers',
    slug: 'add-page-numbers',
    path: '/tools/add-page-numbers',
    appPath: '/app/add-page-numbers',
    category: 'edit-secure',
    name: 'Page Numbers',
    title: 'Add Page Numbers to PDF Free | DropPDF',
    description: 'Insert customizable page numbering into PDF headers or footers directly in your browser. Works offline and your files never leave your device.',
    h1: 'Add Page Numbers to PDF',
  },
  {
    id: 'editMetadata',
    slug: 'edit-pdf-metadata',
    path: '/tools/edit-pdf-metadata',
    appPath: '/app/edit-pdf-metadata',
    category: 'edit-secure',
    name: 'Metadata Editor',
    title: 'Edit PDF Metadata, No Upload | DropPDF',
    description: 'Inspect, update, or clear PDF Title, Author, Subject, and Keywords locally in your browser. Works offline and files never leave your device.',
    h1: 'Edit PDF Metadata',
  },
  {
    id: 'flatten',
    slug: 'flatten-pdf',
    path: '/tools/flatten-pdf',
    appPath: '/app/flatten-pdf',
    category: 'edit-secure',
    name: 'Flatten PDF',
    title: 'Flatten PDF Forms Free Offline | DropPDF',
    description: 'Bake interactive PDF form fields and annotations into static page content locally. Free, works offline, and your files never leave your device.',
    h1: 'Flatten PDF Forms',
  },
  {
    id: 'annotate',
    slug: 'sign-pdf',
    path: '/tools/sign-pdf',
    appPath: '/app/sign-pdf',
    category: 'edit-secure',
    name: 'Sign & Annotate',
    title: 'Sign & Annotate PDF, No Upload | DropPDF',
    description: 'Draw or upload a signature, add text, and highlight any PDF page directly in your browser. Works offline and files never leave your device.',
    h1: 'Sign & Annotate PDF',
    popular: true,
  },
  {
    id: 'imageUtilities',
    slug: 'image-utilities',
    path: '/tools/image-utilities',
    appPath: '/app/image-utilities',
    category: 'images',
    name: 'Image Utilities',
    title: 'Resize & Convert Images Offline | DropPDF',
    description: 'Resize, compress, convert PNG/JPG/WebP, and strip EXIF/GPS tags locally in your browser. Works offline and your files never leave your device.',
    h1: 'Image Resize, Compress & Convert',
  },
  {
    id: 'removeBackground',
    slug: 'remove-background',
    path: '/tools/remove-background',
    appPath: '/app/remove-background',
    category: 'images',
    name: 'Remove Background',
    title: 'Remove Image Background Offline | DropPDF',
    description: 'Erase image backgrounds locally with quality presets, mask sliders, and touch-up brushes. Works offline and files never leave your device.',
    h1: 'Remove Image Background',
    popular: true,
  },
];

function fitMetaDescription(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const suffix = ' Runs locally in your browser; your files never leave your device.';
  let candidate = clean;
  if (!candidate.toLowerCase().includes('never leave your device')) {
    candidate = `${candidate.replace(/\.?$/, '.')}${suffix}`;
  }
  if (candidate.length < 120) {
    candidate = `${candidate.replace(/\.?$/, '.')} Free, fast, private, and requires no account or upload.`;
  }
  if (candidate.length > 160) {
    candidate = `${candidate.slice(0, 157).trimEnd()}...`;
  }
  return candidate;
}

export const ENCODE_SUBTOOL_ROUTES: EncodeRouteEntry[] = ENCODE_SUBTOOLS.map((item) => ({
  id: item.id,
  slug: item.id,
  path: `/encode/${item.id}`,
  group: item.group,
  name: item.title,
  title: `${item.title} — Base64 Toolkit | DropPDF`,
  description:
    item.id === 'http-request'
      ? 'Send a request from your browser to a URL you choose. Review the destination and avoid sensitive data; DropPDF does not proxy the request.'
      : fitMetaDescription(`${item.summary} ${item.useCase}`),
  h1: item.title,
}));

export const PAGE_ROUTES: Record<PageRouteEntry['id'], PageRouteEntry> = {
  home: {
    id: 'home',
    path: '/',
    name: 'Home',
    title: 'DropPDF — 100% Offline PDF & Image Toolkit',
    description: 'Free local-first toolkit with 24 offline PDF and image tools plus a radial drop ring. No account, no upload — files never leave your device.',
    h1: "Drop it. Don't upload it.",
  },
  docs: {
    id: 'docs',
    path: '/docs',
    name: 'Documentation',
    title: 'Documentation & Tool Guides | DropPDF',
    description: 'Practical guides, file size limits, install steps, and troubleshooting for all 24 offline DropPDF tools. Files never leave your device.',
    h1: 'DropPDF Documentation',
  },
  encode: {
    id: 'encode',
    path: '/encode',
    name: 'Encode (Base64 Toolkit)',
    title: 'Base64 Encoder & Decoder Toolkit | DropPDF',
    description: 'Browser Base64 tools encode, decode, validate, repair, and inspect text or files. Inputs stay local unless you use the optional HTTP Request tool.',
    h1: 'Base64 Encode & Decode Toolkit',
  },
  download: {
    id: 'download',
    path: '/download',
    name: 'Download',
    title: 'Download DropPDF for Windows & Linux | DropPDF',
    description: 'Get the free DropPDF desktop app for Windows and Linux or install the offline web app. Work locally so your files never leave your device.',
    h1: 'Download DropPDF',
  },
  privacy: {
    id: 'privacy',
    path: '/privacy',
    name: 'Privacy Policy',
    title: 'Privacy Policy — Local & Private | DropPDF',
    description: 'Learn what DropPDF processes locally, which preferences its Worker receives, how its signed settings cookie works, and how external services and ads work.',
    h1: 'Privacy Policy',
  },
  terms: {
    id: 'terms',
    path: '/terms',
    name: 'Terms of Use',
    title: 'Terms of Use — Local Toolkit | DropPDF',
    description: 'Free software provided as is. Review DropPDF file thresholds, keep backups, and use files only when you have the right to process them.',
    h1: 'Terms of Use',
  },
  about: {
    id: 'about',
    path: '/about',
    name: 'About',
    title: 'About DropPDF — Offline Toolkit',
    description: 'DropPDF is a project by Aryan Virani offering PDF, image and encoding tools designed to process files on your own device.',
    h1: 'About DropPDF',
  },
  contact: {
    id: 'contact',
    path: '/contact',
    name: 'Contact',
    title: 'Contact & Feedback | DropPDF',
    description: 'Reach DropPDF directly by email for questions, feedback, or bug reports, or explore optional ways to support this free local toolkit.',
    h1: 'Contact & Feedback',
  },
};

export const APP_NOINDEX_PATHS = ['/app', '/app/*', '/selftest', '/simulate-ring', '/404.html'] as const;

export const POPULAR_TOOL_ROUTES = TOOL_ROUTES.filter((r) => r.popular);

export function getToolRouteBySlug(slug: string): ToolRouteEntry | undefined {
  return TOOL_ROUTES.find((r) => r.slug === slug);
}

export function getToolRouteById(id: ToolId): ToolRouteEntry {
  const found = TOOL_ROUTES.find((r) => r.id === id);
  if (!found) throw new Error(`Missing route entry for tool: ${id}`);
  return found;
}

export function getEncodeRouteBySlug(slug: string): EncodeRouteEntry | undefined {
  return ENCODE_SUBTOOL_ROUTES.find((r) => r.slug === slug);
}

export function getAllPublicRoutes(): Array<{
  path: string;
  title: string;
  description: string;
  h1: string;
  kind: 'page' | 'tool' | 'encode';
}> {
  return [
    { ...PAGE_ROUTES.home, kind: 'page' as const },
    { ...PAGE_ROUTES.docs, kind: 'page' as const },
    { ...PAGE_ROUTES.download, kind: 'page' as const },
    { ...PAGE_ROUTES.about, kind: 'page' as const },
    { ...PAGE_ROUTES.privacy, kind: 'page' as const },
    { ...PAGE_ROUTES.terms, kind: 'page' as const },
    { ...PAGE_ROUTES.contact, kind: 'page' as const },
    { ...PAGE_ROUTES.encode, kind: 'page' as const },
    ...TOOL_ROUTES.map((t) => ({
      path: t.path,
      title: t.title,
      description: t.description,
      h1: t.h1,
      kind: 'tool' as const,
    })),
    ...ENCODE_SUBTOOL_ROUTES.map((e) => ({
      path: e.path,
      title: e.title,
      description: e.description,
      h1: e.h1,
      kind: 'encode' as const,
    })),
  ];
}

export function getSearchableRoutes(): SearchableRoute[] {
  return getAllPublicRoutes().map((r) => ({
    path: r.path,
    name: r.h1,
    description: r.description,
    kind: r.kind,
  }));
}

/**
 * Resolves an old hash-based /encode#/slug URL to its real path /encode/slug.
 * Returns null if no redirect is needed.
 */
export function resolveLegacyEncodeHashRedirect(pathname: string, hash: string): string | null {
  if (!hash) return null;
  const isEncodePath = pathname === '/encode' || pathname === '/encode/';
  if (!isEncodePath) return null;
  const clean = hash.replace(/^#\/?/, '').trim();
  if (!clean) return null;
  const match = getEncodeRouteBySlug(clean);
  return match ? match.path : null;
}
