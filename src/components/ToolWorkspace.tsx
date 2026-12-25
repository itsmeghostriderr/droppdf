import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  Info,
  Play,
  Scissors,
  X,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  checkFileLimits,
  isOutOfMemoryError,
} from '../config/fileLimits';
import { getPdfEngine } from '../engine';
import { getPdfPageCount, renderPdfPageDataUrl } from '../engine/browser/pdfjsHelper';
import { readPdfMetadataOp } from '../engine/browser/pdfLibOps';
import { isTauriRuntime } from '../engine/native';
import { isStoreMsixBuild } from '../config/storeBuild';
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
import {
  formatComponentFileLimit,
  formatComponentWorkerError,
  getComponentCopy,
} from '../i18n/componentCopy';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { getPlatform } from '../platform';
import { useAppStore } from '../store/useAppStore';
import type { OfficeToPdfMode, PdfToWordMode } from '../utils/docConversionHelpers';
import { filesToEngineInputs, formatBytes } from '../utils/fileUtils';
import { isSvgInput, sanitizeSvg } from '../utils/svgSanitizer';
import { parsePrefillOptions } from '../utils/toolOptionsPrefill';
import { useWorkspaceStore, createWorkFileFromEngineInput, createWorkFileFromFile, resolvePreloadForTool, workFileToEngineInput, type WorkFile } from '../store/useWorkspaceStore';
import { FidelityReportCard } from './FidelityReportCard';
import { FriendlyError } from './FriendlyError';
import { Portal } from './Portal';
import { ResultPreviewModal } from './ResultsDrawer';
import { SupportResultNudge } from './SupportResultNudge';
import { ToolIcon } from './ToolIcon';
import { WorkspaceFileBar } from './WorkspaceFileBar';

const LazyAnnotateEditor = lazy(() =>
  import('./AnnotateEditor').then((m) => ({ default: m.AnnotateEditor })),
);
const LazyPageThumbnailEditor = lazy(() =>
  import('./PageThumbnailEditor').then((m) => ({ default: m.PageThumbnailEditor })),
);
const LazyRemoveBackgroundEditor = lazy(() =>
  import('./RemoveBackgroundEditor').then((m) => ({ default: m.RemoveBackgroundEditor })),
);

export interface ToolWorkspaceProps {
  onBack?: () => void;
}

