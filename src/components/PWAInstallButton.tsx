import { Download, RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Portal } from './Portal';

export function PWAInstallButton({ label }: { label?: string }) {
  const language = useAppStore((state) => state.language);
  const t = getTranslations(language);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title={t.pwa.installExplain}
        className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label ?? t.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title={t.common.pwaIosDescription}
          className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{label}</span>
        </button>

        {showIOSGuide && (
          <Portal>
            <div className="fixed inset-0 z-[9995] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4">
              <div className="win-card my-auto w-full max-w-sm max-h-[calc(100dvh-24px)] overflow-y-auto p-5 sm:p-6">
                <h3 className="text-base font-semibold text-[var(--color-text)] break-words">
                  {t.common.pwaIosTitle}
                </h3>
                <p className="mt-2 text-sm text-[var(--color-text-muted)] leading-relaxed break-words">
                  {t.common.pwaIosDescription}
                </p>
                <p className="mt-2 text-sm text-[var(--color-text-muted)] leading-relaxed break-words">
                  {t.common.iosShare}<br />
                  {t.common.iosAddHome}
                </p>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-5 w-full rounded-[10px] bg-[var(--color-primary-dark)] py-2.5 text-sm font-medium text-white hover:brightness-110 transition-colors cursor-pointer"
                >
                  {t.common.close}
                </button>
              </div>
            </div>
          </Portal>
        )}
      </>
    );
  }

  return null;
}

export function OfflineStatusNotice() {
  const isOnline = useOnlineStatus();
  const language = useAppStore((state) => state.language);
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 start-4 z-40 flex max-w-[calc(100vw-32px)] items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
      <span className="break-words min-w-0">{getTranslations(language).common.readyOffline}</span>
    </div>
  );
}

export function PWAUpdateNotice({
  waitingWorkerOverride,
  message,
  refreshLabel,
}: {
  waitingWorkerOverride?: boolean;
  message?: string;
  refreshLabel?: string;
}) {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const language = useAppStore((state) => state.language);
  const t = getTranslations(language).pwa;
  const displayMessage = message ?? t.updateReady;
  const displayRefreshLabel = refreshLabel ?? t.refresh;
  const show = waitingWorkerOverride ?? Boolean(waitingWorker);

  useEffect(() => {
    if (waitingWorkerOverride !== undefined) return;
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let active = true;
    const watchRegistration = (reg: ServiceWorkerRegistration) => {
      if (!active) return;
      if (reg.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(reg.waiting);
      }
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller && active) {
            setWaitingWorker(next);
          }
        });
      });
    };

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg) watchRegistration(reg);
    }).catch(() => {
      // ignore SW lookup errors in restricted frames
    });

    const onControllerChange = () => {
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, [waitingWorkerOverride]);

  if (!show) return null;

  const handleRefresh = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 end-4 z-50 flex max-w-[calc(100vw-32px)] flex-wrap items-center gap-3 rounded-[12px] border border-[var(--color-primary)]/50 bg-[var(--color-surface)] px-4 py-3 text-xs sm:text-[13px] font-medium text-[var(--color-text)] shadow-lg"
    >
      <span className="min-w-0 break-words">{displayMessage}</span>
      <button
        type="button"
        onClick={handleRefresh}
        className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--color-primary-dark)] hover:brightness-110 px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold text-white cursor-pointer shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{displayRefreshLabel}</span>
      </button>
    </div>
  );
}
