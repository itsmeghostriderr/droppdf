import { Check, Copy, ExternalLink, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { encodeUrl } from '../config/site';
import { getTranslations } from '../i18n/translations';
import { getEncodeText } from './encodeLocalization';
import { useAppStore } from '../store/useAppStore';
import { Portal } from '../components/Portal';

export function EncodeExternalDialog({
  open,
  onClose,
  slug,
}: {
  open: boolean;
  onClose: () => void;
  slug?: string;
}) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).encode;
  const tx = (source: string) => getEncodeText(language, source);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const url = encodeUrl(slug);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[9995] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={t.externalTitle}
        onClick={onClose}
      >
        <div
          className="win-card my-auto w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto p-5 sm:p-6 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-[var(--color-text)] break-words">{t.externalTitle}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)] break-words">
                {isOffline ? t.offlineBody : t.externalBody}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={getTranslations(language).common.close}
              className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isOffline && (
            <div className="flex items-center gap-2 rounded-[10px] border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span className="min-w-0 break-words">{t.offlineTitle}</span>
            </div>
          )}

          <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2 text-xs font-mono break-all text-[var(--color-text)]">
            {url}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? tx('Copied') : t.copyLink}</span>
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2 text-xs font-semibold text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.openInBrowser}</span>
            </a>
          </div>
        </div>
      </div>
    </Portal>
  );
}
