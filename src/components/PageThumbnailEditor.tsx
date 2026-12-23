import { ArrowLeft, ArrowRight, Check, RotateCw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { loadPdfJsDocument } from '../engine/browser/pdfjsHelper';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';

export interface PageThumbnailEditorProps {
  pdfBytes: Uint8Array;
  mode: 'reorder' | 'delete' | 'rotate' | 'select';
  pageOrder: number[];
  onPageOrderChange?: (nextOrder: number[]) => void;
  selectedPages: number[];
  onSelectedPagesChange?: (pages: number[]) => void;
  perPageRotations?: Record<number, 0 | 90 | 180 | 270>;
  onRotatePage?: (pageNum: number) => void;
}

interface LazyThumbProps {
  pageNum: number;
  rotation: number;
  renderPage: (pageNum: number) => Promise<string | null>;
}

function LazyPdfThumb({ pageNum, rotation, renderPage }: LazyThumbProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '180px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || src) return;
    let active = true;
    renderPage(pageNum).then((url) => {
      if (active && url) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [visible, pageNum, renderPage, src]);

  return (
    <div
      ref={ref}
      className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-center"
    >
      {src ? (
        <img
          src={src}
          alt={`Page ${pageNum}`}
          style={{ transform: `rotate(${rotation}deg)` }}
          className="max-h-full max-w-full object-contain transition-transform duration-150"
        />
      ) : (
        <div className="w-full h-full animate-pulse bg-[var(--color-surface-muted)] flex items-center justify-center">
          <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            P.{pageNum}
          </span>
        </div>
      )}
    </div>
  );
}

export function PageThumbnailEditor({
  pdfBytes,
  mode,
  pageOrder,
  onPageOrderChange,
  selectedPages,
  onSelectedPagesChange,
  perPageRotations,
  onRotatePage,
}: PageThumbnailEditorProps) {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const [totalPages, setTotalPages] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const cacheRef = useRef<Map<number, string>>(new Map());
  const docRef = useRef<Awaited<ReturnType<typeof loadPdfJsDocument>> | null>(null);

  useEffect(() => {
    let cancelled = false;
    cacheRef.current.clear();
    setLoadError(null);

    loadPdfJsDocument(pdfBytes)
      .then((doc) => {
        if (cancelled) {
          doc.cleanup();
          return;
        }
        docRef.current = doc;
        setTotalPages(doc.numPages);
        if (mode === 'reorder' && pageOrder.length === 0) {
          onPageOrderChange?.(Array.from({ length: doc.numPages }, (_, i) => i + 1));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to preview PDF pages.');
        }
      });

    return () => {
      cancelled = true;
      docRef.current?.cleanup();
      docRef.current = null;
    };
  }, [pdfBytes]);

  const renderPage = useRef(async (pageNum: number): Promise<string | null> => {
    const cached = cacheRef.current.get(pageNum);
    if (cached) return cached;
    const doc = docRef.current;
    if (!doc) return null;
    try {
      const page = await doc.getPage(pageNum);
      const base = page.getViewport({ scale: 1 });
      const scale = 190 / Math.max(1, base.width);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
      page.cleanup();
      const url = canvas.toDataURL('image/jpeg', 0.78);
      cacheRef.current.set(pageNum, url);
      return url;
    } catch {
      return null;
    }
  }).current;

  const displayOrder =
    mode === 'reorder' && pageOrder.length > 0
      ? pageOrder
      : Array.from({ length: totalPages }, (_, i) => i + 1);

  const selectedSet = new Set(selectedPages);

  const toggleSelect = (pageNum: number) => {
    if (!onSelectedPagesChange) return;
    if (selectedSet.has(pageNum)) {
      onSelectedPagesChange(selectedPages.filter((p) => p !== pageNum));
    } else {
      onSelectedPagesChange([...selectedPages, pageNum].sort((a, b) => a - b));
    }
  };

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (!onPageOrderChange || toIdx < 0 || toIdx >= displayOrder.length) return;
    const next = displayOrder.slice();
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onPageOrderChange(next);
  };

  if (loadError) {
    return (
      <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm text-red-600 dark:text-red-400">
        {loadError}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
        <span className="tabular-nums">
          {totalPages} {ui('page(s) loaded')}
          {mode === 'delete' && selectedPages.length > 0 ? ` · ${selectedPages.length} marked for deletion` : ''}
          {mode === 'select' && selectedPages.length > 0 ? ` · ${selectedPages.length} selected` : ''}
        </span>
        {(mode === 'delete' || mode === 'select') && totalPages > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSelectedPagesChange?.(
                  Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p % 2 === 1),
                )
              }
              className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 hover:border-[var(--color-primary)] cursor-pointer"
            >
              {ui('Odd')}
            </button>
            <button
              type="button"
              onClick={() =>
                onSelectedPagesChange?.(
                  Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p % 2 === 0),
                )
              }
              className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 hover:border-[var(--color-primary)] cursor-pointer"
            >
              {ui('Even')}
            </button>
            <button
              type="button"
              onClick={() => onSelectedPagesChange?.([])}
              className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 hover:border-[var(--color-primary)] cursor-pointer"
            >
              {ui('Clear')}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[62vh] overflow-y-auto pe-1">
        {displayOrder.map((pageNum, idx) => {
          const isSelected = selectedSet.has(pageNum);
          const rot = perPageRotations?.[pageNum] || 0;

          return (
            <div
              key={`${pageNum}-${idx}`}
              draggable={mode === 'reorder'}
              onDragStart={() => setDraggedIdx(idx)}
              onDragOver={(e) => {
                if (mode === 'reorder') e.preventDefault();
              }}
              onDrop={() => {
                if (mode === 'reorder' && draggedIdx !== null && draggedIdx !== idx) {
                  moveItem(draggedIdx, idx);
                }
                setDraggedIdx(null);
              }}
              onClick={() => {
                if (mode === 'delete' || mode === 'select') toggleSelect(pageNum);
                else if (mode === 'rotate') onRotatePage?.(pageNum);
              }}
              className={`group relative rounded-[12px] border p-2 transition select-none ${
                mode !== 'reorder' ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
              } ${
                isSelected && mode === 'delete'
                  ? 'border-red-500 bg-red-500/8'
                  : isSelected
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/60'
              }`}
            >
              <LazyPdfThumb pageNum={pageNum} rotation={rot} renderPage={renderPage} />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] font-medium text-[var(--color-text)] tabular-nums">
                <span>{ui('Page')} {pageNum}</span>
                {mode === 'reorder' && (
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveItem(idx, idx - 1);
                      }}
                      className="rounded p-1 hover:bg-[var(--color-surface-muted)] disabled:opacity-30 cursor-pointer"
                      aria-label={ui('Move page {num} left').replace('{num}', String(pageNum))}
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === displayOrder.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveItem(idx, idx + 1);
                      }}
                      className="rounded p-1 hover:bg-[var(--color-surface-muted)] disabled:opacity-30 cursor-pointer"
                      aria-label={ui('Move page {num} right').replace('{num}', String(pageNum))}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
                {mode === 'rotate' && (
                  <span className="inline-flex items-center gap-1 text-[var(--color-primary)]">
                    <RotateCw className="w-3 h-3" />
                    <span>{rot}°</span>
                  </span>
                )}
                {mode === 'delete' && isSelected && (
                  <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                    <Trash2 className="w-3 h-3" />
                    <span>{ui('Remove')}</span>
                  </span>
                )}
                {mode === 'select' && isSelected && (
                  <span className="inline-flex items-center gap-1 text-[var(--color-primary)]">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