export function ToolWorkspace({ onBack }: ToolWorkspaceProps = {}) {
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
  const autoUseResultAsCurrent = useAppStore((s) => s.autoUseResultAsCurrent);
  const markOcrPackCached = useAppStore((s) => s.markOcrPackCached);
  const openTool = useAppStore((s) => s.openTool);
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language);
  const copy = getComponentCopy(language);
  const ui = (text: string) => getUiText(language, text);

  const wsCurrentPdf = useWorkspaceStore((s) => s.currentPdf);
  const wsCurrentPdfs = useWorkspaceStore((s) => s.currentPdfs);
  const wsCurrentImage = useWorkspaceStore((s) => s.currentImage);
  const wsCurrentImages = useWorkspaceStore((s) => s.currentImages);
  const wsCurrentOffice = useWorkspaceStore((s) => s.currentOffice);
  const wsUseResultAsCurrent = useWorkspaceStore((s) => s.useResultAsCurrent);
  const wsUpdateFileMeta = useWorkspaceStore((s) => s.updateFileMeta);
  const wsMarkFileMissing = useWorkspaceStore((s) => s.markFileMissing);

  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<EngineResult | null>(null);
  const [previewFile, setPreviewFile] = useState<OutputFile | null>(null);
  const [firstPageThumb, setFirstPageThumb] = useState<string | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [outputImagePreviewUrl, setOutputImagePreviewUrl] = useState<string | null>(null);
  const [stagedPageCount, setStagedPageCount] = useState<number | undefined>(undefined);
  const [stagedImageDims, setStagedImageDims] = useState<Record<number, { width: number; height: number }>>({});
  const [strongModalOpen, setStrongModalOpen] = useState(false);
  const [acceptedStrongSig, setAcceptedStrongSig] = useState<string | null>(null);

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
  const [wordMode, setWordMode] = useState<PdfToWordMode>('auto');
  const [wordKeepImagesSeparate, setWordKeepImagesSeparate] = useState(false);
  const [wordKeepScanImage, setWordKeepScanImage] = useState(true);
  const [wordPerPageSpec, setWordPerPageSpec] = useState('');
  const [wordVisualCheck, setWordVisualCheck] = useState(true);

  const [excelSheetsPerPage, setExcelSheetsPerPage] = useState(true);
  const [officePageSize, setOfficePageSize] = useState<'a4' | 'letter'>('a4');
  const [officeMode, setOfficeMode] = useState<OfficeToPdfMode>('selectable');
  const [officeDpi, setOfficeDpi] = useState<150 | 200>(150);
  const [officeAddOcr, setOfficeAddOcr] = useState(false);
  const [officeFitWide, setOfficeFitWide] = useState(true);
  const [officeRepeatHeader, setOfficeRepeatHeader] = useState(true);
  const [officeShowGrid, setOfficeShowGrid] = useState(true);
  const [officeOrientation, setOfficeOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [officeVisualCheck, setOfficeVisualCheck] = useState(true);
  const [officeSheetNames, setOfficeSheetNames] = useState<string[]>([]);
  const [officeSelectedSheets, setOfficeSelectedSheets] = useState<string[]>([]);

  const [imgUtilTab, setImgUtilTab] = useState<'resize' | 'compress' | 'convert'>('resize');
  const [resizeW, setResizeW] = useState<string>('1200');
  const [resizeH, setResizeH] = useState<string>('');
  const [keepAspect, setKeepAspect] = useState(true);
  const [imgMaxMB, setImgMaxMB] = useState(0.8);
  const [imgQuality, setImgQuality] = useState(0.82);
  const [targetImgFormat, setTargetImgFormat] = useState<TargetImageFormat>('webp');
  const [stripExif, setStripExif] = useState(true);

  const [bgModel, setBgModel] = useState<'isnet_quint8' | 'isnet_fp16' | 'isnet'>('isnet_fp16');
  const [continuedFileName, setContinuedFileName] = useState<string | null>(null);

  // Reset transient state, prefill ring options, and preload compatible workspace files when switching tools
  useEffect(() => {
    setError(null);
    setLatestResult(null);
    setContinuedFileName(null);
    setSelectedPages([]);
    setPageOrder([]);
    setPerPageRotations({});
    setPlacements([]);
    setOutputImagePreviewUrl(null);
    setStagedPageCount(undefined);
    setStagedImageDims({});
    setStrongModalOpen(false);
    setAcceptedStrongSig(null);

    if (!activeToolId) return;
    const def = getToolById(activeToolId);
    const wsState = useWorkspaceStore.getState();

    // 1) Apply any prefilled options sent from the desktop ring ("open-tool-with-files")
    const rawOpts = wsState.consumePendingToolOptions(activeToolId);
    if (rawOpts) {
      const pre = parsePrefillOptions(activeToolId, rawOpts);
      if (pre.imgUtilTab) setImgUtilTab(pre.imgUtilTab);
      if (pre.resizeW) setResizeW(pre.resizeW);
      if (pre.resizeH) setResizeH(pre.resizeH);
      if (pre.keepAspect !== undefined) setKeepAspect(pre.keepAspect);
      if (pre.stripExif !== undefined) setStripExif(pre.stripExif);
      if (pre.imgQuality !== undefined) setImgQuality(pre.imgQuality);
      if (pre.imgMaxMB !== undefined) setImgMaxMB(pre.imgMaxMB);
      if (pre.targetImgFormat) setTargetImgFormat(pre.targetImgFormat);
      if (pre.compressLevel) setCompressLevel(pre.compressLevel);
      if (pre.pdfToImgDpi) setPdfToImgDpi(pre.pdfToImgDpi);
      if (pre.pdfToImgFormat) setPdfToImgFormat(pre.pdfToImgFormat);
      if (pre.rotateAngle) setRotateAngle(pre.rotateAngle);
      if (pre.splitRanges) setSplitRanges(pre.splitRanges);
      if (pre.ocrLang) setOcrLang(pre.ocrLang);
      if (pre.wordMode) setWordMode(pre.wordMode);
      if (pre.officeMode) setOfficeMode(pre.officeMode);
      if (pre.officePageSize) setOfficePageSize(pre.officePageSize);
      if (pre.officeDpi) setOfficeDpi(pre.officeDpi);
      if (pre.wmText) setWmText(pre.wmText);
      if (pre.wmOpacity !== undefined) setWmOpacity(pre.wmOpacity);
      if (pre.bgModel) setBgModel(pre.bgModel);
    }

    // 2) Preload compatible files from shared workspace (never auto-run)
    const currentStaged = useAppStore.getState().stagedFiles;
    const isMultiList = def.id === 'merge' || def.id === 'imagesToPdf';
    if (currentStaged.length > 0) {
      // Files were explicitly passed (e.g. from the ring): sync compatible ones into the shared workspace
      const created = currentStaged.map((inp) => createWorkFileFromEngineInput(inp));
      const byKind = new Map<WorkFile['kind'], WorkFile[]>();
      for (const wf of created) {
        if (!def.acceptKinds.includes(wf.kind as 'pdf' | 'image' | 'office')) continue;
        const arr = byKind.get(wf.kind) || [];
        arr.push(wf);
        byKind.set(wf.kind, arr);
      }
      for (const [kind, list] of byKind.entries()) {
        wsState.setCurrent(kind, list);
      }
      return;
    }

    const preload = resolvePreloadForTool(wsState, def.acceptKinds, isMultiList);
    if (preload.length === 0) return;

    let cancelled = false;
    const platform = getPlatform();
    (async () => {
      const valid: EngineFileInput[] = [];
      for (let i = 0; i < preload.length; i += 2) {
        if (cancelled) return;
        const batch = preload.slice(i, i + 2);
        const loaded = await Promise.all(
          batch.map(async (wf) => {
            const res = await workFileToEngineInput(wf, platform);
            if (res.missing && !cancelled) {
              wsMarkFileMissing(wf.id, true);
            }
            return res.input;
          }),
        );
        for (const item of loaded) {
          if (item) valid.push(item);
        }
      }
      if (!cancelled && valid.length > 0) {
        setStagedFiles(isMultiList ? valid : [valid[0]]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeToolId, setStagedFiles, wsMarkFileMissing]);

  // Populate previews, page counts, image dimensions, & metadata when stagedFiles change
  useEffect(() => {
    setError(null);
    const primary = stagedFiles[0];
    if (!primary) {
      setFirstPageThumb(null);
      setImagePreviewUrl(null);
      setStagedPageCount(undefined);
      setStagedImageDims({});
      setStrongModalOpen(false);
      return;
    }

    let cancelled = false;
    // Measure page count cheaply for PDF files (used by fileLimits)
    const isPdf = primary.mimeType === 'application/pdf' || primary.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      getPdfPageCount(primary.bytes)
        .then((count) => {
          if (!cancelled) {
            setStagedPageCount(count);
            if (activeToolId) {
              const def = getToolById(activeToolId);
              const wfList = resolvePreloadForTool(
                useWorkspaceStore.getState(),
                def.acceptKinds,
                def.id === 'merge' || def.id === 'imagesToPdf',
              );
              if (wfList[0] && wfList[0].name === primary.name && wfList[0].pageCount !== count) {
                wsUpdateFileMeta(wfList[0].id, { pageCount: count });
              }
            }
          }
        })
        .catch(() => {
          if (!cancelled) setStagedPageCount(undefined);
        });
    } else {
      setStagedPageCount(undefined);
    }

    if (
      (activeToolId === 'officeToPdf' || activeToolId === 'excelToPdf') &&
      /\.(xlsx|xls|csv)$/i.test(primary.name)
    ) {
      import('../engine/browser/officeToPdfEngine')
        .then(({ inspectXlsxSheets }) => {
          if (cancelled) return;
          const sheets = inspectXlsxSheets(primary.bytes);
          setOfficeSheetNames(sheets);
          setOfficeSelectedSheets([]);
        })
        .catch(() => {
          if (!cancelled) {
            setOfficeSheetNames([]);
            setOfficeSelectedSheets([]);
          }
        });
    } else {
      setOfficeSheetNames([]);
      setOfficeSelectedSheets([]);
    }

    // Measure natural dimensions for image inputs (megapixel checks)
    const nextDims: Record<number, { width: number; height: number }> = {};
    const imageEntries = stagedFiles
      .map((f, idx) => ({ f, idx }))
      .filter(({ f }) => f.mimeType.startsWith('image/'));
    if (imageEntries.length > 0) {
      (async () => {
        for (let i = 0; i < imageEntries.length; i += 2) {
          if (cancelled) return;
          const batch = imageEntries.slice(i, i + 2);
          await Promise.all(
            batch.map(
              ({ f, idx }) =>
                new Promise<void>((resolve) => {
                  let blob: Blob;
                  let fallbackDims: { width: number; height: number } | null = null;
                  if (isSvgInput(f.bytes, f.mimeType, f.name)) {
                    try {
                      const sanitized = sanitizeSvg(f.bytes);
                      fallbackDims = { width: sanitized.width, height: sanitized.height };
                      blob = new Blob([sanitized.safeSvg], { type: 'image/svg+xml;charset=utf-8' });
                    } catch {
                      resolve();
                      return;
                    }
                  } else {
                    blob = new Blob([new Uint8Array(f.bytes)], { type: f.mimeType });
                  }
                  const url = URL.createObjectURL(blob);
                  const img = new Image();
                  img.onload = () => {
                    nextDims[idx] = {
                      width: img.naturalWidth || fallbackDims?.width || 800,
                      height: img.naturalHeight || fallbackDims?.height || 600,
                    };
                    URL.revokeObjectURL(url);
                    resolve();
                  };
                  img.onerror = () => {
                    URL.revokeObjectURL(url);
                    resolve();
                  };
                  img.src = url;
                }),
            ),
          );
        }
        if (!cancelled) setStagedImageDims(nextDims);
      })();
    } else {
      setStagedImageDims({});
    }

    if (isPdf) {
      renderPdfPageDataUrl(primary.bytes, 1, 460)
        .then((res) => {
          if (!cancelled) {
            setFirstPageThumb(res.dataUrl);
            if (activeToolId) {
              const def = getToolById(activeToolId);
              const wfList = resolvePreloadForTool(
                useWorkspaceStore.getState(),
                def.acceptKinds,
                def.id === 'merge' || def.id === 'imagesToPdf',
              );
              if (wfList[0] && wfList[0].name === primary.name && !wfList[0].thumbnail) {
                wsUpdateFileMeta(wfList[0].id, { thumbnail: res.dataUrl });
              }
            }
          }
        })
        .catch(() => {
          if (!cancelled) setFirstPageThumb(null);
        });

      if (activeToolId === 'editMetadata') {
        readPdfMetadataOp(primary.bytes)
          .then((meta) => {
            if (cancelled) return;
            setMetaTitle(meta.title || '');
            setMetaAuthor(meta.author || '');
            setMetaSubject(meta.subject || '');
            setMetaKeywords(meta.keywords || '');
          })
          .catch(() => {});
      }
      return () => {
        cancelled = true;
      };
    } else if (primary.mimeType.startsWith('image/') || isSvgInput(primary.bytes, primary.mimeType, primary.name)) {
      let previewBlob: Blob | null = null;
      if (isSvgInput(primary.bytes, primary.mimeType, primary.name)) {
        try {
          const sanitized = sanitizeSvg(primary.bytes);
          previewBlob = new Blob([sanitized.safeSvg], { type: 'image/svg+xml;charset=utf-8' });
        } catch {
          previewBlob = null;
        }
      } else {
        previewBlob = new Blob([new Uint8Array(primary.bytes)], { type: primary.mimeType });
      }
      if (!previewBlob) {
        setImagePreviewUrl(null);
        return () => {
          cancelled = true;
        };
      }
      const url = URL.createObjectURL(previewBlob);
      setImagePreviewUrl(url);
      return () => {
        cancelled = true;
        URL.revokeObjectURL(url);
      };
    } else {
      setFirstPageThumb(null);
      setImagePreviewUrl(null);
      return () => {
        cancelled = true;
      };
    }
  }, [stagedFiles, activeToolId]);

  const limitCheck = useMemo(() => {
    if (!activeToolId || stagedFiles.length === 0) return null;
    const filesMeta = stagedFiles.map((f, idx) => ({
      name: f.name,
      sizeBytes: f.bytes.byteLength,
      width: stagedImageDims[idx]?.width,
      height: stagedImageDims[idx]?.height,
    }));
    const ocrLanguageCount = ocrLang.split('+').filter(Boolean).length;
    return checkFileLimits(activeToolId, filesMeta, stagedPageCount, {
      dpi: activeToolId === 'pdfToImages' ? pdfToImgDpi : undefined,
      ocrLanguageCount: activeToolId === 'ocr' ? ocrLanguageCount : undefined,
      isTauri: isTauriRuntime(),
    });
  }, [activeToolId, stagedFiles, stagedImageDims, stagedPageCount, pdfToImgDpi, ocrLang]);
  const localizedLimit =
    limitCheck && activeToolId
      ? formatComponentFileLimit(language, activeToolId, limitCheck)
      : null;

  const limitSignature = useMemo(() => {
    if (!activeToolId || !limitCheck) return '';
    return `${activeToolId}:${stagedFiles.map((f) => `${f.name}:${f.bytes.byteLength}`).join('|')}:${stagedPageCount ?? 0}:${pdfToImgDpi}:${ocrLang}:${limitCheck.level}`;
  }, [activeToolId, stagedFiles, stagedPageCount, pdfToImgDpi, ocrLang, limitCheck]);

  // Auto-open the strong warning modal when files/options first cross strong threshold
  useEffect(() => {
    if (limitCheck?.level === 'strong' && acceptedStrongSig !== limitSignature) {
      setStrongModalOpen(true);
    } else if (limitCheck?.level !== 'strong') {
      setStrongModalOpen(false);
    }
  }, [limitCheck?.level, limitSignature, acceptedStrongSig]);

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

  const isMultiListTool = tool.id === 'merge' || tool.id === 'imagesToPdf';
  const activeWorkFiles = useMemo(
    () =>
      resolvePreloadForTool(
        {
          currentPdf: wsCurrentPdf,
          currentPdfs: wsCurrentPdfs,
          currentImage: wsCurrentImage,
          currentImages: wsCurrentImages,
          currentOffice: wsCurrentOffice,
        },
        tool.acceptKinds,
        isMultiListTool,
      ),
    [wsCurrentPdf, wsCurrentPdfs, wsCurrentImage, wsCurrentImages, wsCurrentOffice, tool.acceptKinds, isMultiListTool],
  );

  const syncPickedFilesToWorkspace = async (picked: File[], mode: 'replace' | 'append') => {
    if (!picked.length) return;
    const wsState = useWorkspaceStore.getState();
    const wfs = picked.map((f) => createWorkFileFromFile(f));
    const byKind = new Map<WorkFile['kind'], WorkFile[]>();
    for (const wf of wfs) {
      const arr = byKind.get(wf.kind) || [];
      arr.push(wf);
      byKind.set(wf.kind, arr);
    }
    for (const [kind, list] of byKind.entries()) {
      if (mode === 'append' && (kind === 'pdf' || kind === 'image')) {
        wsState.addToCurrent(kind, list);
      } else {
        wsState.setCurrent(kind, mode === 'replace' && !isMultiListTool ? [list[0]] : list);
      }
    }
    const loaded = await filesToEngineInputs(picked);
    if (mode === 'append') {
      addStagedFiles(loaded);
    } else {
      setStagedFiles(isMultiListTool ? loaded : [loaded[0]]);
    }
  };

  const handleChooseFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const picked = Array.from(e.target.files);
    await syncPickedFilesToWorkspace(picked, isMultiListTool ? 'append' : 'replace');
    e.target.value = '';
  };

  const handlePickRecent = async (id: string, append: boolean) => {
    const wsState = useWorkspaceStore.getState();
    const picked = wsState.pickFromRecents(id, tool.acceptKinds, append);
    if (!picked) return;
    const res = await workFileToEngineInput(picked, getPlatform());
    if (res.missing) {
      wsMarkFileMissing(picked.id, true);
      return;
    }
    if (res.input) {
      if (append && isMultiListTool) addStagedFiles([res.input]);
      else setStagedFiles([res.input]);
    }
  };

  const handleRemoveWorkFile = (id: string) => {
    const idx = activeWorkFiles.findIndex((f) => f.id === id);
    const target = activeWorkFiles[idx];
    if (!target) return;
    useWorkspaceStore.getState().removeFromList(target.kind, id);
    if (isMultiListTool && idx >= 0) {
      removeStagedFile(idx);
    } else {
      setStagedFiles([]);
    }
  };

  const handleClearWorkFiles = () => {
    const wsState = useWorkspaceStore.getState();
    const kinds = new Set(activeWorkFiles.map((f) => f.kind));
    kinds.forEach((k) => wsState.clearCurrent(k));
    setStagedFiles([]);
  };

  const handleContinueWithResult = async (outFile: OutputFile) => {
    const wf = wsUseResultAsCurrent(outFile);
    setContinuedFileName(outFile.name);
    const isCompat = tool.acceptKinds.includes(wf.kind as 'pdf' | 'image' | 'office');
    if (isCompat) {
      setStagedFiles([{ name: outFile.name, mimeType: outFile.mimeType, bytes: outFile.bytes }]);
    }
  };

  const reorderStagedFile = (from: number, to: number) => {
    if (
      from < 0 ||
      to < 0 ||
      from >= stagedFiles.length ||
      to >= stagedFiles.length ||
      from === to
    ) {
      return;
    }
    const copy = stagedFiles.slice();
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    setStagedFiles(copy);

    if (activeWorkFiles.length === stagedFiles.length) {
      const wfCopy = activeWorkFiles.slice();
      const [wfMoved] = wfCopy.splice(from, 1);
      wfCopy.splice(to, 0, wfMoved);
      if (wfMoved?.kind === 'pdf' || wfMoved?.kind === 'image') {
        useWorkspaceStore.getState().setCurrent(wfMoved.kind, wfCopy);
      }
    }
  };

  const moveStagedFile = (idx: number, dir: -1 | 1) => {
    reorderStagedFile(idx, idx + dir);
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
      case 'powerpointToPdf':
      case 'excelToPdf':
        return engine.officeToPdf(
          file,
          {
            pageSize: officePageSize,
            mode: officeMode,
            dpi: officeDpi,
            addSearchableOcr: officeAddOcr,
            fitToPageWidth: officeFitWide,
            repeatHeaderRow: officeRepeatHeader,
            showGridlines: officeShowGrid,
            orientation: officeOrientation,
            selectedSheets: officeSelectedSheets.length > 0 ? officeSelectedSheets : undefined,
            runVisualCheck: officeVisualCheck,
          },
          ctx,
        );
      case 'pdfToImages':
        return engine.pdfToImages(file, { format: pdfToImgFormat, dpi: pdfToImgDpi, bundleAsZip }, ctx);
      case 'extractText':
        return engine.extractText(file, { includePageHeaders: extractHeaders }, ctx);
      case 'ocr': {
        const res = await engine.ocr(
          file,
          { language: 'auto', outputSearchablePdf: ocrPdf, outputTextFile: ocrTxt },
          ctx,
        );
        if (ocrLang.includes('eng')) markOcrPackCached('eng');
        if (ocrLang.includes('hin')) markOcrPackCached('hin');
        if (ocrLang.includes('guj')) markOcrPackCached('guj');
        return res;
      }
      case 'pdfToWord': {
        const perPageModes: Record<number, PdfToWordMode> = {};
        for (const token of wordPerPageSpec.split(',')) {
          const [pRaw, mRaw] = token.split(':').map((s) => s.trim().toLowerCase());
          const pNum = parseInt(pRaw, 10);
          if (
            pNum >= 1 &&
            (mRaw === 'auto' || mRaw === 'editable' || mRaw === 'hybrid' || mRaw === 'exact' || mRaw === 'plain')
          ) {
            perPageModes[pNum] = mRaw;
          }
        }
        return engine.pdfToWord(
          file,
          {
            preserveHeadings: wordHeadings,
            mode: wordMode,
            perPageModes: Object.keys(perPageModes).length > 0 ? perPageModes : undefined,
            keepImagesSeparate: wordKeepImagesSeparate,
            keepScanImage: wordKeepScanImage,
            runVisualCheck: wordVisualCheck,
          },
          ctx,
        );
      }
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

  const goToDownloadSection = () => {
    setStrongModalOpen(false);
    if (typeof window !== 'undefined') {
      window.location.assign('/#download');
    }
  };

  const handleSplitFirst = () => {
    setStrongModalOpen(false);
    const pdfs = stagedFiles.filter(
      (f) => f.mimeType === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    openTool('split', pdfs.length > 0 ? [pdfs[0]] : undefined);
  };

  const handleRun = async () => {
    if (runLockRef.current) return;
    if (stagedFiles.length === 0) {
      setError(copy.selectFile);
      return;
    }
    if (tool.id === 'merge' && stagedFiles.length < 2) {
      setError(ui('Add at least 2 PDF files to merge.'));
      return;
    }
    if (stagedFiles.some((f) => f.bytes.byteLength === 0)) {
      setError(copy.emptyFile);
      return;
    }
    if (limitCheck?.level === 'hard') {
      setError(`${localizedLimit?.message ?? ''} ${localizedLimit?.suggestion ?? ''}`.trim());
      return;
    }
    if (limitCheck?.level === 'strong' && acceptedStrongSig !== limitSignature) {
      setStrongModalOpen(true);
      return;
    }
    await executeRun();
  };

  const executeRun = async () => {
    setError(null);
    setLatestResult(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const platform = getPlatform();
    setJob({ running: true, percent: 2, message: t.processing, toolId: tool.id });
    void platform.setTaskbarProgress?.('normal', 2);

    const reportProgress = (percent: number, message = t.processing) => {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      setJob({ percent: clamped, message });
      void platform.setTaskbarProgress?.('normal', clamped);
    };

    try {
      const engine = getPdfEngine();
      let finalResult: EngineResult;

      if (tool.id === 'merge') {
        finalResult = await engine.merge(stagedFiles, {}, {
          signal: controller.signal,
          onProgress: (percent) => reportProgress(percent),
        });
      } else if (tool.id === 'imagesToPdf') {
        finalResult = await engine.imagesToPdf(
          stagedFiles,
          { pageSize: imgPageSize, orientation: imgOrientation, marginPt: imgMargin },
          {
            signal: controller.signal,
            onProgress: (percent) => reportProgress(percent),
          },
        );
      } else if (stagedFiles.length === 1) {
        finalResult = await runSingleFile(stagedFiles[0], {
          signal: controller.signal,
          onProgress: (percent) => reportProgress(percent),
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
            onProgress: (percent) => {
              const overall = Math.round(((i + percent / 100) / stagedFiles.length) * 100);
              reportProgress(
                overall,
                copy.fileProgress
                  .replace('{index}', String(i + 1))
                  .replace('{total}', String(stagedFiles.length))
                  .replace('{status}', t.processing),
              );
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
      setContinuedFileName(null);
      addResult({
        id: `res_${Date.now()}`,
        toolId: tool.id,
        toolName: toolTitle,
        createdAt: Date.now(),
        result: finalResult,
      });

      void platform.setTaskbarProgress?.('none');
      void platform.requestAttention?.(false);
      void platform.notifyUser?.(
        `DropPDF — ${toolTitle}`,
        finalResult.summary || `${finalResult.files.length} file(s) ready.`,
      );

      if (autoUseResultAsCurrent && finalResult.files.length > 0) {
        wsUseResultAsCurrent(finalResult.files[0]);
        setContinuedFileName(finalResult.files[0].name);
      }

      if (autoDownload && finalResult.files.length === 1) {
        await platform.saveFile(finalResult.files[0]);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError(copy.cancelledNoFiles);
        void platform.setTaskbarProgress?.('none');
      } else {
        const errMsg = isOutOfMemoryError(err)
          ? t.fileLimits.oomFallback
          : formatComponentWorkerError(language, err);
        setError(errMsg);
        void platform.setTaskbarProgress?.('error', 100);
        void platform.requestAttention?.(true);
        void platform.notifyUser?.(`DropPDF — ${toolTitle}`, errMsg);
        window.setTimeout(() => {
          void platform.setTaskbarProgress?.('none');
        }, 4500);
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
            onClick={onBack ?? goHome}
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
          {/* Shared Workspace File Bar */}
          <WorkspaceFileBar
            tool={tool}
            workFiles={activeWorkFiles}
            isMultiList={isMultiListTool}
            primaryThumbnail={firstPageThumb || imagePreviewUrl}
            primaryPageCount={stagedPageCount}
            onReplaceFiles={(files) => syncPickedFilesToWorkspace(files, 'replace')}
            onAddFiles={(files) => syncPickedFilesToWorkspace(files, 'append')}
            onPickRecent={handlePickRecent}
            onRemoveFile={handleRemoveWorkFile}
            onClearAll={handleClearWorkFiles}
            onMoveFile={isMultiListTool ? moveStagedFile : undefined}
            onReorderFile={isMultiListTool ? reorderStagedFile : undefined}
          />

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
                      ['ranges', ui('Ranges')],
                      ['selected', ui('Select')],
                      ['every-page', ui('Every Page')],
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
                    <label className="block text-xs font-medium mb-1">{ui("Page ranges (e.g. 1-3, 5)")}</label>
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
                    <span>{ui("Bundle split pages into a single .zip archive")}</span>
                  </label>
                )}
              </div>
            )}

            {tool.id === 'rotate' && (
              <div className="space-y-3">
                <label className="block text-xs font-medium">{ui("Rotation angle")}</label>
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
                      {deg}{ui("° CW")} </button>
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
                      {sc === 'all' ? ui('All Pages') : ui('Click Thumbnails')}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'reorder' && (
              <p className="text-xs text-[var(--color-text-muted)]"> {ui("Drag and drop page thumbnails on the right (or use arrow buttons) to set the new order.")} </p>
            )}

            {tool.id === 'deletePages' && (
              <p className="text-xs text-[var(--color-text-muted)]"> {ui("Click pages in the thumbnail grid on the right to mark them for removal.")} </p>
            )}

            {tool.id === 'compress' && (
              <div className="space-y-2">
                <label className="block text-xs font-medium">{ui("Compression Level")}</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['low', ui('Low'), ui('High clarity')],
                      ['medium', ui('Medium'), ui('Balanced')],
                      ['high', ui('High'), ui('Smallest size')],
                    ] as const
                  ).map(([id, title, sub]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCompressLevel(id)}
                      className={`rounded-[10px] border p-2.5 text-start cursor-pointer ${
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
                    <label className="block text-xs font-medium mb-1">{ui("Page Size")}</label>
                    <select
                      value={imgPageSize}
                      onChange={(e) => setImgPageSize(e.target.value as PageSizePreset)}
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs"
                    >
                      <option value="a4">A4</option>
                      <option value="letter">{ui("US Letter")}</option>
                      <option value="fit">{ui("Fit to Image")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">{ui("Orientation")}</label>
                    <select
                      value={imgOrientation}
                      onChange={(e) =>
                        setImgOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')
                      }
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs"
                    >
                      <option value="auto">{ui("Auto")}</option>
                      <option value="portrait">{ui("Portrait")}</option>
                      <option value="landscape">{ui("Landscape")}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="flex justify-between text-xs font-medium mb-1 tabular-nums">
                    <span>{ui("Margin")}</span>
                    <span>{imgMargin} {ui("pt")}</span>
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

            {(tool.id === 'officeToPdf' || tool.id === 'powerpointToPdf' || tool.id === 'excelToPdf') && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{t.docConvert.officeMode}</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { id: 'selectable', label: t.docConvert.officeSelectable },
                      { id: 'exact', label: t.docConvert.officeExact },
                    ] as const).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setOfficeMode(m.id)}
                        className={`rounded-[10px] border px-2 py-2 text-xs font-medium cursor-pointer ${
                          officeMode === m.id
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]'
                            : 'border-[var(--color-border)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">{ui("Output Page Size")}</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['a4', 'letter'] as const).map((ps) => (
                        <button
                          key={ps}
                          type="button"
                          onClick={() => setOfficePageSize(ps)}
                          className={`rounded-[8px] border py-1.5 text-xs font-medium uppercase cursor-pointer ${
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

                  <div>
                    <label className="block text-xs font-medium mb-1">{t.docConvert.officeDpi}</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([150, 200] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setOfficeDpi(d)}
                          className={`rounded-[8px] border py-1.5 text-xs font-medium tabular-nums cursor-pointer ${
                            officeDpi === d
                              ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                              : 'border-[var(--color-border)]'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {officeMode === 'exact' && (
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={officeAddOcr}
                      onChange={(e) => setOfficeAddOcr(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>{t.docConvert.addSearchableOcr}</span>
                  </label>
                )}

                {primaryFile && /\.(xlsx|xls|csv)$/i.test(primaryFile.name) && (
                  <div className="space-y-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3">
                    <p className="text-[11px] font-semibold text-[var(--color-text)]">{t.docConvert.excelOptions}</p>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={officeFitWide}
                        onChange={(e) => setOfficeFitWide(e.target.checked)}
                        className="accent-[var(--color-primary)]"
                      />
                      <span>{t.docConvert.fitOnePageWide}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={officeRepeatHeader}
                        onChange={(e) => setOfficeRepeatHeader(e.target.checked)}
                        className="accent-[var(--color-primary)]"
                      />
                      <span>{t.docConvert.repeatHeaderRow}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={officeShowGrid}
                        onChange={(e) => setOfficeShowGrid(e.target.checked)}
                        className="accent-[var(--color-primary)]"
                      />
                      <span>{t.docConvert.showGridlines}</span>
                    </label>
                    <div>
                      <label className="block text-[11px] font-medium mb-1">{t.docConvert.orientation}</label>
                      <select
                        value={officeOrientation}
                        onChange={(e) => setOfficeOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')}
                        className="w-full rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs"
                      >
                        <option value="auto">{t.docConvert.orientAuto}</option>
                        <option value="portrait">{t.docConvert.orientPortrait}</option>
                        <option value="landscape">{t.docConvert.orientLandscape}</option>
                      </select>
                    </div>
                    {officeSheetNames.length > 1 && (
                      <div>
                        <p className="text-[11px] font-medium mb-1">{t.docConvert.sheetPicker}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {officeSheetNames.map((sn) => {
                            const checked = officeSelectedSheets.length === 0 || officeSelectedSheets.includes(sn);
                            return (
                              <label
                                key={sn}
                                className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    setOfficeSelectedSheets((prev) => {
                                      const base = prev.length === 0 ? officeSheetNames.slice() : prev;
                                      return base.includes(sn)
                                        ? base.filter((x) => x !== sn)
                                        : [...base, sn];
                                    });
                                  }}
                                  className="accent-[var(--color-primary)]"
                                />
                                <span>{sn}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={officeVisualCheck}
                    onChange={(e) => setOfficeVisualCheck(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{t.docConvert.runVisualCheck}</span>
                </label>

                <div className="flex items-start gap-2 rounded-[10px] bg-[var(--color-surface-muted)] p-3 text-[11px] text-[var(--color-text-muted)]">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-primary)]" />
                  <span>{t.docConvert.officeHonest}</span>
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
                  <label className="block text-xs font-medium mb-1">{ui("Resolution (DPI)")}</label>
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
                        {dpi} {ui("DPI")} </button>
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
                  <span>{ui("Download multi-page output as a ZIP file")}</span>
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
                <span>{ui("Include page separator headers (--- Page N ---)")}</span>
              </label>
            )}

            {tool.id === 'ocr' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ocrPdf}
                    onChange={(e) => setOcrPdf(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{ui("Output searchable PDF")}</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ocrTxt}
                    onChange={(e) => setOcrTxt(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{ui("Output plain .txt transcript")}</span>
                </label>
                <div className="flex items-start gap-2 rounded-[10px] bg-[var(--color-surface-muted)] p-3 text-[11px] text-[var(--color-text-muted)]">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-primary)]" />
                  <span>{ui('Automatic OCR detects English, Hindi, French, Spanish, Arabic, Simplified Chinese, and Gujarati (including mixed pages), skips pages that already have selectable text, and loads language packs only when needed.')}</span>
                </div>
              </div>
            )}

            {tool.id === 'pdfToWord' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{t.docConvert.pdfToWordMode}</label>
                  <select
                    value={wordMode}
                    onChange={(e) => {
                      const next = e.target.value as PdfToWordMode;
                      setWordMode(next);
                      setWordKeepImagesSeparate(next === 'editable');
                    }}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="auto">{t.docConvert.modeAuto}</option>
                    <option value="editable">{t.docConvert.modeEditable}</option>
                    <option value="hybrid">{t.docConvert.modeHybrid}</option>
                    <option value="exact">{t.docConvert.modeExact}</option>
                    <option value="plain">{t.docConvert.modePlain}</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wordHeadings}
                    onChange={(e) => setWordHeadings(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{ui("Detect larger font headings automatically")}</span>
                </label>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wordKeepImagesSeparate}
                    onChange={(e) => setWordKeepImagesSeparate(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{t.docConvert.keepImagesSeparate}</span>
                </label>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wordKeepScanImage}
                    onChange={(e) => setWordKeepScanImage(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{t.docConvert.keepScanImage}</span>
                </label>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wordVisualCheck}
                    onChange={(e) => setWordVisualCheck(e.target.checked)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{t.docConvert.runVisualCheck}</span>
                </label>

                <div>
                  <label className="block text-xs font-medium mb-1">{t.docConvert.perPageOverrides}</label>
                  <input
                    type="text"
                    value={wordPerPageSpec}
                    onChange={(e) => setWordPerPageSpec(e.target.value)}
                    placeholder={t.docConvert.perPagePlaceholder}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex items-start gap-2 rounded-[10px] bg-[var(--color-surface-muted)] p-3 text-[11px] text-[var(--color-text-muted)]">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-primary)]" />
                  <span>{t.docConvert.pdfToWordHonest}</span>
                </div>
              </div>
            )}

            {tool.id === 'pdfToExcel' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={excelSheetsPerPage}
                  onChange={(e) => setExcelSheetsPerPage(e.target.checked)}
                  className="accent-[var(--color-primary)]"
                />
                <span>{ui("Create a separate Excel sheet per PDF page")}</span>
              </label>
            )}

            {tool.id === 'protect' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{ui("Open Password (Required)")}</label>
                  <input
                    type="password"
                    value={protectPwd}
                    onChange={(e) => setProtectPwd(e.target.value)}
                    placeholder={ui("Enter password to open PDF")}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{ui("Owner Password (Optional)")}</label>
                  <input
                    type="password"
                    value={protectOwnerPwd}
                    onChange={(e) => setProtectOwnerPwd(e.target.value)}
                    placeholder={ui("Defaults to distinct owner key")}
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
                    <span>{ui("Allow printing")}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={protectAllowCopy}
                      onChange={(e) => setProtectAllowCopy(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>{ui("Allow copying text & graphics")}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={protectAllowModify}
                      onChange={(e) => setProtectAllowModify(e.target.checked)}
                      className="accent-[var(--color-primary)]"
                    />
                    <span>{ui("Allow modifying pages")}</span>
                  </label>
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]"> {ui("Uses AES-256 encryption via local qpdf WASM — preserves selectable text and vector clarity.")} </p>
              </div>
            )}

            {tool.id === 'unlock' && (
              <div>
                <label className="block text-xs font-medium mb-1">{ui("Current PDF Password")}</label>
                <input
                  type="password"
                  value={unlockPwd}
                  onChange={(e) => setUnlockPwd(e.target.value)}
                  placeholder={ui("Enter password to decrypt PDF")}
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
                      {k} {ui("Watermark")} </button>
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
                    <span className="truncate">{wmImageName || ui('Choose watermark PNG/JPG...')}</span>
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
                    <span>{ui("Opacity")}</span>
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
                    <span>{ui("Angle")}</span>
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
                  <label className="block text-xs font-medium mb-1">{ui("Position")}</label>
                  <select
                    value={wmPosition}
                    onChange={(e) => setWmPosition(e.target.value as WatermarkPosition)}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="center">{ui("Center")}</option>
                    <option value="tile">{ui("Tile Grid")}</option>
                    <option value="top-left">{ui("Top Left")}</option>
                    <option value="top-right">{ui("Top Right")}</option>
                    <option value="bottom-left">{ui("Bottom Left")}</option>
                    <option value="bottom-right">{ui("Bottom Right")}</option>
                  </select>
                </div>
              </div>
            )}

            {tool.id === 'pageNumbers' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{ui("Position")}</label>
                  <select
                    value={numPosition}
                    onChange={(e) => setNumPosition(e.target.value as PageNumberPosition)}
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="bottom-center">{ui("Bottom Center")}</option>
                    <option value="bottom-left">{ui("Bottom Left")}</option>
                    <option value="bottom-right">{ui("Bottom Right")}</option>
                    <option value="top-center">{ui("Top Center")}</option>
                    <option value="top-left">{ui("Top Left")}</option>
                    <option value="top-right">{ui("Top Right")}</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">{ui("Format")}</label>
                    <select
                      value={numFormat}
                      onChange={(e) =>
                        setNumFormat(e.target.value as 'number' | 'page-of-total' | 'dash-number')
                      }
                      className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs"
                    >
                      <option value="page-of-total">{ui("Page 1 of N")}</option>
                      <option value="number">1, 2, 3</option>
                      <option value="dash-number">- 1 -</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">{ui("Start At")}</label>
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
                <span>{ui("Bake interactive AcroForm fields into static page graphics")}</span>
              </label>
            )}

            {tool.id === 'annotate' && (
              <p className="text-xs text-[var(--color-text-muted)]"> {ui("Draw a signature, enter a text stamp, or choose Highlight on the right, then click on the page to place items.")} </p>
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
                        <label className="block text-xs mb-1">{ui("Width (px)")}</label>
                        <input
                          type="number"
                          value={resizeW}
                          onChange={(e) => setResizeW(e.target.value)}
                          placeholder={ui("Auto")}
                          className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs mb-1">{ui("Height (px)")}</label>
                        <input
                          type="number"
                          value={resizeH}
                          onChange={(e) => setResizeH(e.target.value)}
                          placeholder={ui("Auto")}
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
                      <span>{ui("Maintain aspect ratio")}</span>
                    </label>
                  </div>
                )}
                {imgUtilTab === 'compress' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="flex justify-between text-xs mb-1 tabular-nums">
                        <span>{ui("Target max size")}</span>
                        <span>{imgMaxMB} {ui("MB")}</span>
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
                        <span>{ui("Quality")}</span>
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
                        <span>{ui("Encoding Quality")}</span>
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
                  <span>{ui("Strip EXIF / GPS location metadata")}</span>
                </label>
              </div>
            )}

            {tool.id === 'removeBackground' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{ui("Batch Model Preset")}</label>
                  <select
                    value={bgModel}
                    onChange={(e) =>
                      setBgModel(e.target.value as 'isnet_quint8' | 'isnet_fp16' | 'isnet')
                    }
                    className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <option value="isnet_quint8">{ui("Fast — ISNet Quantized (42.3 MB bundled)")}</option>
                    <option value="isnet_fp16">{ui("Balanced — ISNet FP16 (~80 MB optional)")}</option>
                    <option value="isnet">{ui("High — ISNet Full (~162 MB optional)")}</option>
                  </select>
                </div>
                <div className="flex items-start gap-2 rounded-[10px] bg-[var(--color-surface-muted)] p-3 text-[11px] text-[var(--color-text-muted)]">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-primary)]" />
                  <span> {ui("Use the interactive studio on the right to extract the full-resolution mask, refine edges live, paint Restore/Erase brushes, and export PNG/WebP/JPG.")} </span>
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
              {!isTauriRuntime() &&
                !isStoreMsixBuild() &&
                (tool.id === 'powerpointToPdf' ||
                  tool.id === 'excelToPdf' ||
                  tool.id === 'officeToPdf') && (
                  <div
                    role="status"
                    className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-2.5 text-xs text-[var(--color-text-muted)] space-y-1"
                  >
                    <p>
                      {ui(
                        'For better layout results, use the DropPDF desktop app on a computer with Microsoft Office or LibreOffice installed.',
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={goToDownloadSection}
                      className="font-semibold text-[var(--color-primary)] underline cursor-pointer"
                    >
                      {ui('Download desktop app')}
                    </button>
                  </div>
                )}
            </div>
          )}

          {/* Inline File-Size / Page-Count Warning Notices */}
          {limitCheck?.level === 'warn' && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-[10px] border border-amber-300 dark:border-amber-700 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <p className="font-medium leading-relaxed">{localizedLimit?.message}</p>
                <p className="text-[11px] opacity-90">{localizedLimit?.suggestion}</p>
              </div>
            </div>
          )}

          {limitCheck?.level === 'hard' && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-red-300 dark:border-red-800 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 space-y-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="font-semibold">{t.fileLimits.hardTitle}</p>
                <p className="leading-relaxed">{localizedLimit?.message}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-red-300 dark:border-red-700 bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text)] cursor-pointer"
                  >
                    {t.fileLimits.chooseSmaller}
                  </button>
                  {limitCheck.suggestSplit && (
                    <button
                      type="button"
                      onClick={handleSplitFirst}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text)] cursor-pointer"
                    >
                      <Scissors className="w-3 h-3" />
                      <span>{t.fileLimits.splitFirst}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={goToDownloadSection}
                    className="rounded-lg bg-[var(--color-primary)] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    {t.fileLimits.getWindowsApp}
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <FriendlyError
              error={error}
              onOpenTool={(toolId) => openTool(toolId)}
              onDismiss={() => setError(null)}
            />
          )}

          {tool.id === 'merge' && stagedFiles.length < 2 && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
              {ui('Add at least 2 PDF files to merge.')}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={
                job.running ||
                stagedFiles.length === 0 ||
                (tool.id === 'merge' && stagedFiles.length < 2) ||
                limitCheck?.level === 'hard'
              }
              onClick={handleRun}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-[12px] bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-[#1B2A2A] hover:brightness-95 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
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
          {tool.id === 'removeBackground' ? (
            <Suspense fallback={<div className="py-12 text-center text-xs text-[var(--color-text-muted)]">Loading background editor...</div>}>
              <LazyRemoveBackgroundEditor
                file={primaryFile}
                onOutputReady={(outFile) => {
                  const res: EngineResult = {
                    files: [outFile],
                    summary: `Exported ${outFile.name} (${formatBytes(outFile.bytes.byteLength)}).`,
                    stats: {
                      originalBytes: primaryFile?.bytes.byteLength,
                      outputBytes: outFile.bytes.byteLength,
                    },
                  };
                  setLatestResult(res);
                  addResult({
                    id: `res_${Date.now()}`,
                    toolId: tool.id,
                    toolName: toolTitle,
                    createdAt: Date.now(),
                    result: res,
                  });
                  if (autoUseResultAsCurrent) {
                    wsUseResultAsCurrent(outFile);
                    setContinuedFileName(outFile.name);
                  }
                }}
              />
            </Suspense>
          ) : tool.id === 'annotate' && primaryFile ? (
            <Suspense fallback={<div className="py-12 text-center text-xs text-[var(--color-text-muted)]">Loading sign &amp; annotate editor...</div>}>
              <LazyAnnotateEditor
                pdfBytes={primaryFile.bytes}
                placements={placements}
                onChange={setPlacements}
              />
            </Suspense>
          ) : usesThumbnailEditor && primaryFile ? (
            <Suspense fallback={<div className="py-12 text-center text-xs text-[var(--color-text-muted)]">Loading page thumbnails...</div>}>
              <LazyPageThumbnailEditor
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
            </Suspense>
          ) : (
            <div className="space-y-4">
              <h2 className="text-xs font-semibold text-[var(--color-text-muted)]">{ui("Live Preview")}</h2>

              {!primaryFile && !latestResult && (
                <div className="rounded-[12px] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] py-20 px-6 text-center">
                  <p className="text-sm font-medium text-[var(--color-text)]"> {ui("No file loaded yet")} </p>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]"> {ui("Drop files anywhere in the window or click Add Files on the left.")} </p>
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
                        {formatBytes(primaryFile.bytes.byteLength)} {ui("· Ready to process locally")} </p>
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
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <CheckCircle2 className="w-5 h-5 text-[var(--color-primary)] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[var(--color-text)] break-words">
                      {latestResult.summary}
                    </h3>
                    {latestResult.stats?.originalBytes && latestResult.stats?.outputBytes && (
                      <p className="mt-0.5 text-xs text-[var(--color-text-muted)] tabular-nums"> {ui("Before:")} {formatBytes(latestResult.stats.originalBytes)} {ui("· After:")}{' '}
                        {formatBytes(latestResult.stats.outputBytes)}
                        {!latestResult.stats.keptOriginal &&
                          latestResult.stats.outputBytes < latestResult.stats.originalBytes && (
                            <span className="ms-1.5 font-semibold text-[var(--color-primary)]">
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

              {latestResult.fidelityReport && (
                <FidelityReportCard report={latestResult.fidelityReport} />
              )}

              {isTauriRuntime() && latestResult.conversionEngine && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] space-y-1">
                  <p className="font-semibold">
                    {latestResult.conversionEngine === 'microsoft-office'
                      ? ui('Engine: Microsoft Office')
                      : latestResult.conversionEngine === 'libreoffice'
                        ? ui('Engine: LibreOffice')
                        : ui('Engine: Basic built-in engine')}
                  </p>
                  {latestResult.usedBasicFallback && (
                    <p className="text-[var(--color-text-muted)]">
                      {ui(
                        isStoreMsixBuild()
                          ? 'Converted with the built-in engine. Complex layouts may look different from the original.'
                          : 'Converted with the basic engine. Install Microsoft Office or LibreOffice for better layout results.',
                      )}
                    </p>
                  )}
                </div>
              )}

              {!isTauriRuntime() &&
                (tool.id === 'powerpointToPdf' ||
                  tool.id === 'excelToPdf' ||
                  tool.id === 'officeToPdf') && (
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text-muted)] space-y-1">
                    <p>
                      {ui(
                        isStoreMsixBuild()
                          ? 'Converted with the built-in engine. Complex layouts may look different from the original.'
                          : 'For better layout results, use the DropPDF desktop app on a computer with Microsoft Office or LibreOffice installed.',
                      )}
                    </p>
                    {!isStoreMsixBuild() && (
                      <button
                        type="button"
                        onClick={goToDownloadSection}
                        className="font-semibold text-[var(--color-primary)] underline cursor-pointer"
                      >
                        {ui('Download desktop app')}
                      </button>
                    )}
                  </div>
                )}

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
                    alt={ui("Output preview")}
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
                    data-testid="tool-result-card"
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--color-text)] truncate">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        {formatBytes(file.bytes.byteLength)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 min-w-0 sm:justify-end">
                      <button
                        type="button"
                        onClick={() => handleContinueWithResult(file)}
                        className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/10 px-2.5 py-1.5 text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/20 cursor-pointer"
                      >
                        <span className="break-words text-start">
                          {continuedFileName === file.name
                            ? t.workspace.resultLoadedNotice
                            : t.workspace.continueWithResult}
                        </span>
                      </button>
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

              <SupportResultNudge
                resultKey={`${activeToolId || 'tool'}:${latestResult.summary}:${latestResult.files.map((f) => f.name).join(',')}`}
              />
            </div>
          )}
        </section>
      </div>

      <ResultPreviewModal
        file={previewFile}
        textPreview={latestResult?.textPreview}
        onClose={() => setPreviewFile(null)}
      />

      {/* Strong Large-File Warning Modal (non-blocking) */}
      {strongModalOpen && limitCheck?.level === 'strong' && (
        <Portal>
          <div
            className="fixed inset-0 z-[9995] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t.fileLimits.strongTitle}
            onClick={() => setStrongModalOpen(false)}
          >
            <div
              className="win-card my-auto w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto p-5 sm:p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  {t.fileLimits.strongTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
                  {localizedLimit?.message}
                </p>
                <p className="mt-2 text-xs text-[var(--color-text)]">
                  {localizedLimit?.suggestion}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAcceptedStrongSig(limitSignature);
                  setStrongModalOpen(false);
                }}
                className="w-full rounded-[10px] bg-[var(--color-accent)] px-4 py-2.5 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 cursor-pointer"
              >
                {t.fileLimits.continueAnyway}
              </button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {limitCheck.suggestSplit ? (
                  <button
                    type="button"
                    onClick={handleSplitFirst}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                    <span>{t.fileLimits.splitFirst}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setStrongModalOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
                  >
                    {t.fileLimits.chooseSmaller}
                  </button>
                )}
                <button
                  type="button"
                  onClick={goToDownloadSection}
                  className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {t.fileLimits.getWindowsApp}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setStrongModalOpen(false)}
                className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] py-1 cursor-pointer"
              >
                {t.fileLimits.close}
              </button>
            </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
