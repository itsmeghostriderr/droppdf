import {
  Bold,
  ChevronLeft,
  ChevronRight,
  Copy,
  Highlighter,
  Lock,
  PenTool,
  Plus,
  RotateCw,
  Trash2,
  Type,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPdfPageCount, renderPdfPageDataUrl } from '../engine/browser/pdfjsHelper';
import type { AnnotationPlacement } from '../engine/types';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import {
  type AnnotationFontFamily,
  computeDefaultImageFit,
  DEFAULT_TEXT_FONT_SIZE_PX,
  MAX_TEXT_FONT_SIZE_PX,
  MIN_TEXT_FONT_SIZE_PX,
  previewPxToPdfPoints,
  trimSignatureCanvas,
} from '../utils/annotateGeometry';

interface AnnotateEditorProps {
  pdfBytes: Uint8Array;
  placements: AnnotationPlacement[];
  onChange: (placements: AnnotationPlacement[]) => void;
}

const PREFS_KEY = 'droppdf:annotate-prefs';

interface AnnotatePrefs {
  textFontSizePx: number;
  imageScaleMultiplier: number;
  fontFamily: AnnotationFontFamily;
  bold: boolean;
  colorHex: string;
}

const DEFAULT_PREFS: AnnotatePrefs = {
  textFontSizePx: DEFAULT_TEXT_FONT_SIZE_PX,
  imageScaleMultiplier: 1,
  fontFamily: 'Helvetica',
  bold: false,
  colorHex: '#1B2A2A',
};

function loadPrefs(): AnnotatePrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AnnotatePrefs>;
    return {
      textFontSizePx:
        typeof parsed.textFontSizePx === 'number'
          ? Math.max(MIN_TEXT_FONT_SIZE_PX, Math.min(MAX_TEXT_FONT_SIZE_PX, parsed.textFontSizePx))
          : DEFAULT_PREFS.textFontSizePx,
      imageScaleMultiplier:
        typeof parsed.imageScaleMultiplier === 'number'
          ? Math.max(0.2, Math.min(3, parsed.imageScaleMultiplier))
          : DEFAULT_PREFS.imageScaleMultiplier,
      fontFamily:
        parsed.fontFamily === 'Helvetica' ||
        parsed.fontFamily === 'Times' ||
        parsed.fontFamily === 'Courier'
          ? parsed.fontFamily
          : DEFAULT_PREFS.fontFamily,
      bold: Boolean(parsed.bold),
      colorHex:
        typeof parsed.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.colorHex)
          ? parsed.colorHex
          : DEFAULT_PREFS.colorHex,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: AnnotatePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function cssFontFamily(family: AnnotationFontFamily = 'Helvetica'): string {
  if (family === 'Times') return '"Times New Roman", Times, Georgia, serif';
  if (family === 'Courier') return '"Courier New", Courier, monospace';
  return 'Helvetica, Arial, sans-serif';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function measureImageDataUrl(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: Math.max(1, img.naturalWidth), height: Math.max(1, img.naturalHeight) });
    img.onerror = () => resolve({ width: 300, height: 120 });
    img.src = dataUrl;
  });
}

type DragState =
  | {
      mode: 'move';
      id: string;
      startX: number;
      startY: number;
      origXNorm: number;
      origYNorm: number;
      wNorm: number;
      hNorm: number;
    }
  | {
      mode: 'resize';
      id: string;
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      origXNorm: number;
      origYNorm: number;
      origWNorm: number;
      origHNorm: number;
      aspectLocked: boolean;
      aspectRatioPx: number;
      origFontSizePx?: number;
    }
  | {
      mode: 'rotate';
      id: string;
      centerX: number;
      centerY: number;
    };

