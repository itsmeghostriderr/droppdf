import type { ToolCategory, ToolId } from './types';

export interface ToolDefinition {
  id: ToolId;
  category: ToolCategory;
  name: string;
  shortName: string;
  description: string;
  accepts: string;
  acceptKinds: ('pdf' | 'image' | 'office')[];
  allowMultiple: boolean;
  requiresNetworkFirstUse?: boolean;
  ringOrder: number;
}

export type ToolCategoryLabelKey =
  | 'cat.organize'
  | 'cat.convertToPdf'
  | 'cat.convertFromPdf'
  | 'cat.editSecure'
  | 'cat.images';

export const TOOL_CATEGORIES: { id: ToolCategory; labelKey: ToolCategoryLabelKey }[] = [
  { id: 'organize', labelKey: 'cat.organize' },
  { id: 'convert-to-pdf', labelKey: 'cat.convertToPdf' },
  { id: 'convert-from-pdf', labelKey: 'cat.convertFromPdf' },
  { id: 'edit-secure', labelKey: 'cat.editSecure' },
  { id: 'images', labelKey: 'cat.images' },
];

export const TOOLS_CATALOG: ToolDefinition[] = [
  {
    id: 'merge',
    category: 'organize',
    name: 'Merge PDFs',
    shortName: 'Merge',
    description: 'Combine multiple PDFs in any custom order.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: true,
    ringOrder: 1,
  },
  {
    id: 'split',
    category: 'organize',
    name: 'Split PDF',
    shortName: 'Split',
    description: 'Extract page ranges or burst every page into separate files.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 2,
  },
  {
    id: 'rotate',
    category: 'organize',
    name: 'Rotate Pages',
    shortName: 'Rotate',
    description: 'Rotate all or selected pages by 90, 180, or 270 degrees.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: true,
    ringOrder: 5,
  },
  {
    id: 'reorder',
    category: 'organize',
    name: 'Reorder Pages',
    shortName: 'Reorder',
    description: 'Drag and drop page thumbnails into a new sequence.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 6,
  },
  {
    id: 'deletePages',
    category: 'organize',
    name: 'Delete Pages',
    shortName: 'Delete',
    description: 'Select unwanted page thumbnails and remove them cleanly.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 7,
  },
  {
    id: 'compress',
    category: 'organize',
    name: 'Compress PDF',
    shortName: 'Compress',
    description: 'Shrink PDF file size with Low, Medium, or High optimization.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: true,
    ringOrder: 3,
  },
  {
    id: 'imagesToPdf',
    category: 'convert-to-pdf',
    name: 'Images to PDF',
    shortName: 'Img to PDF',
    description: 'Turn JPG, PNG, WebP, or SVG images into a clean multi-page PDF.',
    accepts: 'image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg',
    acceptKinds: ['image'],
    allowMultiple: true,
    ringOrder: 1,
  },
  {
    id: 'powerpointToPdf',
    category: 'convert-to-pdf',
    name: 'PowerPoint to PDF',
    shortName: 'PPT to PDF',
    description: 'Convert PowerPoint (.pptx/.ppt) slides into clean PDF pages locally.',
    accepts:
      '.pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint',
    acceptKinds: ['office'],
    allowMultiple: true,
    ringOrder: 2,
  },
  {
    id: 'excelToPdf',
    category: 'convert-to-pdf',
    name: 'Excel to PDF',
    shortName: 'Excel to PDF',
    description: 'Convert Excel (.xlsx/.xls/.csv) workbooks into formatted PDF pages locally.',
    accepts:
      '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv',
    acceptKinds: ['office'],
    allowMultiple: true,
    ringOrder: 3,
  },
  {
    id: 'officeToPdf',
    category: 'convert-to-pdf',
    name: 'Office to PDF',
    shortName: 'Office PDF',
    description: 'Convert Word (.docx), PowerPoint (.pptx), Excel (.xlsx/.csv), or text files to PDF.',
    accepts:
      '.docx,.xlsx,.xls,.pptx,.csv,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation',
    acceptKinds: ['office'],
    allowMultiple: true,
    ringOrder: 4,
  },
  {
    id: 'pdfToImages',
    category: 'convert-from-pdf',
    name: 'PDF to Images',
    shortName: 'PDF to Img',
    description: 'Render PDF pages to crisp PNG or JPG images with ZIP export.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 8,
  },
  {
    id: 'extractText',
    category: 'convert-from-pdf',
    name: 'Extract Text',
    shortName: 'Text',
    description: 'Pull selectable text out of PDF pages into a clean .txt file.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: true,
    ringOrder: 11,
  },
  {
    id: 'ocr',
    category: 'convert-from-pdf',
    name: 'OCR (Searchable PDF)',
    shortName: 'OCR',
    description: 'Recognize English, Hindi, or Gujarati text into searchable PDF + TXT.',
    accepts: '.pdf,application/pdf,image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg',
    acceptKinds: ['pdf', 'image'],
    allowMultiple: false,
    ringOrder: 9,
  },
  {
    id: 'pdfToWord',
    category: 'convert-from-pdf',
    name: 'PDF to Word',
    shortName: 'To Word',
    description: 'Convert PDF paragraphs and headings into an editable .docx file.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 12,
  },
  {
    id: 'pdfToExcel',
    category: 'convert-from-pdf',
    name: 'PDF to Excel',
    shortName: 'To Excel',
    description: 'Detect tabular rows and columns from PDF text into .xlsx.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 13,
  },
  {
    id: 'protect',
    category: 'edit-secure',
    name: 'Add Password',
    shortName: 'Protect',
    description: 'Lock a PDF with an opening password and permissions.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 14,
  },
  {
    id: 'unlock',
    category: 'edit-secure',
    name: 'Remove Password',
    shortName: 'Unlock',
    description: 'Decrypt a protected PDF using your password into an open copy.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 15,
  },
  {
    id: 'watermark',
    category: 'edit-secure',
    name: 'Watermark',
    shortName: 'Watermark',
    description: 'Stamp custom text or image watermarks with opacity and angle.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: true,
    ringOrder: 10,
  },
  {
    id: 'pageNumbers',
    category: 'edit-secure',
    name: 'Page Numbers',
    shortName: 'Numbers',
    description: 'Add customizable page numbering in corners or footers.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: true,
    ringOrder: 16,
  },
  {
    id: 'editMetadata',
    category: 'edit-secure',
    name: 'Metadata Editor',
    shortName: 'Metadata',
    description: 'Inspect and update PDF Title, Author, Subject, and Keywords.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 17,
  },
  {
    id: 'flatten',
    category: 'edit-secure',
    name: 'Flatten PDF',
    shortName: 'Flatten',
    description: 'Bake interactive form fields and annotations permanently into pages.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: true,
    ringOrder: 18,
  },
  {
    id: 'annotate',
    category: 'edit-secure',
    name: 'Sign & Annotate',
    shortName: 'Sign',
    description: 'Draw or upload a signature, add highlights, and place text stamps.',
    accepts: '.pdf,application/pdf',
    acceptKinds: ['pdf'],
    allowMultiple: false,
    ringOrder: 4,
  },
  {
    id: 'imageUtilities',
    category: 'images',
    name: 'Image Utilities',
    shortName: 'Image Tools',
    description: 'Resize, compress, convert PNG/JPG/WebP/SVG, and strip EXIF/GPS data.',
    accepts: 'image/png,image/jpeg,image/webp,image/svg+xml,image/heic,.png,.jpg,.jpeg,.webp,.svg,.heic',
    acceptKinds: ['image'],
    allowMultiple: true,
    ringOrder: 2,
  },
  {
    id: 'removeBackground',
    category: 'images',
    name: 'Remove Background',
    shortName: 'Remove BG',
    description: 'Cut out subjects locally with quality presets, mask controls, and touch-up brushes.',
    accepts: 'image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg',
    acceptKinds: ['image'],
    allowMultiple: true,
    ringOrder: 3,
  },
];

