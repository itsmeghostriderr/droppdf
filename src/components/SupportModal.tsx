import { Check, Coffee, Copy, ExternalLink, Heart, QrCode, WifiOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  BMAC_URL,
  buildContactMailto,
  buildUpiUri,
  generateUpiQrDataUrl,
  hasAnyDonationMethod,
  isBmacConfigured,
  isEmailConfigured,
  isIndiaTimeZone,
  isUpiConfigured,
  SUPPORT_EMAIL,
  UPI_ID,
  UPI_NAME,
  UPI_PRESET_AMOUNTS,
  UPI_QR_IMAGE,
} from '../config/support';
import { isStoreMsixBuild } from '../config/storeBuild';
import { isTauriRuntime } from '../engine/native';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { getTranslations } from '../i18n/translations';
import { getComponentCopy } from '../i18n/componentCopy';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { handleExternalAnchorClick, openExternalUrl } from '../utils/externalLinks';
import { Portal } from './Portal';

export function SupportMethodsPanel({
  bmacUrl = BMAC_URL,
  upiId = UPI_ID,
  upiName = UPI_NAME,
  upiQrImage = UPI_QR_IMAGE,
  supportEmail = SUPPORT_EMAIL,
  compact = false,
  forceQrFallback = false,
  timeZone,
}: {
  bmacUrl?: string;
  upiId?: string;
  upiName?: string;
  upiQrImage?: string;
  supportEmail?: string;
  compact?: boolean;
  forceQrFallback?: boolean;
  timeZone?: string;
}) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).support;
  const copy = getComponentCopy(language);
  const inTauri = isTauriRuntime();
  const isOnline = useOnlineStatus();

  const storeBuild = isStoreMsixBuild();
  const showBmac = isBmacConfigured(bmacUrl);
  const showUpi = !storeBuild && isUpiConfigured(upiId, upiName);
  const showEmail = isEmailConfigured(supportEmail);
  const hasAny = storeBuild
    ? showBmac
    : hasAnyDonationMethod({ bmacUrl, upiId, upiName, upiQrImage, supportEmail });
  const indiaTz = isIndiaTimeZone(timeZone);

  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'upi' | 'bmac' | null>(null);
  const [showDesktopFallback, setShowDesktopFallback] = useState(false);
  const [bmacNotice, setBmacNotice] = useState<string | null>(null);

  const staticQrPath = upiQrImage.trim();
  const useFallbackQr = forceQrFallback || !staticQrPath || qrImgFailed;

  // Fallback QR encodes only the base UPI details (no amount) so static and fallback match.
  const staticUpiUri = showUpi ? buildUpiUri(upiId, upiName) : '';
  // Deep link for phones/tablets includes the optionally selected preset amount.
  const upiDeepLink = showUpi ? buildUpiUri(upiId, upiName, undefined, selectedAmount) : '';

  useEffect(() => {
    setQrImgFailed(false);
  }, [staticQrPath, staticUpiUri]);

  useEffect(() => {
    let active = true;
    if (!showUpi || !staticUpiUri || !useFallbackQr) {
      setQrDataUrl(null);
      return () => {
        active = false;
      };
    }
    generateUpiQrDataUrl(staticUpiUri)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [showUpi, staticUpiUri, useFallbackQr]);

  const copyText = async (key: 'upi' | 'bmac', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!hasAny) {
    return (
      <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 text-xs leading-relaxed text-[var(--color-text-muted)] space-y-2">
        <p>{t.noMethodsYet}</p>
        <p className="text-[11px]">{t.outsideIndiaComingSoon}</p>
        {showEmail && (
          <p>
            <a
              href={buildContactMailto(undefined, supportEmail)}
              onClick={(e) => {
                void handleExternalAnchorClick(e, buildContactMailto(undefined, supportEmail));
              }}
              className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
            >
              {supportEmail}
            </a>
          </p>
        )}
      </div>
    );
  }

  const bmacSection = showBmac ? (
    <div
      key="bmac"
      data-support-method="bmac"
      className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2.5"
    >
      <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">{t.bmacHint}</p>
      {storeBuild && (
        <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
          {getUiText(language, 'Optional support via Buy Me a Coffee. It does not unlock any features.')}
        </p>
      )}
      {inTauri ? (
        <>
          <button
            type="button"
            onClick={() => {
              setBmacNotice(null);
              void openExternalUrl(bmacUrl, { isOnline }).then((res) => {
                if (!res.opened) {
                  setShowDesktopFallback(true);
                  setBmacNotice(
                    getUiText(
                      language,
                      'Could not open browser automatically. Copy the link above and paste it into your browser.',
                    ),
                  );
                }
              });
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] hover:brightness-95 px-4 py-2.5 text-sm font-semibold text-[#1B2A2A] cursor-pointer"
          >
            <Coffee className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.bmacButton}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
          </button>
          {showDesktopFallback && (
            <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3 space-y-2">
              <p className="text-xs text-[var(--color-text-muted)]">{bmacNotice || t.desktopOpenHint}</p>
              <div className="text-xs font-mono break-all text-[var(--color-text)] select-all">
                {bmacUrl}
              </div>
              <button
                type="button"
                onClick={() => copyText('bmac', bmacUrl)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
              >
                {copiedKey === 'bmac' ? (
                  <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'bmac' ? t.copied : t.copyLink}</span>
              </button>
            </div>
          )}
        </>
      ) : (
        <a
          href={bmacUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            setBmacNotice(null);
            void handleExternalAnchorClick(e, bmacUrl, {
              isOnline,
              onResult: (res) => {
                if (!res.opened) {
                  setBmacNotice(
                    getUiText(
                      language,
                      'Could not open browser automatically. Copy the link above and paste it into your browser.',
                    ),
                  );
                }
              },
            });
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] hover:brightness-95 px-4 py-2.5 text-sm font-semibold text-[#1B2A2A]"
        >
          <Coffee className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.bmacButton}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
        </a>
      )}
      {!inTauri && bmacNotice && (
        <p role="status" className="text-[11px] text-amber-800 dark:text-amber-300 break-words">
          {bmacNotice}
        </p>
      )}
      {!isOnline && (
        <p className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)]">
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t.bmacOfflineHint}</span>
        </p>
      )}
    </div>
  ) : null;

  const upiSection = showUpi ? (
    <div
      key="upi"
      data-support-method="upi"
      className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3.5"
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
        <QrCode className="w-4 h-4 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
        <span>{t.upiTitle}</span>
      </div>
      <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">{t.upiHint}</p>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="h-[168px] w-[168px] shrink-0 rounded-[10px] border border-[var(--color-border)] bg-white p-2 flex items-center justify-center">
          {!useFallbackQr ? (
            <img
              src={staticQrPath}
              alt={`${t.upiQrAlt} ${upiId}`}
              data-qr-source="image"
              onError={() => setQrImgFailed(true)}
              className="h-full w-full object-contain"
            />
          ) : qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`${t.upiQrAlt} ${upiId}`}
              data-qr-source="fallback"
              className="h-full w-full object-contain"
            />
          ) : (
            <QrCode
              className="w-10 h-10 text-slate-300"
              aria-hidden="true"
              data-qr-source="fallback-pending"
            />
          )}
        </div>

        <div className="flex-1 w-full min-w-0 space-y-3 text-center sm:text-start">
          <div className="rounded-[8px] bg-[var(--color-surface-muted)] px-3 py-2 text-xs font-mono break-all text-[var(--color-text)] select-all">
            {upiId}
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <button
              type="button"
              onClick={() => copyText('upi', upiId)}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] cursor-pointer"
            >
              {copiedKey === 'upi' ? (
                <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'upi' ? t.copied : t.copyUpi}</span>
            </button>
          </div>

          {/* Optional amount chips affect only the mobile/tablet upi:// deep link */}
          <div className="space-y-1.5">
            <p className="text-[11px] text-[var(--color-text-muted)]">{t.upiAmountLabel}</p>
            <div
              className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5"
              role="group"
              aria-label={t.upiAmountLabel}
            >
              {UPI_PRESET_AMOUNTS.map((amt) => {
                const active = selectedAmount === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedAmount(active ? null : amt)}
                    className={`rounded-[8px] border px-2.5 py-1 text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary)]'
                    }`}
                  >
                    ₹{amt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shown only on phones and tablets, hidden on desktop web and inside the Tauri app */}
          {!inTauri && (
            <a
              href={upiDeepLink}
              className="lg:hidden inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <span>
                {t.openUpiApp}
                {selectedAmount ? ` (₹${selectedAmount})` : ''}
              </span>
            </a>
          )}
        </div>
      </div>

      <p className="border-t border-[var(--color-border)]/70 pt-3 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
        {t.upiHonestLine}
      </p>
    </div>
  ) : null;

  return (
    <div
      data-support-order={indiaTz ? 'upi-first' : 'bmac-first'}
      className={compact ? 'space-y-4' : 'space-y-5'}
    >
      {indiaTz ? (
        <>
          {upiSection}
          {bmacSection}
        </>
      ) : (
        <>
          {bmacSection}
          {upiSection}
        </>
      )}

      {!showBmac && (
        <p className="text-xs text-[var(--color-text-muted)] text-center sm:text-start">
          {t.outsideIndiaComingSoon}
        </p>
      )}
    </div>
  );
}

export function SupportModal() {
  const open = useAppStore((s) => s.supportOpen);
  const setOpen = useAppStore((s) => s.setSupportOpen);
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).support;
  const copy = getComponentCopy(language);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[9995] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={t.modalTitle}
        onClick={() => setOpen(false)}
      >
        <div
          className="win-card my-auto w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto p-4 sm:p-6 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
                <Heart className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold text-[var(--color-text)] break-words">{t.modalTitle}</h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={copy.closeSupportDialog}
              className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm leading-relaxed text-[var(--color-text-muted)] break-words">
            {t.honestMessage}
          </p>

          <SupportMethodsPanel compact />
        </div>
      </div>
    </Portal>
  );
}
