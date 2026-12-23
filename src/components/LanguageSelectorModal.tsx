import { Check, Globe, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { getTranslations, LANGUAGE_LIST, type UiLanguage } from '../i18n/translations';
import { Portal } from './Portal';

export interface LanguageSelectorModalProps {
  open: boolean;
  value: UiLanguage;
  uiLanguage?: UiLanguage;
  onSelect: (lang: UiLanguage) => void;
  onClose: () => void;
}

/**
 * Card-based language selector modal matching DropPDF's win-card tool grid.
 * Displays native language names with clear selected & hover states,
 * Esc-to-close, light/dark support, and RTL layout awareness.
 */
export function LanguageSelectorModal({
  open,
  value,
  uiLanguage,
  onSelect,
  onClose,
}: LanguageSelectorModalProps) {
  const activeUiLang = uiLanguage ?? value;
  const t = getTranslations(activeUiLang);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4 backdrop-blur-[2px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lang-selector-title"
      >
        <div
          className="win-card my-auto flex w-full max-w-xl max-h-[calc(100dvh-24px)] flex-col overflow-hidden p-4 sm:p-6 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-start justify-between gap-3 pb-4 border-b border-[var(--color-border)]">
            <div className="flex items-start gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                <Globe className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id="lang-selector-title"
                  className="text-base sm:text-lg font-semibold text-[var(--color-text)] break-words"
                >
                  {t.common.languageSelectorTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)] leading-relaxed break-words">
                  {t.common.languageSelectorSubtitle}
                </p>
              </div>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
              className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="radiogroup"
            aria-label={t.common.selectLanguage}
            className="mt-4 min-h-0 flex-1 overflow-y-auto grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 pe-0.5"
          >
            {LANGUAGE_LIST.map((lang) => {
              const selected = lang.code === value;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  lang={lang.htmlLang}
                  dir={lang.dir}
                  onClick={() => {
                    onSelect(lang.code);
                    onClose();
                  }}
                  className={`group relative win-card flex min-w-0 flex-col items-start justify-between gap-2 p-3.5 sm:p-4 text-start transition cursor-pointer min-h-[72px] sm:min-h-[84px] ${
                    selected
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 ring-1 ring-[var(--color-primary)]/40'
                      : 'hover:border-[var(--color-primary)] hover:bg-[var(--color-surface-muted)]/60 hover:-translate-y-0.5'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-2 min-w-0">
                    <span
                      className={`text-sm sm:text-base font-semibold leading-tight break-words ${
                        selected
                          ? 'text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                          : 'text-[var(--color-text)] group-hover:text-[var(--color-primary-dark)] dark:group-hover:text-[var(--color-primary)]'
                      }`}
                    >
                      {lang.nativeName}
                    </span>
                    {selected && (
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-dark)] dark:bg-[var(--color-primary)] text-white dark:text-[#0D1414]"
                        aria-hidden="true"
                      >
                        <Check className="w-3 h-3" strokeWidth={2.75} />
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-[var(--color-text-muted)] break-words">
                    {lang.englishName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Portal>
  );
}