export const TOOL_COUNT = TOOLS_CATALOG.length;

export function getToolById(id: ToolId): ToolDefinition {
  const found = TOOLS_CATALOG.find((t) => t.id === id);
  if (!found) throw new Error(`Unknown tool: ${id}`);
  return found;
}

export function detectFileKind(fileName: string, mimeType: string): 'pdf' | 'image' | 'office' | 'other' {
  const lower = fileName.toLowerCase();
  const mime = (mimeType || '').toLowerCase();
  if (mime === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (
    mime.startsWith('image/') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.heic') ||
    lower.endsWith('.heif')
  ) {
    return 'image';
  }
  if (
    mime.includes('wordprocessingml') ||
    mime.includes('spreadsheetml') ||
    mime.includes('presentationml') ||
    lower.endsWith('.docx') ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.xls') ||
    lower.endsWith('.pptx') ||
    lower.endsWith('.ppt') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md')
  ) {
    return 'office';
  }
  return 'other';
}

export function getRingToolsForFiles(files: { name: string; mimeType: string }[]): ToolDefinition[] {
  if (files.length === 0) {
    return TOOLS_CATALOG.slice(0, 8);
  }
  const kinds = new Set(files.map((f) => detectFileKind(f.name, f.mimeType)));
  const matches = TOOLS_CATALOG.filter((tool) => {
    if (kinds.has('pdf') && tool.acceptKinds.includes('pdf')) return true;
    if (kinds.has('image') && tool.acceptKinds.includes('image')) return true;
    if (kinds.has('office') && tool.acceptKinds.includes('office')) return true;
    return false;
  });

  const sorted = (matches.length > 0 ? matches : TOOLS_CATALOG).slice().sort((a, b) => a.ringOrder - b.ringOrder);
  // Radial ring works best with 8 crisp slots around the drop point
  if (files.length > 1 && kinds.has('pdf')) {
    const mergeFirst = sorted.sort((a, b) => (a.id === 'merge' ? -1 : b.id === 'merge' ? 1 : a.ringOrder - b.ringOrder));
    return mergeFirst.slice(0, 8);
  }
  return sorted.slice(0, 8);
}
