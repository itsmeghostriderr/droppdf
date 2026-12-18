import { CheckCircle2, ExternalLink, FolderOpen, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_RING_SETTINGS,
  RING_SIZE_RADII,
  type RingFileGroup,
  type RingSettings,
  type RingToolKey,
  resolveRingToolsForFiles,
} from '../config/ringSettings';
import { getPdfEngine } from '../engine';
import type { CompressionLevel, EngineFileInput, EngineResult, OcrLanguage } from '../engine/types';
import { getPlatform } from '../platform';
import { filesToEngineInputs } from '../utils/fileUtils';
import { RadialDropRing } from './RadialDropRing';
import { hitTestRingSegment, isPointInRingCenterHub } from './ringGeometry';

interface OverlaySession {
  files: string[];
  fileGroup: RingFileGroup;
  settings: RingSettings;
}

interface ToastState {
  savedPath: string;
  fileName: string;
  summary: string;
}

const OVERLAY_CENTER = { x: 230, y: 230 };

const OUTPUT_SUFFIX: Partial<Record<RingToolKey, string>> = {
  merge: '_merged',
  split: '_split',
  rotate: '_rotated',
  compress: '_compressed',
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
  officeToPdf: '_pdf',
  imageCompress: '_compressed',
  imageResize: '_resized',
  imageConvert: '_converted',
  removeBackground: '_nobg',
};

function formatGroupCountLabel(files: string[], group: RingFileGroup): string {
  const count = files.length;
  if (count === 0) return 'Drop files here';
  if (group === 'pdf') return `${count} PDF${count === 1 ? '' : 's'}`;
  if (group === 'image') return `${count} image${count === 1 ? '' : 's'}`;
  return `${count} Office file${count === 1 ? '' : 's'}`;
}

