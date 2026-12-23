import {
  ArrowDownUp,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Hand,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  ScanText,
  Scissors,
  UploadCloud,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getCanonicalRingTools } from '../config/ringTools';
import type { ToolId } from '../engine/types';
import { getComponentCopy } from '../i18n/componentCopy';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { filesToEngineInputs } from '../utils/fileUtils';
import { RadialDropRing } from './RadialDropRing';
import { INITIAL_RING_DEMO_STATE, ringDemoReducer } from './ringDemoMachine';
import { clampRingToViewport, hitTestRingSegment } from './ringGeometry';

function DemoResultStage({
  toolId,
  center,
  onReset,
}: {
  toolId: ToolId;
  center: { x: number; y: number };
  onReset: () => void;
}) {
  const [sizeMb, setSizeMb] = useState(8.4);
  const language = useAppStore((s) => s.language);
  const uiCopy = getComponentCopy(language);

  useEffect(() => {
    if (toolId !== 'compress') return;
    setSizeMb(8.4);
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 1100);
      const val = 8.4 - p * (8.4 - 1.2);
      setSizeMb(Number(val.toFixed(1)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [toolId]);

  const titles: Partial<Record<ToolId, { title: string; subtitle: string }>> = {
    merge: { title: 'Merged.pdf', subtitle: getUiText(language, '3 documents combined locally in 42 ms') },
    compress: { title: 'Tax papers_compressed.pdf', subtitle: '8.4 MB -> 1.2 MB (-86%)' },
    pdfToWord: { title: 'Tax papers.docx', subtitle: getUiText(language, 'Converted to editable Word & Excel tables') },
    ocr: { title: 'Tax papers_ocr.pdf', subtitle: getUiText(language, 'Scanned text lines recognized & selectable') },
    removeBackground: { title: 'Portrait_nobg.png', subtitle: getUiText(language, 'Background removed locally to transparent PNG') },
    protect: { title: 'Tax papers_protected.pdf', subtitle: getUiText(language, 'AES-256 lock applied locally via qpdf') },
    split: { title: 'Tax papers_split_pages.zip', subtitle: getUiText(language, 'Document separated into individual page files') },
    imagesToPdf: { title: 'Receipts_images.pdf', subtitle: getUiText(language, '3 photos stacked into a clean A4 PDF') },
  };
  const copy = titles[toolId] || { title: 'Output.pdf', subtitle: getUiText(language, 'Processed locally') };

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const halfW = Math.min(156, vw / 2 - 12);
  const halfH = Math.min(148, vh / 2 - 12);
  const clampedX = Math.min(Math.max(center.x, halfW + 12), Math.max(halfW + 12, vw - halfW - 12));
  const clampedY = Math.min(Math.max(center.y, halfH + 12), Math.max(halfH + 12, vh - halfH - 12));

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9995] bg-black/15"
      onClick={onReset}
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <div
        style={{ left: clampedX, top: clampedY }}
        onClick={(e) => e.stopPropagation()}
        className="win-card win-glass fixed -translate-x-1/2 -translate-y-1/2 w-[min(92vw,312px)] max-h-[calc(100dvh-24px)] overflow-y-auto flex flex-col items-center justify-center text-center py-5 px-4 shadow-2xl animate-[fadeOnlyIn_180ms_ease-out]"
        aria-live="polite"
      >
        {/* Per-tool visual scene */}
        <div className="h-32 flex items-center justify-center">
          {toolId === 'merge' && (
            <div className="relative flex items-center justify-center w-52 h-28">
              <div className="absolute -translate-x-10 -rotate-6 w-16 h-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm opacity-75 animate-[pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none" />
              <div className="absolute translate-x-10 rotate-6 w-16 h-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm opacity-75 animate-[pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none" />
              <div className="relative z-10 w-24 h-28 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-lg flex flex-col items-center justify-center p-2">
                <FileText className="w-7 h-7 text-[var(--color-primary)]" />
                <span className="mt-1.5 text-[11px] font-semibold">Merged.pdf</span>
              </div>
            </div>
          )}

          {toolId === 'compress' && (
            <div className="flex flex-col items-center gap-2">
              <div className="w-24 h-24 rounded-2xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center transition-transform duration-700 scale-95">
                <span className="text-lg font-bold tabular-nums text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                  {sizeMb.toFixed(1)} MB
                </span>
                <span className="text-[10px] text-[var(--color-text-muted)] line-through tabular-nums">
                  8.4 MB
                </span>
              </div>
            </div>
          )}

          {toolId === 'pdfToWord' && (
            <div className="flex items-center gap-4">
              <div className="w-16 h-20 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col items-center justify-center opacity-70">
                <FileText className="w-6 h-6 text-[var(--color-text-muted)]" />
                <span className="text-[10px] mt-1">.pdf</span>
              </div>
              <ArrowDownUp className="w-4 h-4 text-[var(--color-primary)] rotate-90" />
              <div className="w-20 h-24 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center">
                <FileSpreadsheet className="w-7 h-7 text-[var(--color-primary)]" />
                <span className="text-[11px] font-semibold mt-1">.docx / .xlsx</span>
              </div>
            </div>
          )}

          {toolId === 'ocr' && (
            <div className="w-52 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] p-3.5 shadow-md space-y-2 text-start">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <ScanText className="w-4 h-4" />
                <span>{getUiText(language, 'Text Recognized')}</span>
              </div>
              <div className="h-2.5 w-full rounded bg-[var(--color-accent)]/45" />
              <div className="h-2.5 w-4/5 rounded bg-[var(--color-primary)]/35" />
              <div className="h-2.5 w-3/4 rounded bg-[var(--color-accent)]/45" />
            </div>
          )}

          {toolId === 'removeBackground' && (
            <div className="checkerboard-bg w-28 h-28 rounded-2xl border-2 border-[var(--color-primary)] shadow-md flex items-center justify-center">
              <div className="w-14 h-16 rounded-t-full bg-[var(--color-primary)] shadow-inner flex items-center justify-center text-white text-xs font-semibold">
                {getUiText(language, 'Subject')}
              </div>
            </div>
          )}

          {toolId === 'protect' && (
            <div className="w-24 h-28 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center">
              <div className="h-11 w-11 rounded-full bg-[var(--color-primary)]/15 flex items-center justify-center text-[var(--color-primary)]">
                <Lock className="w-6 h-6" />
              </div>
              <span className="mt-2 text-[11px] font-semibold">AES-256</span>
            </div>
          )}

          {toolId === 'split' && (
            <div className="flex items-center gap-2.5">
              {[1, 2, 3].map((p) => (
                <div
                  key={p}
                  className="w-14 h-20 rounded-lg border border-[var(--color-primary)] bg-[var(--color-surface)] shadow-sm flex flex-col items-center justify-center"
                >
                  <Scissors className="w-4 h-4 text-[var(--color-primary)]" />
                  <span className="text-[10px] font-medium mt-1 tabular-nums">P.{p}</span>
                </div>
              ))}
            </div>
          )}

          {toolId === 'imagesToPdf' && (
            <div className="relative flex items-center justify-center w-44 h-28">
              <div className="absolute -translate-x-8 rotate-[-8deg] w-14 h-16 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-[var(--color-accent)]" />
              </div>
              <div className="relative z-10 w-20 h-24 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center">
                <FileText className="w-6 h-6 text-[var(--color-primary)]" />
                <span className="text-[10px] font-semibold mt-1">PDF</span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text)]">
          <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)]" />
          <span>{copy.title}</span>
        </div>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">{copy.subtitle}</p>
        <button
          type="button"
          onClick={onReset}
          className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{uiCopy.ringDemoReset}</span>
        </button>
      </div>
    </div>,
    document.body,
  );
}

