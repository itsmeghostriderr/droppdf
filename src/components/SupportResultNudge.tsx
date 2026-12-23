import { Heart, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  canShowSupportNudge,
  dismissSupportNudgeForever,
  markSupportNudgeShown,
} from '../config/support';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

/**
 * Small, non-blocking, dismissible line rendered beneath a successful tool result.
 * Shows at most once per session and respects "Don't show again" persisted in localStorage.
 */
export function SupportResultNudge({ resultKey }: { resultKey: string }) {
  const language = useAppStore((s) => s.language);
  const setSupportOpen = useAppStore((s) => s.setSupportOpen);
  const t = getTranslations(language).support;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!resultKey) return;
    if (canShowSupportNudge()) {
      markSupportNudgeShown();
      setVisible(true);
    }
  }, [resultKey]);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label={t.modalTitle}
      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs text-[var(--color-text-muted)]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Heart className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
        <span>{t.nudgeText}</span>
        <button
          type="button"
          onClick={() => setSupportOpen(true)}
          className="font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 cursor-pointer"
        >
          {t.nudgeCta}
        </button>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            dismissSupportNudgeForever();
            setVisible(false);
          }}
          className="text-[11px] hover:text-[var(--color-text)] hover:underline underline-offset-4 cursor-pointer"
        >
          {t.nudgeDontShow}
        </button>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label={t.nudgeDismiss}
          className="rounded p-0.5 hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
