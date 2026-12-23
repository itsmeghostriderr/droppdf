import { ShieldCheck } from 'lucide-react';
import { getComponentCopy } from '../i18n/componentCopy';
import { getPlatform } from '../platform';
import { useAppStore } from '../store/useAppStore';
import { Portal } from './Portal';

export function FirstRunAutostartDialog({
  open,
  onDone,
}: {
  open: boolean;
  onDone: (enabled: boolean) => void;
}) {
  const language = useAppStore((state) => state.language);
  const copy = getComponentCopy(language);
  if (!open) return null;

  const handleChoice = async (enable: boolean) => {
    const platform = getPlatform();
    await platform.setAutostartEnabled(enable);
    const current = await platform.getRingSettings();
    await platform.saveRingSettings({
      ...current,
      startWithWindows: enable,
      firstRunAutostartPrompted: true,
    });
    onDone(enable);
  };

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[9995] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={copy.startDropPdfWindows}
      >
        <div className="win-card my-auto w-full max-w-sm max-h-[calc(100dvh-24px)] overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--color-text)] break-words">
                {copy.autostartTitle}
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-muted)] leading-relaxed break-words">
                {copy.autostartBody}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleChoice(false)}
              className="rounded-[10px] border border-[var(--color-border)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
            >
              {copy.notNow}
            </button>
            <button
              type="button"
              onClick={() => handleChoice(true)}
              className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {copy.yesStartWindows}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
