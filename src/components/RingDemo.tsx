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
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { getCanonicalRingTools } from '../config/ringTools';
import type { ToolId } from '../engine/types';
import { useAppStore } from '../store/useAppStore';
import { filesToEngineInputs } from '../utils/fileUtils';
import { RadialDropRing } from './RadialDropRing';
import { INITIAL_RING_DEMO_STATE, ringDemoReducer } from './ringDemoMachine';

function DemoResultStage({
  toolId,
  onReset,
}: {
  toolId: ToolId;
  onReset: () => void;
}) {
  const [sizeMb, setSizeMb] = useState(8.4);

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
    merge: { title: 'Merged.pdf', subtitle: '3 documents combined locally in 42 ms' },
    compress: { title: 'Tax papers_compressed.pdf', subtitle: '8.4 MB -> 1.2 MB (-86%)' },
    pdfToWord: { title: 'Tax papers.docx', subtitle: 'Converted to editable Word & Excel tables' },
    ocr: { title: 'Tax papers_ocr.pdf', subtitle: 'Scanned text lines recognized & selectable' },
    removeBackground: { title: 'Portrait_nobg.png', subtitle: 'Background removed locally to transparent PNG' },
    protect: { title: 'Tax papers_protected.pdf', subtitle: 'AES-256 lock applied locally via qpdf' },
    split: { title: 'Tax papers_split_pages.zip', subtitle: 'Document separated into individual page files' },
    imagesToPdf: { title: 'Receipts_images.pdf', subtitle: '3 photos stacked into a clean A4 PDF' },
  };
  const copy = titles[toolId] || { title: 'Output.pdf', subtitle: 'Processed locally' };

  return (
    <div
      className="flex flex-col items-center justify-center text-center py-6 px-4 animate-[fadeOnlyIn_220ms_ease-out]"
      aria-live="polite"
    >
      {/* Per-tool 1.5s visual scene */}
      <div className="h-36 flex items-center justify-center">
        {toolId === 'merge' && (
          <div className="relative flex items-center justify-center w-56 h-28">
            <div className="absolute -translate-x-10 -rotate-6 w-16 h-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm opacity-75 animate-[pulse_1.4s_ease-in-out_infinite]" />
            <div className="absolute translate-x-10 rotate-6 w-16 h-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm opacity-75 animate-[pulse_1.4s_ease-in-out_infinite]" />
            <div className="relative z-10 w-24 h-28 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-lg flex flex-col items-center justify-center p-2">
              <FileText className="w-7 h-7 text-[var(--color-primary)]" />
              <span className="mt-1.5 text-[11px] font-semibold">Merged.pdf</span>
            </div>
          </div>
        )}

        {toolId === 'compress' && (
          <div className="flex flex-col items-center gap-2">
            <div className="w-24 h-24 rounded-2xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center transition-transform duration-700 scale-95">
              <span className="text-lg font-bold tabular-nums text-[var(--color-primary)]">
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
          <div className="w-52 rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-surface)] p-3.5 shadow-md space-y-2 text-left">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-primary)]">
              <ScanText className="w-4 h-4" />
              <span>Text Recognized</span>
            </div>
            <div className="h-2.5 w-full rounded bg-[var(--color-accent)]/45" />
            <div className="h-2.5 w-4/5 rounded bg-[var(--color-primary)]/35" />
            <div className="h-2.5 w-3/4 rounded bg-[var(--color-accent)]/45" />
          </div>
        )}

        {toolId === 'removeBackground' && (
          <div className="checkerboard-bg w-28 h-28 rounded-2xl border-2 border-[var(--color-primary)] shadow-md flex items-center justify-center">
            <div className="w-14 h-16 rounded-t-full bg-[var(--color-primary)] shadow-inner flex items-center justify-center text-white text-xs font-semibold">
              Subject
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
        <span>Reset / try another tool</span>
      </button>
    </div>
  );
}