export function RingDemo() {
  const [state, dispatch] = useReducer(ringDemoReducer, INITIAL_RING_DEMO_STATE);
  const language = useAppStore((s) => s.language);
  const uiCopy = getComponentCopy(language);
  const t = getTranslations(language);
  const demoTools = useMemo(() => getCanonicalRingTools(), []);
  const demoToolIds = useMemo(() => demoTools.map((t) => t.id), [demoTools]);
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    ringCenter: { x: number; y: number };
    scale: number;
  } | null>(null);

  const realInputRef = useRef<HTMLInputElement | null>(null);
  const openRing = useAppStore((s) => s.openRing);

  const getCardViewportCenter = useCallback(() => {
    const rect = cardRef.current?.getBoundingClientRect();
    const rawX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const rawY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const clamped = clampRingToViewport(rawX, rawY, window.innerWidth, window.innerHeight);
    return { x: clamped.x, y: clamped.y };
  }, []);

  const isDragSessionActive =
    state.phase === 'picked-up' ||
    state.phase === 'ring-open' ||
    state.phase === 'hover-segment';

  // Pointer drag tracking + polar hit-testing relative to anchored ringCenter
  useEffect(() => {
    if (!isDragSessionActive) {
      return;
    }

    const onPointerMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;

      const dist = Math.hypot(e.clientX - origin.startX, e.clientY - origin.startY);
      if (!origin.moved) {
        if (dist <= 6) return;
        origin.moved = true;
        const clamped = clampRingToViewport(
          e.clientX,
          e.clientY,
          window.innerWidth,
          window.innerHeight,
        );
        origin.ringCenter = { x: clamped.x, y: clamped.y };
        origin.scale = clamped.scale;
        const initialHovered = hitTestRingSegment(
          { x: e.clientX, y: e.clientY },
          origin.ringCenter,
          demoToolIds,
          { scale: origin.scale },
        );
        dispatch({
          type: 'START_DRAG',
          x: e.clientX,
          y: e.clientY,
          ringCenter: origin.ringCenter,
          hoveredToolId: initialHovered,
        });
        return;
      }

      const hovered = hitTestRingSegment(
        { x: e.clientX, y: e.clientY },
        origin.ringCenter,
        demoToolIds,
        { scale: origin.scale },
      );
      dispatch({
        type: 'MOVE_POINTER',
        x: e.clientX,
        y: e.clientY,
        hoveredToolId: hovered,
      });
    };

    const onPointerUp = () => {
      const origin = dragOriginRef.current;
      dragOriginRef.current = null;
      if (!origin) return;
      if (!origin.moved) {
        // Touch / click tap fallback: open ring centered on the sample card
        const cardCenter = getCardViewportCenter();
        dispatch({ type: 'TAP_OPEN_RING', x: cardCenter.x, y: cardCenter.y });
        return;
      }
      dispatch({ type: 'DROP_OR_RUN' });
    };

    const onPointerCancel = () => {
      dragOriginRef.current = null;
      dispatch({ type: 'RESET' });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [isDragSessionActive, demoToolIds, getCardViewportCenter]);

  // Close open ring on Escape, scroll, or window resize
  useEffect(() => {
    const isRingOrResultActive = isDragSessionActive || state.phase === 'result-animating';
    if (!isRingOrResultActive) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dragOriginRef.current = null;
        dispatch({ type: 'RESET' });
      }
    };

    const onScrollOrResize = () => {
      if (isDragSessionActive) {
        dragOriginRef.current = null;
        dispatch({ type: 'RESET' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [isDragSessionActive, state.phase]);

  const handleCardPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      ringCenter: { x: e.clientX, y: e.clientY },
      scale: 1,
    };
    dispatch({ type: 'PICK_UP', x: e.clientX, y: e.clientY });
  };

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (state.phase === 'idle') {
        const cardCenter = getCardViewportCenter();
        dispatch({ type: 'KEY_OPEN_RING', x: cardCenter.x, y: cardCenter.y });
      } else if (state.phase === 'ring-open' || state.phase === 'hover-segment') {
        dispatch({ type: 'DROP_OR_RUN' });
      }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      if (state.phase === 'ring-open' || state.phase === 'hover-segment') {
        e.preventDefault();
        dispatch({ type: 'KEY_NAV', delta: 1, totalSegments: demoTools.length });
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      if (state.phase === 'ring-open' || state.phase === 'hover-segment') {
        e.preventDefault();
        dispatch({ type: 'KEY_NAV', delta: -1, totalSegments: demoTools.length });
      }
    } else if (e.key === 'Escape') {
      dragOriginRef.current = null;
      dispatch({ type: 'RESET' });
    }
  };

  const handleRealFileSelect = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    const inputs = await filesToEngineInputs(list);
    openRing(window.innerWidth / 2, window.innerHeight / 2, inputs);
  };

  const isDragging = state.isDragging;
  const showRing = state.phase === 'ring-open' || state.phase === 'hover-segment';

  return (
    <div className="space-y-6">
      {/* Fake Desktop / File Explorer Demo Stage */}
      <div className="win-card relative overflow-hidden min-h-[420px] flex flex-col select-none">
        {/* Fake Explorer Window Bar */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]/70">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-text)]">
            <FolderOpen className="w-4 h-4 text-[var(--color-primary)]" />
            <span>{uiCopy.ringDemoExplorer}</span>
            <span className="text-[var(--color-text-muted)]">/</span>
            <span className="text-[var(--color-text-muted)]">{uiCopy.ringDemoFolder}</span>
          </div>
          <span className="text-[11px] text-[var(--color-text-muted)]">
            {uiCopy.ringDemoHint}
          </span>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 relative">
          {/* Decorative Explorer Sidebar */}
          <div className="hidden md:block md:col-span-3 border-e border-[var(--color-border)] bg-[var(--color-bg)]/60 p-4 space-y-2 text-xs text-[var(--color-text-muted)]">
            <div className="font-semibold text-[var(--color-text)] px-2 py-1.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
              {getUiText(language, 'Documents')}
            </div>
            <div className="px-2 py-1">{getUiText(language, 'Invoices 2026')}</div>
            <div className="px-2 py-1">{getUiText(language, 'Scanned Receipts')}</div>
            <div className="px-2 py-1">{getUiText(language, 'Contracts')}</div>
          </div>

          {/* Interactive Stage */}
          <div className="md:col-span-9 relative flex items-center justify-center p-4 sm:p-8 bg-[var(--color-bg)]/35 min-h-[360px]">
            <div className="relative flex flex-col items-center">
              {!state.hasInteracted && (
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3 py-1 text-xs font-semibold text-[#1B2A2A] shadow-sm animate-bounce motion-reduce:animate-none">
                  <Hand className="w-3.5 h-3.5" />
                  <span>{uiCopy.ringDemoPickUp}</span>
                </div>
              )}

              <button
                ref={cardRef}
                type="button"
                onPointerDown={handleCardPointerDown}
                onKeyDown={handleCardKeyDown}
                aria-label={uiCopy.ringDemoAria.replace('{filename}', 'Tax papers.pdf')}
                className={`relative z-20 w-44 rounded-[14px] border-2 border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-start shadow-md hover:border-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] transition-transform touch-none ${
                  isDragging ? 'cursor-grabbing opacity-20' : 'cursor-grab'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
                    <FileText className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-medium text-[var(--color-text-muted)] tabular-nums">
                    8.4 MB
                  </span>
                </div>
                <p className="mt-3 text-sm font-semibold text-[var(--color-text)]">
                  Tax papers.pdf
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                  {getUiText(language, '3 pages · Sample PDF')}
                </p>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Floating dragged card rendered in portal above everything */}
      {isDragging &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              left: state.pointer.x,
              top: state.pointer.y,
            }}
            className="pointer-events-none fixed z-[9999] -translate-x-1/2 -translate-y-1/2 rotate-3 scale-105 w-40 rounded-[14px] border-2 border-[var(--color-primary)] bg-[var(--color-surface)] p-3 shadow-2xl motion-reduce:rotate-0 motion-reduce:scale-100"
          >
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--color-primary)]" />
              <span className="text-xs font-semibold truncate text-[var(--color-text)]">
                Tax papers.pdf
              </span>
            </div>
          </div>,
          document.body,
        )}

      {/* Reused Real RadialDropRing (portaled with position: fixed & viewport clamping) */}
      <RadialDropRing
        center={state.ringCenter}
        demoMode={{
          open: showRing,
          center: state.ringCenter,
          isDragging,
          tools: demoTools,
          highlightedToolId: state.hoveredToolId,
          centerTitle: 'Tax papers.pdf',
          centerSubtitle: state.hoveredToolId ? 'Release to run' : 'Drop on a tool',
          onHoverTool: (id) => dispatch({ type: 'HOVER_SEGMENT', toolId: id }),
          onSelectTool: (id) => dispatch({ type: 'DROP_OR_RUN', toolId: id }),
          onClose: () => {
            dragOriginRef.current = null;
            dispatch({ type: 'RESET' });
          },
        }}
      />

      {/* Result animation anchored to ringCenter */}
      {state.phase === 'result-animating' && state.activeResultToolId && (
        <DemoResultStage
          toolId={state.activeResultToolId}
          center={state.ringCenter}
          onReset={() => dispatch({ type: 'RESET' })}
        />
      )}

      {/* Real local drop area ("Or try it for real") */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files?.length) {
            handleRealFileSelect(e.dataTransfer.files);
          }
        }}
        className="win-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-dashed"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-primary)]">
            <UploadCloud className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              {getUiText(language, 'Or try it for real')}
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              {getUiText(language, 'Drop an actual PDF or image from your computer here — the real ring opens and runs locally in your browser.')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={realInputRef}
            type="file"
            multiple
            onChange={(e) => {
              if (e.target.files?.length) handleRealFileSelect(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => realInputRef.current?.click()}
            className="max-w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer text-center"
          >
            {getUiText(language, 'Choose a real file')}
          </button>
        </div>
      </div>
    </div>
  );
}