export function AnnotateEditor({ pdfBytes, placements, onChange }: AnnotateEditorProps) {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagePreviewUrl, setPagePreviewUrl] = useState<string | null>(null);
  const [pageSizePt, setPageSizePt] = useState<{ widthPt: number; heightPt: number }>({
    widthPt: 595.28,
    heightPt: 841.89,
  });
  const [renderedSizePx, setRenderedSizePx] = useState<{ widthPx: number; heightPx: number }>({
    widthPx: 620,
    heightPx: 876,
  });
  const [zoom, setZoom] = useState(1);

  const [activeKind, setActiveKind] = useState<'signature' | 'text' | 'highlight'>('signature');
  const [fontSizePx, setFontSizePx] = useState(initialPrefs.textFontSizePx);
  const [fontFamily, setFontFamily] = useState<AnnotationFontFamily>(initialPrefs.fontFamily);
  const [bold, setBold] = useState(initialPrefs.bold);
  const [penColor, setPenColor] = useState(initialPrefs.colorHex);
  const [imageScaleMult, setImageScaleMult] = useState(initialPrefs.imageScaleMultiplier);

  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [signatureDims, setSignatureDims] = useState<{ width: number; height: number } | null>(null);
  const [stampText, setStampText] = useState('APPROVED');
  const [highlightColor, setHighlightColor] = useState('#FFB020');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextValue, setEditingTextValue] = useState('');

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const placementsRef = useRef(placements);
  const onChangeRef = useRef(onChange);

  placementsRef.current = placements;
  onChangeRef.current = onChange;

  const previewScale = useMemo(
    () => Math.max(0.05, renderedSizePx.widthPx / Math.max(1, pageSizePt.widthPt)),
    [renderedSizePx.widthPx, pageSizePt.widthPt],
  );

  const selectedItem = useMemo(
    () => placements.find((p) => p.id === selectedId) ?? null,
    [placements, selectedId],
  );

  // Persist user preferences when typography or image scale changes
  useEffect(() => {
    savePrefs({
      textFontSizePx: fontSizePx,
      imageScaleMultiplier: imageScaleMult,
      fontFamily,
      bold,
      colorHex: penColor,
    });
  }, [fontSizePx, imageScaleMult, fontFamily, bold, penColor]);

  // Load page count
  useEffect(() => {
    getPdfPageCount(pdfBytes)
      .then((count) => {
        setTotalPages(count);
        setCurrentPage(1);
      })
      .catch(() => setTotalPages(1));
  }, [pdfBytes]);

  // Render preview page at crisp resolution matching zoom
  useEffect(() => {
    let active = true;
    const targetRenderWidth = Math.round(620 * zoom);
    renderPdfPageDataUrl(pdfBytes, currentPage, Math.min(1240, targetRenderWidth))
      .then((res) => {
        if (active) {
          setPagePreviewUrl(res.dataUrl);
          setPageSizePt({ widthPt: res.widthPt, heightPt: res.heightPt });
        }
      })
      .catch(() => {
        if (active) setPagePreviewUrl(null);
      });
    return () => {
      active = false;
    };
  }, [pdfBytes, currentPage, zoom]);

  // Track rendered container CSS pixels accurately via ResizeObserver
  useEffect(() => {
    const el = pageContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setRenderedSizePx({ widthPx: rect.width, heightPx: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pagePreviewUrl, zoom]);

  const updateItem = useCallback(
    (id: string, patch: Partial<AnnotationPlacement>) => {
      onChangeRef.current(
        placementsRef.current.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      );
    },
    [],
  );

  // When zoom changes, refresh fontSize (PDF pt) keeping live preview px proportional
  useEffect(() => {
    // No-op if no text placements need scale recalculation
    const needsSync = placements.some(
      (p) => p.kind === 'text' && p.fontSize && p.fontSizePx === undefined,
    );
    if (!needsSync) return;
    onChange(
      placements.map((p) =>
        p.kind === 'text' && p.fontSize && p.fontSizePx === undefined
          ? { ...p, fontSizePx: Math.round(p.fontSize * previewScale), previewScale }
          : p,
      ),
    );
  }, [placements, onChange, previewScale]);

  // Keyboard movement & deletion for selected item
  useEffect(() => {
    if (!selectedId || editingTextId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const item = placementsRef.current.find((p) => p.id === selectedId);
      if (!item) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onChangeRef.current(placementsRef.current.filter((p) => p.id !== selectedId));
        setSelectedId(null);
        return;
      }

      const stepPx = e.shiftKey ? 10 : 1;
      const dxNorm = stepPx / Math.max(1, renderedSizePx.widthPx);
      const dyNorm = stepPx / Math.max(1, renderedSizePx.heightPx);

      let nextX = item.xNorm;
      let nextY = item.yNorm;
      let handled = false;
      if (e.key === 'ArrowLeft') {
        nextX = clamp(item.xNorm - dxNorm, 0, Math.max(0, 1 - item.wNorm));
        handled = true;
      } else if (e.key === 'ArrowRight') {
        nextX = clamp(item.xNorm + dxNorm, 0, Math.max(0, 1 - item.wNorm));
        handled = true;
      } else if (e.key === 'ArrowUp') {
        nextY = clamp(item.yNorm - dyNorm, 0, Math.max(0, 1 - item.hNorm));
        handled = true;
      } else if (e.key === 'ArrowDown') {
        nextY = clamp(item.yNorm + dyNorm, 0, Math.max(0, 1 - item.hNorm));
        handled = true;
      } else if (e.key === 'Escape') {
        setSelectedId(null);
        handled = true;
      }

      if (handled) {
        e.preventDefault();
        if (nextX !== item.xNorm || nextY !== item.yNorm) {
          updateItem(item.id, { xNorm: nextX, yNorm: nextY });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, editingTextId, renderedSizePx.widthPx, renderedSizePx.heightPx, updateItem]);

  // Global pointer drag handlers for move, resize, and rotate
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const boxW = Math.max(1, renderedSizePx.widthPx);
      const boxH = Math.max(1, renderedSizePx.heightPx);

      if (drag.mode === 'move') {
        const dxNorm = (e.clientX - drag.startX) / boxW;
        const dyNorm = (e.clientY - drag.startY) / boxH;
        updateItem(drag.id, {
          xNorm: clamp(drag.origXNorm + dxNorm, 0, Math.max(0, 1 - drag.wNorm)),
          yNorm: clamp(drag.origYNorm + dyNorm, 0, Math.max(0, 1 - drag.hNorm)),
        });
      } else if (drag.mode === 'resize') {
        const dxPx = e.clientX - drag.startX;
        const dyPx = e.clientY - drag.startY;
        const origWPx = drag.origWNorm * boxW;
        const origHPx = drag.origHNorm * boxH;
        const origXPx = drag.origXNorm * boxW;
        const origYPx = drag.origYNorm * boxH;

        const minSizePx = 16;
        let newWPx = origWPx;
        let newHPx = origHPx;
        let newXPx = origXPx;
        let newYPx = origYPx;

        if (drag.corner === 'se') {
          newWPx = Math.max(minSizePx, origWPx + dxPx);
          newHPx = drag.aspectLocked ? newWPx / drag.aspectRatioPx : Math.max(minSizePx, origHPx + dyPx);
        } else if (drag.corner === 'sw') {
          newWPx = Math.max(minSizePx, origWPx - dxPx);
          newHPx = drag.aspectLocked ? newWPx / drag.aspectRatioPx : Math.max(minSizePx, origHPx + dyPx);
          newXPx = origXPx + (origWPx - newWPx);
        } else if (drag.corner === 'ne') {
          newWPx = Math.max(minSizePx, origWPx + dxPx);
          newHPx = drag.aspectLocked ? newWPx / drag.aspectRatioPx : Math.max(minSizePx, origHPx - dyPx);
          newYPx = origYPx + (origHPx - newHPx);
        } else if (drag.corner === 'nw') {
          newWPx = Math.max(minSizePx, origWPx - dxPx);
          newHPx = drag.aspectLocked ? newWPx / drag.aspectRatioPx : Math.max(minSizePx, origHPx - dyPx);
          newXPx = origXPx + (origWPx - newWPx);
          newYPx = origYPx + (origHPx - newHPx);
        }

        // Clamp within page bounds while keeping minimum size
        newWPx = Math.min(newWPx, boxW);
        newHPx = Math.min(newHPx, boxH);
        if (drag.aspectLocked) {
          if (newWPx / newHPx > drag.aspectRatioPx) newWPx = newHPx * drag.aspectRatioPx;
          else newHPx = newWPx / drag.aspectRatioPx;
        }
        newXPx = clamp(newXPx, 0, Math.max(0, boxW - newWPx));
        newYPx = clamp(newYPx, 0, Math.max(0, boxH - newHPx));

        const patch: Partial<AnnotationPlacement> = {
          xNorm: newXPx / boxW,
          yNorm: newYPx / boxH,
          wNorm: newWPx / boxW,
          hNorm: newHPx / boxH,
        };

        if (drag.origFontSizePx && origHPx > 0) {
          const scaleFactor = newHPx / origHPx;
          const nextPx = clamp(
            Math.round(drag.origFontSizePx * scaleFactor),
            MIN_TEXT_FONT_SIZE_PX,
            MAX_TEXT_FONT_SIZE_PX,
          );
          patch.fontSizePx = nextPx;
          patch.fontSize = previewPxToPdfPoints(nextPx, previewScale);
          patch.previewScale = previewScale;
        }

        updateItem(drag.id, patch);
      } else if (drag.mode === 'rotate') {
        const angleRad = Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX);
        const angleDeg = Math.round(((angleRad * 180) / Math.PI + 90 + 180) % 360 - 180);
        updateItem(drag.id, { rotationDeg: angleDeg });
      }
    };

    const onPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [renderedSizePx.widthPx, renderedSizePx.heightPx, previewScale, updateItem]);

  // Signature pad drawing
  const startStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    drawingRef.current = true;
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (sigCanvasRef.current) {
      const trimmed = trimSignatureCanvas(sigCanvasRef.current, 6);
      if (trimmed) {
        setSignatureDataUrl(trimmed.dataUrl);
        setSignatureDims({ width: trimmed.width, height: trimmed.height });
      }
    }
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl(null);
    setSignatureDims(null);
  };

  const placeSignatureCentered = async (dataUrl: string, dims?: { width: number; height: number } | null) => {
    const resolved = dims ?? (await measureImageDataUrl(dataUrl));
    const fit = computeDefaultImageFit(
      resolved.width,
      resolved.height,
      pageSizePt.widthPt,
      pageSizePt.heightPt,
      previewScale,
      imageScaleMult,
    );
    const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    onChange([
      ...placements,
      {
        id,
        pageNumber: currentPage,
        kind: 'signature',
        xNorm: fit.xPt / pageSizePt.widthPt,
        yNorm: fit.yPt / pageSizePt.heightPt,
        wNorm: fit.widthPt / pageSizePt.widthPt,
        hNorm: fit.heightPt / pageSizePt.heightPt,
        imageDataUrl: dataUrl,
        naturalWidth: resolved.width,
        naturalHeight: resolved.height,
        aspectRatioLocked: true,
        rotationDeg: 0,
        previewScale,
      },
    ]);
    setSelectedId(id);
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        const dims = await measureImageDataUrl(dataUrl);
        setSignatureDataUrl(dataUrl);
        setSignatureDims(dims);
        // Place centered immediately at 25% x 15% fit so user sees sensible size right away
        await placeSignatureCentered(dataUrl, dims);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const estimateTextBoxPx = (text: string, sizePx: number) => {
    const lines = text.split(/\r?\n/);
    const maxChars = Math.max(4, ...lines.map((l) => l.length));
    const wPx = clamp(maxChars * sizePx * 0.62 + 16, 48, renderedSizePx.widthPx * 0.9);
    const hPx = clamp(lines.length * sizePx * 1.3 + 8, sizePx + 8, renderedSizePx.heightPx * 0.8);
    return { wPx, hPx };
  };

  const placeTextAt = (centerNormX: number, centerNormY: number) => {
    const text = stampText.trim() || 'Text';
    const { wPx, hPx } = estimateTextBoxPx(text, fontSizePx);
    const wNorm = wPx / Math.max(1, renderedSizePx.widthPx);
    const hNorm = hPx / Math.max(1, renderedSizePx.heightPx);
    const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    onChange([
      ...placements,
      {
        id,
        pageNumber: currentPage,
        kind: 'text',
        xNorm: clamp(centerNormX - wNorm / 2, 0, Math.max(0, 1 - wNorm)),
        yNorm: clamp(centerNormY - hNorm / 2, 0, Math.max(0, 1 - hNorm)),
        wNorm,
        hNorm,
        text,
        colorHex: penColor,
        fontSizePx,
        fontSize: previewPxToPdfPoints(fontSizePx, previewScale),
        fontFamily,
        bold,
        rotationDeg: 0,
        aspectRatioLocked: true,
        previewScale,
      },
    ]);
    setSelectedId(id);
  };

  const handlePageClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && (e.target as HTMLElement).tagName !== 'IMG') return;
    if (selectedId) {
      setSelectedId(null);
      setEditingTextId(null);
      return;
    }
    const box = pageContainerRef.current?.getBoundingClientRect();
    if (!box) return;
    const clickX = (e.clientX - box.left) / box.width;
    const clickY = (e.clientY - box.top) / box.height;

    if (activeKind === 'signature') {
      if (!signatureDataUrl) return;
      const dims = signatureDims ?? (await measureImageDataUrl(signatureDataUrl));
      const fit = computeDefaultImageFit(
        dims.width,
        dims.height,
        pageSizePt.widthPt,
        pageSizePt.heightPt,
        previewScale,
        imageScaleMult,
      );
      const wNorm = fit.widthPt / pageSizePt.widthPt;
      const hNorm = fit.heightPt / pageSizePt.heightPt;
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      onChange([
        ...placements,
        {
          id,
          pageNumber: currentPage,
          kind: 'signature',
          xNorm: clamp(clickX - wNorm / 2, 0, Math.max(0, 1 - wNorm)),
          yNorm: clamp(clickY - hNorm / 2, 0, Math.max(0, 1 - hNorm)),
          wNorm,
          hNorm,
          imageDataUrl: signatureDataUrl,
          naturalWidth: dims.width,
          naturalHeight: dims.height,
          aspectRatioLocked: true,
          rotationDeg: 0,
          previewScale,
        },
      ]);
      setSelectedId(id);
    } else if (activeKind === 'text') {
      placeTextAt(clickX, clickY);
    } else {
      const wNorm = 0.28;
      const hNorm = 0.035;
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      onChange([
        ...placements,
        {
          id,
          pageNumber: currentPage,
          kind: 'highlight',
          xNorm: clamp(clickX - wNorm / 2, 0, Math.max(0, 1 - wNorm)),
          yNorm: clamp(clickY - hNorm / 2, 0, Math.max(0, 1 - hNorm)),
          wNorm,
          hNorm,
          colorHex: highlightColor,
          opacity: 0.35,
          rotationDeg: 0,
          aspectRatioLocked: false,
        },
      ]);
      setSelectedId(id);
    }
  };

  // Live typography update helpers (updates both defaults AND currently selected text item)
  const applyTextFontSize = (nextPxRaw: number) => {
    const nextPx = clamp(Math.round(nextPxRaw) || DEFAULT_TEXT_FONT_SIZE_PX, MIN_TEXT_FONT_SIZE_PX, MAX_TEXT_FONT_SIZE_PX);
    setFontSizePx(nextPx);
    if (selectedItem?.kind === 'text') {
      const text = selectedItem.text || 'Text';
      const { wPx, hPx } = estimateTextBoxPx(text, nextPx);
      const nextWNorm = Math.max(selectedItem.wNorm, wPx / Math.max(1, renderedSizePx.widthPx));
      const nextHNorm = hPx / Math.max(1, renderedSizePx.heightPx);
      updateItem(selectedItem.id, {
        fontSizePx: nextPx,
        fontSize: previewPxToPdfPoints(nextPx, previewScale),
        previewScale,
        wNorm: Math.min(1 - selectedItem.xNorm, nextWNorm),
        hNorm: Math.min(1 - selectedItem.yNorm, nextHNorm),
      });
    }
  };

  const applyFontFamily = (family: AnnotationFontFamily) => {
    setFontFamily(family);
    if (selectedItem?.kind === 'text') {
      updateItem(selectedItem.id, { fontFamily: family });
    }
  };

  const applyBold = (nextBold: boolean) => {
    setBold(nextBold);
    if (selectedItem?.kind === 'text') {
      updateItem(selectedItem.id, { bold: nextBold });
    }
  };

  const applyColor = (color: string) => {
    setPenColor(color);
    if (selectedItem && (selectedItem.kind === 'text' || selectedItem.kind === 'highlight')) {
      updateItem(selectedItem.id, { colorHex: color });
    }
  };

  const duplicateSelected = () => {
    if (!selectedItem) return;
    const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const copy: AnnotationPlacement = {
      ...selectedItem,
      id,
      xNorm: clamp(selectedItem.xNorm + 0.03, 0, Math.max(0, 1 - selectedItem.wNorm)),
      yNorm: clamp(selectedItem.yNorm + 0.03, 0, Math.max(0, 1 - selectedItem.hNorm)),
    };
    onChange([...placements, copy]);
    setSelectedId(id);
  };

  const deleteSelected = () => {
    if (!selectedItem) return;
    onChange(placements.filter((p) => p.id !== selectedItem.id));
    setSelectedId(null);
  };

  const resizeSelectedByPx = (targetWPx: number, targetHPx: number) => {
    if (!selectedItem) return;
    const boxW = Math.max(1, renderedSizePx.widthPx);
    const boxH = Math.max(1, renderedSizePx.heightPx);
    const wPx = clamp(targetWPx, 12, boxW);
    const hPx = clamp(targetHPx, 12, boxH);
    const wNorm = wPx / boxW;
    const hNorm = hPx / boxH;

    // Remember relative scale multiplier for future images
    if (selectedItem.kind === 'signature') {
      const baseFit = computeDefaultImageFit(
        selectedItem.naturalWidth || wPx,
        selectedItem.naturalHeight || hPx,
        pageSizePt.widthPt,
        pageSizePt.heightPt,
        previewScale,
        1,
      );
      if (baseFit.widthPx > 0) {
        setImageScaleMult(clamp(wPx / baseFit.widthPx, 0.2, 3));
      }
    }

    updateItem(selectedItem.id, {
      wNorm,
      hNorm,
      xNorm: clamp(selectedItem.xNorm, 0, Math.max(0, 1 - wNorm)),
      yNorm: clamp(selectedItem.yNorm, 0, Math.max(0, 1 - hNorm)),
      previewScale,
    });
  };

  const pagePlacements = placements.filter((p) => p.pageNumber === currentPage);
  const selectedWPx = selectedItem ? Math.round(selectedItem.wNorm * renderedSizePx.widthPx) : 0;
  const selectedHPx = selectedItem ? Math.round(selectedItem.hNorm * renderedSizePx.heightPx) : 0;
  const selectedAspect =
    selectedItem && selectedItem.hNorm > 0
      ? (selectedItem.wNorm * renderedSizePx.widthPx) /
        Math.max(1, selectedItem.hNorm * renderedSizePx.heightPx)
      : 1;

  const commitTextEdit = () => {
    if (!editingTextId) return;
    const trimmed = editingTextValue.trim();
    if (trimmed) {
      updateItem(editingTextId, { text: trimmed });
    }
    setEditingTextId(null);
  };

  return (
    <div className="space-y-4">
      {/* Annotation Palette */}
      <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-[var(--color-surface-muted)]">
            <button
              type="button"
              onClick={() => setActiveKind('signature')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeKind === 'signature'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                  : 'text-[var(--color-text-muted)]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{ui("Signature / Image")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveKind('text')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeKind === 'text'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                  : 'text-[var(--color-text-muted)]'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{ui("Text")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveKind('highlight')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeKind === 'highlight'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                  : 'text-[var(--color-text-muted)]'
              }`}
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span>{ui("Highlight")}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {['#1B2A2A', '#0B6E62', '#1D4ED8', '#B91C1C'].map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => applyColor(color)}
                style={{ backgroundColor: color }}
                className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                  penColor === color ? 'border-[var(--color-accent)] scale-110' : 'border-white'
                }`}
                aria-label={`Color ${color}`}
              />
            ))}
            <input
              type="color"
              value={penColor}
              onChange={(e) => applyColor(e.target.value)}
              aria-label={ui("Custom color picker")}
              className="h-6 w-7 rounded border border-[var(--color-border)] bg-transparent cursor-pointer"
            />
          </div>
        </div>

        {activeKind === 'signature' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
              <span>{ui("Draw a signature (margins auto-trimmed) or upload an image:")}</span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer">
                  <Upload className="w-3 h-3" />
                  <span>{ui("Upload Image")}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSignatureUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  disabled={!signatureDataUrl}
                  onClick={() => signatureDataUrl && placeSignatureCentered(signatureDataUrl, signatureDims)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-2.5 py-1 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{ui("Place Centered")}</span>
                </button>
                <button
                  type="button"
                  onClick={clearSignature}
                  className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs hover:border-red-500 cursor-pointer"
                > {ui("Clear")} </button>
              </div>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={520}
              height={130}
              onPointerDown={startStroke}
              onPointerMove={moveStroke}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              className="w-full h-28 rounded-lg border border-dashed border-[var(--color-border)] bg-white touch-none cursor-crosshair"
            />
            <p className="text-[11px] text-[var(--color-text-muted)]"> {ui("New images place centered inside 25% page width × 15% page height (preserving aspect ratio).")} </p>
          </div>
        )}

        {activeKind === 'text' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={stampText}
                onChange={(e) => setStampText(e.target.value)}
                placeholder={ui("Text (e.g. APPROVED)")}
                className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[160px] rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs text-[var(--color-text)]"
              />
              <button
                type="button"
                onClick={() => placeTextAt(0.5, 0.5)}
                className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--color-primary)] px-3 py-2 text-xs font-medium text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{ui("Add Text")}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-5 flex items-center gap-2">
                <label className="text-[11px] text-[var(--color-text-muted)] shrink-0">{ui("Size")}</label>
                <input
                  type="range"
                  min={MIN_TEXT_FONT_SIZE_PX}
                  max={MAX_TEXT_FONT_SIZE_PX}
                  value={selectedItem?.kind === 'text' ? selectedItem.fontSizePx ?? fontSizePx : fontSizePx}
                  onChange={(e) => applyTextFontSize(Number(e.target.value))}
                  className="flex-1 accent-[var(--color-primary)]"
                />
                <input
                  type="number"
                  min={MIN_TEXT_FONT_SIZE_PX}
                  max={MAX_TEXT_FONT_SIZE_PX}
                  value={selectedItem?.kind === 'text' ? selectedItem.fontSizePx ?? fontSizePx : fontSizePx}
                  onChange={(e) => applyTextFontSize(Number(e.target.value))}
                  className="w-16 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs tabular-nums"
                  aria-label={ui("Text font size in pixels")}
                />
                <span className="text-[11px] text-[var(--color-text-muted)]">{ui("px")}</span>
              </div>

              <div className="sm:col-span-4 flex items-center gap-1.5">
                <label className="text-[11px] text-[var(--color-text-muted)] shrink-0">{ui("Font")}</label>
                <select
                  value={selectedItem?.kind === 'text' ? selectedItem.fontFamily ?? fontFamily : fontFamily}
                  onChange={(e) => applyFontFamily(e.target.value as AnnotationFontFamily)}
                  className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs"
                >
                  <option value="Helvetica">Helvetica</option>
                  <option value="Times">Times</option>
                  <option value="Courier">Courier</option>
                </select>
              </div>

              <div className="sm:col-span-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applyBold(!(selectedItem?.kind === 'text' ? selectedItem.bold ?? bold : bold))
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    (selectedItem?.kind === 'text' ? selectedItem.bold ?? bold : bold)
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                  aria-pressed={selectedItem?.kind === 'text' ? Boolean(selectedItem.bold) : bold}
                >
                  <Bold className="w-3.5 h-3.5" />
                  <span>{ui("Bold")}</span>
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums"> {ui("Saves as")}{' '}
              {previewPxToPdfPoints(
                selectedItem?.kind === 'text' ? selectedItem.fontSizePx ?? fontSizePx : fontSizePx,
                previewScale,
              ).toFixed(1)}{' '} {ui("pt in PDF (scale:")} {previewScale.toFixed(2)} {ui("px/pt). Double-click any text box to edit.")} </p>
          </div>
        )}

        {activeKind === 'highlight' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--color-text-muted)]">{ui("Highlight tint:")}</span>
              {['#FFB020', '#0F9D8A', '#FDE047', '#F472B6'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setHighlightColor(c);
                    if (selectedItem?.kind === 'highlight') updateItem(selectedItem.id, { colorHex: c });
                  }}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-md border-2 cursor-pointer ${
                    highlightColor === c ? 'border-[var(--color-text)]' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-[var(--color-text-muted)]">{ui("Click page to highlight")}</span>
          </div>
        )}
      </div>

      {/* Selected Item Inspector Toolbar */}
      {selectedItem && (
        <div className="rounded-[12px] border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/5 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--color-text)] capitalize"> {ui("Selected:")} {selectedItem.kind === 'signature' ? ui('Image / Signature') : selectedItem.kind}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  updateItem(selectedItem.id, {
                    aspectRatioLocked: !(selectedItem.aspectRatioLocked ?? true),
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px] font-medium cursor-pointer"
                title={ui("Toggle aspect ratio lock")}
              >
                {selectedItem.aspectRatioLocked ?? true ? (
                  <Lock className="w-3 h-3 text-[var(--color-primary)]" />
                ) : (
                  <Unlock className="w-3 h-3" />
                )}
                <span>{selectedItem.aspectRatioLocked ?? true ? ui('Ratio locked') : ui('Free resize')}</span>
              </button>
              <button
                type="button"
                onClick={duplicateSelected}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px] font-medium cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{ui("Duplicate")}</span>
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                className="inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-800 bg-[var(--color-surface)] px-2 py-1 text-[11px] font-medium text-red-600 dark:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{ui("Delete")}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--color-text-muted)]">W</span>
              <input
                type="number"
                min={12}
                max={Math.round(renderedSizePx.widthPx)}
                value={selectedWPx}
                onChange={(e) => {
                  const nextW = Number(e.target.value) || selectedWPx;
                  const locked = selectedItem.aspectRatioLocked ?? true;
                  resizeSelectedByPx(nextW, locked ? nextW / Math.max(0.1, selectedAspect) : selectedHPx);
                }}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 tabular-nums"
              />
              <span className="text-[var(--color-text-muted)]">{ui("px")}</span>
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--color-text-muted)]">H</span>
              <input
                type="number"
                min={12}
                max={Math.round(renderedSizePx.heightPx)}
                value={selectedHPx}
                onChange={(e) => {
                  const nextH = Number(e.target.value) || selectedHPx;
                  const locked = selectedItem.aspectRatioLocked ?? true;
                  resizeSelectedByPx(locked ? nextH * selectedAspect : selectedWPx, nextH);
                }}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 tabular-nums"
              />
              <span className="text-[var(--color-text-muted)]">{ui("px")}</span>
            </label>
            <label className="flex items-center gap-1.5">
              <RotateCw className="w-3 h-3 text-[var(--color-text-muted)] shrink-0" />
              <input
                type="number"
                min={-180}
                max={180}
                value={Math.round(selectedItem.rotationDeg ?? 0)}
                onChange={(e) =>
                  updateItem(selectedItem.id, {
                    rotationDeg: clamp(Number(e.target.value) || 0, -180, 180),
                  })
                }
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 tabular-nums"
              />
              <span className="text-[var(--color-text-muted)]">°</span>
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--color-text-muted)] shrink-0">{ui("Scale")}</span>
              <input
                type="range"
                min={20}
                max={Math.round(renderedSizePx.widthPx * 0.9)}
                value={clamp(selectedWPx, 20, Math.round(renderedSizePx.widthPx * 0.9))}
                onChange={(e) => {
                  const nextW = Number(e.target.value);
                  resizeSelectedByPx(nextW, nextW / Math.max(0.1, selectedAspect));
                }}
                className="w-full accent-[var(--color-primary)]"
              />
            </label>
          </div>
          <p className="text-[11px] text-[var(--color-text-muted)]"> {ui("Drag body to move · Drag corners to resize · Arrow keys move 1 px (Shift+Arrow 10 px) · Delete removes.")} </p>
        </div>
      )}

      {/* Page Navigation + Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => {
              setCurrentPage((p) => Math.max(1, p - 1));
              setSelectedId(null);
            }}
            className="rounded-lg border border-[var(--color-border)] p-1.5 disabled:opacity-40 cursor-pointer"
            aria-label={ui("Previous page")}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="tabular-nums font-medium"> {ui("Page")} {currentPage} {ui("of")} {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => {
              setCurrentPage((p) => Math.min(totalPages, p + 1));
              setSelectedId(null);
            }}
            className="rounded-lg border border-[var(--color-border)] p-1.5 disabled:opacity-40 cursor-pointer"
            aria-label={ui("Next page")}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => clamp(Number((z - 0.25).toFixed(2)), 0.5, 2))}
            className="rounded-lg border border-[var(--color-border)] p-1.5 cursor-pointer"
            aria-label={ui("Zoom out")}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="tabular-nums w-12 text-center font-medium">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => clamp(Number((z + 0.25).toFixed(2)), 0.5, 2))}
            className="rounded-lg border border-[var(--color-border)] p-1.5 cursor-pointer"
            aria-label={ui("Zoom in")}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="text-[var(--color-text-muted)] tabular-nums ms-2">
            {placements.length} {ui("item(s)")} </span>
        </div>
      </div>

      {/* Interactive Placement Canvas */}
      <div className="flex justify-start sm:justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-2 sm:p-4 overflow-auto">
        <div
          ref={pageContainerRef}
          onClick={handlePageClick}
          style={{ width: `${Math.round(620 * zoom)}px` }}
          className="relative shrink-0 shadow-md bg-white cursor-crosshair select-none"
        >
          {pagePreviewUrl ? (
            <img
              src={pagePreviewUrl}
              alt={`Page ${currentPage}`}
              className="w-full h-auto block pointer-events-none"
              draggable={false}
            />
          ) : (
            <div className="w-full h-[500px] flex items-center justify-center text-xs text-[var(--color-text-muted)]"> {ui("Loading page preview...")} </div>
          )}

          {pagePlacements.map((item) => {
            const isSelected = item.id === selectedId;
            const isEditing = item.id === editingTextId;
            const itemFontPx =
              item.kind === 'text'
                ? item.fontSize
                  ? Math.max(MIN_TEXT_FONT_SIZE_PX, Math.min(MAX_TEXT_FONT_SIZE_PX, item.fontSize * previewScale))
                  : item.fontSizePx ?? DEFAULT_TEXT_FONT_SIZE_PX
                : DEFAULT_TEXT_FONT_SIZE_PX;

            return (
              <div
                key={item.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(item.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (item.kind === 'text') {
                    setSelectedId(item.id);
                    setEditingTextId(item.id);
                    setEditingTextValue(item.text || '');
                  }
                }}
                onPointerDown={(e) => {
                  if (isEditing) return;
                  e.stopPropagation();
                  setSelectedId(item.id);
                  dragRef.current = {
                    mode: 'move',
                    id: item.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origXNorm: item.xNorm,
                    origYNorm: item.yNorm,
                    wNorm: item.wNorm,
                    hNorm: item.hNorm,
                  };
                }}
                style={{
                  left: `${item.xNorm * 100}%`,
                  top: `${item.yNorm * 100}%`,
                  width: `${item.wNorm * 100}%`,
                  height: `${item.hNorm * 100}%`,
                  backgroundColor: item.kind === 'highlight' ? item.colorHex : 'transparent',
                  opacity: item.kind === 'highlight' ? item.opacity ?? 0.35 : 1,
                  transform: item.rotationDeg ? `rotate(${item.rotationDeg}deg)` : undefined,
                  transformOrigin: 'center center',
                }}
                className={`absolute flex items-center cursor-move ${
                  isSelected
                    ? 'border-2 border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]/40'
                    : 'border border-dashed border-[var(--color-primary)]/60 hover:border-[var(--color-primary)]'
                }`}
              >
                {item.kind === 'signature' && item.imageDataUrl && (
                  <img
                    src={item.imageDataUrl}
                    alt={ui("Signature or image")}
                    className="w-full h-full object-fill pointer-events-none"
                    draggable={false}
                  />
                )}

                {item.kind === 'text' && !isEditing && (
                  <div
                    style={{
                      color: item.colorHex || '#1B2A2A',
                      fontSize: `${itemFontPx}px`,
                      fontFamily: cssFontFamily(item.fontFamily),
                      fontWeight: item.bold ? 700 : 400,
                      lineHeight: 1.2,
                    }}
                    className="w-full px-1 whitespace-pre-wrap break-words pointer-events-none overflow-hidden"
                  >
                    {item.text}
                  </div>
                )}

                {item.kind === 'text' && isEditing && (
                  <textarea
                    autoFocus
                    value={editingTextValue}
                    onChange={(e) => setEditingTextValue(e.target.value)}
                    onBlur={commitTextEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        commitTextEdit();
                      } else if (e.key === 'Escape') {
                        setEditingTextId(null);
                      }
                    }}
                    style={{
                      color: item.colorHex || '#1B2A2A',
                      fontSize: `${itemFontPx}px`,
                      fontFamily: cssFontFamily(item.fontFamily),
                      fontWeight: item.bold ? 700 : 400,
                      lineHeight: 1.2,
                    }}
                    className="w-full h-full resize-none bg-white/90 px-1 outline-none"
                  />
                )}

                {/* Selection handles (rotate + 4 corners) */}
                {isSelected && !isEditing && (
                  <>
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                        dragRef.current = {
                          mode: 'rotate',
                          id: item.id,
                          centerX: rect.left + rect.width / 2,
                          centerY: rect.top + rect.height / 2,
                        };
                      }}
                      title={ui("Drag to rotate")}
                      className="absolute -top-6 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-[var(--color-primary)] border-2 border-white shadow cursor-grab"
                    />
                    {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                      const posClass =
                        corner === 'nw'
                          ? '-top-1.5 -left-1.5 cursor-nwse-resize'
                          : corner === 'ne'
                            ? '-top-1.5 -right-1.5 cursor-nesw-resize'
                            : corner === 'sw'
                              ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                              : '-bottom-1.5 -right-1.5 cursor-nwse-resize';
                      return (
                        <div
                          key={corner}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const aspectRatioPx =
                              (item.wNorm * renderedSizePx.widthPx) /
                              Math.max(1, item.hNorm * renderedSizePx.heightPx);
                            dragRef.current = {
                              mode: 'resize',
                              id: item.id,
                              corner,
                              startX: e.clientX,
                              startY: e.clientY,
                              origXNorm: item.xNorm,
                              origYNorm: item.yNorm,
                              origWNorm: item.wNorm,
                              origHNorm: item.hNorm,
                              aspectLocked: item.aspectRatioLocked ?? true,
                              aspectRatioPx,
                              origFontSizePx: item.kind === 'text' ? item.fontSizePx ?? fontSizePx : undefined,
                            };
                          }}
                          className={`absolute h-3 w-3 rounded-sm bg-white border-2 border-[var(--color-primary)] shadow ${posClass}`}
                        />
                      );
                    })}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
