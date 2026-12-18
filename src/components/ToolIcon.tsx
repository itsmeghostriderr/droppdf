import {
  ArrowDownUp,
  BadgeCheck,
  Eraser,
  FileSpreadsheet,
  FileText,
  FileType,
  Hash,
  Image as ImageIcon,
  Layers,
  Lock,
  Merge,
  Minimize2,
  PenTool,
  RotateCw,
  ScanText,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Tags,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { ToolId } from '../engine/types';

export function ToolIcon({
  toolId,
  className = 'w-5 h-5',
}: {
  toolId: ToolId;
  className?: string;
}) {
  switch (toolId) {
    case 'merge':
      return <Merge className={className} />;
    case 'split':
      return <Scissors className={className} />;
    case 'rotate':
      return <RotateCw className={className} />;
    case 'reorder':
      return <ArrowDownUp className={className} />;
    case 'deletePages':
      return <Trash2 className={className} />;
    case 'compress':
      return <Minimize2 className={className} />;
    case 'imagesToPdf':
      return <ImageIcon className={className} />;
    case 'officeToPdf':
      return <FileType className={className} />;
    case 'pdfToImages':
      return <Layers className={className} />;
    case 'extractText':
      return <FileText className={className} />;
    case 'ocr':
      return <ScanText className={className} />;
    case 'pdfToWord':
      return <FileText className={className} />;
    case 'pdfToExcel':
      return <FileSpreadsheet className={className} />;
    case 'protect':
      return <Lock className={className} />;
    case 'unlock':
      return <Unlock className={className} />;
    case 'watermark':
      return <Stamp className={className} />;
    case 'pageNumbers':
      return <Hash className={className} />;
    case 'editMetadata':
      return <Tags className={className} />;
    case 'flatten':
      return <BadgeCheck className={className} />;
    case 'annotate':
      return <PenTool className={className} />;
    case 'imageUtilities':
      return <SlidersHorizontal className={className} />;
    case 'removeBackground':
      return <Eraser className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}
