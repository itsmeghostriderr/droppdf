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
  Maximize2,
  Merge,
  Minimize2,
  PenTool,
  Presentation,
  RefreshCw,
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
import type { RingToolKey } from '../config/ringSettings';

export function ToolIcon({
  toolId,
  className = 'w-5 h-5',
}: {
  toolId: RingToolKey;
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
    case 'powerpointToPdf':
      return <Presentation className={className} />;
    case 'excelToPdf':
      return <FileSpreadsheet className={className} />;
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
    case 'imageCompress':
      return <Minimize2 className={className} />;
    case 'imageResize':
      return <Maximize2 className={className} />;
    case 'imageConvert':
    case 'imageToPng':
    case 'imageToJpg':
    case 'imageToWebp':
      return <RefreshCw className={className} />;
    case 'removeBackground':
      return <Eraser className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}
