import { AlertCircle, ArrowRight, FileWarning, Lock } from 'lucide-react';
import { isOutOfMemoryError } from '../config/fileLimits';
import type { ToolId } from '../engine/types';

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

export function classifyToolError(rawError: unknown): ClassifiedToolError {
  const raw = rawError instanceof Error ? rawError.message : String(rawError ?? '').trim();
  const lower = raw.toLowerCase();

  // 1) Empty file (0 bytes)
  if (
    lower.includes('0 byte') ||
    lower.includes('empty file') ||
    lower.includes('file is empty') ||
    lower.includes('no data in file')
  ) {
    return {
      kind: 'empty_file',
      title: 'This file is empty',
      message: 'The selected file has no content (0 bytes) to process.',
      nextStep: 'Check that the download or export finished saving, then pick a non-empty copy.',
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
      title: 'This PDF is locked with a password',
      message: 'Protected PDFs cannot be modified or converted until the opening password is removed.',
      nextStep: 'Open Remove Password, enter the password you already know, and save an unlocked copy first.',
      action: {
        kind: 'unlock',
        label: 'Open Remove Password',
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
      title: 'File is too large for browser memory',
      message: 'Your browser ran low on memory or hit the safety limit for this tool.',
      nextStep: 'Close other heavy tabs, split the PDF into smaller sections first, or check the file limits guide.',
      action: {
        kind: 'limits',
        label: 'See file size limits',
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
      title: 'Unsupported image format',
      message: 'This browser cannot read the format of that image (common with HEIC/HEIF photos outside Safari).',
      nextStep: 'Export or save the image as PNG, JPG, or WebP, then try adding it again.',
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
      title: 'Wrong file type for this tool',
      message: raw || 'The selected file does not match the formats accepted by this tool.',
      nextStep: 'Check the Accepted formats listed above the drop zone and choose a matching file.',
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
      title: 'This PDF looks damaged or unreadable',
      message: 'The PDF structure could not be read cleanly in the browser.',
      nextStep: 'Try re-downloading the file, or open it in your browser and choose Print → Save as PDF to create a clean copy.',
    };
  }

  return {
    kind: 'generic',
    title: 'Could not complete this step',
    message: raw || 'An unexpected local processing error occurred.',
    nextStep: 'Check that the file opens normally, close extra tabs if it is large, and try again.',
  };
}

export interface FriendlyErrorProps {
  error: unknown;
  onOpenTool?: (toolId: ToolId) => void;
  onDismiss?: () => void;
}

export function FriendlyError({ error, onOpenTool, onDismiss }: FriendlyErrorProps) {
  if (!error) return null;
  const info = classifyToolError(error);

  const Icon =
    info.kind === 'password_protected'
      ? Lock
      : info.kind === 'corrupted_pdf' || info.kind === 'wrong_type' || info.kind === 'unsupported_image'
        ? FileWarning
        : AlertCircle;

  return (
    <div
      role="alert"
      className="rounded-[12px] border border-red-300 dark:border-red-800/80 bg-red-500/8 dark:bg-red-950/35 p-4 text-left space-y-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Icon className="w-4 h-4 text-red-700 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-red-900 dark:text-red-100">
              {info.title}
            </p>
            <p className="text-xs sm:text-[13px] text-red-800 dark:text-red-200 leading-relaxed">
              {info.message}
            </p>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              <strong className="text-[var(--color-text)]">What to do next:</strong> {info.nextStep}
            </p>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="text-xs font-medium text-red-700 dark:text-red-300 hover:underline shrink-0 cursor-pointer"
          >
            Close
          </button>
        )}
      </div>

      {info.action && (
        <div className="pl-6 pt-1">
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
