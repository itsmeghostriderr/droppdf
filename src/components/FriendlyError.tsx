import { AlertCircle, ArrowRight, FileWarning, Lock } from 'lucide-react';
import { isOutOfMemoryError } from '../config/fileLimits';
import type { ToolId } from '../engine/types';
import { getComponentCopy } from '../i18n/componentCopy';
import { useAppStore } from '../store/useAppStore';

export type FriendlyErrorKind =
  | 'wrong_type'
  | 'password_protected'
  | 'corrupted_pdf'
  | 'empty_file'
  | 'too_large'
  | 'unsupported_image'
  | 'generic';

export interface ClassifiedToolError {
  kind: FriendlyErrorKind;
  title: string;
  message: string;
  nextStep: string;
  action?: {
    kind: 'unlock' | 'limits';
    label: string;
    href: string;
  };
}

export function classifyToolError(rawError: unknown, language: Parameters<typeof getComponentCopy>[0] = 'en'): ClassifiedToolError {
  const raw = rawError instanceof Error ? rawError.message : String(rawError ?? '').trim();
  const lower = raw.toLowerCase();
  const copy = getComponentCopy(language);

  // 1) Empty file (0 bytes)
  if (
    lower.includes('0 byte') ||
    lower.includes('empty file') ||
    lower.includes('file is empty') ||
    lower.includes('no data in file')
  ) {
    return {
      kind: 'empty_file',
      title: copy.emptyTitle,
      message: copy.emptyMessage,
      nextStep: copy.emptyNext,
    };
  }

  // 2) Password-protected / encrypted PDF
  if (
    lower.includes('encrypted') ||
    lower.includes('password-protected') ||
    lower.includes('password protected') ||
    lower.includes('invalid password') ||
    lower.includes('wrong password') ||
    lower.includes('needs a password') ||
    lower.includes('require password') ||
    lower.includes('incorrect password')
  ) {
    return {
      kind: 'password_protected',
      title: copy.lockedTitle,
      message: copy.lockedMessage,
      nextStep: copy.lockedNext,
      action: {
        kind: 'unlock',
        label: copy.openRemovePassword,
        href: '/tools/unlock-pdf',
      },
    };
  }

  // 3) File too large or out of memory
  if (
    isOutOfMemoryError(rawError) ||
    lower.includes('too large') ||
    lower.includes('exceeds limit') ||
    lower.includes('refuses to start') ||
    lower.includes('over the ')
  ) {
    return {
      kind: 'too_large',
      title: copy.largeTitle,
      message: copy.largeMessage,
      nextStep: copy.largeNext,
      action: {
        kind: 'limits',
        label: copy.fileLimits,
        href: '/docs#important',
      },
    };
  }

  // 4) Unsupported image format
  if (
    lower.includes('heic') ||
    lower.includes('heif') ||
    lower.includes('unsupported image') ||
    lower.includes('cannot decode image') ||
    lower.includes('could not decode') ||
    lower.includes('invalid image') ||
    lower.includes('image format')
  ) {
    return {
      kind: 'unsupported_image',
      title: copy.unsupportedImageTitle,
      message: copy.unsupportedImageMessage,
      nextStep: copy.unsupportedImageNext,
    };
  }

  // 5) Wrong file type
  if (
    lower.includes('wrong file type') ||
    lower.includes('unsupported file') ||
    lower.includes('not supported') ||
    lower.includes('invalid file type') ||
    lower.includes('accepts only') ||
    lower.includes('expected a pdf')
  ) {
    return {
      kind: 'wrong_type',
      title: copy.wrongTypeTitle,
      message: raw || copy.wrongTypeMessage,
      nextStep: copy.wrongTypeNext,
    };
  }

  // 6) Corrupted or invalid PDF
  if (
    lower.includes('no pdf header') ||
    lower.includes('invalid pdf') ||
    lower.includes('corrupt') ||
    lower.includes('damaged') ||
    lower.includes('failed to parse') ||
    lower.includes('unexpected end of') ||
    lower.includes('bad xref') ||
    lower.includes('missing root') ||
    lower.includes('invalid signature')
  ) {
    return {
      kind: 'corrupted_pdf',
      title: copy.corruptedTitle,
      message: copy.corruptedMessage,
      nextStep: copy.corruptedNext,
    };
  }

  return {
    kind: 'generic',
    title: copy.genericErrorTitle,
    message: raw || copy.genericErrorMessage,
    nextStep: copy.genericErrorNext,
  };
}

export interface FriendlyErrorProps {
  error: unknown;
  onOpenTool?: (toolId: ToolId) => void;
  onDismiss?: () => void;
}

export function FriendlyError({ error, onOpenTool, onDismiss }: FriendlyErrorProps) {
  if (!error) return null;
  const language = useAppStore((state) => state.language);
  const copy = getComponentCopy(language);
  const info = classifyToolError(error, language);

  const Icon =
    info.kind === 'password_protected'
      ? Lock
      : info.kind === 'corrupted_pdf' || info.kind === 'wrong_type' || info.kind === 'unsupported_image'
        ? FileWarning
        : AlertCircle;

  return (
    <div
      role="alert"
      className="rounded-[12px] border border-red-300 dark:border-red-800/80 bg-red-500/8 dark:bg-red-950/35 p-4 text-start space-y-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <Icon className="w-4 h-4 text-red-700 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-sm font-semibold text-red-900 dark:text-red-100 break-words">
              {info.title}
            </p>
            <p className="text-xs sm:text-[13px] text-red-800 dark:text-red-200 leading-relaxed break-words">
              {info.message}
            </p>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed break-words">
              <strong className="text-[var(--color-text)]">{copy.whatToDoNext}</strong> {info.nextStep}
            </p>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={copy.dismissError}
            className="text-xs font-medium text-red-700 dark:text-red-300 hover:underline shrink-0 cursor-pointer"
          >
            {copy.close}
          </button>
        )}
      </div>

      {info.action && (
        <div className="ps-6 pt-1">
          {info.action.kind === 'unlock' && onOpenTool ? (
            <button
              type="button"
              onClick={() => onOpenTool('unlock')}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <span>{info.action.label}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <a
              href={info.action.href}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)]"
            >
              <span>{info.action.label}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
