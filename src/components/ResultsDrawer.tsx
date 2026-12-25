import { AlertCircle, Download, ExternalLink, Eye, FileText, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isStoreMsixBuild } from '../config/storeBuild';
import { isTauriRuntime } from '../engine/native';
import type { OutputFile } from '../engine/types';
import { getComponentCopy } from '../i18n/componentCopy';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { getPlatform } from '../platform';
import { useAppStore } from '../store/useAppStore';
import { formatBytes } from '../utils/fileUtils';
import { isPdfOutput, PdfPreviewPane } from './PdfPreviewPane';
import { Portal } from './Portal';
import { ToolIcon } from './ToolIcon';

export function ResultPreviewModal({
  file,
  textPreview,
  onClose,
}: {
  file: OutputFile | null;
  textPreview?: string;
  onClose: () => void;
}) {
  const language = useAppStore((s) => s.language);
  const copy = getComponentCopy(language);
  const ui = (text: string) => getUiText(language, text);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [decodedText, setDecodedText] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
    if (!file) {
      setObjectUrl(null);
      setDecodedText(null);
      return;
    }
    if (file.mimeType.startsWith('text/')) {
      setDecodedText(new TextDecoder().decode(file.bytes));
      setObjectUrl(null);
      return;
    }
    const mime = isPdfOutput(file) ? 'application/pdf' : file.mimeType || 'application/octet-stream';
    const blob = new Blob([new Uint8Array(file.bytes)], { type: mime });
    const url = URL.createObjectURL(blob);
    setObjectUrl(url);
    setDecodedText(textPreview || null);
    return () => {
      // Delay revoke slightly so any in-flight tab/viewer navigation finishes reading the blob.
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
    };
  }, [file, textPreview]);

  if (!file) return null;

  const isPdf = isPdfOutput(file);
  const isImage = !isPdf && file.mimeType.startsWith('image/');
  const isEmpty = file.bytes.byteLength === 0;
  const displayMime = file.mimeType || (isPdf ? 'application/pdf' : 'application/octet-stream');

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[9995] flex items-center justify-center bg-black/55 p-3 sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label={copy.previewFile.replace('{filename}', file.name)}
      >
        <div
          className="win-card flex flex-col w-full max-w-4xl h-[min(84dvh,calc(100dvh-24px))] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-5 py-3 border-b border-[var(--color-border)]">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-[var(--color-text)] truncate">{file.name}</h3>
              <p className="text-xs text-[var(--color-text-muted)] tabular-nums truncate">
                {formatBytes(file.bytes.byteLength)} · {displayMime}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {objectUrl && (
                <a
                  href={objectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{ui('Open in new tab')}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => getPlatform().saveFile(file)}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{getTranslations(language).download}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-pointer shrink-0"
                aria-label={getTranslations(language).common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-[var(--color-bg)] p-4 flex items-center justify-center">
            {isEmpty ? (
              <div className="text-center max-w-sm p-6 space-y-2">
                <AlertCircle className="w-10 h-10 mx-auto text-amber-600 dark:text-amber-400" />
                <p className="text-sm font-medium text-[var(--color-text)]">{file.name}</p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {ui('This file is empty (0 bytes) and cannot be previewed.')}
                </p>
              </div>
            ) : isPdf ? (
              <PdfPreviewPane
                bytes={file.bytes}
                fileName={file.name}
                objectUrl={objectUrl}
                onDownload={() => getPlatform().saveFile(file)}
                heightClass="h-full"
              />
            ) : isImage && objectUrl && !imageError ? (
              <div className="checkerboard-bg rounded-xl p-4 max-h-full overflow-auto">
                <img
                  src={objectUrl}
                  alt={file.name}
                  onError={() => setImageError(true)}
                  className="max-w-full max-h-[68vh] object-contain rounded"
                />
              </div>
            ) : isImage && imageError ? (
              <div className="text-center max-w-sm p-6 space-y-2">
                <AlertCircle className="w-10 h-10 mx-auto text-amber-600 dark:text-amber-400" />
                <p className="text-sm font-medium text-[var(--color-text)]">{file.name}</p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {ui('This browser cannot preview this image format inline. You can download or open it directly.')}
                </p>
              </div>
            ) : decodedText !== null ? (
              <pre className="w-full h-full overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs leading-relaxed text-[var(--color-text)] whitespace-pre-wrap">
                {decodedText}
              </pre>
            ) : (
              <div className="text-center max-w-sm p-6">
                <FileText className="w-10 h-10 mx-auto text-[var(--color-primary)]" />
                <p className="mt-3 text-sm font-medium text-[var(--color-text)]">{file.name}</p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  {copy.binaryArchive.replace('{size}', formatBytes(file.bytes.byteLength))}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}

export function ResultsDrawer() {
  const open = useAppStore((s) => s.resultsOpen);
  const setOpen = useAppStore((s) => s.setResultsOpen);
  const results = useAppStore((s) => s.results);
  const clearResults = useAppStore((s) => s.clearResults);
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language);

  const [previewTarget, setPreviewTarget] = useState<{
    file: OutputFile;
    textPreview?: string;
  } | null>(null);

  if (!open) {
    return (
      <ResultPreviewModal
        file={previewTarget?.file || null}
        textPreview={previewTarget?.textPreview}
        onClose={() => setPreviewTarget(null)}
      />
    );
  }

  return (
    <>
      <Portal>
        <div
          className="fixed inset-0 z-[9990] bg-black/35 flex justify-end"
          onClick={() => setOpen(false)}
        >
          <aside
            className="w-full max-w-md h-full bg-[var(--color-surface)] border-s border-[var(--color-border)] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
            aria-label={t.recentResults}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--color-border)]">
              <h2 className="text-base font-semibold text-[var(--color-text)] min-w-0 truncate">
                {t.recentResults} ({results.length})
              </h2>
            <div className="flex items-center gap-2">
              {results.length > 0 && (
                <button
                  type="button"
                  onClick={clearResults}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-[var(--color-text-muted)] hover:text-red-600 hover:bg-[var(--color-surface-muted)] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.clearAll}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {results.length === 0 ? (
              <div className="text-center py-16 px-6">
                <p className="text-sm text-[var(--color-text-muted)]">{t.emptyResults}</p>
              </div>
            ) : (
              results.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-[var(--color-primary)]">
                        <ToolIcon toolId={item.toolId} className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-text)] truncate">
                        {item.toolName}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums shrink-0">
                      {new Date(item.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--color-text-muted)] break-words">{item.result.summary}</p>
                  {isTauriRuntime() && item.result.conversionEngine && (
                    <div className="mt-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] space-y-0.5">
                      <p className="font-semibold text-[var(--color-text)]">
                        {item.result.conversionEngine === 'microsoft-office'
                          ? getUiText(language, 'Engine: Microsoft Office')
                          : item.result.conversionEngine === 'libreoffice'
                            ? getUiText(language, 'Engine: LibreOffice')
                            : getUiText(language, 'Engine: Basic built-in engine')}
                      </p>
                      {item.result.usedBasicFallback && (
                        <p className="text-[var(--color-text-muted)]">
                          {getUiText(
                            language,
                            isStoreMsixBuild()
                              ? 'Converted with the built-in engine. Complex layouts may look different from the original.'
                              : 'Converted with the basic engine. Install Microsoft Office or LibreOffice for better layout results.',
                          )}
                        </p>
                      )}
                    </div>
                  )}
                  {!isTauriRuntime() &&
                    (item.toolId === 'powerpointToPdf' ||
                      item.toolId === 'excelToPdf' ||
                      item.toolId === 'officeToPdf') && (
                      <div className="mt-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] text-[var(--color-text-muted)] space-y-1">
                        <p>
                          {getUiText(
                            language,
                            isStoreMsixBuild()
                              ? 'Converted with the built-in engine. Complex layouts may look different from the original.'
                              : 'For better layout results, use the DropPDF desktop app on a computer with Microsoft Office or LibreOffice installed.',
                          )}
                        </p>
                        {!isStoreMsixBuild() && (
                          <a
                            href="/download"
                            className="inline-block font-semibold text-[var(--color-primary)] underline"
                          >
                            {getUiText(language, 'Download desktop app')}
                          </a>
                        )}
                      </div>
                    )}
                  <div className="mt-3 space-y-1.5">
                    {item.result.files.map((file, fIdx) => (
                      <div
                        key={fIdx}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg bg-[var(--color-surface)] px-2.5 py-2 border border-[var(--color-border)]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[var(--color-text)] truncate">
                            {file.name}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                            {formatBytes(file.bytes.byteLength)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0 sm:justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({
                                file,
                                textPreview: item.result.textPreview,
                              })
                            }
                            className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)] cursor-pointer shrink-0"
                            title={t.preview}
                            aria-label={t.preview}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => getPlatform().saveFile(file)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[var(--color-primary-dark)] cursor-pointer whitespace-nowrap"
                          >
                            <Download className="w-3 h-3 shrink-0" />
                            <span>{t.download}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
          </aside>
        </div>
      </Portal>

      <ResultPreviewModal
        file={previewTarget?.file || null}
        textPreview={previewTarget?.textPreview}
        onClose={() => setPreviewTarget(null)}
      />
    </>
  );
}
