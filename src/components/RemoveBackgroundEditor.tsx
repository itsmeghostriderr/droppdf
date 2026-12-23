import {
  AlertCircle,
  Download,
  Eraser,
  Hand,
  Loader2,
  Paintbrush,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BG_MODELS,
  DEFAULT_BG_MODEL,
  downloadOptionalBgModel,
  IMGLY_DATA_CDN_BASE,
  inspectLocalBgResources,
  isBgModelCachedInBrowser,
  type BgModelId,
} from '../config/bgModels';
import type { BgWorkerInbound, BgWorkerOutbound } from '../engine/browser/workers/bgRemovalWorker';
import { canvasToBytes, decodeImageToCanvas } from '../engine/browser/pdfjsHelper';
import type { EngineFileInput, OutputFile } from '../engine/types';
import { formatComponentWorkerError, getComponentCopy } from '../i18n/componentCopy';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { getPlatform } from '../platform';
import { useAppStore } from '../store/useAppStore';
import { formatBytes, stripExtension } from '../utils/fileUtils';
import {
  applyBrushStroke,
  compositeWithBackground,
  DEFAULT_MASK_REFINEMENT,
  defringeForeground,
  processAlphaMask,
  type ExportBgMode,
  type MaskBrushMode,
  type MaskRefinementOptions,
} from '../utils/maskProcessing';

type EditorTool = MaskBrushMode | 'pan';
type ExportFormat = 'png' | 'webp' | 'jpg';

const MAX_UNDO = 12;

