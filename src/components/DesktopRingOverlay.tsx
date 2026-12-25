import { AlertCircle, CheckCircle2, ExternalLink, FolderOpen, RotateCcw, X } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_RING_SETTINGS,
  getEffectiveToolInputMode,
  RING_SIZE_RADII,
  type RingFileGroup,
  type RingSettings,
  type RingToolKey,
  resolveRingToolsForFiles,
} from '../config/ringSettings';
import {
  POPOVER_INACTIVITY_TIMEOUT_MS,
  RESULT_AUTO_HIDE_MS,
} from '../config/desktopRingMachine';
import { getRingPopoverSchema } from '../config/ringTools';
import { isStoreMsixBuild } from '../config/storeBuild';
import { getPdfEngine } from '../engine';
import { isTauriRuntime } from '../engine/native';
import type { EngineFileInput, EngineResult, OfficeConversionEngine } from '../engine/types';
import { getPlatform } from '../platform';
import { getLanguageMeta, getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { detectFileKind } from '../engine/toolsCatalog';
import { filesToEngineInputs } from '../utils/fileUtils';
import {
  computeResizeDimensions,
  formatFriendlyRingError,
  parsePageRangeSpec,
  sanitizeOptionNamesForDiagnostics,
  stripFileExtension,
  stripPasswordsFromObject,
  validateProtectPasswords,
  validateUnlockPassword,
} from '../utils/ringHelpers';
import { RadialDropRing } from './RadialDropRing';
import { RingPopover, type RingPopoverValues } from './RingPopover';
import {
  clampRingToViewport,
  convertPhysicalToCssPoint,
  hitTestRingSegment,
  isPointInRingCenterHub,
} from './ringGeometry';

interface OverlaySession {
  files: string[];
  fileGroup: RingFileGroup;
  settings: RingSettings;
}

interface ToastState {
  savedPath: string;
  fileName: string;
  summary: string;
  conversionEngine?: OfficeConversionEngine;
  usedBasicFallback?: boolean;
}

const DEFAULT_OVERLAY_SIZE = 460;

const OUTPUT_SUFFIX: Partial<Record<RingToolKey, string>> = {
  merge: '_merged',
  split: '_split',
  rotate: '_rotated',
  compress: '_compressed',
  deletePages: '_deleted',
  imagesToPdf: '_images',
  pdfToImages: '_pages',
  extractText: '_text',
  ocr: '_ocr',
  pdfToWord: '_word',
  pdfToExcel: '_excel',
  protect: '_protected',
  unlock: '_unlocked',
  watermark: '_watermarked',
  pageNumbers: '_numbered',
  flatten: '_flattened',
  powerpointToPdf: '_pdf',
  excelToPdf: '_pdf',
  officeToPdf: '_pdf',
  imageCompress: '_compressed',
  imageResize: '',
  imageConvert: '',
  imageToPng: '',
  imageToJpg: '',
  imageToWebp: '',
  removeBackground: '_nobg',
};

const FULL_EDITOR_ONLY_TOOLS = new Set<RingToolKey>([
  'annotate',
  'reorder',
  'editMetadata',
  'imageUtilities',
]);

function defaultPopoverValues(settings: RingSettings, files: string[]): RingPopoverValues {
  const firstStem = files.length > 0 ? stripFileExtension(files[0].split(/[\\/]/).pop() || 'merged') : 'merged';
  const last = settings.rememberLastOptions ? settings.lastUsedToolOptions : {};
  const resizeLast = (last.imageResize || {}) as Record<string, unknown>;
  const splitLast = (last.split || {}) as Record<string, unknown>;
  const wmLast = (last.watermark || {}) as Record<string, unknown>;
  const compressLast = (last.compress || {}) as Record<string, unknown>;
  const ocrLast = (last.ocr || {}) as Record<string, unknown>;

  return {
    password: '',
    confirmPassword: '',
    allowPrint: true,
    allowCopy: true,
    allowModify: false,
    splitRanges: typeof splitLast.ranges === 'string' ? splitLast.ranges : '1-2',
    splitMode:
      splitLast.mode === 'per-range' || splitLast.mode === 'every-page'
        ? splitLast.mode
        : 'ranges',
    rotateAngle: 90,
    rotatePages: 'all',
    compressLevel:
      compressLast.level === 'low' || compressLast.level === 'high' ? compressLast.level : 'medium',
    watermarkText: typeof wmLast.text === 'string' ? wmLast.text : 'CONFIDENTIAL',
    watermarkOpacity: typeof wmLast.opacity === 'number' ? wmLast.opacity : 0.28,
    ocrLang:
      ocrLast.language === 'hin' || ocrLast.language === 'guj' || ocrLast.language === 'eng+hin' || ocrLast.language === 'eng+guj'
        ? ocrLast.language
        : 'eng',
    imgFormat:
      settings.imageConvertTarget === 'jpg' || settings.imageConvertTarget === 'webp'
        ? settings.imageConvertTarget
        : 'png',
    imgQuality: Math.max(0.2, Math.min(0.95, settings.imageConvertQuality / 100)),
    resizeMode:
      resizeLast.mode === 'width' || resizeLast.mode === 'height' || resizeLast.mode === 'longest'
        ? resizeLast.mode
        : 'percent',
    resizeValue: typeof resizeLast.value === 'string' ? resizeLast.value : '50',
    resizeSecondaryValue: '',
    keepAspectRatio:
      typeof resizeLast.keepAspectRatio === 'boolean' ? resizeLast.keepAspectRatio : true,
    allowEnlarge: typeof resizeLast.allowEnlarge === 'boolean' ? resizeLast.allowEnlarge : false,
    mergePaths: [...files],
    mergeOutputName: `${firstStem}_merged.pdf`,
  };
}

function formatGroupCountLabel(
  files: string[],
  group: RingFileGroup,
  ui: (text: string) => string,
): string {
  const count = files.length;
  if (count === 0) return ui('Drop files here');
  if (group === 'pdf') {
    return ui(count === 1 ? '{count} PDF' : '{count} PDFs').replace('{count}', String(count));
  }
  if (group === 'image') {
    return ui(count === 1 ? '{count} image' : '{count} images').replace('{count}', String(count));
  }
  return ui(count === 1 ? '{count} Office file' : '{count} Office files').replace(
    '{count}',
    String(count),
  );
}

export function DesktopRingOverlay() {
  const language = useAppStore((s) => s.language);
  const langMeta = getLanguageMeta(language);
  const t = getTranslations(language);
  const ui = useCallback((text: string) => getUiText(language, text), [language]);
  const platform = getPlatform();
  const [session, setSession] = useState<OverlaySession>({
    files: [],
    fileGroup: 'pdf',
    settings: DEFAULT_RING_SETTINGS,
  });
  const [highlightedToolId, setHighlightedToolId] = useState<RingToolKey | null>(null);
  const [centerHighlighted, setCenterHighlighted] = useState(false);
  const [popoverToolId, setPopoverToolId] = useState<RingToolKey | null>(null);
  const [popoverValues, setPopoverValues] = useState<RingPopoverValues>(() =>
    defaultPopoverValues(DEFAULT_RING_SETTINGS, []),
  );
  const [pdfPageCount, setPdfPageCount] = useState<number | null>(null);
  const [imageMeta, setImageMeta] = useState<{
    width: number;
    height: number;
    bytes: number;
    name: string;
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [resultHovered, setResultHovered] = useState(false);

  // Transparent background for overlay window
  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    document.body.style.overflow = 'hidden';
  }, []);

  // Sync <html lang="..." dir="..."> in overlay window for Arabic RTL
  useEffect(() => {
    document.documentElement.lang = langMeta.htmlLang;
    document.documentElement.dir = langMeta.dir;
  }, [langMeta.htmlLang, langMeta.dir]);

  const fileStubs = useMemo(
    () =>
      session.files.map((p) => ({
        name: p.split(/[\\/]/).pop() || p,
        mimeType: '',
      })),
    [session.files],
  );

  const resolved = useMemo(
    () => resolveRingToolsForFiles(fileStubs, session.settings),
    [fileStubs, session.settings],
  );

  const toolIds = useMemo(() => resolved.tools.map((t) => t.id), [resolved.tools]);
  const baseRadius = RING_SIZE_RADII[session.settings.ringSize];

  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : DEFAULT_OVERLAY_SIZE,
    vh: typeof window !== 'undefined' ? window.innerHeight : DEFAULT_OVERLAY_SIZE,
  }));

  useEffect(() => {
    const onResize = () => setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const overlayCenter = useMemo(
    () => ({ x: viewport.vw / 2, y: viewport.vh / 2 }),
    [viewport.vw, viewport.vh],
  );

  const ringLayout = useMemo(
    () =>
      clampRingToViewport(overlayCenter.x, overlayCenter.y, viewport.vw, viewport.vh, {
        baseRadius,
      }),
    [overlayCenter.x, overlayCenter.y, viewport.vw, viewport.vh, baseRadius],
  );

  // Refs for stable event listener subscriptions
  const sessionRef = useRef(session);
  const toolIdsRef = useRef(toolIds);
  const ringLayoutRef = useRef(ringLayout);
  const droppingRef = useRef(false);
  const runningRef = useRef(false);
  const minimizedRef = useRef(false);
  const lastHighlightDiagRef = useRef<string | null>(null);
  const lastActivityMsRef = useRef<number>(Date.now());
  const resultShownAtMsRef = useRef<number | null>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(() => {
    toolIdsRef.current = toolIds;
  }, [toolIds]);
  useEffect(() => {
    ringLayoutRef.current = ringLayout;
  }, [ringLayout]);

  const getTauriWindow = useCallback(() => {
    const tauri = (window as unknown as {
      __TAURI__?: {
        window?: {
          getCurrentWindow?: () => {
            minimize?: () => Promise<void>;
            unminimize?: () => Promise<void>;
            show?: () => Promise<void>;
            setFocus?: () => Promise<void>;
            setSkipTaskbar?: (skip: boolean) => Promise<void>;
          };
        };
      };
    }).__TAURI__;
    return tauri?.window?.getCurrentWindow?.() ?? null;
  }, []);

  const handleMinimize = useCallback(() => {
    if (!isTauriRuntime() && !runningRef.current) return;
    minimizedRef.current = true;
    setMinimized(true);
    if (isTauriRuntime()) {
      if (platform.minimizeOverlay) {
        void platform.minimizeOverlay();
      } else {
        const win = getTauriWindow();
        void (async () => {
          await win?.setSkipTaskbar?.(false)?.catch(() => {});
          await win?.minimize?.()?.catch(() => {});
        })();
      }
    }
  }, [getTauriWindow, platform]);

  const restoreOverlay = useCallback(() => {
    minimizedRef.current = false;
    setMinimized(false);
    if (isTauriRuntime()) {
      if (platform.restoreOverlay) {
        void platform.restoreOverlay();
      } else {
        const win = getTauriWindow();
        void (async () => {
          await win?.setSkipTaskbar?.(false)?.catch(() => {});
          await win?.unminimize?.()?.catch(() => {});
          await win?.show?.()?.catch(() => {});
          await win?.setFocus?.()?.catch(() => {});
        })();
      }
    }
  }, [getTauriWindow, platform]);

  const showDoneNotification = useCallback(
    (fileName: string, savedPath: string) => {
      try {
        if (typeof Notification === 'undefined') return;
        const body = savedPath ? `${fileName} — ${ui('Saved to')} ${savedPath}` : fileName;
        const show = () => {
          try {
            new Notification(`DropPDF — ${ui('Finished')}`, { body });
          } catch {
            // Ignore notification errors in restricted environments
          }
        };
        if (Notification.permission === 'granted') {
          show();
        } else if (Notification.permission === 'default') {
          void Notification.requestPermission()
            .then((perm) => {
              if (perm === 'granted') show();
            })
            .catch(() => {});
        }
      } catch {
        // Ignore if Notification API is unavailable
      }
    },
    [ui],
  );

  const reportHighlight = useCallback(
    (segment: string | null) => {
      if (lastHighlightDiagRef.current === segment) return;
      lastHighlightDiagRef.current = segment;
      platform.recordRingHighlight?.(segment);
    },
    [platform],
  );

  const resetOverlayState = useCallback(() => {
    droppingRef.current = false;
    minimizedRef.current = false;
    lastHighlightDiagRef.current = null;
    resultShownAtMsRef.current = null;
    setPopoverToolId(null);
    setHighlightedToolId(null);
    setCenterHighlighted(false);
    setErrorMsg(null);
    setStatusMessage(null);
    setToast(null);
    setRunning(false);
    setMinimized(false);
    setResultHovered(false);
    setPdfPageCount(null);
    setImageMeta(null);
  }, []);

  const closeAndReset = useCallback(
    async (reason = 'frontend-close') => {
      resetOverlayState();
      await platform.setOverlayDropping?.(false).catch(() => {});
      await platform.hideOverlayWindow(reason);
    },
    [platform, resetOverlayState],
  );

  const buildMainWindowOptions = useCallback(
    (toolId: RingToolKey, vals: RingPopoverValues): Record<string, unknown> => {
      switch (toolId) {
        case 'imageResize':
          return {
            tab: 'resize',
            mode: vals.resizeMode,
            value: vals.resizeValue,
            maintainAspectRatio: vals.keepAspectRatio,
            allowEnlarge: vals.allowEnlarge,
          };
        case 'imageConvert':
          return { tab: 'convert', targetFormat: vals.imgFormat };
        case 'split':
          return { ranges: vals.splitRanges, mode: vals.splitMode };
        case 'rotate':
          return { angle: vals.rotateAngle, pages: vals.rotatePages };
        case 'compress':
          return { level: vals.compressLevel };
        case 'watermark':
          return { text: vals.watermarkText, opacity: vals.watermarkOpacity };
        case 'ocr':
          return { language: vals.ocrLang };
        default:
          return {};
      }
    },
    [],
  );

  const openInMainApp = useCallback(
    async (toolId: RingToolKey, paths: string[], vals?: RingPopoverValues) => {
      const safeOpts = stripPasswordsFromObject(
        vals ? buildMainWindowOptions(toolId, vals) : {},
      );
      const optionNames = sanitizeOptionNamesForDiagnostics(safeOpts);
      const targetEngineTool =
        toolId === 'imageResize' ||
        toolId === 'imageCompress' ||
        toolId === 'imageConvert' ||
        toolId === 'imageToPng' ||
        toolId === 'imageToJpg' ||
        toolId === 'imageToWebp'
          ? 'imageUtilities'
          : toolId;
      await platform.recordOpenInApp?.(targetEngineTool, optionNames);
      await platform.openMainWindow({
        toolId: targetEngineTool as RingToolKey,
        paths,
        options: safeOpts,
      });
      await closeAndReset('frontend-close');
    },
    [platform, closeAndReset, buildMainWindowOptions],
  );

  const persistLastUsed = useCallback(
    async (toolId: RingToolKey, opts: Record<string, unknown>) => {
      const settings = sessionRef.current.settings;
      if (!settings.rememberLastOptions) return;
      if (toolId === 'protect' || toolId === 'unlock') return;
      const clean = stripPasswordsFromObject(opts);
      const next: RingSettings = {
        ...settings,
        lastUsedToolOptions: {
          ...settings.lastUsedToolOptions,
          [toolId]: clean,
        },
      };
      setSession((prev) => ({ ...prev, settings: next }));
      await platform.saveRingSettings(next).catch(() => {});
    },
    [platform],
  );

  // Lazy load PDF page count or image dimensions for popover metadata
  useEffect(() => {
    let cancelled = false;
    if (!popoverToolId || session.files.length === 0) return;

    const firstPath = session.files[0];
    if (firstPath === 'Sample_Tax_Return.pdf') return;

    if (popoverToolId === 'split' || popoverToolId === 'deletePages' || popoverToolId === 'rotate') {
      platform.readFilesFromPaths?.([firstPath])
        .then(async (files) => {
          if (cancelled || !files[0]) return;
          const bytes = new Uint8Array(await files[0].arrayBuffer());
          const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
          if (!cancelled) setPdfPageCount(doc.getPageCount());
        })
        .catch(() => {
          if (!cancelled) setPdfPageCount(null);
        });
    } else if (popoverToolId === 'imageResize') {
      platform.readFilesFromPaths?.([firstPath])
        .then(async (files) => {
          if (cancelled || !files[0]) return;
          const f = files[0];
          try {
            const bytes = new Uint8Array(await f.arrayBuffer());
            const { decodeImageToCanvas } = await import('../engine/browser/pdfjsHelper');
            const canvas = await decodeImageToCanvas(bytes, f.type || '', f.name);
            if (!cancelled) {
              setImageMeta({
                width: canvas.width,
                height: canvas.height,
                bytes: f.size,
                name: f.name,
              });
            }
          } catch {
            if (!cancelled) setImageMeta(null);
          }
        })
        .catch(() => {
          if (!cancelled) setImageMeta(null);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [popoverToolId, session.files, platform]);

  // 60s popover inactivity, 4s result auto-hide, & 6s non-popover error auto-hide (paused while hovered)
  useEffect(() => {
    if (!popoverToolId && !toast && !errorMsg) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      if (popoverToolId && !running && now - lastActivityMsRef.current >= POPOVER_INACTIVITY_TIMEOUT_MS) {
        closeAndReset('popover-inactivity-timeout');
      }
      if (toast && !resultHovered && resultShownAtMsRef.current !== null) {
        if (now - resultShownAtMsRef.current >= RESULT_AUTO_HIDE_MS) {
          closeAndReset('result-timeout');
        }
      }
      if (errorMsg && !popoverToolId && !running && resultShownAtMsRef.current !== null) {
        if (now - resultShownAtMsRef.current >= 6000) {
          closeAndReset('error-timeout');
        }
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [popoverToolId, toast, errorMsg, running, resultHovered, closeAndReset]);

  const executeToolOnPaths = useCallback(
    async (toolId: RingToolKey, paths: string[], vals: RingPopoverValues) => {
      if (runningRef.current) return;
      if (
        paths.length === 0 ||
        (paths.length === 1 && paths[0] === 'Sample_Tax_Return.pdf')
      ) {
        await openInMainApp(toolId, []);
        return;
      }

      // Pre-flight validation
      if (toolId === 'protect') {
        const pv = validateProtectPasswords(vals.password, vals.confirmPassword);
        if (!pv.valid) {
          setErrorMsg(pv.error);
          return;
        }
      } else if (toolId === 'unlock') {
        const uv = validateUnlockPassword(vals.password);
        if (!uv.valid) {
          setErrorMsg(uv.error);
          return;
        }
      } else if (toolId === 'merge') {
        const targetMergePaths = vals.mergePaths.length > 0 ? vals.mergePaths : paths;
        if (targetMergePaths.length < 2) {
          setErrorMsg(ui('Add at least 2 PDF files to merge.'));
          return;
        }
      }

      runningRef.current = true;
      const activeSettings = sessionRef.current.settings;
      setRunning(true);
      setErrorMsg(null);
      setStatusMessage(ui('Running locally...'));
      await platform.setOverlayState?.('running', false).catch(() => {});
      void platform.setTaskbarProgress?.('indeterminate');

      const optionNames = sanitizeOptionNamesForDiagnostics(
        buildMainWindowOptions(toolId, vals),
      );

      try {
        const readPaths = toolId === 'merge' && vals.mergePaths.length > 0 ? vals.mergePaths : paths;
        const readFiles = platform.readFilesFromPaths
          ? await platform.readFilesFromPaths(readPaths)
          : [];
        if (readFiles.length === 0) {
          throw new Error('Could not read dropped file(s) from disk.');
        }
        const inputs: EngineFileInput[] = await filesToEngineInputs(readFiles);
        const engine = getPdfEngine();
        let savedPath = '';
        let savedDisplayName = '';
        let summary = '';
        let conversionEngine: OfficeConversionEngine | undefined;
        let usedBasicFallback: boolean | undefined;

        // Handle batch resize / convert / compress for several images
        if (toolId === 'imageResize' && inputs.length >= 1) {
          const quality = Math.max(0.1, Math.min(1, activeSettings.imageConvertQuality / 100));
          let done = 0;
          let skippedSame = 0;
          for (let i = 0; i < inputs.length; i++) {
            const inp = inputs[i];
            if (inputs.length > 1) {
              setStatusMessage(`${ui('Resizing')} ${i + 1} ${ui('of')} ${inputs.length}...`);
            }
            const { decodeImageToCanvas } = await import('../engine/browser/pdfjsHelper');
            const decodedCanvas = await decodeImageToCanvas(inp.bytes, inp.mimeType || 'image/png', inp.name);
            const calc = computeResizeDimensions({
              origWidth: decodedCanvas.width,
              origHeight: decodedCanvas.height,
              mode: vals.resizeMode,
              valueRaw: vals.resizeValue,
              secondaryValueRaw: vals.resizeSecondaryValue,
              keepAspectRatio: vals.keepAspectRatio,
              allowEnlarge: vals.allowEnlarge,
              origBytes: inp.bytes.byteLength,
              fileName: inp.name,
            });
            if (!calc.valid) throw new Error(calc.error || 'Invalid resize dimensions.');
            if (calc.isSameSize) {
              skippedSame += 1;
              continue;
            }
            const res = await engine.imageResize(inp, {
              width: calc.width,
              height: calc.height,
              maintainAspectRatio: false,
              stripExif: true,
              quality,
              allowEnlarge: vals.allowEnlarge,
              preserveFormat: true,
              jpgBackgroundColor: activeSettings.imageConvertJpgBg,
            });
            const outFile = res.files[0];
            if (!outFile) continue;
            savedPath = await platform.saveOutputBesideOriginal(
              readPaths[i],
              `_${calc.width}x${calc.height}`,
              outFile,
              activeSettings.outputFolderMode,
              activeSettings.customOutputFolder,
            );
            savedDisplayName = savedPath.split(/[\\/]/).pop() || outFile.name;
            done += 1;
          }
          if (done === 0 && skippedSame > 0) {
            throw new Error('Requested size matches the original image — no copy was written.');
          }
          summary =
            inputs.length > 1
              ? `Resized ${done} image(s)${skippedSame > 0 ? ` (${skippedSame} unchanged)` : ''}.`
              : `Saved ${savedDisplayName}.`;
          await persistLastUsed('imageResize', {
            mode: vals.resizeMode,
            value: vals.resizeValue,
            keepAspectRatio: vals.keepAspectRatio,
            allowEnlarge: vals.allowEnlarge,
          });
        } else {
          let res: EngineResult;
          const resolvedFormat: 'png' | 'jpg' | 'webp' =
            toolId === 'imageToPng'
              ? 'png'
              : toolId === 'imageToJpg'
                ? 'jpg'
                : toolId === 'imageToWebp'
                  ? 'webp'
                  : vals.imgFormat;

          switch (toolId) {
            case 'merge': {
              // Support mixed PDFs + images -> merge into one PDF
              const pdfInputs: EngineFileInput[] = [];
              for (const inp of inputs) {
                if (detectFileKind(inp.name, inp.mimeType) === 'image') {
                  const imgPdf = await engine.imagesToPdf([inp], {
                    pageSize: 'a4',
                    marginPt: 16,
                    orientation: 'auto',
                  });
                  if (imgPdf.files[0]) {
                    pdfInputs.push({
                      name: imgPdf.files[0].name,
                      mimeType: 'application/pdf',
                      bytes: imgPdf.files[0].bytes,
                    });
                  }
                } else {
                  pdfInputs.push(inp);
                }
              }
              res = await engine.merge(pdfInputs, { bookmarkFilenames: true });
              break;
            }
            case 'split':
              res = await engine.split(inputs[0], {
                mode: vals.splitMode,
                ranges: vals.splitRanges,
                bundleAsZip: true,
              });
              await persistLastUsed('split', {
                ranges: vals.splitRanges,
                mode: vals.splitMode,
              });
              break;
            case 'deletePages': {
              const doc = await PDFDocument.load(inputs[0].bytes);
              const parsed = parsePageRangeSpec(vals.splitRanges, doc.getPageCount());
              if (!parsed.valid) throw new Error(parsed.error || 'Invalid pages.');
              res = await engine.deletePages(inputs[0], { pagesToDelete: parsed.pages });
              break;
            }
            case 'rotate': {
              const rp = vals.rotatePages.trim().toLowerCase();
              if (!rp || rp === 'all') {
                res = await engine.rotate(inputs[0], { angle: vals.rotateAngle, scope: 'all' });
              } else {
                const doc = await PDFDocument.load(inputs[0].bytes);
                const parsed = parsePageRangeSpec(vals.rotatePages, doc.getPageCount());
                if (!parsed.valid) throw new Error(parsed.error || 'Invalid pages.');
                res = await engine.rotate(inputs[0], {
                  angle: vals.rotateAngle,
                  scope: 'selected',
                  pages: parsed.pages,
                });
              }
              break;
            }
            case 'compress':
              res = await engine.compress(inputs[0], { level: vals.compressLevel });
              await persistLastUsed('compress', { level: vals.compressLevel });
              break;
            case 'imagesToPdf':
              res = await engine.imagesToPdf(inputs, {
                pageSize: 'a4',
                marginPt: 20,
                orientation: 'auto',
              });
              break;
            case 'pdfToImages':
              res = await engine.pdfToImages(inputs[0], {
                format: 'png',
                dpi: 150,
                bundleAsZip: true,
              });
              break;
            case 'protect':
              res = await engine.protect(inputs[0], {
                userPassword: vals.password,
                allowPrint: vals.allowPrint,
                allowCopy: vals.allowCopy,
                allowModify: vals.allowModify,
              });
              break;
            case 'unlock':
              res = await engine.unlock(inputs[0], { password: vals.password });
              break;
            case 'watermark':
              res = await engine.watermark(inputs[0], {
                kind: 'text',
                text: vals.watermarkText || 'CONFIDENTIAL',
                opacity: vals.watermarkOpacity,
                angle: 35,
                position: 'center',
              });
              await persistLastUsed('watermark', {
                text: vals.watermarkText,
                opacity: vals.watermarkOpacity,
              });
              break;
            case 'pageNumbers':
              res = await engine.pageNumbers(inputs[0], {
                position: 'bottom-center',
                format: 'page-of-total',
                startNumber: 1,
                fontSize: 11,
                marginPt: 24,
              });
              break;
            case 'flatten':
              res = await engine.flatten(inputs[0], { flattenForms: true });
              break;
            case 'ocr':
              res = await engine.ocr(inputs[0], {
                language: 'auto',
                outputSearchablePdf: true,
                outputTextFile: false,
              });
              await persistLastUsed('ocr', { language: 'auto' });
              break;
            case 'extractText':
              res = await engine.extractText(inputs[0], { includePageHeaders: true });
              break;
            case 'pdfToWord':
              res = await engine.pdfToWord(inputs[0], { preserveHeadings: true });
              break;
            case 'pdfToExcel':
              res = await engine.pdfToExcel(inputs[0], { separateSheetsPerPage: true });
              break;
            case 'officeToPdf':
            case 'powerpointToPdf':
            case 'excelToPdf':
              res = await engine.officeToPdf(inputs[0], { pageSize: 'a4' });
              break;
            case 'imageCompress':
              res = await engine.imageCompress(inputs[0], {
                maxSizeMB: 1,
                quality: vals.imgQuality,
                stripExif: true,
              });
              break;
            case 'imageConvert':
            case 'imageToPng':
            case 'imageToJpg':
            case 'imageToWebp':
              res = await engine.imageConvert(inputs[0], {
                targetFormat: resolvedFormat,
                quality: Math.max(0.1, Math.min(1, activeSettings.imageConvertQuality / 100)),
                stripExif: true,
                backgroundColor: activeSettings.imageConvertJpgBg,
              });
              break;
            case 'removeBackground':
              res = await engine.removeBackground(inputs[0], { model: 'isnet_quint8' });
              break;
            default:
              throw new Error(`Unsupported quick ring tool: ${toolId}`);
          }

          const outFile = res.files[0];
          if (!outFile) throw new Error('Operation produced no output file.');
          const suffix = OUTPUT_SUFFIX[toolId] ?? '';
          savedPath = await platform.saveOutputBesideOriginal(
            readPaths[0],
            suffix,
            outFile,
            activeSettings.outputFolderMode,
            activeSettings.customOutputFolder,
          );
          savedDisplayName = savedPath.split(/[\\/]/).pop() || outFile.name;
          summary = res.summary;
          conversionEngine = res.conversionEngine;
          usedBasicFallback = res.usedBasicFallback;
        }

        // Clear password fields immediately after use
        setPopoverValues((prev) => ({ ...prev, password: '', confirmPassword: '' }));

        await platform.recordRingDropResult?.(toolId, `ok: ${savedDisplayName}`, optionNames);
        if (activeSettings.openFolderAfterDone && savedPath) {
          await platform.showInFolder(savedPath);
        }

        if (minimizedRef.current && isTauriRuntime()) {
          showDoneNotification(savedDisplayName, savedPath);
          await closeAndReset('result-minimized');
          return;
        }

        if (minimizedRef.current) {
          minimizedRef.current = false;
          setMinimized(false);
        }

        droppingRef.current = false;
        await platform.setOverlayDropping?.(false).catch(() => {});
        await platform.setOverlayState?.('result', false).catch(() => {});
        void platform.setTaskbarProgress?.('none');
        void platform.requestAttention?.(false);
        void platform.notifyUser?.(`DropPDF — ${ui('Finished')}`, savedDisplayName);
        setPopoverToolId(null);
        resultShownAtMsRef.current = Date.now();
        setToast({
          savedPath,
          fileName: savedDisplayName,
          summary,
          conversionEngine,
          usedBasicFallback,
        });
      } catch (err) {
        const msg = formatFriendlyRingError(err);
        await platform.recordRingDropResult?.(toolId, `error: ${msg}`, optionNames);
        void platform.setTaskbarProgress?.('error', 100);
        void platform.notifyUser?.(`DropPDF — ${ui('Error')}`, msg);
        if (minimizedRef.current) {
          restoreOverlay();
        }
        droppingRef.current = false;
        await platform.setOverlayDropping?.(false).catch(() => {});
        await platform.setOverlayState?.('popover-open', false).catch(() => {});
        resultShownAtMsRef.current = Date.now();
        setErrorMsg(msg);
      } finally {
        runningRef.current = false;
        setRunning(false);
        setStatusMessage(null);
      }
    },
    [platform, openInMainApp, persistLastUsed, buildMainWindowOptions, ui, showDoneNotification, closeAndReset, restoreOverlay],
  );

  const handleSegmentActivated = useCallback(
    async (toolId: RingToolKey, pathsOverride?: string[]) => {
      const targetPaths = pathsOverride ?? sessionRef.current.files;
      const settings = sessionRef.current.settings;
      const nextVals = defaultPopoverValues(settings, targetPaths);

      if (FULL_EDITOR_ONLY_TOOLS.has(toolId)) {
        await openInMainApp(toolId, targetPaths, nextVals);
        return;
      }

      const mode = getEffectiveToolInputMode(settings, toolId);
      if (mode === 'open-in-app') {
        await openInMainApp(toolId, targetPaths, nextVals);
        return;
      }

      // Direct image conversion targets (when not "ask") run immediately without a popover
      const shouldAskImageFormat =
        toolId === 'imageConvert' && settings.imageConvertTarget === 'ask';

      if (
        toolId === 'imageToPng' ||
        toolId === 'imageToJpg' ||
        toolId === 'imageToWebp' ||
        (toolId === 'imageConvert' && !shouldAskImageFormat)
      ) {
        await executeToolOnPaths(toolId, targetPaths, nextVals);
        return;
      }

      const schema = getRingPopoverSchema(toolId);
      const shouldOpenPopover =
        Boolean(schema?.needsPopover) &&
        mode !== 'defaults';

      if (shouldOpenPopover || shouldAskImageFormat) {
        droppingRef.current = false;
        await platform.setOverlayDropping?.(false).catch(() => {});
        await platform.setOverlayState?.('popover-open', false).catch(() => {});
        const focused = await platform.setOverlayFocusable(true).catch(() => false);
        if (!focused) {
          // Do not open the main window automatically; keep the ring popover visible or let user click "Open in app".
          resultShownAtMsRef.current = Date.now();
          setErrorMsg(ui('Could not focus the quick ring popover. Click Open in app or try again.'));
        }
        lastActivityMsRef.current = Date.now();
        setPopoverValues(nextVals);
        if (focused) setErrorMsg(null);
        setPopoverToolId(toolId);
        await platform.recordRingDropResult?.(toolId, 'opened-popover');
        return;
      }

      await executeToolOnPaths(toolId, targetPaths, nextVals);
    },
    [platform, openInMainApp, executeToolOnPaths],
  );

  const executeToolRef = useRef(executeToolOnPaths);
  const activateSegmentRef = useRef(handleSegmentActivated);
  const popoverValuesRef = useRef(popoverValues);
  const popoverToolIdRef = useRef(popoverToolId);
  const toastRef = useRef(toast);
  useEffect(() => {
    executeToolRef.current = executeToolOnPaths;
  }, [executeToolOnPaths]);
  useEffect(() => {
    activateSegmentRef.current = handleSegmentActivated;
  }, [handleSegmentActivated]);
  useEffect(() => {
    popoverValuesRef.current = popoverValues;
  }, [popoverValues]);
  useEffect(() => {
    popoverToolIdRef.current = popoverToolId;
  }, [popoverToolId]);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  // Subscribe ONCE to Tauri overlay events
  useEffect(() => {
    const resolveCssPoint = (ev: {
      x?: number;
      y?: number;
      rawX?: number;
      rawY?: number;
      scaleFactor?: number;
    }): { x: number; y: number } | null => {
      if (typeof ev.rawX === 'number' && typeof ev.rawY === 'number') {
        const scale =
          typeof ev.scaleFactor === 'number' && ev.scaleFactor > 0
            ? ev.scaleFactor
            : window.devicePixelRatio || 1;
        return convertPhysicalToCssPoint({ x: ev.rawX, y: ev.rawY }, scale);
      }
      if (typeof ev.x === 'number' && typeof ev.y === 'number') {
        return { x: ev.x, y: ev.y };
      }
      return null;
    };

    const unlistenShow = platform.listenOverlayShow?.((payload) => {
      droppingRef.current = false;
      lastHighlightDiagRef.current = null;
      resultShownAtMsRef.current = null;
      setToast(null);
      setErrorMsg(null);
      setPopoverToolId(null);
      setRunning(false);
      setStatusMessage(null);
      setCenterHighlighted(false);
      setHighlightedToolId(payload.preselectedTool ?? null);
      setSession({
        files: payload.files,
        fileGroup: payload.fileGroup,
        settings: payload.settings,
      });
    });

    const unlistenSettings = platform.listenRingSettingsChanged?.((next) => {
      setSession((prev) => ({ ...prev, settings: next }));
    });

    const unlistenDrag = platform.listenOverlayDrag?.((ev) => {
      if (popoverToolIdRef.current || toastRef.current || runningRef.current) return;
      if (ev.type === 'enter' || ev.type === 'over') {
        if (droppingRef.current) return;
        if (ev.paths?.length) {
          setSession((prev) => {
            const next = { ...prev, files: ev.paths! };
            sessionRef.current = next;
            return next;
          });
        }
        const pt = resolveCssPoint(ev);
        if (pt) {
          const layout = ringLayoutRef.current;
          const activeToolIds = resolveRingToolsForFiles(
            (ev.paths?.length ? ev.paths : sessionRef.current.files).map((p) => ({
              name: p.split(/[\\/]/).pop() || p,
              mimeType: '',
            })),
            sessionRef.current.settings,
          ).tools.map((t) => t.id);

          const inCenter = isPointInRingCenterHub(pt, { x: layout.x, y: layout.y }, layout.scale);
          if (inCenter) {
            setHighlightedToolId(null);
            setCenterHighlighted(true);
            reportHighlight('center');
          } else {
            const hit = hitTestRingSegment(
              pt,
              { x: layout.x, y: layout.y },
              activeToolIds.length > 0 ? activeToolIds : toolIdsRef.current,
              { scale: layout.scale, baseRadius: layout.baseRadius },
            );
            setHighlightedToolId(hit);
            setCenterHighlighted(false);
            reportHighlight(hit);
          }
        }
      } else if (ev.type === 'drop') {
        droppingRef.current = true;
        platform.setOverlayDropping?.(true).catch(() => {});

        const dropPaths = ev.paths?.length ? ev.paths : sessionRef.current.files;
        if (ev.paths?.length) {
          setSession((prev) => {
            const next = { ...prev, files: ev.paths! };
            sessionRef.current = next;
            return next;
          });
        }

        const pt = resolveCssPoint(ev);
        if (pt) {
          const layout = ringLayoutRef.current;
          const activeToolIds = resolveRingToolsForFiles(
            dropPaths.map((p) => ({
              name: p.split(/[\\/]/).pop() || p,
              mimeType: '',
            })),
            sessionRef.current.settings,
          ).tools.map((t) => t.id);

          if (isPointInRingCenterHub(pt, { x: layout.x, y: layout.y }, layout.scale)) {
            platform.recordRingDropResult?.('center', 'opened-main-window');
            platform
              .openMainWindow({ paths: dropPaths })
              .then(() => closeAndReset('drop-on-center'));
            return;
          }
          const hit = hitTestRingSegment(
            pt,
            { x: layout.x, y: layout.y },
            activeToolIds.length > 0 ? activeToolIds : toolIdsRef.current,
            { scale: layout.scale, baseRadius: layout.baseRadius },
          );
          if (hit) {
            setHighlightedToolId(hit);
            setCenterHighlighted(false);
            reportHighlight(hit);
            activateSegmentRef.current(hit, dropPaths);
            return;
          }
        }
        platform.recordRingDropResult?.(null, 'dropped-outside');
        closeAndReset('drop-outside');
      } else if (ev.type === 'leave') {
        if (droppingRef.current) return;
        setHighlightedToolId(null);
        setCenterHighlighted(false);
        reportHighlight(null);
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAndReset('escape');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const unlistenHide = platform.listenOverlayHide?.(() => resetOverlayState());

    return () => {
      unlistenShow?.();
      unlistenSettings?.();
      unlistenDrag?.();
      unlistenHide?.();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [platform, closeAndReset, resetOverlayState, reportHighlight]);

  const countTitle = formatGroupCountLabel(session.files, resolved.group, ui);
  const subtitle = running
    ? statusMessage || ui('Processing...')
    : centerHighlighted
      ? ui('Release to open app')
      : highlightedToolId
        ? ui('Release to run')
        : ui('Drop on a tool');

  const popoverTitle = popoverToolId
    ? (t.tools as Record<string, { name?: string }>)[popoverToolId]?.name ||
      getRingPopoverSchema(popoverToolId)?.title ||
      popoverToolId
    : '';
  const popoverTitleRef = useRef(popoverTitle);
  popoverTitleRef.current = popoverTitle;

  const handleNativeDragStart = useCallback(() => {
    void platform.startOverlayDrag?.();
  }, [platform]);

  const handleNativeResize = useCallback(
    (width: number, height: number) => {
      void platform.setOverlayPopupSize?.(width, height, popoverTitleRef.current);
    },
    [platform],
  );

  const showErrorCard = Boolean(errorMsg) && !popoverToolId && !toast && !running;
  const errorCardRef = useRef<HTMLDivElement>(null);
  const toastCardRef = useRef<HTMLDivElement>(null);
  const lastCardSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const el = showErrorCard ? errorCardRef.current : toast ? toastCardRef.current : null;
    if (!el || !platform.setOverlayPopupSize) return;
    lastCardSizeRef.current = { w: 0, h: 0 };
    const cardTitle = showErrorCard ? ui('Could not finish operation') : toast?.fileName || '';
    let rafId = 0;
    let settleTimer: number | null = null;
    let cancelled = false;

    const report = () => {
      if (cancelled) return;
      const rect = el.getBoundingClientRect();
      const w = Math.max(300, Math.min(400, Math.ceil(Math.max(el.offsetWidth, rect.width, 380))));
      const h = Math.ceil(Math.max(el.scrollHeight, rect.height) + 6);
      const prev = lastCardSizeRef.current;
      if (Math.abs(w - prev.w) >= 1 || Math.abs(h - prev.h) >= 1) {
        lastCardSizeRef.current = { w, h };
        void platform.setOverlayPopupSize?.(w, h, cardTitle);
      }
    };

    const schedule = () => {
      if (cancelled) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(report);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(report, 60);
    };

    report();
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    const mo = new MutationObserver(schedule);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', schedule);
    const fonts = document.fonts;
    if (fonts) {
      void fonts.ready.then(schedule);
      fonts.addEventListener?.('loadingdone', schedule);
    }
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', schedule);
      fonts?.removeEventListener?.('loadingdone', schedule);
    };
  }, [showErrorCard, toast, errorMsg, platform]);

  return (
    <div className="relative h-screen w-screen bg-transparent select-none overflow-hidden">
      {!toast && !popoverToolId && !showErrorCard && (
        <RadialDropRing
          center={overlayCenter}
          demoMode={{
            open: true,
            center: overlayCenter,
            isDragging: false,
            tools: resolved.tools,
            highlightedToolId,
            centerHighlighted,
            centerTitle: countTitle,
            centerSubtitle: subtitle,
            privacyLine: ui('100% Offline'),
            sizePreset: session.settings.ringSize,
            animationsEnabled: session.settings.animationsEnabled,
            onHoverTool: (id) => setHighlightedToolId(id),
            onSelectTool: (id) => handleSegmentActivated(id),
            onCenterClick: () => {
              platform
                .openMainWindow({ paths: session.files })
                .then(() => closeAndReset('drop-on-center'));
            },
            onClose: () => closeAndReset('frontend-close'),
          }}
        />
      )}

      {showErrorCard && (
        <div className="fixed inset-x-0 top-0 flex justify-start">
          <div
            ref={errorCardRef}
            className="win-card w-[380px] max-w-full overflow-x-hidden p-4 space-y-3 shadow-none border border-[var(--color-border)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    {ui('Could not finish operation')}
                  </p>
                  <p className="text-[11px] text-red-600 dark:text-red-400 mt-0.5 break-words">
                    {errorMsg}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeAndReset('frontend-close')}
                className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
                aria-label={ui('Dismiss')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => closeAndReset('frontend-close')}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] cursor-pointer"
              >
                {ui('Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {popoverToolId && !toast && (
        <RingPopover
          toolId={popoverToolId}
          title={popoverTitle}
          files={session.files}
          pdfPageCount={pdfPageCount}
          imageMeta={imageMeta}
          values={popoverValues}
          running={running}
          minimized={minimized}
          progressText={statusMessage}
          errorMsg={errorMsg}
          onChange={(patch) => setPopoverValues((prev) => ({ ...prev, ...patch }))}
          onRun={(override) => {
            const merged = override ? { ...popoverValuesRef.current, ...override } : popoverValuesRef.current;
            setPopoverValues(merged);
            executeToolRef.current(popoverToolId, session.files, merged);
          }}
          onOpenInApp={() => openInMainApp(popoverToolId, session.files, popoverValuesRef.current)}
          onClose={() => closeAndReset('cancel')}
          onMinimize={handleMinimize}
          onRestore={restoreOverlay}
          onActivity={() => {
            lastActivityMsRef.current = Date.now();
            platform.recordPopoverActivity?.();
          }}
          onNativeDragStart={handleNativeDragStart}
          onNativeResize={handleNativeResize}
        />
      )}

      {toast && (
        <div className="fixed inset-x-0 top-0 flex justify-start">
          <div
            ref={toastCardRef}
            onMouseEnter={() => {
              setResultHovered(true);
              platform.setOverlayState?.('result', true);
            }}
            onMouseLeave={() => {
              setResultHovered(false);
              resultShownAtMsRef.current = Date.now();
              platform.setOverlayState?.('result', false);
            }}
            className="win-card w-[380px] max-w-full overflow-x-hidden p-4 space-y-3 shadow-none border border-[var(--color-border)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-text)] truncate">
                    {toast.fileName}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)] break-words">
                    {toast.summary}
                  </p>
                  {toast.conversionEngine && (
                    <p className="text-[11px] font-medium text-[var(--color-text)] mt-1">
                      {toast.conversionEngine === 'microsoft-office'
                        ? ui('Engine: Microsoft Office')
                        : toast.conversionEngine === 'libreoffice'
                          ? ui('Engine: LibreOffice')
                          : ui('Engine: Basic built-in engine')}
                    </p>
                  )}
                  {toast.usedBasicFallback && (
                    <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 break-words">
                      {ui(
                        isStoreMsixBuild()
                          ? 'Converted with the built-in engine. Complex layouts may look different from the original.'
                          : 'Converted with the basic engine. Install Microsoft Office or LibreOffice for better layout results.',
                      )}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeAndReset('frontend-close')}
                className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
                aria-label={ui('Dismiss')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  platform.openFilePath(toast.savedPath).then(() => closeAndReset('frontend-close'))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{ui('Open file')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  platform.showInFolder(toast.savedPath).then(() => closeAndReset('frontend-close'))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-text)] cursor-pointer"
              >
                <FolderOpen className="w-3 h-3" />
                <span>{ui('Show in folder')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  platform.deleteFileUndo(toast.savedPath).then(() => closeAndReset('frontend-close'))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] font-medium text-red-600 dark:text-red-400 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{ui('Undo')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
