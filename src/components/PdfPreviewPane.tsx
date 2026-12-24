import { AlertCircle, ChevronLeft, ChevronRight, Download, ExternalLink, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import { destroyPdfJsDocument, loadPdfJsDocument } from '../engine/browser/pdfjsHelper';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';

export function isPdfOutput(file: { name?: string; mimeType?: string; bytes?: Uint8Array }): boolean {
  const mime = (file.mimeType || '').toLowerCase();
  if (mime === 'application/pdf') return true;
  if ((file.name || '').toLowerCase().endsWith('.pdf')) return true;
  const b = file.bytes;
  if (b && b.byteLength >= 5) {
    return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d; // %PDF-
  }
  return false;
}

export function classifyPreviewFailure(err: unknown, ui: (s: string) => string): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  if (lower.includes('password') || lower.includes('encrypted')) {
    return ui('This PDF is password-protected, so it cannot be previewed directly. Download it or use Remove Password first.');
  }
  if (lower.includes('invalid pdf') || lower.includes('corrupt') || lower.includes('missing pdf') || lower.includes('no pdf header')) {
    return ui('This PDF appears damaged or invalid and cannot be previewed inline.');
  }
  if (lower.includes('memory') || lower.includes('allocation')) {
    return ui('Not enough memory to render a preview of this PDF. You can still download or open it.');
  }
  return msg
    ? `${ui('Unable to render inline PDF preview:')} ${msg}`
    : ui('Unable to render inline PDF preview. You can still download or open the file.');
}

export function PdfPreviewPane({
  bytes,
  fileName,
  objectUrl,
  onDownload,
  heightClass = 'h-full',
}: {
  bytes: Uint8Array;
  fileName: string;
  objectUrl?: string | null;
  onDownload?: () => void;
  heightClass?: string;
}) {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const docRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [renderingPage, setRenderingPage] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorReason(null);
    setPageCount(0);
    setPageNumber(1);

    if (!bytes || bytes.byteLength === 0) {
      setLoading(false);
      setErrorReason(ui('This file is empty (0 bytes) and cannot be previewed.'));
      return;
    }

    const loadTimer = window.setTimeout(() => {
      if (!cancelled && docRef.current === null) {
        setErrorReason(ui('Preview is taking too long to load. You can download or open the file directly.'));
        setLoading(false);
      }
    }, 15000);

    loadPdfJsDocument(bytes)
      .then((doc) => {
        if (cancelled) {
          void destroyPdfJsDocument(doc);
          return;
        }
        window.clearTimeout(loadTimer);
        docRef.current = doc;
        setPageCount(doc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        window.clearTimeout(loadTimer);
        if (cancelled) return;
        setLoading(false);
        setErrorReason(classifyPreviewFailure(err, ui));
      });

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimer);
      const prev = docRef.current;
      docRef.current = null;
      if (prev) void destroyPdfJsDocument(prev);
    };
  }, [bytes]);

  useEffect(() => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || pageCount === 0 || errorReason) return;

    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    setRenderingPage(true);

    doc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const containerW = canvas.parentElement?.clientWidth || 720;
        const targetW = Math.max(260, Math.min(920, containerW - 24));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (targetW / Math.max(1, baseViewport.width)) * dpr;
        const viewport = page.getViewport({ scale });

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        canvas.style.width = `${Math.round(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.round(viewport.height / dpr)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not initialize preview canvas.');
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvas, canvasContext: ctx, viewport }) as {
          cancel: () => void;
          promise: Promise<void>;
        };
        return renderTask.promise.finally(() => page.cleanup());
      })
      .then(() => {
        if (!cancelled) setRenderingPage(false);
      })
      .catch((err) => {
        if (cancelled) return;
        const name = (err as { name?: string })?.name;
        if (name === 'RenderingCancelledException') return;
        setRenderingPage(false);
        setErrorReason(classifyPreviewFailure(err, ui));
      });

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore cancellation error
      }
    };
  }, [pageNumber, pageCount, errorReason]);

  if (errorReason) {
    return (
      <div className={`w-full ${heightClass} flex flex-col items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center gap-3`}>
        <AlertCircle className="w-8 h-8 text-amber-600 dark:text-amber-400 shrink-0" />
        <p className="text-sm font-semibold text-[var(--color-text)] truncate max-w-full">{fileName}</p>
        <p className="text-xs text-[var(--color-text-muted)] max-w-md leading-relaxed">{errorReason}</p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {objectUrl && (
            <a
              href={objectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{ui('Open in new tab')}</span>
            </a>
          )}
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-2 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{ui('Download')}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full ${heightClass} flex flex-col min-h-[240px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] text-xs">
        <div className="flex items-center gap-1.5 tabular-nums">
          <button
            type="button"
            disabled={loading || pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            className="rounded-md border border-[var(--color-border)] p-1 text-[var(--color-text)] disabled:opacity-40 cursor-pointer"
            aria-label={ui('Previous page')}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 text-[var(--color-text)] font-medium">
            {pageCount > 0 ? `${pageNumber} / ${pageCount}` : '—'}
          </span>
          <button
            type="button"
            disabled={loading || pageNumber >= pageCount}
            onClick={() => setPageNumber((p) => Math.min(pageCount, p + 1))}
            className="rounded-md border border-[var(--color-border)] p-1 text-[var(--color-text)] disabled:opacity-40 cursor-pointer"
            aria-label={ui('Next page')}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {(loading || renderingPage) && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-primary)] ms-1" />
          )}
        </div>
        {objectUrl && (
          <a
            href={objectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            <span>{ui('Open in new tab')}</span>
          </a>
        )}
      </div>

      <div className="flex-1 overflow-auto p-3 flex items-start justify-center">
        {loading ? (
          <div className="self-center flex flex-col items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
            <span>{ui('Rendering PDF preview...')}</span>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label={fileName}
            className="max-w-full h-auto rounded shadow-sm bg-white"
          />
        )}
      </div>
    </div>
  );
}
