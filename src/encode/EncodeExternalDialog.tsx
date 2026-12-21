import { Check, Copy, ExternalLink, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { encodeUrl, IS_SITE_URL_PLACEHOLDER } from '../config/site';
import { TRANSLATIONS } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export function EncodeExternalDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const language = useAppStore((s) => s.language);
  const t = TRANSLATIONS[language].encode;
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const url = encodeUrl();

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.externalTitle}
      onClick={onClose}
    >
      <div
        className="win-card w-full max-w-md p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--color-text)]">{t.externalTitle}</h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
              {isOffline ? t.offlineBody : t.externalBody}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isOffline ? (
          <div className="flex items-center gap-2 rounded-[10px] border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t.offlineTitle}</span>
          </div>
        ) : (
          <>
            <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2 text-xs font-mono break-all text-[var(--color-text)]">
              {url}
            </div>
            {IS_SITE_URL_PLACEHOLDER && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                Set <code className="font-mono">VITE_SITE_URL</code> (or edit{' '}
                <code className="font-mono">src/config/site.ts</code>) with your deployed Vercel domain.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : t.copyLink}</span>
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
          </>
        )}
      </div>
    </div>
  );
}