export function RingDemo() {
  const [state, dispatch] = useReducer(ringDemoReducer, INITIAL_RING_DEMO_STATE);
  const demoTools = useMemo(() => getCanonicalRingTools(), []);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const realInputRef = useRef<HTMLInputElement | null>(null);
  const openRing = useAppStore((s) => s.openRing);

  const getLocalCenter = (clientX: number, clientY: number) => {
    const rect = sceneRef.current?.getBoundingClientRect();
    if (!rect) return { x: 240, y: 180 };
    return {
      x: Math.min(Math.max(clientX - rect.left, 130), rect.width - 130),
      y: Math.min(Math.max(clientY - rect.top, 130), rect.height - 130),
    };
  };

  useEffect(() => {
    if (state.phase !== 'picked-up' && state.phase !== 'ring-open' && state.phase !== 'hover-segment') {
      return;
    }
    if (!dragOriginRef.current) return;

    const onPointerMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;
      const dist = Math.hypot(e.clientX - origin.x, e.clientY - origin.y);
      if (dist > 6) origin.moved = true;
      if (!origin.moved) return;

      const local = getLocalCenter(e.clientX, e.clientY);
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      const hitBtn = els.find((el) => el.hasAttribute('data-ring-tool')) as HTMLElement | undefined;
      const hovered = (hitBtn?.getAttribute('data-ring-tool') as ToolId) || null;
      dispatch({
        type: 'MOVE_POINTER',
        x: local.x,
        y: local.y,
        hoveredToolId: hovered,
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      dragOriginRef.current = null;
      if (!origin) return;
      if (!origin.moved) {
        // Touch / click tap fallback: keep ring open around card
        const local = getLocalCenter(e.clientX, e.clientY);
        dispatch({ type: 'TAP_OPEN_RING', x: local.x, y: local.y });
        return;
      }
      dispatch({ type: 'DROP_OR_RUN' });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [state.phase]);

  const handleCardPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const local = getLocalCenter(e.clientX, e.clientY);
    dragOriginRef.current = { x: e.clientX, y: e.clientY, moved: false };
    dispatch({ type: 'PICK_UP', x: local.x, y: local.y });
  };

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const rect = sceneRef.current?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 240;
    const cy = rect ? rect.height / 2 : 180;

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (state.phase === 'idle') {
        dispatch({ type: 'KEY_OPEN_RING', x: cx, y: cy });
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
      dispatch({ type: 'RESET' });
    }
  };

  const handleRealFileSelect = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    const inputs = await filesToEngineInputs(list);
    // Open the real RadialDropRing right over the viewport; selecting a tool navigates to /app
    openRing(window.innerWidth / 2, window.innerHeight / 2, inputs);
  };

  const isDragging = state.phase === 'picked-up' || (dragOriginRef.current?.moved && (state.phase === 'ring-open' || state.phase === 'hover-segment'));
  const showRing = state.phase === 'picked-up' || state.phase === 'ring-open' || state.phase === 'hover-segment';

  return (
    <div className="space-y-6">
      {/* Fake Desktop / File Explorer Demo Stage */}
      <div
        ref={sceneRef}
        className="win-card relative overflow-hidden min-h-[420px] flex flex-col select-none"
      >
        {/* Fake Explorer Window Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]/70">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-text)]">
            <FolderOpen className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Documents</span>
            <span className="text-[var(--color-text-muted)]">/</span>
            <span className="text-[var(--color-text-muted)]">Tax &amp; Receipts</span>
          </div>
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Drag, tap, or press Enter
          </span>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 relative">
          {/* Decorative Explorer Sidebar */}
          <div className="hidden md:block md:col-span-3 border-r border-[var(--color-border)] bg-[var(--color-bg)]/60 p-4 space-y-2 text-xs text-[var(--color-text-muted)]">
            <div className="font-semibold text-[var(--color-text)] px-2 py-1.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
              Documents
            </div>
            <div className="px-2 py-1">Invoices 2026</div>
            <div className="px-2 py-1">Scanned Receipts</div>
            <div className="px-2 py-1">Contracts</div>
          </div>

          {/* Interactive Stage */}
          <div className="md:col-span-9 relative flex items-center justify-center p-8 bg-[var(--color-bg)]/35 min-h-[360px]">
            {state.phase === 'result-animating' && state.activeResultToolId ? (
              <DemoResultStage
                toolId={state.activeResultToolId}
                onReset={() => dispatch({ type: 'RESET' })}
              />
            ) : (
              <div className="relative flex flex-col items-center">
                {!state.hasInteracted && (
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3 py-1 text-xs font-semibold text-[#1B2A2A] shadow-sm animate-bounce motion-reduce:animate-none">
                    <Hand className="w-3.5 h-3.5" />
                    <span>Pick up the page</span>
                  </div>
                )}

                <button
                  ref={cardRef}
                  type="button"
                  onPointerDown={handleCardPointerDown}
                  onKeyDown={handleCardKeyDown}
                  aria-label="Sample document Tax papers.pdf. Drag onto a tool segment, tap, or press Enter to open the DropPDF ring."
                  className={`relative z-20 w-44 rounded-[14px] border-2 border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-left shadow-md hover:border-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] transition-transform touch-none ${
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
                    3 pages · Sample PDF
                  </p>
                </button>
              </div>
            )}

            {/* Floating dragged card following pointer */}
            {isDragging && (
              <div
                style={{
                  left: state.pointer.x,
                  top: state.pointer.y,
                }}
                className="pointer-events-none fixed md:absolute z-40 -translate-x-1/2 -translate-y-1/2 rotate-3 scale-105 w-40 rounded-[14px] border-2 border-[var(--color-primary)] bg-[var(--color-surface)] p-3 shadow-2xl motion-reduce:rotate-0 motion-reduce:scale-100"
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[var(--color-primary)]" />
                  <span className="text-xs font-semibold truncate">Tax papers.pdf</span>
                </div>
              </div>
            )}

            {/* Reused Real RadialDropRing */}
            <RadialDropRing
              demoMode={{
                open: showRing,
                x: state.ringCenter.x,
                y: state.ringCenter.y,
                tools: demoTools,
                highlightedToolId: state.hoveredToolId,
                centerTitle: 'Tax papers.pdf',
                centerSubtitle: state.hoveredToolId ? 'Release to run' : 'Drop on a tool',
                onHoverTool: (id) => dispatch({ type: 'HOVER_SEGMENT', toolId: id }),
                onSelectTool: (id) => dispatch({ type: 'DROP_OR_RUN', toolId: id }),
                onClose: () => dispatch({ type: 'RESET' }),
              }}
            />
          </div>
        </div>
      </div>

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
              Or try it for real
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              Drop an actual PDF or image from your computer here — the real ring opens and runs locally in your browser.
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
            className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer whitespace-nowrap"
          >
            Choose a real file
          </button>
        </div>
      </div>
    </div>
  );
}