export function RemoveBackgroundEditor({
  file,
  onOutputReady,
}: {
  file: EngineFileInput | undefined;
  onOutputReady?: (output: OutputFile) => void;
}) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).bgRemoval;
  const tc = getTranslations(language);
  const copy = getComponentCopy(language);

  const [selectedModel, setSelectedModel] = useState<BgModelId>(DEFAULT_BG_MODEL);
  const [cachedModels, setCachedModels] = useState<Record<BgModelId, boolean>>({
    isnet_quint8: true,
    isnet_fp16: false,
    isnet: false,
  });
  const [downloadingModel, setDownloadingModel] = useState<BgModelId | null>(null);
  const [downloadPct, setDownloadPct] = useState(0);
  const [preserveRes, setPreserveRes] = useState(true);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  const [running, setRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Full-resolution source pixels (EXIF oriented) & mask state
  const [sourceInfo, setSourceInfo] = useState<{ width: number; height: number } | null>(null);
  const origRgbaRef = useRef<Uint8ClampedArray | null>(null);
  const blurredRgbaRef = useRef<Uint8ClampedArray | null>(null);
  const baseMaskRef = useRef<Uint8Array | null>(null);
  const brushDeltaRef = useRef<Float32Array | null>(null); // +255 restore, -255 erase
  const undoStackRef = useRef<Float32Array[]>([]);
  const redoStackRef = useRef<Float32Array[]>([]);
  const [maskVersion, setMaskVersion] = useState(0);
  const [hasMask, setHasMask] = useState(false);
  const [modelUsed, setModelUsed] = useState<BgModelId | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  // Live refinement options
  const [refine, setRefine] = useState<MaskRefinementOptions>(DEFAULT_MASK_REFINEMENT);
  const [defringe, setDefringe] = useState(0);

  // Manual touch-up tool state
  const [editorTool, setEditorTool] = useState<EditorTool>('restore');
  const [brushSize, setBrushSize] = useState(32);
  const [brushHardness, setBrushHardness] = useState(70);
  const [splitPct, setSplitPct] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Export state
  const [bgMode, setBgMode] = useState<ExportBgMode>('transparent');
  const [solidColor, setSolidColor] = useState('#0F9D8A');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [exportQuality, setExportQuality] = useState(0.92);
  const [outputBytesLen, setOutputBytesLen] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintingRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const activeMaskRef = useRef<Uint8Array | null>(null);

  // Inspect locally bundled / browser-cached models once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const avail = await inspectLocalBgResources();
      const next: Record<BgModelId, boolean> = {
        isnet_quint8: avail.bundledModels.has('isnet_quint8'),
        isnet_fp16: avail.bundledModels.has('isnet_fp16'),
        isnet: avail.bundledModels.has('isnet'),
      };
      for (const id of ['isnet_fp16', 'isnet'] as BgModelId[]) {
        if (!next[id]) {
          next[id] = await isBgModelCachedInBrowser(id);
        }
      }
      if (!cancelled) setCachedModels(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset image buffers when file changes
  useEffect(() => {
    origRgbaRef.current = null;
    blurredRgbaRef.current = null;
    baseMaskRef.current = null;
    brushDeltaRef.current = null;
    undoStackRef.current = [];
    redoStackRef.current = [];
    activeMaskRef.current = null;
    setSourceInfo(null);
    setHasMask(false);
    setModelUsed(null);
    setUndoCount(0);
    setRedoCount(0);
    setOutputBytesLen(null);
    setError(null);
    setFallbackNotice(null);
    setRefine(DEFAULT_MASK_REFINEMENT);
    setDefringe(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSplitPct(100);

    if (!file) return;
    let cancelled = false;
    (async () => {
      try {
        const canvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
        if (cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        origRgbaRef.current = new Uint8ClampedArray(imgData.data);
        setSourceInfo({ width: canvas.width, height: canvas.height });

        // Pre-render original image on preview canvas before mask runs
        if (origCanvasRef.current) {
          origCanvasRef.current.width = canvas.width;
          origCanvasRef.current.height = canvas.height;
          origCanvasRef.current.getContext('2d')?.putImageData(imgData, 0, 0);
        }
      } catch (err) {
        if (!cancelled) setError(formatComponentWorkerError(language, err));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file]);

  // Cleanup worker on unmount
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const ensureBlurredBackground = useCallback(
    (w: number, h: number): Uint8ClampedArray | undefined => {
      if (blurredRgbaRef.current && blurredRgbaRef.current.length === w * h * 4) {
        return blurredRgbaRef.current;
      }
      const orig = origRgbaRef.current;
      if (!orig) return undefined;
      try {
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = w;
        srcCanvas.height = h;
        const sCtx = srcCanvas.getContext('2d');
        if (!sCtx) return undefined;
        sCtx.putImageData(new ImageData(new Uint8ClampedArray(orig), w, h), 0, 0);

        const blurCanvas = document.createElement('canvas');
        blurCanvas.width = w;
        blurCanvas.height = h;
        const bCtx = blurCanvas.getContext('2d');
        if (!bCtx) return undefined;
        const blurPx = Math.max(8, Math.round(Math.min(w, h) * 0.025));
        bCtx.filter = `blur(${blurPx}px)`;
        bCtx.drawImage(srcCanvas, 0, 0);
        const data = bCtx.getImageData(0, 0, w, h).data;
        blurredRgbaRef.current = new Uint8ClampedArray(data);
        return blurredRgbaRef.current;
      } catch {
        return undefined;
      }
    },
    [],
  );

  // Recompute refined mask + composite preview live whenever controls or brush strokes change
  useEffect(() => {
    if (!hasMask || !sourceInfo || !baseMaskRef.current || !origRgbaRef.current) return;
    const { width, height } = sourceInfo;
    const refined = processAlphaMask(baseMaskRef.current, width, height, refine);

    const delta = brushDeltaRef.current;
    if (delta) {
      for (let i = 0; i < refined.length; i++) {
        const d = delta[i];
        if (d !== 0) {
          const v = refined[i] + d;
          refined[i] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
        }
      }
    }
    activeMaskRef.current = refined;

    const fgRgba =
      defringe > 0
        ? defringeForeground(origRgbaRef.current, refined, width, height, defringe)
        : origRgbaRef.current;
    const blurred = bgMode === 'blurred' ? ensureBlurredBackground(width, height) : undefined;
    const composited = compositeWithBackground(
      fgRgba,
      refined,
      width,
      height,
      bgMode,
      solidColor,
      blurred,
    );

    const canvas = previewCanvasRef.current;
    if (canvas) {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.putImageData(new ImageData(new Uint8ClampedArray(composited), width, height), 0, 0);
      }
    }

    const origCanvas = origCanvasRef.current;
    if (origCanvas && origRgbaRef.current) {
      origCanvas.width = width;
      origCanvas.height = height;
      origCanvas
        .getContext('2d')
        ?.putImageData(new ImageData(new Uint8ClampedArray(origRgbaRef.current), width, height), 0, 0);
    }
  }, [hasMask, sourceInfo, refine, defringe, bgMode, solidColor, maskVersion, ensureBlurredBackground]);

  const handleDownloadModelPack = async (id: BgModelId) => {
    setDownloadingModel(id);
    setDownloadPct(0);
    setError(null);
    try {
      await downloadOptionalBgModel(id, (pct) => setDownloadPct(pct));
      setCachedModels((prev) => ({ ...prev, [id]: true }));
      setFallbackNotice(null);
    } catch (err) {
      setError(formatComponentWorkerError(language, err));
    } finally {
      setDownloadingModel(null);
    }
  };

  const handleRunSegmentation = async () => {
    if (!file || !sourceInfo) return;
    setError(null);
    setFallbackNotice(null);
    setRunning(true);
    setProgressPct(4);
    setProgressMsg(copy.preparingImage);

    try {
      const avail = await inspectLocalBgResources();
      let effectiveModel: BgModelId = selectedModel;
      let publicPath = `${window.location.origin}/bg-removal/`;

      if (avail.bundledModels.has(selectedModel)) {
        publicPath = `${window.location.origin}/bg-removal/`;
      } else if (cachedModels[selectedModel]) {
        publicPath = IMGLY_DATA_CDN_BASE;
      } else {
        // Honest offline-safe fallback when optional model isn't downloaded yet
        effectiveModel = 'isnet_quint8';
        publicPath = `${window.location.origin}/bg-removal/`;
        setFallbackNotice(t.fallbackNotice);
      }

      // Decode EXIF-oriented source and optionally cap working resolution when toggle is OFF
      const srcCanvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
      const origW = srcCanvas.width;
      const origH = srcCanvas.height;

      let targetW = origW;
      let targetH = origH;
      let workRgba: Uint8ClampedArray;

      if (!preserveRes && Math.max(origW, origH) > 2048) {
        const scale = 2048 / Math.max(origW, origH);
        targetW = Math.max(1, Math.round(origW * scale));
        targetH = Math.max(1, Math.round(origH * scale));
        const downCanvas = document.createElement('canvas');
        downCanvas.width = targetW;
        downCanvas.height = targetH;
        const dCtx = downCanvas.getContext('2d');
        if (!dCtx) throw new Error(copy.resizeCanvasError);
        dCtx.drawImage(srcCanvas, 0, 0, targetW, targetH);
        workRgba = new Uint8ClampedArray(dCtx.getImageData(0, 0, targetW, targetH).data);
      } else {
        const sCtx = srcCanvas.getContext('2d');
        if (!sCtx) throw new Error(copy.sourceCanvasError);
        workRgba = new Uint8ClampedArray(sCtx.getImageData(0, 0, origW, origH).data);
      }

      origRgbaRef.current = workRgba;
      blurredRgbaRef.current = null;
      setSourceInfo({ width: targetW, height: targetH });

      // Send a compact input PNG (max 1536px) to the segmentation worker so inference is fast,
      // while the mask is bilinearly upscaled back to exact ORIGINAL (targetW x targetH) pixels!
      let inferCanvas: HTMLCanvasElement = srcCanvas;
      if (Math.max(origW, origH) > 1536) {
        const s = 1536 / Math.max(origW, origH);
        inferCanvas = document.createElement('canvas');
        inferCanvas.width = Math.max(1, Math.round(origW * s));
        inferCanvas.height = Math.max(1, Math.round(origH * s));
        const iCtx = inferCanvas.getContext('2d');
        if (iCtx) iCtx.drawImage(srcCanvas, 0, 0, inferCanvas.width, inferCanvas.height);
      }
      const inferBytes = await canvasToBytes(inferCanvas, 'image/png', 0.95);

      if (!workerRef.current) {
        workerRef.current = new Worker(
          new URL('../engine/browser/workers/bgRemovalWorker.ts', import.meta.url),
          { type: 'module' },
        );
      }
      const worker = workerRef.current;
      const jobId = `bg_${Date.now()}`;
      activeJobIdRef.current = jobId;

      const maskResult = await new Promise<{ mask: Uint8Array; modelUsed: BgModelId }>(
        (resolve, reject) => {
          const onMsg = (ev: MessageEvent<BgWorkerOutbound>) => {
            const m = ev.data;
            if (m.jobId !== jobId) return;
            if (m.type === 'progress') {
              setProgressPct(m.percent);
              setProgressMsg(tc.processing);
            } else if (m.type === 'result') {
              worker.removeEventListener('message', onMsg);
              worker.removeEventListener('error', onErr);
              resolve({ mask: m.mask, modelUsed: m.modelUsed });
            } else if (m.type === 'error') {
              worker.removeEventListener('message', onMsg);
              worker.removeEventListener('error', onErr);
              if (m.aborted) {
                reject(new DOMException(m.message, 'AbortError'));
              } else {
                reject(new Error(m.message));
              }
            }
          };
          const onErr = (ev: ErrorEvent) => {
            worker.removeEventListener('message', onMsg);
            worker.removeEventListener('error', onErr);
            worker.terminate();
            workerRef.current = null;
            reject(new Error(formatComponentWorkerError(language, ev.message || copy.workerFailure)));
          };
          worker.addEventListener('message', onMsg);
          worker.addEventListener('error', onErr);

          const inbound: BgWorkerInbound = {
            type: 'segment',
            jobId,
            imageBytes: inferBytes,
            mimeType: 'image/png',
            model: effectiveModel,
            publicPath,
            targetWidth: targetW,
            targetHeight: targetH,
          };
          worker.postMessage(inbound);
        },
      );

      baseMaskRef.current = maskResult.mask;
      brushDeltaRef.current = new Float32Array(maskResult.mask.length);
      undoStackRef.current = [];
      redoStackRef.current = [];
      setUndoCount(0);
      setRedoCount(0);
      setModelUsed(maskResult.modelUsed);
      setHasMask(true);
      setSplitPct(50);
      setMaskVersion((v) => v + 1);
      setProgressPct(100);
      setProgressMsg(copy.done);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError(copy.operationCancelled);
      } else {
        setError(formatComponentWorkerError(language, err));
      }
    } finally {
      activeJobIdRef.current = null;
      setRunning(false);
    }
  };

  const handleCancel = () => {
    if (workerRef.current && activeJobIdRef.current) {
      const abortMsg: BgWorkerInbound = { type: 'abort', jobId: activeJobIdRef.current };
      workerRef.current.postMessage(abortMsg);
      workerRef.current.terminate();
      workerRef.current = null;
      activeJobIdRef.current = null;
    }
    setRunning(false);
    setError(copy.operationCancelled);
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !sourceInfo) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * sourceInfo.width,
      y: ((e.clientY - rect.top) / rect.height) * sourceInfo.height,
    };
  };

  const stampBrushAt = (cx: number, cy: number) => {
    if (!sourceInfo || !baseMaskRef.current || !brushDeltaRef.current || editorTool === 'pan') return;
    const { width, height } = sourceInfo;
    const radiusPx = Math.max(2, (brushSize / 400) * Math.max(width, height));

    // Snapshot mask via temp Uint8Array and record delta
    const current = new Uint8Array(width * height);
    const refined = processAlphaMask(baseMaskRef.current, width, height, refine);
    const delta = brushDeltaRef.current;
    for (let i = 0; i < current.length; i++) {
      const v = refined[i] + delta[i];
      current[i] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
    }

    const before = new Uint8Array(current);
    applyBrushStroke(current, width, height, cx, cy, radiusPx, brushHardness, editorTool);

    const x0 = Math.max(0, Math.floor(cx - radiusPx - 1));
    const x1 = Math.min(width - 1, Math.ceil(cx + radiusPx + 1));
    const y0 = Math.max(0, Math.floor(cy - radiusPx - 1));
    const y1 = Math.min(height - 1, Math.ceil(cy + radiusPx + 1));

    for (let y = y0; y <= y1; y++) {
      const row = y * width;
      for (let x = x0; x <= x1; x++) {
        const idx = row + x;
        const diff = current[idx] - before[idx];
        if (diff !== 0) {
          delta[idx] = Math.max(-255, Math.min(255, delta[idx] + diff));
        }
      }
    }
    setMaskVersion((v) => v + 1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!hasMask) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (editorTool === 'pan') {
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
      return;
    }
    if (brushDeltaRef.current) {
      undoStackRef.current.push(new Float32Array(brushDeltaRef.current));
      if (undoStackRef.current.length > MAX_UNDO) undoStackRef.current.shift();
      redoStackRef.current = [];
      setUndoCount(undoStackRef.current.length);
      setRedoCount(0);
    }
    paintingRef.current = true;
    const pt = getCanvasCoords(e);
    if (pt) stampBrushAt(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editorTool === 'pan' && panStartRef.current) {
      setPan({
        x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
      });
      return;
    }
    if (!paintingRef.current) return;
    const pt = getCanvasCoords(e);
    if (pt) stampBrushAt(pt.x, pt.y);
  };

  const handlePointerUp = () => {
    paintingRef.current = false;
    panStartRef.current = null;
  };

  const handleUndo = () => {
    const prev = undoStackRef.current.pop();
    if (!prev || !brushDeltaRef.current) return;
    redoStackRef.current.push(new Float32Array(brushDeltaRef.current));
    brushDeltaRef.current = prev;
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setMaskVersion((v) => v + 1);
  };

  const handleRedo = () => {
    const next = redoStackRef.current.pop();
    if (!next || !brushDeltaRef.current) return;
    undoStackRef.current.push(new Float32Array(brushDeltaRef.current));
    brushDeltaRef.current = next;
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setMaskVersion((v) => v + 1);
  };

  const handleReset = () => {
    if (brushDeltaRef.current) {
      undoStackRef.current.push(new Float32Array(brushDeltaRef.current));
      brushDeltaRef.current.fill(0);
      setUndoCount(undoStackRef.current.length);
    }
    redoStackRef.current = [];
    setRedoCount(0);
    setRefine(DEFAULT_MASK_REFINEMENT);
    setDefringe(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setMaskVersion((v) => v + 1);
  };

  const effectiveExportMime = useMemo(() => {
    if (exportFormat === 'webp') return 'image/webp' as const;
    if (exportFormat === 'jpg') return 'image/jpeg' as const;
    return 'image/png' as const;
  }, [exportFormat]);

  const handleExport = async () => {
    if (!file || !sourceInfo || !activeMaskRef.current || !origRgbaRef.current) return;
    setExporting(true);
    setError(null);
    try {
      const { width, height } = sourceInfo;
      const effectiveBg: ExportBgMode =
        exportFormat === 'jpg' && bgMode === 'transparent' ? 'white' : bgMode;
      const fgRgba =
        defringe > 0
          ? defringeForeground(origRgbaRef.current, activeMaskRef.current, width, height, defringe)
          : origRgbaRef.current;
      const blurred = effectiveBg === 'blurred' ? ensureBlurredBackground(width, height) : undefined;
      const composited = compositeWithBackground(
        fgRgba,
        activeMaskRef.current,
        width,
        height,
        effectiveBg,
        solidColor,
        blurred,
      );

      const outCanvas = document.createElement('canvas');
      outCanvas.width = width;
      outCanvas.height = height;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error(copy.exportCanvasError);
      ctx.putImageData(new ImageData(new Uint8ClampedArray(composited), width, height), 0, 0);

      const bytes = await canvasToBytes(outCanvas, effectiveExportMime, exportQuality);
      setOutputBytesLen(bytes.byteLength);

      const outFile: OutputFile = {
        name: `${stripExtension(file.name)}_nobg.${exportFormat}`,
        mimeType: effectiveExportMime,
        bytes,
      };
      onOutputReady?.(outFile);
      await getPlatform().saveFile(outFile);
    } catch (err) {
      setError(formatComponentWorkerError(language, err));
    } finally {
      setExporting(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-[12px] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] py-16 px-6 text-center text-sm text-[var(--color-text-muted)]">
        {t.noMaskYet}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Quality & Resolution Controls */}
      <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--color-text)]">{t.qualityLabel}</span>
          {sourceInfo && (
            <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
              {sourceInfo.width} × {sourceInfo.height} {getUiText(language, "px")} {modelUsed ? ` · ${modelUsed}` : ''}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {BG_MODELS.map((m) => {
            const active = selectedModel === m.id;
            const ready = cachedModels[m.id];
            return (
              <div
                key={m.id}
                className={`rounded-[10px] border p-2.5 text-start transition ${
                  active
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedModel(m.id)}
                  className="w-full text-start cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-[var(--color-text)]">
                      {m.tierLabel}
                    </span>
                    <span
                      className={`text-[10px] font-medium ${
                        ready ? 'text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      {ready ? t.bundledReady : t.optionalPack}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-[var(--color-text-muted)] tabular-nums">
                    {m.sizeLabel}
                  </p>
                </button>
                {!ready && (
                  <button
                    type="button"
                    disabled={downloadingModel !== null}
                    onClick={() => handleDownloadModelPack(m.id)}
                    className="mt-2 w-full inline-flex items-center justify-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[10px] font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] disabled:opacity-50 cursor-pointer"
                  >
                    {downloadingModel === m.id ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>{downloadPct}%</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3 h-3" />
                        <span>{t.downloadPackBtn}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <label className="flex items-start gap-2.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={preserveRes}
            onChange={(e) => setPreserveRes(e.target.checked)}
            className="mt-0.5 accent-[var(--color-primary)]"
          />
          <span>
            <span className="font-medium text-[var(--color-text)]">{t.preserveRes}</span>
            <span className="block text-[11px] text-[var(--color-text-muted)]">
              {t.preserveResHint}
            </span>
          </span>
        </label>

        {fallbackNotice && (
          <p className="rounded-lg bg-amber-500/10 border border-amber-300/60 dark:border-amber-700/60 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
            {fallbackNotice}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={running}
            onClick={handleRunSegmentation}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-4 py-2.5 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 disabled:opacity-50 cursor-pointer"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{running ? `${progressMsg} (${progressPct}%)` : hasMask ? t.rerunBtn : t.runBtn}</span>
          </button>
          {running && (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-xs font-medium cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{tc.cancel}</span>
            </button>
          )}
        </div>

        {running && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
            <div
              className="h-full bg-[var(--color-primary)] transition-all duration-150"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-[10px] border border-red-300 dark:border-red-800 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Touch-Up Toolbar + Interactive Checkerboard Canvas */}
      <div className="space-y-2.5">
        {hasMask && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'restore', label: t.restoreBrush, icon: Paintbrush },
                  { id: 'erase', label: t.eraseBrush, icon: Eraser },
                  { id: 'pan', label: t.panTool, icon: Hand },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = editorTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEditorTool(item.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                      active
                        ? 'bg-[var(--color-primary)] text-white'
                        : 'text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={undoCount === 0}
                onClick={handleUndo}
                title={t.undo}
                className="rounded-lg p-1.5 border border-[var(--color-border)] disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={redoCount === 0}
                onClick={handleRedo}
                title={t.redo}
                className="rounded-lg p-1.5 border border-[var(--color-border)] disabled:opacity-40 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleReset}
                title={t.resetMask}
                className="rounded-lg px-2 py-1.5 border border-[var(--color-border)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.resetMask}</span>
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label={getUiText(language, 'Zoom out')}
                className="rounded-lg p-1.5 border border-[var(--color-border)] cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] tabular-nums w-10 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
                aria-label={getUiText(language, 'Zoom in')}
                className="rounded-lg p-1.5 border border-[var(--color-border)] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {hasMask && editorTool !== 'pan' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-1">
            <label className="text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.brushSize}</span>
                <span className="tabular-nums">{brushSize}</span>
              </span>
              <input
                type="range"
                min={4}
                max={120}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
            </label>
            <label className="text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.brushHardness}</span>
                <span className="tabular-nums">{brushHardness}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={brushHardness}
                onChange={(e) => setBrushHardness(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
            </label>
            <label className="text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.beforeAfter}</span>
                <span className="tabular-nums">{splitPct}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
            </label>
          </div>
        )}

        <div className="checkerboard-bg relative overflow-hidden rounded-[12px] border border-[var(--color-border)] min-h-[280px] max-h-[460px] flex items-center justify-center p-2 select-none">
          <div
            className="relative inline-block max-w-full max-h-[440px]"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Original layer (clipped on left side when comparing Before / After) */}
            <canvas
              ref={origCanvasRef}
              className="block max-w-full max-h-[430px] w-auto h-auto rounded"
              style={
                hasMask
                  ? { clipPath: `inset(0 ${100 - splitPct}% 0 0)` }
                  : undefined
              }
            />
            {/* Processed output canvas (receives pointer brush strokes) */}
            <canvas
              ref={previewCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`max-w-full max-h-[430px] w-auto h-auto rounded touch-none ${
                hasMask ? 'absolute inset-0' : 'hidden'
              } ${editorTool === 'pan' ? 'cursor-grab' : 'cursor-crosshair'}`}
              style={
                hasMask
                  ? { clipPath: `inset(0 0 0 ${splitPct}%)` }
                  : undefined
              }
            />
            {hasMask && splitPct > 0 && splitPct < 100 && (
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--color-primary)] shadow"
                style={{ left: `${splitPct}%` }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Live Mask Controls + Export Panel */}
      {hasMask && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-[var(--color-text)]">
              {t.maskControlsTitle}
            </h3>

            <label className="block text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.thresholdLabel}</span>
                <span className="tabular-nums">{refine.thresholdBias}</span>
              </span>
              <input
                type="range"
                min={-100}
                max={100}
                value={refine.thresholdBias}
                onChange={(e) =>
                  setRefine((r) => ({ ...r, thresholdBias: Number(e.target.value) }))
                }
                className="w-full accent-[var(--color-primary)]"
              />
              <span className="flex justify-between text-[10px] text-[var(--color-text-muted)]">
                <span>{t.keepMore}</span>
                <span>{t.removeMore}</span>
              </span>
            </label>

            <label className="block text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.featherLabel}</span>
                <span className="tabular-nums">{refine.feather} {getUiText(language, "px")}</span>
              </span>
              <input
                type="range"
                min={0}
                max={16}
                value={refine.feather}
                onChange={(e) => setRefine((r) => ({ ...r, feather: Number(e.target.value) }))}
                className="w-full accent-[var(--color-primary)]"
              />
            </label>

            <label className="block text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.edgeShiftLabel}</span>
                <span className="tabular-nums">
                  {refine.edgeShift > 0 ? `+${refine.edgeShift}` : refine.edgeShift} {getUiText(language, "px")} </span>
              </span>
              <input
                type="range"
                min={-8}
                max={8}
                value={refine.edgeShift}
                onChange={(e) => setRefine((r) => ({ ...r, edgeShift: Number(e.target.value) }))}
                className="w-full accent-[var(--color-primary)]"
              />
            </label>

            <label className="block text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.fillHolesLabel}</span>
                <span className="tabular-nums">{refine.fillHolesMaxArea} {getUiText(language, "px²")}</span>
              </span>
              <input
                type="range"
                min={0}
                max={4000}
                step={100}
                value={refine.fillHolesMaxArea}
                onChange={(e) =>
                  setRefine((r) => ({ ...r, fillHolesMaxArea: Number(e.target.value) }))
                }
                className="w-full accent-[var(--color-primary)]"
              />
            </label>

            <label className="block text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.removeSpecksLabel}</span>
                <span className="tabular-nums">{refine.removeSpecksMaxArea} {getUiText(language, "px²")}</span>
              </span>
              <input
                type="range"
                min={0}
                max={4000}
                step={100}
                value={refine.removeSpecksMaxArea}
                onChange={(e) =>
                  setRefine((r) => ({ ...r, removeSpecksMaxArea: Number(e.target.value) }))
                }
                className="w-full accent-[var(--color-primary)]"
              />
            </label>

            <label className="block text-[11px] space-y-1">
              <span className="flex justify-between">
                <span>{t.defringeLabel}</span>
                <span className="tabular-nums">{defringe}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={defringe}
                onChange={(e) => setDefringe(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
            </label>
          </div>

          <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[var(--color-text)]">{t.exportTitle}</h3>

            <div>
              <label className="block text-[11px] font-medium mb-1">{t.bgModeLabel}</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'transparent', label: t.bgTransparent },
                    { id: 'white', label: t.bgWhite },
                    { id: 'solid', label: t.bgSolid },
                    { id: 'blurred', label: t.bgBlurred },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setBgMode(m.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                      bgMode === m.id
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] text-[var(--color-text)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {bgMode === 'solid' && (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="color"
                    value={solidColor}
                    onChange={(e) => setSolidColor(e.target.value)}
                    className="h-7 w-10 rounded border border-[var(--color-border)] cursor-pointer"
                  />
                  <span className="text-[11px] font-mono text-[var(--color-text-muted)]">
                    {solidColor}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium mb-1">{t.formatLabel}</label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs"
              >
                <option value="png">{getUiText(language, 'PNG (Transparent)')}</option>
                <option value="webp">{getUiText(language, 'WebP (Alpha)')}</option>
                <option value="jpg">{getUiText(language, 'JPG (Solid background)')}</option>
              </select>
            </div>

            {exportFormat !== 'png' && (
              <label className="block text-[11px] space-y-1">
                <span className="flex justify-between">
                  <span>{t.qualityExportLabel}</span>
                  <span className="tabular-nums">{Math.round(exportQuality * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={1}
                  step={0.02}
                  value={exportQuality}
                  onChange={(e) => setExportQuality(Number(e.target.value))}
                  className="w-full accent-[var(--color-primary)]"
                />
              </label>
            )}

            {outputBytesLen !== null && (
              <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                {t.outputSize}: <strong>{formatBytes(outputBytesLen)}</strong>
              </p>
            )}

            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? t.exporting : t.downloadOutput}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
