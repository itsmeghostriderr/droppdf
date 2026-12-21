import { ArrowLeft, RefreshCw, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export function EncodeOfflineNotice({
  onRetry,
  onBackToApp,
}: {
  onRetry: () => void;
  onBackToApp: () => void;
}) {
  const language = useAppStore((s) => s.language);
  const t = TRANSLATIONS[language].encode;

  useEffect(() => {
    const onOnline = () => {
      onRetry();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [onRetry]);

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
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.retryBtn}</span>
          </button>
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-text)] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backToApp}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
