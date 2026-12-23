import { ChevronRight, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';

export function OnboardingTooltip() {
  const step = useAppStore((s) => s.onboardingStep);
  const setStep = useAppStore((s) => s.setOnboardingStep);
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language);
  const ui = (text: string) => getUiText(language, text);

  if (step === null) return null;

  const steps = [
    { title: t.onboardingStep1Title, body: t.onboardingStep1Body },
    { title: t.onboardingStep2Title, body: t.onboardingStep2Body },
    { title: t.onboardingStep3Title, body: t.onboardingStep3Body },
  ];
  const current = steps[step] || steps[0];
  const isLast = step >= steps.length - 1;

  return (
    <div
      className="fixed bottom-4 end-4 z-[9980] w-[min(calc(100vw-32px),360px)] max-h-[calc(100dvh-32px)] overflow-y-auto win-card win-glass p-4 sm:p-5 shadow-xl"
      role="dialog"
      aria-label={ui('Quick tour')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-medium text-[var(--color-primary)] tabular-nums">
            {ui('Step')} {step + 1} {ui('of')} {steps.length}
          </span>
          <h3 className="mt-1 text-sm font-semibold text-[var(--color-text)] break-words">{current.title}</h3>
        </div>
        <button
          type="button"
          onClick={() => setStep(null)}
          className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
          aria-label={ui('Dismiss tour')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-muted)] break-words">{current.body}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {steps.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={ui('Step {num}').replace('{num}', String(idx + 1))}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === step
                  ? 'w-5 bg-[var(--color-primary)]'
                  : 'w-2 bg-[var(--color-border)] hover:bg-[var(--color-text-muted)]'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setStep(isLast ? null : step + 1)}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{isLast ? t.gotIt : t.next}</span>
          {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}