export function DesktopRingOverlay() {
  const platform = getPlatform();
  const [session, setSession] = useState<OverlaySession>({
    files: [],
    fileGroup: 'pdf',
    settings: DEFAULT_RING_SETTINGS,
  });
  const [highlightedToolId, setHighlightedToolId] = useState<RingToolKey | null>(null);
  const [popoverToolId, setPopoverToolId] = useState<RingToolKey | null>(null);
  const [running, setRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Compact popover options
  const [password, setPassword] = useState('');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [splitRanges, setSplitRanges] = useState('1-3');
  const [compressLevel, setCompressLevel] = useState<CompressionLevel>('medium');
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [ocrLang, setOcrLang] = useState<OcrLanguage>('eng');
  const [imgWidth, setImgWidth] = useState('1280');
  const [imgFormat, setImgFormat] = useState<'png' | 'jpg' | 'webp'>('png');
  const [imgQuality, setImgQuality] = useState(0.8);

  // Make body transparent inside the ring-overlay window
  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    document.body.style.overflow = 'hidden';
  }, []);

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

  const resetOverlayState = useCallback(() => {
    setPopoverToolId(null);
    setHighlightedToolId(null);
    setErrorMsg(null);
    setStatusMessage(null);
    setToast(null);
  }, []);

  const closeAndReset = useCallback(
    async (reason = 'frontend-close') => {
      resetOverlayState();
      await platform.hideOverlayWindow(reason);
    },
    [platform, resetOverlayState],
  );

  const executeToolOnPaths = useCallback(
    async (toolId: RingToolKey, paths: string[]) => {
      if (
        paths.length === 0 ||
        (paths.length === 1 && paths[0] === 'Sample_Tax_Return.pdf')
      ) {
        await platform.openMainWindow({ toolId, paths: [] });
        await closeAndReset();
        return;
      }

      if (
        toolId === 'annotate' ||
        toolId === 'reorder' ||
        toolId === 'deletePages' ||
        toolId === 'editMetadata' ||
        toolId === 'imageUtilities'
      ) {
        await platform.openMainWindow({ toolId, paths });
        await closeAndReset();
        return;
      }

      setRunning(true);
      setErrorMsg(null);
      setStatusMessage('Running locally...');
      try {
        const readFiles = platform.readFilesFromPaths
          ? await platform.readFilesFromPaths(paths)
          : [];
        if (readFiles.length === 0) {
          throw new Error('Could not read dropped file(s) from disk.');
        }
        const inputs: EngineFileInput[] = await filesToEngineInputs(readFiles);
        const engine = getPdfEngine();
        let res: EngineResult;

        switch (toolId) {
          case 'merge':
            res = await engine.merge(inputs, { bookmarkFilenames: true });
            break;
          case 'split':
            res = await engine.split(inputs[0], { mode: 'ranges', ranges: splitRanges, bundleAsZip: true });
            break;
          case 'rotate':
            res = await engine.rotate(inputs[0], { angle: rotateAngle, scope: 'all' });
            break;
          case 'compress':
            res = await engine.compress(inputs[0], { level: compressLevel });
            break;
          case 'imagesToPdf':
            res = await engine.imagesToPdf(inputs, { pageSize: 'a4', marginPt: 20, orientation: 'auto' });
            break;
          case 'pdfToImages':
            res = await engine.pdfToImages(inputs[0], { format: 'png', dpi: 150, bundleAsZip: true });
            break;
          case 'protect':
            res = await engine.protect(inputs[0], { userPassword: password, allowPrint: true });
            break;
          case 'unlock':
            res = await engine.unlock(inputs[0], { password });
            break;
          case 'watermark':
            res = await engine.watermark(inputs[0], {
              kind: 'text',
              text: watermarkText || 'CONFIDENTIAL',
              opacity: 0.28,
              angle: 35,
              position: 'center',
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
              language: ocrLang,
              outputSearchablePdf: true,
              outputTextFile: false,
            });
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
            res = await engine.officeToPdf(inputs[0], { pageSize: 'a4' });
            break;
          case 'imageCompress':
            res = await engine.imageCompress(inputs[0], {
              maxSizeMB: 1,
              quality: imgQuality,
              stripExif: true,
            });
            break;
          case 'imageResize':
            res = await engine.imageResize(inputs[0], {
              width: Math.max(64, Number(imgWidth) || 1280),
              maintainAspectRatio: true,
              stripExif: true,
            });
            break;
          case 'imageConvert':
            res = await engine.imageConvert(inputs[0], {
              targetFormat: imgFormat,
              quality: 0.92,
              stripExif: true,
            });
            break;
          case 'removeBackground':
            res = await engine.removeBackground(inputs[0], { model: 'isnet_quint8' });
            break;
          default:
            throw new Error(`Unsupported quick ring tool: ${toolId}`);
        }

        const outFile = res.files[0];
        if (!outFile) {
          throw new Error('Operation produced no output file.');
        }

        const suffix = OUTPUT_SUFFIX[toolId] || '_output';
        const savedPath = await platform.saveOutputBesideOriginal(
          paths[0],
          suffix,
          outFile,
          session.settings.outputFolderMode,
          session.settings.customOutputFolder,
        );

        if (session.settings.openFolderAfterDone) {
          await platform.showInFolder(savedPath);
        }

        await platform.setOverlayFocusable(true);
        setPopoverToolId(null);
        setToast({
          savedPath,
          fileName: savedPath.split(/[\\/]/).pop() || outFile.name,
          summary: res.summary,
        });
      } catch (err) {
        await platform.setOverlayFocusable(true);
        setErrorMsg(err instanceof Error ? err.message : 'Processing failed.');
      } finally {
        setRunning(false);
        setStatusMessage(null);
      }
    },
    [
      platform,
      closeAndReset,
      splitRanges,
      rotateAngle,
      compressLevel,
      password,
      watermarkText,
      ocrLang,
      imgQuality,
      imgWidth,
      imgFormat,
      session.settings.outputFolderMode,
      session.settings.customOutputFolder,
      session.settings.openFolderAfterDone,
    ],
  );

  const handleSegmentActivated = useCallback(
    async (toolId: RingToolKey, pathsOverride?: string[], fromDrop = false) => {
      const targetPaths = pathsOverride ?? session.files;
      const needsPopover =
        toolId === 'compress' ||
        toolId === 'protect' ||
        toolId === 'unlock' ||
        toolId === 'split' ||
        toolId === 'watermark' ||
        toolId === 'rotate' ||
        toolId === 'ocr' ||
        toolId === 'imageResize' ||
        toolId === 'imageCompress' ||
        toolId === 'imageConvert';

      if (needsPopover) {
        if (fromDrop) {
          await platform.openMainWindow({ toolId, paths: targetPaths });
          await closeAndReset('drop-on-segment');
          return;
        }
        await platform.setOverlayFocusable(true);
        setErrorMsg(null);
        setPopoverToolId(toolId);
        return;
      }

      await executeToolOnPaths(toolId, targetPaths);
    },
    [session.files, platform, executeToolOnPaths],
  );

  // Listen to backend show / drag / settings events
  useEffect(() => {
    const unlistenShow = platform.listenOverlayShow?.((payload) => {
      setToast(null);
      setErrorMsg(null);
      setPopoverToolId(null);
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
      if (ev.type === 'enter' || ev.type === 'over') {
        if (ev.paths?.length) {
          setSession((prev) => ({ ...prev, files: ev.paths! }));
        }
        if (typeof ev.x === 'number' && typeof ev.y === 'number') {
          const hit = hitTestRingSegment(
            { x: ev.x, y: ev.y },
            OVERLAY_CENTER,
            toolIds,
            { baseRadius },
          );
          setHighlightedToolId(hit);
        }
      } else if (ev.type === 'drop') {
        const dropPaths = ev.paths?.length ? ev.paths : session.files;
        if (typeof ev.x === 'number' && typeof ev.y === 'number') {
          if (isPointInRingCenterHub({ x: ev.x, y: ev.y }, OVERLAY_CENTER)) {
            platform.openMainWindow({ paths: dropPaths }).then(() => closeAndReset());
            return;
          }
          const hit = hitTestRingSegment(
            { x: ev.x, y: ev.y },
            OVERLAY_CENTER,
            toolIds,
            { baseRadius },
          );
          if (hit) {
            handleSegmentActivated(hit, dropPaths, true);
            return;
          }
        }
        closeAndReset('drop-outside');
      } else if (ev.type === 'leave') {
        setHighlightedToolId(null);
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
  }, [
    platform,
    toolIds,
    baseRadius,
    session.files,
    closeAndReset,
    resetOverlayState,
    handleSegmentActivated,
  ]);

  const countTitle = formatGroupCountLabel(session.files, resolved.group);
  const subtitle = running
    ? statusMessage || 'Processing...'
    : highlightedToolId
      ? 'Release to run'
      : 'Drop on a tool';

  return (
    <div className="relative h-screen w-screen bg-transparent select-none overflow-hidden">
      {!toast && !popoverToolId && (
        <RadialDropRing
          center={OVERLAY_CENTER}
          demoMode={{
            open: true,
            center: OVERLAY_CENTER,
            isDragging: false,
            tools: resolved.tools,
            highlightedToolId,
            centerTitle: countTitle,
            centerSubtitle: subtitle,
            privacyLine: '100% Offline',
            sizePreset: session.settings.ringSize,
            animationsEnabled: session.settings.animationsEnabled,
            onHoverTool: (id) => setHighlightedToolId(id),
            onSelectTool: (id) => handleSegmentActivated(id),
            onCenterClick: () => {
              platform.openMainWindow({ paths: session.files }).then(() => closeAndReset());
            },
            onClose: closeAndReset,
          }}
        />
      )}

      {/* Compact Option Popover near ring center */}
      {popoverToolId && !toast && (
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <div className="win-card win-glass w-full max-w-[320px] p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--color-text)]">
                Quick Options ({popoverToolId})
              </h3>
              <button
                type="button"
                onClick={() => closeAndReset()}
                className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {popoverToolId === 'compress' && (
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as CompressionLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCompressLevel(lvl)}
                    className={`rounded-lg border py-1.5 text-xs font-medium capitalize cursor-pointer ${
                      compressLevel === lvl
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] text-[var(--color-text)]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            )}

            {(popoverToolId === 'protect' || popoverToolId === 'unlock') && (
              <input
                type="password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={popoverToolId === 'protect' ? 'Enter new password' : 'Enter PDF password'}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              />
            )}

            {popoverToolId === 'split' && (
              <input
                type="text"
                autoFocus
                value={splitRanges}
                onChange={(e) => setSplitRanges(e.target.value)}
                placeholder="Page ranges, e.g. 1-3, 5"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              />
            )}

            {popoverToolId === 'watermark' && (
              <input
                type="text"
                autoFocus
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="Watermark text"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              />
            )}

            {popoverToolId === 'rotate' && (
              <div className="grid grid-cols-3 gap-1.5">
                {([90, 180, 270] as const).map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setRotateAngle(deg)}
                    className={`rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                      rotateAngle === deg
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] text-[var(--color-text)]'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            )}

            {popoverToolId === 'ocr' && (
              <select
                value={ocrLang}
                onChange={(e) => setOcrLang(e.target.value as OcrLanguage)}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              >
                <option value="eng">English (eng)</option>
                <option value="hin">Hindi (hin)</option>
                <option value="guj">Gujarati (guj)</option>
              </select>
            )}

            {popoverToolId === 'imageResize' && (
              <input
                type="number"
                value={imgWidth}
                onChange={(e) => setImgWidth(e.target.value)}
                placeholder="Max width (px)"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
              />
            )}

            {popoverToolId === 'imageConvert' && (
              <div className="grid grid-cols-3 gap-1.5">
                {(['png', 'jpg', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setImgFormat(fmt)}
                    className={`rounded-lg border py-1.5 text-xs font-medium uppercase cursor-pointer ${
                      imgFormat === fmt
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] text-[var(--color-text)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            )}

            {popoverToolId === 'imageCompress' && (
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--color-text-muted)]">
                  Quality: {Math.round(imgQuality * 100)}%
                </label>
                <input
                  type="range"
                  min={0.2}
                  max={0.95}
                  step={0.05}
                  value={imgQuality}
                  onChange={(e) => setImgQuality(Number(e.target.value))}
                  className="w-full accent-[var(--color-primary)]"
                />
              </div>
            )}

            {errorMsg && (
              <p className="text-[11px] text-red-600 dark:text-red-400">{errorMsg}</p>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  platform
                    .openMainWindow({ toolId: popoverToolId, paths: session.files })
                    .then(() => closeAndReset());
                }}
                className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text)] underline cursor-pointer"
              >
                Open full window
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => executeToolOnPaths(popoverToolId, session.files)}
                className="rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                {running ? 'Running...' : 'Run'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result Toast with Open / Show in folder / Undo */}
      {toast && (
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <div className="win-card win-glass w-full max-w-[340px] p-4 shadow-2xl space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-text)] truncate">
                    {toast.fileName}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)] line-clamp-2">
                    {toast.summary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeAndReset()}
                className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => platform.openFilePath(toast.savedPath).then(() => closeAndReset())}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Open file</span>
              </button>
              <button
                type="button"
                onClick={() => platform.showInFolder(toast.savedPath).then(() => closeAndReset())}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-text)] cursor-pointer"
              >
                <FolderOpen className="w-3 h-3" />
                <span>Show in folder</span>
              </button>
              <button
                type="button"
                onClick={() => platform.deleteFileUndo(toast.savedPath).then(() => closeAndReset())}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] font-medium text-red-600 dark:text-red-400 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Undo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
