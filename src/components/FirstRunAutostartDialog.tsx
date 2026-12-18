import { ShieldCheck } from 'lucide-react';
import { getPlatform } from '../platform';

export function FirstRunAutostartDialog({
  open,
  onDone,
}: {
  open: boolean;
  onDone: (enabled: boolean) => void;
}) {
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Start DropPDF with Windows"
    >
      <div className="win-card w-full max-w-sm p-5 space-y-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Start DropPDF with Windows?
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)] leading-relaxed">
              Needed so the drag ring is always ready. You can change this anytime in Settings &rarr; Ring.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleChoice(false)}
            className="rounded-[10px] border border-[var(--color-border)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => handleChoice(true)}
            className="rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Yes, start with Windows
          </button>
        </div>
      </div>
    </div>
  );
}
