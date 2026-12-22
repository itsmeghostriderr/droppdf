import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  GripVertical,
  Info,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getPdfEngine } from '../engine';
import { renderPdfPageDataUrl } from '../engine/browser/pdfjsHelper';
import { readPdfMetadataOp } from '../engine/browser/pdfLibOps';
import { getToolById } from '../engine/toolsCatalog';
import type {
  AnnotationPlacement,
  CompressionLevel,
  EngineFileInput,
  EngineResult,
  OcrLanguage,
  OutputFile,
  PageNumberPosition,
  PageSizePreset,
  TargetImageFormat,
  WatermarkPosition,
} from '../engine/types';
import { TRANSLATIONS } from '../i18n/translations';
import { getPlatform } from '../platform';
import { useAppStore } from '../store/useAppStore';
import { filesToEngineInputs, formatBytes } from '../utils/fileUtils';
import { AnnotateEditor } from './AnnotateEditor';
import { PageThumbnailEditor } from './PageThumbnailEditor';
import { ResultPreviewModal } from './ResultsDrawer';
import { ToolIcon } from './ToolIcon';

export function ToolWorkspace() {
  const activeToolId = useAppStore((s) => s.activeToolId);
  const stagedFiles = useAppStore((s) => s.stagedFiles);
  const setStagedFiles = useAppStore((s) => s.setStagedFiles);
  const addStagedFiles = useAppStore((s) => s.addStagedFiles);
  const removeStagedFile = useAppStore((s) => s.removeStagedFile);
  const goHome = useAppStore((s) => s.goHome);
  const job = useAppStore((s) => s.job);
  const setJob = useAppStore((s) => s.setJob);
  const addResult = useAppStore((s) => s.addResult);
  const autoDownload = useAppStore((s) => s.autoDownload);
  const markOcrPackCached = useAppStore((s) => s.markOcrPackCached);
  const language = useAppStore((s) => s.language);
  const t = TRANSLATIONS[language];

  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<EngineResult | null>(null);
  const [previewFile, setPreviewFile] = useState<OutputFile | null>(null);
  const [firstPageThumb, setFirstPageThumb] = useState<string | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [outputImagePreviewUrl, setOutputImagePreviewUrl] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const runLockRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stagedListRef = useRef<HTMLDivElement | null>(null);
  const fileDragRef = useRef<{ pointerId: number; sourceIndex: number } | null>(null);
  const [draggedFileIndex, setDraggedFileIndex] = useState<number | null>(null);
  const [dropInsertionIndex, setDropInsertionIndex] = useState<number | null>(null);

  // Tool-specific options states
  const [splitMode, setSplitMode] = useState<'ranges' | 'every-page' | 'selected'>('ranges');
  const [splitRanges, setSplitRanges] = useState('1-3');
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [bundleAsZip, setBundleAsZip] = useState(true);

  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [rotateScope, setRotateScope] = useState<'all' | 'selected'>('all');
  const [perPageRotations, setPerPageRotations] = useState<Record<number, 0 | 90 | 180 | 270>>({});

  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [compressLevel, setCompressLevel] = useState<CompressionLevel>('medium');

  const [imgPageSize, setImgPageSize] = useState<PageSizePreset>('a4');
  const [imgOrientation, setImgOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [imgMargin, setImgMargin] = useState(24);

  const [pdfToImgFormat, setPdfToImgFormat] = useState<'png' | 'jpg'>('png');
  const [pdfToImgDpi, setPdfToImgDpi] = useState<72 | 150 | 300>(150);

  const [protectPwd, setProtectPwd] = useState('');
  const [protectOwnerPwd, setProtectOwnerPwd] = useState('');
  const [protectAllowPrint, setProtectAllowPrint] = useState(true);
  const [protectAllowCopy, setProtectAllowCopy] = useState(false);
  const [protectAllowModify, setProtectAllowModify] = useState(false);
  const [unlockPwd, setUnlockPwd] = useState('');

  const [wmKind, setWmKind] = useState<'text' | 'image'>('text');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.28);
  const [wmAngle, setWmAngle] = useState(35);
  const [wmPosition, setWmPosition] = useState<WatermarkPosition>('center');
  const [wmColor, setWmColor] = useState('#0F9D8A');
  const [wmImageBytes, setWmImageBytes] = useState<Uint8Array | null>(null);
  const [wmImageName, setWmImageName] = useState<string>('');

  const [numPosition, setNumPosition] = useState<PageNumberPosition>('bottom-center');
  const [numFormat, setNumFormat] = useState<'number' | 'page-of-total' | 'dash-number'>('page-of-total');
  const [numStart, setNumStart] = useState(1);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [metaSubject, setMetaSubject] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');

  const [flattenForms, setFlattenForms] = useState(true);
  const [placements, setPlacements] = useState<AnnotationPlacement[]>([]);

  const [ocrLang, setOcrLang] = useState<OcrLanguage>('eng');
  const [ocrPdf, setOcrPdf] = useState(true);
  const [ocrTxt, setOcrTxt] = useState(true);
  const [extractHeaders, setExtractHeaders] = useState(true);
  const [wordHeadings, setWordHeadings] = useState(true);
  const [excelSheetsPerPage, setExcelSheetsPerPage] = useState(true);
  const [officePageSize, setOfficePageSize] = useState<'a4' | 'letter'>('a4');

  const [imgUtilTab, setImgUtilTab] = useState<'resize' | 'compress' | 'convert'>('resize');
  const [resizeW, setResizeW] = useState<string>('1200');
  const [resizeH, setResizeH] = useState<string>('');
  const [keepAspect, setKeepAspect] = useState(true);
  const [imgMaxMB, setImgMaxMB] = useState(0.8);
  const [imgQuality, setImgQuality] = useState(0.82);
  const [targetImgFormat, setTargetImgFormat] = useState<TargetImageFormat>('webp');
  const [stripExif, setStripExif] = useState(true);

  const [bgModel, setBgModel] = useState<'isnet_quint8' | 'isnet_fp16'>('isnet_quint8');

  // Reset transient state when switching tools
  useEffect(() => {
    setError(null);
    setLatestResult(null);
    setSelectedPages([]);
    setPageOrder([]);
    setPerPageRotations({});
    setPlacements([]);
    setOutputImagePreviewUrl(null);
  }, [activeToolId]);

  // Populate previews & metadata when stagedFiles change
  useEffect(() => {
    setError(null);
    const primary = stagedFiles[0];
    if (!primary) {
      setFirstPageThumb(null);
      setImagePreviewUrl(null);
      return;
    }

    if (primary.mimeType === 'application/pdf' || primary.name.toLowerCase().endsWith('.pdf')) {
      renderPdfPageDataUrl(primary.bytes, 1, 460)
        .then((res) => setFirstPageThumb(res.dataUrl))
        .catch(() => setFirstPageThumb(null));

      if (activeToolId === 'editMetadata') {
        readPdfMetadataOp(primary.bytes)
          .then((meta) => {
            setMetaTitle(meta.title || '');
            setMetaAuthor(meta.author || '');
            setMetaSubject(meta.subject || '');
            setMetaKeywords(meta.keywords || '');
          })
          .catch(() => {});
      }
    } else if (primary.mimeType.startsWith('image/')) {
      const url = URL.createObjectURL(new Blob([new Uint8Array(primary.bytes)], { type: primary.mimeType }));
      setImagePreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setFirstPageThumb(null);
      setImagePreviewUrl(null);
    }
  }, [stagedFiles, activeToolId]);

  // Render output preview image if result is an image
  useEffect(() => {
    const outImg = latestResult?.files.find((f) => f.mimeType.startsWith('image/'));
    if (!outImg) {
      setOutputImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(new Blob([new Uint8Array(outImg.bytes)], { type: outImg.mimeType }));
    setOutputImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [latestResult]);

  if (!activeToolId) return null;

  const tool = getToolById(activeToolId);
  const toolTitle = t.tools[tool.id]?.name || tool.name;
  const toolDesc = t.tools[tool.id]?.description || tool.description;
  const primaryFile = stagedFiles[0];

  const handleChooseFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const loaded = await filesToEngineInputs(e.target.files);
    if (tool.allowMultiple) {
      addStagedFiles(loaded);
    } else {
      setStagedFiles([loaded[0]]);
    }
    e.target.value = '';
  };

  const moveStagedFile = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= stagedFiles.length) return;
    const copy = stagedFiles.slice();
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setStagedFiles(copy);
  };

  const getFileInsertionIndex = (clientY: number) => {
    const rows = stagedListRef.current?.querySelectorAll<HTMLElement>('[data-staged-file-index]');
    if (!rows?.length) return 0;
    for (const row of rows) {
      const rect = row.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        return Number(row.dataset.stagedFileIndex);
      }
    }
    return rows.length;
  };

  const handleFilePointerDown = (event: React.PointerEvent<HTMLButtonElement>, sourceIndex: number) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    event.stopPropagation();
    fileDragRef.current = { pointerId: event.pointerId, sourceIndex };
    setDraggedFileIndex(sourceIndex);
    setDropInsertionIndex(sourceIndex);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleFilePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (fileDragRef.current?.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    setDropInsertionIndex(getFileInsertionIndex(event.clientY));
  };

  const handleFilePointerUp = (event: React.PointerEvent<HTMLButtonElement>, shouldReorder: boolean) => {
    const drag = fileDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const insertionIndex = getFileInsertionIndex(event.clientY);
    fileDragRef.current = null;
    setDraggedFileIndex(null);
    setDropInsertionIndex(null);

    if (shouldReorder) {
      const targetIndex = insertionIndex > drag.sourceIndex ? insertionIndex - 1 : insertionIndex;
      if (targetIndex !== drag.sourceIndex && targetIndex >= 0 && targetIndex < stagedFiles.length) {
        const copy = stagedFiles.slice();
        const [moved] = copy.splice(drag.sourceIndex, 1);
        copy.splice(targetIndex, 0, moved);
        setStagedFiles(copy);
      }
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleWatermarkImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ab = await file.arrayBuffer();
    setWmImageBytes(new Uint8Array(ab));
    setWmImageName(file.name);
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const runSingleFile = async (
    file: EngineFileInput,
    ctx: { onProgress: (pct: number, msg?: string) => void; signal: AbortSignal },
  ): Promise<EngineResult> => {
    const engine = getPdfEngine();
    switch (tool.id) {
      case 'split':
        return engine.split(file, { mode: splitMode, ranges: splitRanges, selectedPages, bundleAsZip }, ctx);
      case 'rotate':
        return engine.rotate(
          file,
          {
            angle: rotateAngle,
            scope: Object.keys(perPageRotations).length > 0 ? 'selected' : rotateScope,
            pages: selectedPages,
            perPageRotations: Object.keys(perPageRotations).length > 0 ? perPageRotations : undefined,
          },
          ctx,
        );
      case 'reorder':
        return engine.reorder(file, { pageOrder }, ctx);
      case 'deletePages':
        return engine.deletePages(file, { pagesToDelete: selectedPages }, ctx);
      case 'compress':
        return engine.compress(file, { level: compressLevel }, ctx);
      case 'officeToPdf':
        return engine.officeToPdf(file, { pageSize: officePageSize }, ctx);
      case 'pdfToImages':
        return engine.pdfToImages(file, { format: pdfToImgFormat, dpi: pdfToImgDpi, bundleAsZip }, ctx);
      case 'extractText':
        return engine.extractText(file, { includePageHeaders: extractHeaders }, ctx);
      case 'ocr': {
        const res = await engine.ocr(
          file,
          { language: ocrLang, outputSearchablePdf: ocrPdf, outputTextFile: ocrTxt },
          ctx,
        );
        if (ocrLang.includes('eng')) markOcrPackCached('eng');
        if (ocrLang.includes('hin')) markOcrPackCached('hin');
        if (ocrLang.includes('guj')) markOcrPackCached('guj');
        return res;
      }
      case 'pdfToWord':
        return engine.pdfToWord(file, { preserveHeadings: wordHeadings }, ctx);
      case 'pdfToExcel':
        return engine.pdfToExcel(file, { separateSheetsPerPage: excelSheetsPerPage }, ctx);
      case 'protect':
        return engine.protect(
          file,
          {
            userPassword: protectPwd,
            ownerPassword: protectOwnerPwd || undefined,
            allowPrint: protectAllowPrint,
            allowCopy: protectAllowCopy,
            allowModify: protectAllowModify,
          },
          ctx,
        );
      case 'unlock':
        return engine.unlock(file, { password: unlockPwd }, ctx);
      case 'watermark':
        return engine.watermark(
          file,
          {
            kind: wmKind,
            text: wmText,
            colorHex: wmColor,
            imageBytes: wmImageBytes || undefined,
            opacity: wmOpacity,
            angle: wmAngle,
            position: wmPosition,
          },
          ctx,
        );
      case 'pageNumbers':
        return engine.pageNumbers(
          file,
          { position: numPosition, format: numFormat, startNumber: numStart, fontSize: 11, marginPt: 28 },
          ctx,
        );
      case 'editMetadata':
        return engine.editMetadata(
          file,
          { title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords },
          ctx,
        );
      case 'flatten':
        return engine.flatten(file, { flattenForms }, ctx);
      case 'annotate':
        return engine.annotate(file, { placements }, ctx);
      case 'imageUtilities':
        if (imgUtilTab === 'resize') {
          return engine.imageResize(
            file,
            {
              width: resizeW ? Number.parseInt(resizeW, 10) : undefined,
              height: resizeH ? Number.parseInt(resizeH, 10) : undefined,
              maintainAspectRatio: keepAspect,
              stripExif,
            },
            ctx,
          );
        }
        if (imgUtilTab === 'compress') {
          return engine.imageCompress(
            file,
            { maxSizeMB: imgMaxMB, quality: imgQuality, stripExif },
            ctx,
          );
        }
        return engine.imageConvert(
          file,
          { targetFormat: targetImgFormat, quality: imgQuality, stripExif },
          ctx,
        );
      case 'removeBackground':
        return engine.removeBackground(file, { model: bgModel }, ctx);
      default:
        throw new Error(`Tool ${tool.id} requires multiple files.`);
    }
  };

  const handleRun = async () => {
    if (runLockRef.current) return;
    if (stagedFiles.length === 0) {
      setError('Drop or select at least one file first.');
      return;
    }

    runLockRef.current = true;
    setError(null);
    setLatestResult(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setJob({ running: true, percent: 2, message: t.processing, toolId: tool.id });

    try {
      const engine = getPdfEngine();
      let finalResult: EngineResult;

      if (tool.id === 'merge') {
        finalResult = await engine.merge(stagedFiles, {}, {
          signal: controller.signal,
          onProgress: (percent, message) =>
            setJob({ percent, message: message || t.processing }),
        });
      } else if (tool.id === 'imagesToPdf') {
        finalResult = await engine.imagesToPdf(
          stagedFiles,
          { pageSize: imgPageSize, orientation: imgOrientation, marginPt: imgMargin },
          {
            signal: controller.signal,
            onProgress: (percent, message) =>
              setJob({ percent, message: message || t.processing }),
          },
        );
      } else if (stagedFiles.length === 1) {
        finalResult = await runSingleFile(stagedFiles[0], {
          signal: controller.signal,
          onProgress: (percent, message) =>
            setJob({ percent, message: message || t.processing }),
        });
      } else {
        // Batch execution across multiple files
        const allFiles: OutputFile[] = [];
        const warnings = new Set<string>();
        let origSum = 0;
        let outSum = 0;

        for (let i = 0; i < stagedFiles.length; i++) {
          const f = stagedFiles[i];
          const res = await runSingleFile(f, {
            signal: controller.signal,
            onProgress: (percent, message) => {
              const overall = Math.round(((i + percent / 100) / stagedFiles.length) * 100);
              setJob({ percent: overall, message: `[${i + 1}/${stagedFiles.length}] ${message || f.name}` });
            },
          });
          allFiles.push(...res.files);
          res.warnings?.forEach((w) => warnings.add(w));
          origSum += res.stats?.originalBytes ?? f.bytes.byteLength;
          outSum += res.stats?.outputBytes ?? res.files.reduce((a, b) => a + b.bytes.byteLength, 0);
        }

        finalResult = {
          files: allFiles,
          summary: `Processed ${stagedFiles.length} file(s) -> ${allFiles.length} output file(s).`,
          warnings: warnings.size > 0 ? Array.from(warnings) : undefined,
          stats: { originalBytes: origSum, outputBytes: outSum },
        };
      }

      setLatestResult(finalResult);
      addResult({
        id: `res_${Date.now()}`,
        toolId: tool.id,
        toolName: toolTitle,
        createdAt: Date.now(),
        result: finalResult,
      });

      if (autoDownload && finalResult.files.length === 1) {
        await getPlatform().saveFile(finalResult.files[0]);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Operation cancelled. No files were modified.');
      } else {
        setError(err instanceof Error ? err.message : 'Something went wrong processing your file.');
      }
    } finally {
      runLockRef.current = false;
      abortRef.current = null;
      setJob({ running: false, percent: 0, message: '', toolId: null });
    }
  };

  const usesThumbnailEditor =
    primaryFile &&
    (tool.id === 'reorder' ||
      tool.id === 'deletePages' ||
      tool.id === 'rotate' ||
      (tool.id === 'split' && splitMode === 'selected'));

  return (
    <div className="space-y-5">
      {/* Tool Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={goHome}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.backHome}</span>
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
              <ToolIcon toolId={tool.id} className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-[var(--color-text)] truncate">
                {toolTitle}
              </h1>
              <p className="text-xs text-[var(--color-text-muted)] truncate">{toolDesc}</p>
            </div>
          </div>
        </div>
        <span className="text-xs text-[var(--color-text-muted)]">{t.originalsUntouched}</span>
      </div>

      {/* Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Options Panel */}
        <section className="lg:col-span-5 win-card p-5 space-y-5">
          {/* Staged Files List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--color-text)]">
                Input Files ({stagedFiles.length})
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                <span>{t.addMoreFiles}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={tool.accepts}
                multiple={tool.allowMultiple}
                onChange={handleChooseFiles}
                className="hidden"
              />
            </div>

            {stagedFiles.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-[12px] border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg)] py-8 px-4 text-center hover:border-[var(--color-primary)] transition-colors cursor-pointer"
              >
                <p className="text-xs font-medium text-[var(--color-text)]">
                  Click to choose or drop files anywhere
                </p>
                <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                  Accepted: {tool.acceptKinds.join(', ').toUpperCase()}
                </p>
              </button>
            ) : (
              <div ref={stagedListRef} className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {stagedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    data-staged-file-index={idx}
                    className={`relative flex items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 ${
                      draggedFileIndex === idx ? 'opacity-45' : ''
                    }`}
                  >
                    {dropInsertionIndex === idx && (
                      <span className="absolute -top-1 left-2 right-2 z-10 h-0.5 rounded bg-[var(--color-primary)]" />
                    )}
                    {idx === stagedFiles.length - 1 && dropInsertionIndex === stagedFiles.length && (
                      <span className="absolute -bottom-1 left-2 right-2 z-10 h-0.5 rounded bg-[var(--color-primary)]" />
                    )}
                    <div className="flex min-w-0 items-center gap-2">
                      {(tool.id === 'merge' || tool.id === 'imagesToPdf') && stagedFiles.length > 1 && (
                        <button
                          type="button"
                          className="shrink-0 touch-none rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-grab active:cursor-grabbing"
                          aria-label={t.moveFile}
                          onPointerDown={(event) => handleFilePointerDown(event, idx)}
                          onPointerMove={handleFilePointerMove}
                          onPointerUp={(event) => handleFilePointerUp(event, true)}
                          onPointerCancel={(event) => handleFilePointerUp(event, false)}
                          onLostPointerCapture={(event) => handleFilePointerUp(event, false)}
                        >
                          <GripVertical className="w-4 h-4" />
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--color-text)] truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                          {formatBytes(file.bytes.byteLength)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {(tool.id === 'merge' || tool.id === 'imagesToPdf') && stagedFiles.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveStagedFile(idx, -1)}
                            className="rounded p-1 hover:bg-[var(--color-surface-muted)] disabled:opacity-30 cursor-pointer"
                            aria-label="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === stagedFiles.length - 1}
                            onClick={() => moveStagedFile(idx, 1)}
                            className="rounded p-1 hover:bg-[var(--color-surface-muted)] disabled:opacity-30 cursor-pointer"
                            aria-label="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => removeStagedFile(idx)}
                        className="rounded p-1 text-[var(--color-text-muted)] hover:text-red-600 cursor-pointer"
                        aria-label="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tool-Specific Options */}
          <div className="space-y-4 pt-2 border-t border-[var(--color-border)]">
            {tool.id === 'merge' && (
              <p className="text-xs text-[var(--color-text-muted)]">
                {t.mergeReorderHint}
              </p>
            )}

            {tool.id === 'split' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-[10px] bg-[var(--color-surface-muted)]">
                  {(
                    [
                      ['ranges', 'Ranges'],
                      ['selected', 'Select'],
                      ['every-page', 'Every Page'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSplitMode(id)}
                      className={`rounded-lg py-1.5 text-xs font-medium cursor-pointer ${
                        splitMode === id
                          ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                          : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {splitMode === 'ranges' && (
                  <div>
                    <label className="block text-xs font-medium mb-1">Page ranges (e.g. 1-3, 5)</label>
                    <input
                      type="text"
                      value={splitRanges}
                      onChange={(e) => setSplitRanges(e.target.value)}
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                    />
                  </div>
                )}
                {splitMode === 'every-page' && (
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bundleAsZip}
                      onChange={(e) => setBundleAsZip(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>Bundle split pages into a single .zip archive</span>
                  </label>
                )}
              </div>
            )}

            {tool.id === 'rotate' && (
              <div className="space-y-3">
                <label className="block text-xs font-medium">Rotation angle</label>
                <div className="grid grid-cols-3 gap-2">
                  {([90, 180, 270] as const).map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => setRotateAngle(deg)}
                      className={`rounded-[10px] border py-2 text-xs font-medium tabular-nums cursor-pointer ${
                        rotateAngle === deg
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      {deg}° CW
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['all', 'selected'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setRotateScope(sc)}
                      className={`rounded-[10px] border py-2 text-xs font-medium cursor-pointer ${
                        rotateScope === sc
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      {sc === 'all' ? 'All Pages' : 'Click Thumbnails'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'reorder' && (
              <p className="text-xs text-[var(--color-text-muted)]">
                Drag and drop page thumbnails on the right (or use arrow buttons) to set the new order.
              </p>
            )}

            {tool.id === 'deletePages' && (
              <p className="text-xs text-[var(--color-text-muted)]">
                Click pages in the thumbnail grid on the right to mark them for removal.
              </p>
            )}

            {tool.id === 'compress' && (
              <div className="space-y-2">
                <label className="block text-xs font-medium">Compression Level</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['low', 'Low', 'High clarity'],
                      ['medium', 'Medium', 'Balanced'],
                      ['high', 'High', 'Smallest size'],
                    ] as const
                  ).map(([id, title, sub]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCompressLevel(id)}
                      className={`rounded-[10px] border p-2.5 text-left cursor-pointer ${
                        compressLevel === id
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{title}</div>
                      <div className="text-[11px] text-[var(--color-text-muted)]">{sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'imagesToPdf' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Page Size</label>
                    <select
                      value={imgPageSize}
                      onChange={(e) => setImgPageSize(e.target.value as PageSizePreset)}
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs"
                    >
                      <option value="a4">A4</option>
                      <option value="letter">US Letter</option>
                      <option value="fit">Fit to Image</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Orientation</label>
                    <select
                      value={imgOrientation}
                      onChange={(e) =>
                        setImgOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')
                      }
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs"
                    >
                      <option value="auto">Auto</option>
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="flex justify-between text-xs font-medium mb-1 tabular-nums">
                    <span>Margin</span>
                    <span>{imgMargin} pt</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={72}
                    value={imgMargin}
                    onChange={(e) => setImgMargin(Number(e.target.value))}
                    className="w-full accent-[var(--color-primary)]"
                  />
                </div>
              </div>
            )}

            {tool.id === 'officeToPdf' && (
              <div>
                <label className="block text-xs font-medium mb-1">Output Page Size</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['a4', 'letter'] as const).map((ps) => (
                    <button
                      key={ps}
                      type="button"
                      onClick={() => setOfficePageSize(ps)}
                      className={`rounded-[10px] border py-2 text-xs font-medium uppercase cursor-pointer ${
                        officePageSize === ps
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      {ps}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'pdfToImages' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {(['png', 'jpg'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setPdfToImgFormat(fmt)}
                      className={`rounded-[10px] border py-2 text-xs font-medium uppercase cursor-pointer ${
                        pdfToImgFormat === fmt
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Resolution (DPI)</label>
                  <div className="grid grid-cols-3 gap-2">
                    {([72, 150, 300] as const).map((dpi) => (
                      <button
                        key={dpi}
                        type="button"
                        onClick={() => setPdfToImgDpi(dpi)}
                        className={`rounded-[10px] border py-2 text-xs font-medium tabular-nums cursor-pointer ${
                          pdfToImgDpi === dpi
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                            : 'border-[var(--color-border)]'
                        }`}
                      >
                        {dpi} DPI
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bundleAsZip}
                    onChange={(e) => setBundleAsZip(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>Download multi-page output as a ZIP file</span>
                </label>
              </div>
            )}

            {tool.id === 'extractText' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={extractHeaders}
                  onChange={(e) => setExtractHeaders(e.target.checked)}
                  className="accent-[var(--color-primary)]"
                />
                <span>Include page separator headers (--- Page N ---)</span>
              </label>
            )}

            {tool.id === 'ocr' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">OCR Language</label>
                  <select
                    value={ocrLang}
                    onChange={(e) => setOcrLang(e.target.value as OcrLanguage)}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="eng">English (eng)</option>
                    <option value="hin">Hindi — हिन्दी (hin)</option>
                    <option value="guj">Gujarati — ગુજરાતી (guj)</option>
                    <option value="eng+hin">English + Hindi</option>
                    <option value="eng+guj">English + Gujarati</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ocrPdf}
                    onChange={(e) => setOcrPdf(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>Output searchable PDF</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ocrTxt}
                    onChange={(e) => setOcrTxt(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>Output plain .txt transcript</span>
                </label>
                <div className="flex items-start gap-2 rounded-[10px] bg-[var(--color-surface-muted)] p-3 text-[11px] text-[var(--color-text-muted)]">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-primary)]" />
                  <span>
                    English, Hindi, and Gujarati traineddata packs and Tesseract WASM are bundled locally — zero network calls.
                  </span>
                </div>
              </div>
            )}

            {tool.id === 'pdfToWord' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={wordHeadings}
                  onChange={(e) => setWordHeadings(e.target.checked)}
                  className="accent-[var(--color-primary)]"
                />
                <span>Detect larger font headings automatically</span>
              </label>
            )}

            {tool.id === 'pdfToExcel' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={excelSheetsPerPage}
                  onChange={(e) => setExcelSheetsPerPage(e.target.checked)}
                  className="accent-[var(--color-primary)]"
                />
                <span>Create a separate Excel sheet per PDF page</span>
              </label>
            )}

            {tool.id === 'protect' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Open Password (Required)</label>
                  <input
                    type="password"
                    value={protectPwd}
                    onChange={(e) => setProtectPwd(e.target.value)}
                    placeholder="Enter password to open PDF"
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Owner Password (Optional)</label>
                  <input
                    type="password"
                    value={protectOwnerPwd}
                    onChange={(e) => setProtectOwnerPwd(e.target.value)}
                    placeholder="Defaults to distinct owner key"
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={protectAllowPrint}
                      onChange={(e) => setProtectAllowPrint(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>Allow printing</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={protectAllowCopy}
                      onChange={(e) => setProtectAllowCopy(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>Allow copying text &amp; graphics</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={protectAllowModify}
                      onChange={(e) => setProtectAllowModify(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>Allow modifying pages</span>
                  </label>
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Uses AES-256 encryption via local qpdf-wasm — preserves selectable text and vector clarity.
                </p>
              </div>
            )}

            {tool.id === 'unlock' && (
              <div>
                <label className="block text-xs font-medium mb-1">Current PDF Password</label>
                <input
                  type="password"
                  value={unlockPwd}
                  onChange={(e) => setUnlockPwd(e.target.value)}
                  placeholder="Enter password to decrypt PDF"
                  className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                />
              </div>
            )}

            {tool.id === 'watermark' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[10px] bg-[var(--color-surface-muted)]">
                  {(['text', 'image'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setWmKind(k)}
                      className={`rounded-lg py-1.5 text-xs font-medium capitalize cursor-pointer ${
                        wmKind === k
                          ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                          : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      {k} Watermark
                    </button>
                  ))}
                </div>
                {wmKind === 'text' ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={wmText}
                      onChange={(e) => setWmText(e.target.value)}
                      className="flex-1 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                    />
                    <input
                      type="color"
                      value={wmColor}
                      onChange={(e) => setWmColor(e.target.value)}
                      className="h-9 w-11 rounded-lg border border-[var(--color-border)] cursor-pointer"
                    />
                  </div>
                ) : (
                  <label className="flex items-center justify-between rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs cursor-pointer">
                    <span className="truncate">{wmImageName || 'Choose watermark PNG/JPG...'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleWatermarkImage}
                      className="hidden"
                    />
                  </label>
                )}
                <div>
                  <label className="flex justify-between text-xs mb-1 tabular-nums">
                    <span>Opacity</span>
                    <span>{Math.round(wmOpacity * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="w-full accent-[var(--color-primary)]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs mb-1 tabular-nums">
                    <span>Angle</span>
                    <span>{wmAngle}°</span>
                  </label>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    step={5}
                    value={wmAngle}
                    onChange={(e) => setWmAngle(Number(e.target.value))}
                    className="w-full accent-[var(--color-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Position</label>
                  <select
                    value={wmPosition}
                    onChange={(e) => setWmPosition(e.target.value as WatermarkPosition)}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="center">Center</option>
                    <option value="tile">Tile Grid</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                  </select>
                </div>
              </div>
            )}

            {tool.id === 'pageNumbers' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Position</label>
                  <select
                    value={numPosition}
                    onChange={(e) => setNumPosition(e.target.value as PageNumberPosition)}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Format</label>
                    <select
                      value={numFormat}
                      onChange={(e) =>
                        setNumFormat(e.target.value as 'number' | 'page-of-total' | 'dash-number')
                      }
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs"
                    >
                      <option value="page-of-total">Page 1 of N</option>
                      <option value="number">1, 2, 3</option>
                      <option value="dash-number">- 1 -</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Start At</label>
                    <input
                      type="number"
                      min={1}
                      value={numStart}
                      onChange={(e) => setNumStart(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}

            {tool.id === 'editMetadata' && (
              <div className="space-y-2.5">
                {[
                  ['Title', metaTitle, setMetaTitle],
                  ['Author', metaAuthor, setMetaAuthor],
                  ['Subject', metaSubject, setMetaSubject],
                  ['Keywords (comma separated)', metaKeywords, setMetaKeywords],
                ].map(([label, val, setter]) => (
                  <div key={label as string}>
                    <label className="block text-xs font-medium mb-1">{label as string}</label>
                    <input
                      type="text"
                      value={val as string}
                      onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}

            {tool.id === 'flatten' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={flattenForms}
                  onChange={(e) => setFlattenForms(e.target.checked)}
                  className="accent-[var(--color-primary)]"
                />
                <span>Bake interactive AcroForm fields into static page graphics</span>
              </label>
            )}

            {tool.id === 'annotate' && (
              <p className="text-xs text-[var(--color-text-muted)]">
                Draw a signature, enter a text stamp, or choose Highlight on the right, then click on the page to place items.
              </p>
            )}

            {tool.id === 'imageUtilities' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[var(--color-surface-muted)]">
                  {(['resize', 'compress', 'convert'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setImgUtilTab(tab)}
                      className={`rounded-lg py-1.5 text-xs font-medium capitalize cursor-pointer ${
                        imgUtilTab === tab
                          ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                          : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                {imgUtilTab === 'resize' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs mb-1">Width (px)</label>
                        <input
                          type="number"
                          value={resizeW}
                          onChange={(e) => setResizeW(e.target.value)}
                          placeholder="Auto"
                          className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs mb-1">Height (px)</label>
                        <input
                          type="number"
                          value={resizeH}
                          onChange={(e) => setResizeH(e.target.value)}
                          placeholder="Auto"
                          className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs tabular-nums"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={keepAspect}
                        onChange={(e) => setKeepAspect(e.target.checked)}
                        className="accent-[var(--color-primary)]"
                      />
                      <span>Maintain aspect ratio</span>
                    </label>
                  </div>
                )}
                {imgUtilTab === 'compress' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="flex justify-between text-xs mb-1 tabular-nums">
                        <span>Target max size</span>
                        <span>{imgMaxMB} MB</span>
                      </label>
                      <input
                        type="range"
                        min={0.1}
                        max={5}
                        step={0.1}
                        value={imgMaxMB}
                        onChange={(e) => setImgMaxMB(Number(e.target.value))}
                        className="w-full accent-[var(--color-primary)]"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-xs mb-1 tabular-nums">
                        <span>Quality</span>
                        <span>{Math.round(imgQuality * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={imgQuality}
                        onChange={(e) => setImgQuality(Number(e.target.value))}
                        className="w-full accent-[var(--color-primary)]"
                      />
                    </div>
                  </div>
                )}
                {imgUtilTab === 'convert' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['png', 'jpg', 'webp', 'heic'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setTargetImgFormat(fmt)}
                          className={`rounded-lg border py-1.5 text-xs font-medium uppercase cursor-pointer ${
                            targetImgFormat === fmt
                              ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                              : 'border-[var(--color-border)]'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                    <div>
                      <label className="flex justify-between text-xs mb-1 tabular-nums">
                        <span>Encoding Quality</span>
                        <span>{Math.round(imgQuality * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={imgQuality}
                        onChange={(e) => setImgQuality(Number(e.target.value))}
                        className="w-full accent-[var(--color-primary)]"
                      />
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stripExif}
                    onChange={(e) => setStripExif(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>Strip EXIF / GPS location metadata</span>
                </label>
              </div>
            )}

            {tool.id === 'removeBackground' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Local Segmentation Model</label>
                  <select
                    value={bgModel}
                    onChange={(e) => setBgModel(e.target.value as 'isnet_quint8' | 'isnet_fp16')}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="isnet_quint8">ISNet Quantized (Bundled Local — 100% Offline)</option>
                  </select>
                </div>
                <div className="flex items-start gap-2 rounded-[10px] bg-[var(--color-surface-muted)] p-3 text-[11px] text-[var(--color-text-muted)]">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-primary)]" />
                  <span>
                    The ONNX segmentation model and WebAssembly runtime are bundled locally in this app — works with Wi-Fi off.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Progress & Primary Action */}
          {job.running && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-[var(--color-text)] truncate">{job.message}</span>
                <span className="font-semibold text-[var(--color-primary)]">{job.percent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                <div
                  className="h-full bg-[var(--color-primary)] transition-all duration-200"
                  style={{ width: `${Math.max(4, job.percent)}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-[10px] border border-red-300 dark:border-red-800 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={job.running || stagedFiles.length === 0}
              onClick={handleRun}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-[12px] bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-[#1B2A2A] hover:brightness-95 disabled:opacity-45 transition cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{job.running ? t.processing : t.runTool}</span>
            </button>
            {job.running && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-xs font-medium text-[var(--color-text)] hover:border-red-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.cancel}</span>
              </button>
            )}
          </div>
        </section>

        {/* Right Live Preview / Editor / Output Panel */}
        <section className="lg:col-span-7 win-card p-5 space-y-5">
          {tool.id === 'annotate' && primaryFile ? (
            <AnnotateEditor
              pdfBytes={primaryFile.bytes}
              placements={placements}
              onChange={setPlacements}
            />
          ) : usesThumbnailEditor && primaryFile ? (
            <PageThumbnailEditor
              pdfBytes={primaryFile.bytes}
              mode={
                tool.id === 'reorder'
                  ? 'reorder'
                  : tool.id === 'deletePages'
                    ? 'delete'
                    : tool.id === 'rotate'
                      ? 'rotate'
                      : 'select'
              }
              pageOrder={pageOrder}
              onPageOrderChange={setPageOrder}
              selectedPages={selectedPages}
              onSelectedPagesChange={setSelectedPages}
              perPageRotations={perPageRotations}
              onRotatePage={(pageNum) =>
                setPerPageRotations((prev) => ({
                  ...prev,
                  [pageNum]: (((prev[pageNum] || 0) + 90) % 360) as 0 | 90 | 180 | 270,
                }))
              }
            />
          ) : (
            <div className="space-y-4">
              <h2 className="text-xs font-semibold text-[var(--color-text-muted)]">Live Preview</h2>

              {!primaryFile && !latestResult && (
                <div className="rounded-[12px] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] py-20 px-6 text-center">
                  <p className="text-sm font-medium text-[var(--color-text)]">
                    No file loaded yet
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    Drop files anywhere in the window or click Add Files on the left.
                  </p>
                </div>
              )}

              {primaryFile && !latestResult && (
                <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 flex flex-col items-center justify-center min-h-[300px]">
                  {firstPageThumb ? (
                    <img
                      src={firstPageThumb}
                      alt={primaryFile.name}
                      className="max-h-[400px] rounded-lg shadow-sm border border-[var(--color-border)]"
                    />
                  ) : imagePreviewUrl ? (
                    <div className="checkerboard-bg rounded-xl p-3">
                      <img
                        src={imagePreviewUrl}
                        alt={primaryFile.name}
                        className="max-h-[380px] object-contain rounded"
                      />
                    </div>
                  ) : (
                    <div className="text-center p-6">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        {primaryFile.name}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)] tabular-nums">
                        {formatBytes(primaryFile.bytes.byteLength)} · Ready to process locally
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Output Results Panel */}
          {latestResult && (
            <div className="rounded-[12px] border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/6 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--color-primary)] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      {latestResult.summary}
                    </h3>
                    {latestResult.stats?.originalBytes && latestResult.stats?.outputBytes && (
                      <p className="mt-0.5 text-xs text-[var(--color-text-muted)] tabular-nums">
                        Before: {formatBytes(latestResult.stats.originalBytes)} · After:{' '}
                        {formatBytes(latestResult.stats.outputBytes)}
                        {!latestResult.stats.keptOriginal &&
                          latestResult.stats.outputBytes < latestResult.stats.originalBytes && (
                            <span className="ml-1.5 font-semibold text-[var(--color-primary)]">
                              (-
                              {Math.round(
                                ((latestResult.stats.originalBytes - latestResult.stats.outputBytes) /
                                  latestResult.stats.originalBytes) *
                                  100,
                              )}
                              %)
                            </span>
                          )}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {latestResult.warnings?.map((w, idx) => (
                <p
                  key={idx}
                  className="rounded-lg bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text-muted)] border border-[var(--color-border)]"
                >
                  {w}
                </p>
              ))}

              {outputImagePreviewUrl && (
                <div className="checkerboard-bg rounded-xl p-3 flex justify-center">
                  <img
                    src={outputImagePreviewUrl}
                    alt="Output preview"
                    className="max-h-64 object-contain rounded"
                  />
                </div>
              )}

              {latestResult.textPreview && (
                <pre className="max-h-48 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs whitespace-pre-wrap text-[var(--color-text)]">
                  {latestResult.textPreview}
                </pre>
              )}

              <div className="space-y-2">
                {latestResult.files.map((file, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--color-text)] truncate">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        {formatBytes(file.bytes.byteLength)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewFile(file)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium hover:border-[var(--color-primary)] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.preview}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => getPlatform().saveFile(file)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t.download}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <ResultPreviewModal
        file={previewFile}
        textPreview={latestResult?.textPreview}
        onClose={() => setPreviewFile(null)}
      />
    </div>
  );
}
