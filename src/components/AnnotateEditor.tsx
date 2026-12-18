import { ChevronLeft, ChevronRight, Highlighter, PenTool, Trash2, Type, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getPdfPageCount, renderPdfPageDataUrl } from '../engine/browser/pdfjsHelper';
import type { AnnotationPlacement } from '../engine/types';

interface AnnotateEditorProps {
  pdfBytes: Uint8Array;
  placements: AnnotationPlacement[];
  onChange: (placements: AnnotationPlacement[]) => void;
}

export function AnnotateEditor({ pdfBytes, placements, onChange }: AnnotateEditorProps) {
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagePreviewUrl, setPagePreviewUrl] = useState<string | null>(null);
  const [activeKind, setActiveKind] = useState<'signature' | 'text' | 'highlight'>('signature');
  const [penColor, setPenColor] = useState('#1B2A2A');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [stampText, setStampText] = useState('APPROVED');
  const [highlightColor, setHighlightColor] = useState('#FFB020');

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getPdfPageCount(pdfBytes)
      .then((count) => {
        setTotalPages(count);
        setCurrentPage(1);
      })
      .catch(() => setTotalPages(1));
  }, [pdfBytes]);

  useEffect(() => {
    let active = true;
    renderPdfPageDataUrl(pdfBytes, currentPage, 620)
      .then((res) => {
        if (active) setPagePreviewUrl(res.dataUrl);
      })
      .catch(() => {
        if (active) setPagePreviewUrl(null);
      });
    return () => {
      active = false;
    };
  }, [pdfBytes, currentPage]);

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
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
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
      setSignatureDataUrl(sigCanvasRef.current.toDataURL('image/png'));
    }
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureDataUrl(null);
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSignatureDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = pageContainerRef.current?.getBoundingClientRect();
    if (!box) return;
    const clickX = (e.clientX - box.left) / box.width;
    const clickY = (e.clientY - box.top) / box.height;

    if (activeKind === 'signature') {
      if (!signatureDataUrl) return;
      const wNorm = 0.24;
      const hNorm = 0.09;
      onChange([
        ...placements,
        {
          id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          pageNumber: currentPage,
          kind: 'signature',
          xNorm: Math.min(1 - wNorm, Math.max(0, clickX - wNorm / 2)),
          yNorm: Math.min(1 - hNorm, Math.max(0, clickY - hNorm / 2)),
          wNorm,
          hNorm,
          imageDataUrl: signatureDataUrl,
        },
      ]);
    } else if (activeKind === 'text') {
      if (!stampText.trim()) return;
      const wNorm = 0.26;
      const hNorm = 0.05;
      onChange([
        ...placements,
        {
          id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          pageNumber: currentPage,
          kind: 'text',
          xNorm: Math.min(1 - wNorm, Math.max(0, clickX - wNorm / 2)),
          yNorm: Math.min(1 - hNorm, Math.max(0, clickY - hNorm / 2)),
          wNorm,
          hNorm,
          text: stampText.trim(),
          colorHex: penColor,
          fontSize: 16,
        },
      ]);
    } else {
      const wNorm = 0.28;
      const hNorm = 0.035;
      onChange([
        ...placements,
        {
          id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          pageNumber: currentPage,
          kind: 'highlight',
          xNorm: Math.min(1 - wNorm, Math.max(0, clickX - wNorm / 2)),
          yNorm: Math.min(1 - hNorm, Math.max(0, clickY - hNorm / 2)),
          wNorm,
          hNorm,
          colorHex: highlightColor,
          opacity: 0.35,
        },
      ]);
    }
  };

  const pagePlacements = placements.filter((p) => p.pageNumber === currentPage);

  return (
    <div className="space-y-4">
      {/* Annotation Palette */}
      <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-[10px] bg-[var(--color-surface-muted)]">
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
              <span>Signature</span>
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
              <span>Text Stamp</span>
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
              <span>Highlight</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {['#1B2A2A', '#0B6E62', '#1D4ED8', '#B91C1C'].map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setPenColor(color)}
                style={{ backgroundColor: color }}
                className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                  penColor === color ? 'border-[var(--color-accent)] scale-110' : 'border-white'
                }`}
                aria-label={`Color ${color}`}
              />
            ))}
          </div>
        </div>

        {activeKind === 'signature' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)]">
              <span>Draw your signature below, then click anywhere on the page to place it:</span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer">
                  <Upload className="w-3 h-3" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={handleSignatureUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={clearSignature}
                  className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs hover:border-red-500 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={520}
              height={130}
              onPointerDown={startStroke}
              onPointerMove={moveStroke}
              onPointerUp={endStroke}
              onPointerLeave={endStroke}
              className="w-full h-28 rounded-lg border border-dashed border-[var(--color-border)] bg-white touch-none cursor-crosshair"
            />
          </div>
        )}

        {activeKind === 'text' && (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={stampText}
              onChange={(e) => setStampText(e.target.value)}
              placeholder="Stamp text (e.g. APPROVED)"
              className="flex-1 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs text-[var(--color-text)]"
            />
            <span className="text-xs text-[var(--color-text-muted)]">Click page to stamp</span>
          </div>
        )}

        {activeKind === 'highlight' && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--color-text-muted)]">Highlight tint:</span>
              {['#FFB020', '#0F9D8A', '#FDE047', '#F472B6'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setHighlightColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-md border-2 cursor-pointer ${
                    highlightColor === c ? 'border-[var(--color-text)]' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-[var(--color-text-muted)]">Click page to highlight</span>
          </div>
        )}
      </div>

      {/* Page Navigation + Interactive Placement Canvas */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-[var(--color-border)] p-1.5 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="tabular-nums font-medium">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-[var(--color-border)] p-1.5 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <span className="text-[var(--color-text-muted)] tabular-nums">
          {placements.length} placement(s) total
        </span>
      </div>

      <div className="flex justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 overflow-auto">
        <div
          ref={pageContainerRef}
          onClick={handlePageClick}
          className="relative inline-block shadow-md bg-white cursor-crosshair select-none"
        >
          {pagePreviewUrl ? (
            <img
              src={pagePreviewUrl}
              alt={`Page ${currentPage}`}
              className="max-w-full max-h-[520px] block pointer-events-none"
            />
          ) : (
            <div className="w-[380px] h-[500px] flex items-center justify-center text-xs text-[var(--color-text-muted)]">
              Loading page preview...
            </div>
          )}

          {pagePlacements.map((item) => (
            <div
              key={item.id}
              onClick={(e) => e.stopPropagation()}
              style={{
                left: `${item.xNorm * 100}%`,
                top: `${item.yNorm * 100}%`,
                width: `${item.wNorm * 100}%`,
                height: `${item.hNorm * 100}%`,
                backgroundColor: item.kind === 'highlight' ? item.colorHex : 'transparent',
                opacity: item.kind === 'highlight' ? item.opacity ?? 0.35 : 1,
              }}
              className="group absolute border border-dashed border-[var(--color-primary)] flex items-center justify-center"
            >
              {item.kind === 'signature' && item.imageDataUrl && (
                <img
                  src={item.imageDataUrl}
                  alt="Signature"
                  className="w-full h-full object-contain pointer-events-none"
                />
              )}
              {item.kind === 'text' && (
                <span
                  style={{ color: item.colorHex || '#1B2A2A' }}
                  className="text-xs font-bold truncate px-1"
                >
                  {item.text}
                </span>
              )}
              <button
                type="button"
                onClick={() => onChange(placements.filter((p) => p.id !== item.id))}
                className="hidden group-hover:flex absolute -top-2.5 -right-2.5 h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white shadow cursor-pointer"
                title="Remove annotation"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
