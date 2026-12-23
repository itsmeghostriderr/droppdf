import { ArrowLeft, Check, Copy, ExternalLink, RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { encodeUrl } from '../config/site';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { getEncodeText } from './encodeLocalization';
import { useAppStore } from '../store/useAppStore';
import { handleExternalAnchorClick } from '../utils/externalLinks';

export function EncodeOfflineNotice({
  onRetry,
  onBackToApp,
  slug,
}: {
  onRetry: () => void;
  onBackToApp: () => void;
  slug?: string;
}) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).encode;
  const tx = (source: string) => getEncodeText(language, source);
  const isOnline = useOnlineStatus();
  const [copied, setCopied] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const absoluteEncodeUrl = encodeUrl(slug);

  useEffect(() => {
    const onOnline = () => {
      setActionNotice(null);
      onRetry();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [onRetry]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(absoluteEncodeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)] text-[var(--color-text)] p-6">
      <div className="win-card max-w-md w-full p-7 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <WifiOff className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-lg font-bold text-[var(--color-text)]">{t.offlineTitle}</h1>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
            {t.offlineBody}
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-2 text-xs font-mono break-all text-[var(--color-text)] select-all">
          {absoluteEncodeUrl}
        </div>
        {actionNotice && (
          <div
            role="status"
            className="rounded-[10px] border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 break-words text-start"
          >
            {actionNotice}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.retryBtn}</span>
          </button>
          <a
            href={absoluteEncodeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={!isOnline}
            onClick={(e) => {
              setActionNotice(null);
              void handleExternalAnchorClick(e, absoluteEncodeUrl, {
                requireOnline: true,
                isOnline,
                onResult: (res) => {
                  if (res.method === 'blocked-offline') {
                    setActionNotice(
                      getUiText(
                        language,
                        'You are offline. Connect to the internet first to open this link in your browser.',
                      ),
                    );
                  } else if (!res.opened) {
                    setActionNotice(
                      getUiText(
                        language,
                        'Could not open browser automatically. Copy the link above and paste it into your browser.',
                      ),
                    );
                  }
                },
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t.openInBrowser}</span>
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? tx('Copied') : t.copyLink}</span>
          </button>
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.backToApp}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
