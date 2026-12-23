import { Heart } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export function SupportButton({
  variant = 'ghost',
  className = '',
  label,
}: {
  variant?: 'ghost' | 'outline' | 'subtle' | 'primary';
  className?: string;
  label?: string;
}) {
  const language = useAppStore((s) => s.language);
  const setSupportOpen = useAppStore((s) => s.setSupportOpen);
  const text = label || getTranslations(language).support.buttonLabel;

  const hasDisplay = /\b(hidden|block|inline-block|flex|inline-flex|grid)\b/.test(className);
  const base = `${hasDisplay ? '' : 'inline-flex '}items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors`;
  const styles =
    variant === 'primary'
      ? 'rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-4 py-2 text-xs font-semibold text-white'
      : variant === 'outline'
        ? 'rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)]'
        : variant === 'subtle'
          ? 'text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:underline underline-offset-4'
          : 'rounded-[10px] px-2.5 py-1.5 text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]';

  return (
    <button
      type="button"
      onClick={() => setSupportOpen(true)}
      className={`${base} ${styles} ${className}`.trim()}
    >
      <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </button>
  );
}
