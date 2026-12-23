import { Download, RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ label = 'Install App' }: { label?: string }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Adds DropPDF to your home screen or desktop so it opens in its own window and works offline."
        className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Adds DropPDF to your Home Screen so it opens like an app and works offline."
          className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{label}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="win-card w-full max-w-sm p-6">
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                Install DropPDF on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-[var(--color-text-muted)] leading-relaxed">
                Installing adds an icon to your Home Screen so DropPDF opens in its own window without browser bars and works offline.
              </p>
              <p className="mt-2 text-sm text-[var(--color-text-muted)] leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-[10px] bg-[var(--color-primary-dark)] py-2.5 text-sm font-medium text-white hover:brightness-110 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineStatusNotice() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 text-[var(--color-accent)]" aria-hidden="true" />
      <span>Offline — Cached local tools ready</span>
    </div>
  );
}

export function PWAUpdateNotice({
  waitingWorkerOverride,
  message = 'A new version is ready, refresh',
  refreshLabel = 'Refresh',
}: {
  waitingWorkerOverride?: boolean;
  message?: string;
  refreshLabel?: string;
}) {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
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
      className="fixed bottom-4 right-4 z-50 flex flex-wrap items-center gap-3 rounded-[12px] border border-[var(--color-primary)]/50 bg-[var(--color-surface)] px-4 py-3 text-xs sm:text-[13px] font-medium text-[var(--color-text)] shadow-lg"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={handleRefresh}
        className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--color-primary-dark)] hover:brightness-110 px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold text-white cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{refreshLabel}</span>
      </button>
    </div>
  );
}
