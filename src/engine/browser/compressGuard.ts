import type { EngineFileInput, EngineResult } from '../types';
import { stripExtension } from './pdfLibOps';

export function finalizeCompressedPdf(
  file: EngineFileInput,
  numPages: number,
  compressedBytes: Uint8Array,
): EngineResult {
  const originalSize = file.bytes.byteLength;
  const compressedSize = compressedBytes.byteLength;

  if (compressedSize >= originalSize) {
    return {
      files: [
        {
          name: file.name,
          mimeType: 'application/pdf',
          bytes: new Uint8Array(file.bytes),
        },
      ],
      summary: `This PDF is already tightly optimized (${(originalSize / 1024).toFixed(1)} KB). Kept the original file to avoid making it larger.`,
      warnings: [
        'Re-encoding did not reduce file size, so the untouched original PDF was preserved.',
      ],
      stats: {
        originalBytes: originalSize,
        outputBytes: originalSize,
        pageCount: numPages,
        keptOriginal: true,
      },
    };
  }

  const savedPct = Math.round(((originalSize - compressedSize) / originalSize) * 100);
  return {
    files: [
      {
        name: `${stripExtension(file.name)}_compressed.pdf`,
        mimeType: 'application/pdf',
        bytes: compressedBytes,
      },
    ],
    summary: `Compressed ${numPages} page(s): reduced by ${savedPct}%.`,
    stats: {
      originalBytes: originalSize,
      outputBytes: compressedSize,
      pageCount: numPages,
      keptOriginal: false,
    },
  };
}
