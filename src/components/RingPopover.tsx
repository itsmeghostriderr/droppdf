import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Lock,
  Maximize2,
  Unlock,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RingToolKey } from '../config/ringSettings';
import type { CompressionLevel, OcrLanguage } from '../engine/types';
import { formatComponentFileLimit } from '../i18n/componentCopy';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { formatBytes } from '../utils/fileUtils';
import {
  computeResizeDimensions,
  parsePageRangeSpec,
  partitionMergePaths,
  resolveRingPopupLayoutMetrics,
  type ResizeMode,
  validateProtectPasswords,
  validateUnlockPassword,
} from '../utils/ringHelpers';
import { isTauriRuntime } from '../engine/native';
import { DraggableModal } from './DraggableModal';

export interface RingPopoverValues {
  // Protect / Unlock (never saved!)
  password: string;
  confirmPassword: string;
  allowPrint: boolean;
  allowCopy: boolean;
  allowModify: boolean;
  // Split / Delete / Rotate
  splitRanges: string;
  splitMode: 'ranges' | 'per-range' | 'every-page';
  rotateAngle: 90 | 180 | 270;
  rotatePages: string;
  // Compress
  compressLevel: CompressionLevel;
  // Watermark
  watermarkText: string;
  watermarkOpacity: number;
  // OCR
  ocrLang: OcrLanguage;
  // Image Convert / Compress
  imgFormat: 'png' | 'jpg' | 'webp';
  imgQuality: number;
  // Image Resize
  resizeMode: ResizeMode;
  resizeValue: string;
  resizeSecondaryValue: string;
  keepAspectRatio: boolean;
  allowEnlarge: boolean;
  // Merge
  mergePaths: string[];
  mergeOutputName: string;
}

export interface RingPopoverProps {
  toolId: RingToolKey;
  title: string;
  files: string[];
  pdfPageCount: number | null;
  imageMeta: { width: number; height: number; bytes: number; name: string } | null;
  values: RingPopoverValues;
  running: boolean;
  minimized?: boolean;
  progressText: string | null;
  errorMsg: string | null;
  onChange: (patch: Partial<RingPopoverValues>) => void;
  onRun: (override?: Partial<RingPopoverValues>) => void;
  onOpenInApp: () => void;
  onClose: () => void;
  onMinimize?: () => void;
  onRestore?: () => void;
  onActivity: () => void;
  onNativeDragStart?: () => void;
  onNativeResize?: (width: number, height: number) => void;
}

function fileNameOf(p: string): string {
  return p.split(/[\\/]/).pop() || p;
}

export function RingPopover({
  toolId,
  title,
  files,
  pdfPageCount,
  imageMeta,
  values,
  running,
  minimized = false,
  progressText,
  errorMsg,
  onChange,
  onRun,
  onOpenInApp,
  onClose,
  onMinimize,
  onRestore,
  onActivity,
  onNativeDragStart,
  onNativeResize,
}: RingPopoverProps) {
  const language = useAppStore((state) => state.language);
  const ui = (text: string) => getUiText(language, text);
  const [showPwd, setShowPwd] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);
  const mergeListRef = useRef<HTMLDivElement>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const [availViewport, setAvailViewport] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: 1280, h: 800 };
    return {
      w: window.screen?.availWidth || window.innerWidth || 1280,
      h: window.screen?.availHeight || window.innerHeight || 800,
    };
  });

  useEffect(() => {
    const updateViewport = () => {
      setAvailViewport({
        w: window.screen?.availWidth || window.innerWidth || 1280,
        h: window.screen?.availHeight || window.innerHeight || 800,
      });
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  const layoutMetrics = useMemo(
    () => resolveRingPopupLayoutMetrics(toolId, availViewport.w, availViewport.h),
    [toolId, availViewport.w, availViewport.h],
  );
  const compactLayout = layoutMetrics.compact;
  const ultraCompact = layoutMetrics.ultraCompact;
  const popupWidth = layoutMetrics.width;
  const maxWidthClassMap: Record<number, string> = {
    340: 'max-w-[340px]',
    360: 'max-w-[360px]',
    380: 'max-w-[380px]',
    400: 'max-w-[400px]',
    420: 'max-w-[420px]',
    440: 'max-w-[440px]',
  };
  const popupMaxWidthClass = maxWidthClassMap[popupWidth] || 'max-w-[400px]';

  const primaryName = files.length > 0 ? fileNameOf(files[0]) : '';
  const displayFileLabel =
    files.length > 1 ? `${files.length} ${ui('files (')}${primaryName}, ...)` : primaryName;

  const update = (patch: Partial<RingPopoverValues>) => {
    onActivity();
    onChange(patch);
  };

  const pwdValidation = useMemo(() => {
    if (toolId === 'protect') {
      return validateProtectPasswords(values.password, values.confirmPassword);
    }
    if (toolId === 'unlock') {
      return validateUnlockPassword(values.password);
    }
    return { valid: true, error: null };
  }, [toolId, values.password, values.confirmPassword]);

  const pageValidation = useMemo(() => {
    if (toolId === 'split' && values.splitMode === 'every-page') {
      return { valid: true, error: null, normalized: '' };
    }
    if (toolId === 'split' || toolId === 'deletePages') {
      return parsePageRangeSpec(values.splitRanges, pdfPageCount ?? undefined);
    }
    if (toolId === 'rotate') {
      const rp = values.rotatePages.trim().toLowerCase();
      if (!rp || rp === 'all') return { valid: true, error: null, normalized: 'all' };
      return parsePageRangeSpec(values.rotatePages, pdfPageCount ?? undefined);
    }
    return { valid: true, error: null, normalized: '' };
  }, [toolId, values.splitMode, values.splitRanges, values.rotatePages, pdfPageCount]);

  const resizePreview = useMemo(() => {
    if (toolId !== 'imageResize' || !imageMeta) return null;
    return computeResizeDimensions({
      origWidth: imageMeta.width,
      origHeight: imageMeta.height,
      mode: values.resizeMode,
      valueRaw: values.resizeValue,
      secondaryValueRaw: values.resizeSecondaryValue,
      keepAspectRatio: values.keepAspectRatio,
      allowEnlarge: values.allowEnlarge,
      origBytes: imageMeta.bytes,
      fileName: imageMeta.name,
    });
  }, [toolId, imageMeta, values.resizeMode, values.resizeValue, values.resizeSecondaryValue, values.keepAspectRatio, values.allowEnlarge]);
  const resizeLimitCopy = resizePreview?.memoryWarning
    ? formatComponentFileLimit(language, 'imageUtilities', resizePreview.memoryWarning)
    : null;

  const mergeNeedsMoreFiles = toolId === 'merge' && values.mergePaths.length < 2;

  const canRun = useMemo(() => {
    if (running) return false;
    if (mergeNeedsMoreFiles) return false;
    if (toolId === 'protect' || toolId === 'unlock') return pwdValidation.valid;
    if (toolId === 'split' || toolId === 'deletePages' || toolId === 'rotate') {
      return pageValidation.valid;
    }
    if (toolId === 'imageResize') {
      if (!values.resizeValue.trim()) return false;
      if (resizePreview && (!resizePreview.valid || resizePreview.isSameSize)) return false;
    }
    if (toolId === 'watermark' && !values.watermarkText.trim()) return false;
    return true;
  }, [running, mergeNeedsMoreFiles, toolId, pwdValidation.valid, pageValidation.valid, values.resizeValue, values.watermarkText, resizePreview]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    onActivity();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (running) return;
      onClose();
    } else if (e.key === 'Enter' && !e.shiftKey && canRun) {
      e.preventDefault();
      onRun();
    }
  };

  const moveMergeItem = (from: number, to: number) => {
    const list = [...values.mergePaths];
    if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    update({ mergePaths: list });
  };

  const handleMergeHandlePointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.stopPropagation();
    event.preventDefault();
    onActivity();
    dragPointerIdRef.current = event.pointerId;
    setDragIdx(idx);
    setDropTargetIdx(idx);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleMergeHandlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragPointerIdRef.current !== event.pointerId || dragIdx === null) return;
    event.stopPropagation();
    onActivity();
    const listEl = mergeListRef.current;
    if (!listEl) return;
    const rows = Array.from(listEl.querySelectorAll<HTMLElement>('[data-merge-row]'));
    if (rows.length === 0) return;
    let nextTarget = rows.length - 1;
    for (let i = 0; i < rows.length; i += 1) {
      const rect = rows[i].getBoundingClientRect();
      if (event.clientY < rect.top + rect.height / 2) {
        nextTarget = i;
        break;
      }
    }
    setDropTargetIdx(nextTarget);
  };

  const finishMergePointerDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragPointerIdRef.current !== event.pointerId) return;
    event.stopPropagation();
    if (dragIdx !== null && dropTargetIdx !== null && dragIdx !== dropTargetIdx) {
      moveMergeItem(dragIdx, dropTargetIdx);
    }
    dragPointerIdRef.current = null;
    setDragIdx(null);
    setDropTargetIdx(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  if (minimized && running && !isTauriRuntime()) {
    return (
      <div
        role="status"
        aria-live="polite"
        onClick={() => {
          onActivity();
          onRestore?.();
        }}
        className="win-card win-glass fixed bottom-4 inset-x-4 mx-auto max-w-sm z-[9992] flex items-center justify-between gap-3 px-3.5 py-2.5 shadow-2xl border border-[var(--color-border)] cursor-pointer"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--color-primary)]" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--color-text)]">{title}</p>
            <p className="truncate text-[11px] text-[var(--color-text-muted)]">
              {progressText || ui('Running...')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onActivity();
            onRestore?.();
          }}
          className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] cursor-pointer"
          aria-label={ui('Restore')}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <DraggableModal
      title={<span className="truncate block">{title}</span>}
      subtitle={
        displayFileLabel ? (
          <span className="truncate block text-[11px]">{displayFileLabel}</span>
        ) : undefined
      }
      closeLabel={ui('Close')}
      ariaLabel={title}
      onClose={onClose}
      closeDisabled={running}
      minimizeLabel={ui('Minimize')}
      onMinimize={onMinimize && (isTauriRuntime() || running) ? onMinimize : undefined}
      onKeyDown={handleKeyDown}
      onMouseMove={onActivity}
      panelClassName={
        compactLayout
          ? `w-full ${popupMaxWidthClass} p-3 shadow-2xl border border-[var(--color-border)]`
          : `w-full ${popupMaxWidthClass} p-4 shadow-2xl border border-[var(--color-border)]`
      }
      contentClassName={
        compactLayout
          ? 'min-h-0 flex-1 overflow-y-auto space-y-2'
          : 'min-h-0 flex-1 overflow-y-auto space-y-2.5'
      }
      backdropClassName={isTauriRuntime() ? 'bg-transparent' : 'bg-black/25'}
      nativeWindowDrag={isTauriRuntime()}
      nativeWidth={isTauriRuntime() ? popupWidth : undefined}
      onNativeDragStart={isTauriRuntime() ? onNativeDragStart : undefined}
      onNativeResize={isTauriRuntime() ? onNativeResize : undefined}
    >
      {/* Protect PDF */}
      {toolId === 'protect' && (
        <div className={compactLayout ? 'space-y-1.5' : 'space-y-2.5'}>
          <div
            className={
              compactLayout || moreOpen
                ? 'grid grid-cols-1 min-[380px]:grid-cols-2 gap-2'
                : 'space-y-2'
            }
          >
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                autoFocus
                value={values.password}
                onChange={(e) => update({ password: e.target.value })}
                placeholder={ui("New password")}
                autoComplete="new-password"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 pe-8 text-xs text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                className="absolute end-2 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
                aria-label={showPwd ? ui('Hide password') : ui('Show password')}
              >
                {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <input
              type={showPwd ? 'text' : 'password'}
              value={values.confirmPassword}
              onChange={(e) => update({ confirmPassword: e.target.value })}
              placeholder={ui("Confirm password")}
              autoComplete="new-password"
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </div>
          {!pwdValidation.valid && (values.password || values.confirmPassword) && (
            <p className="text-[11px] text-red-600 dark:text-red-400 break-words">{pwdValidation.error}</p>
          )}
          <button
            type="button"
            onClick={() => setMoreOpen((m) => !m)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
          >
            {moreOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            <span>{ui("More options (AES-256 permissions)")}</span>
          </button>
          {moreOpen && (
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-2 grid grid-cols-1 min-[380px]:grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[var(--color-text)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={values.allowPrint}
                  onChange={(e) => update({ allowPrint: e.target.checked })}
                  className="accent-[var(--color-primary)]"
                />
                <span>{ui("Allow printing")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={values.allowCopy}
                  onChange={(e) => update({ allowCopy: e.target.checked })}
                  className="accent-[var(--color-primary)]"
                />
                <span>{ui("Allow copying text & images")}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer min-[380px]:col-span-2">
                <input
                  type="checkbox"
                  checked={values.allowModify}
                  onChange={(e) => update({ allowModify: e.target.checked })}
                  className="accent-[var(--color-primary)]"
                />
                <span>{ui("Allow modifying pages")}</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Remove Password */}
      {toolId === 'unlock' && (
        <div className="space-y-2">
          <div className="relative">
            <input
              type={showPwd ? 'text' : 'password'}
              autoFocus
              value={values.password}
              onChange={(e) => update({ password: e.target.value })}
              placeholder={ui("Enter PDF password")}
              autoComplete="off"
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 pe-9 text-xs text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPwd((s) => !s)}
              className="absolute end-2 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
              aria-label={showPwd ? ui('Hide password') : ui('Show password')}
            >
              {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* Split & Delete Pages */}
      {(toolId === 'split' || toolId === 'deletePages') && (
        <div className={compactLayout ? 'space-y-1.5' : 'space-y-2.5'}>
          {toolId === 'split' && (
            <div className={ultraCompact ? 'grid grid-cols-2 gap-1.5' : 'space-y-1.5'}>
              {(
                [
                  { id: 'ranges', label: ui('Extract these pages as one file'), wide: true },
                  { id: 'per-range', label: ui('One file per range'), wide: false },
                  { id: 'every-page', label: ui('Every page'), wide: false },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => update({ splitMode: m.id })}
                  className={`w-full text-start rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition ${
                    ultraCompact && m.wide ? 'col-span-2' : ''
                  } ${
                    values.splitMode === m.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/60'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
          {!(toolId === 'split' && values.splitMode === 'every-page') && (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--color-text-muted)]">
                <span>{ui("Pages")}</span>
                {pdfPageCount !== null && (
                  <span className="tabular-nums font-medium">({pdfPageCount} {ui("pages)")}</span>
                )}
              </div>
              <input
                type="text"
                autoFocus
                value={values.splitRanges}
                onChange={(e) => update({ splitRanges: e.target.value })}
                placeholder={ui("e.g. 1-2 or 1,3,5-7")}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none"
              />
              {!pageValidation.valid && (
                <p className="text-[11px] text-red-600 dark:text-red-400">{pageValidation.error}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Rotate */}
      {toolId === 'rotate' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {([90, 180, 270] as const).map((deg) => (
              <button
                key={deg}
                type="button"
                disabled={running}
                onClick={() => {
                  update({ rotateAngle: deg });
                }}
                className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer transition ${
                  values.rotateAngle === deg
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]'
                }`}
              >
                {deg}°
              </button>
            ))}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--color-text-muted)]">
              <span>{ui("Pages (default: all)")}</span>
              {pdfPageCount !== null && <span className="tabular-nums">({pdfPageCount} {ui("pages)")}</span>}
            </div>
            <input
              type="text"
              value={values.rotatePages}
              onChange={(e) => update({ rotatePages: e.target.value })}
              placeholder={ui("all (or e.g. 1-2, 4)")}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
            />
            {!pageValidation.valid && (
              <p className="text-[11px] text-red-600 dark:text-red-400">{pageValidation.error}</p>
            )}
          </div>
        </div>
      )}

      {/* Compress PDF (select option, then press Run) */}
      {toolId === 'compress' && (
        <div className="grid grid-cols-3 gap-1.5">
          {(['low', 'medium', 'high'] as CompressionLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              disabled={running}
              onClick={() => {
                update({ compressLevel: lvl });
              }}
              className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer transition ${
                values.compressLevel === lvl
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]'
              }`}
            >
              {lvl === 'low' ? ui('Low') : lvl === 'medium' ? ui('Medium') : ui('High')}
            </button>
          ))}
        </div>
      )}

      {/* Watermark */}
      {toolId === 'watermark' && (
        <div className="space-y-2.5">
          <input
            type="text"
            autoFocus
            value={values.watermarkText}
            onChange={(e) => update({ watermarkText: e.target.value })}
            placeholder={ui("Watermark text")}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
          />
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[var(--color-text-muted)]">
              <span>{ui("Opacity")}</span>
              <span className="tabular-nums">{Math.round(values.watermarkOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={values.watermarkOpacity}
              onChange={(e) => update({ watermarkOpacity: Number(e.target.value) })}
              className="w-full accent-[var(--color-primary)]"
            />
          </div>
        </div>
      )}

      {/* OCR (Automatic language detection) */}
      {toolId === 'ocr' && (
        <div
          className={`rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] text-[var(--color-text-muted)] ${
            compactLayout ? 'px-2.5 py-1.5' : 'px-3 py-2'
          }`}
        >
          <p className="font-semibold text-[var(--color-text)]">{ui('Automatic language detection')}</p>
          <p className={`mt-0.5 ${compactLayout ? 'leading-snug' : 'leading-relaxed'}`}>
            {ui('Automatic OCR detects English, Hindi, French, Spanish, Arabic, Simplified Chinese, and Gujarati (including mixed pages), skips pages that already have selectable text, and loads language packs only when needed.')}
          </p>
        </div>
      )}

      {/* Convert Image (select format, then press Run) */}
      {toolId === 'imageConvert' && (
        <div className="grid grid-cols-3 gap-1.5">
          {(['png', 'jpg', 'webp'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              disabled={running}
              onClick={() => {
                update({ imgFormat: fmt });
              }}
              className={`rounded-lg border py-2 text-xs font-semibold uppercase cursor-pointer transition ${
                values.imgFormat === fmt
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      )}

      {/* Compress Image */}
      {toolId === 'imageCompress' && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[var(--color-text-muted)]">
            <span>{ui("Quality")}</span>
            <span className="tabular-nums">{Math.round(values.imgQuality * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={0.95}
            step={0.05}
            value={values.imgQuality}
            onChange={(e) => update({ imgQuality: Number(e.target.value) })}
            className="w-full accent-[var(--color-primary)]"
          />
        </div>
      )}

      {/* Resize Image */}
      {toolId === 'imageResize' && (
        <div className={compactLayout ? 'space-y-1.5' : 'space-y-2'}>
          {imageMeta && (
            <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
              {ui("Current:")} <strong className="text-[var(--color-text)]">{imageMeta.width} × {imageMeta.height} {ui("px")}</strong> · {formatBytes(imageMeta.bytes)}
            </p>
          )}
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'percent', label: '%' },
                { id: 'width', label: ui('Width') },
                { id: 'height', label: ui('Height') },
                { id: 'longest', label: ui('Longest') },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => update({ resizeMode: m.id })}
                className={`min-w-0 truncate rounded-md border px-1 py-1 text-[10px] font-semibold cursor-pointer ${
                  values.resizeMode === m.id
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] text-[var(--color-text)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {values.resizeMode === 'percent' && compactLayout ? (
            <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(108px,1.4fr)] gap-1.5 items-center">
              {['25', '50', '75'].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => update({ resizeValue: pct })}
                  className={`rounded-md border py-1 text-[11px] font-semibold cursor-pointer ${
                    values.resizeValue === pct
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <input
                type="number"
                autoFocus
                min={1}
                value={values.resizeValue}
                onChange={(e) => update({ resizeValue: e.target.value })}
                placeholder={ui('Percent (e.g. 50)')}
                className="w-full min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs text-[var(--color-text)] tabular-nums"
              />
            </div>
          ) : (
            <>
              {values.resizeMode === 'percent' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {['25', '50', '75'].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => update({ resizeValue: pct })}
                      className={`rounded-md border py-1 text-[11px] font-semibold cursor-pointer ${
                        values.resizeValue === pct
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                          : 'border-[var(--color-border)] text-[var(--color-text)]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                {!values.keepAspectRatio && (values.resizeMode === 'width' || values.resizeMode === 'height') ? (
                  <div className="grid grid-cols-2 gap-1.5 flex-1 min-w-0">
                    <input
                      type="number"
                      autoFocus
                      min={1}
                      value={values.resizeValue}
                      onChange={(e) => update({ resizeValue: e.target.value })}
                      placeholder={values.resizeMode === 'width' ? ui('Width') : ui('Height')}
                      className="w-full min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-text)] tabular-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      value={values.resizeSecondaryValue}
                      onChange={(e) => update({ resizeSecondaryValue: e.target.value })}
                      placeholder={values.resizeMode === 'width' ? ui('Height (px)') : ui('Width (px)')}
                      className="w-full min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-text)] tabular-nums"
                    />
                  </div>
                ) : (
                  <input
                    type="number"
                    autoFocus
                    min={1}
                    value={values.resizeValue}
                    onChange={(e) => update({ resizeValue: e.target.value })}
                    placeholder={values.resizeMode === 'percent' ? ui('Percent (e.g. 50)') : ui('Pixels (e.g. 1920)')}
                    className="w-full min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)] tabular-nums"
                  />
                )}
                {(values.resizeMode === 'width' || values.resizeMode === 'height') && (
                  <button
                    type="button"
                    onClick={() => update({ keepAspectRatio: !values.keepAspectRatio })}
                    title={ui("Keep aspect ratio")}
                    className={`rounded-lg border p-1.5 cursor-pointer shrink-0 ${
                      values.keepAspectRatio
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                    }`}
                  >
                    {values.keepAspectRatio ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </>
          )}

          <label className="flex items-center gap-2 text-[11px] text-[var(--color-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={values.allowEnlarge}
              onChange={(e) => update({ allowEnlarge: e.target.checked })}
              className="accent-[var(--color-primary)]"
            />
            <span>{ui("Allow enlarging beyond original size")}</span>
          </label>

          {resizePreview && imageMeta && (
            <div
              className={`rounded-lg bg-[var(--color-surface-muted)] px-2.5 text-[11px] space-y-0.5 ${
                compactLayout ? 'py-1.5' : 'py-2'
              }`}
            >
              {resizePreview.valid ? (
                <>
                  <p className="font-semibold text-[var(--color-text)] tabular-nums">
                    {imageMeta.width} × {imageMeta.height} → {resizePreview.width} × {resizePreview.height}
                    {resizePreview.estimatedBytes ? ` (~${formatBytes(resizePreview.estimatedBytes)})` : ''}
                  </p>
                  {resizePreview.upscaleBlocked && (
                    <p className="text-amber-700 dark:text-amber-300"> {ui("Capped at original size. Tick “Allow enlarging” to upscale.")} </p>
                  )}
                  {resizePreview.isSameSize && (
                    <p className="text-amber-700 dark:text-amber-300"> {ui("Requested size matches original — no copy will be written.")} </p>
                  )}
                  {resizePreview.memoryWarning && (
                    <p className="flex items-start gap-1 text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{resizeLimitCopy?.message}</span>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-red-600 dark:text-red-400">{resizePreview.error}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Merge List with pointer drag reorder (capped with +N more so no scrollbar is needed) */}
      {toolId === 'merge' && (() => {
        const { visible: visibleMergePaths, hiddenCount: hiddenMergeCount } = partitionMergePaths(
          values.mergePaths,
          layoutMetrics.maxMergeRows,
        );
        return (
          <div className={compactLayout ? 'space-y-1.5' : 'space-y-2'}>
            <div ref={mergeListRef} className="space-y-1">
              {visibleMergePaths.map((p, idx) => {
                const showDropBefore = dragIdx !== null && dropTargetIdx === idx && dragIdx > idx;
                const showDropAfter = dragIdx !== null && dropTargetIdx === idx && dragIdx < idx;
                return (
                  <div key={`${p}_${idx}`} data-merge-row className="relative py-0.5">
                    {showDropBefore && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-1 -top-0.5 h-0.5 rounded-full bg-[var(--color-primary)]"
                      />
                    )}
                    <div
                      className={`flex items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-[11px] bg-[var(--color-surface)] ${
                        dragIdx === idx
                          ? 'border-[var(--color-primary)] opacity-60'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onPointerDown={(e) => handleMergeHandlePointerDown(e, idx)}
                          onPointerMove={handleMergeHandlePointerMove}
                          onPointerUp={finishMergePointerDrag}
                          onPointerCancel={finishMergePointerDrag}
                          onLostPointerCapture={() => {
                            dragPointerIdRef.current = null;
                            setDragIdx(null);
                            setDropTargetIdx(null);
                          }}
                          aria-label={ui('Drag to reorder')}
                          className="p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] shrink-0 cursor-grab active:cursor-grabbing touch-none"
                        >
                          <GripVertical className="w-3 h-3" />
                        </button>
                        <span className="truncate text-[var(--color-text)]">{idx + 1}. {fileNameOf(p)}</span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveMergeItem(idx, idx - 1)}
                          className="p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] disabled:opacity-30 cursor-pointer"
                          aria-label={ui("Move up")}
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === values.mergePaths.length - 1}
                          onClick={() => moveMergeItem(idx, idx + 1)}
                          className="p-0.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] disabled:opacity-30 cursor-pointer"
                          aria-label={ui("Move down")}
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    {showDropAfter && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-1 -bottom-0.5 h-0.5 rounded-full bg-[var(--color-primary)]"
                      />
                    )}
                  </div>
                );
              })}
              {hiddenMergeCount > 0 && (
                <div className="rounded-md border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-2.5 py-1 text-center text-[11px] font-medium text-[var(--color-text-muted)] tabular-nums">
                  {ui('+{count} more').replace('{count}', String(hiddenMergeCount))}
                </div>
              )}
            </div>
            <input
              type="text"
              value={values.mergeOutputName}
              onChange={(e) => update({ mergeOutputName: e.target.value })}
              placeholder={ui("Output filename (e.g. combined_merged.pdf)")}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
            />
          </div>
        );
      })()}

      {mergeNeedsMoreFiles && (
        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
          {ui('Add at least 2 PDF files to merge.')}
        </p>
      )}

      {progressText && running && (
        <p className="text-[11px] text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] font-medium">
          {progressText}
        </p>
      )}

      {errorMsg && (
        <p className="text-[11px] text-red-600 dark:text-red-400 break-words">{errorMsg}</p>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenInApp}
          className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text)] underline cursor-pointer"
        > {ui("Open in app instead")} </button>
        <button
          type="button"
          disabled={!canRun}
          onClick={() => onRun()}
          className="rounded-lg bg-[#FFB020] hover:bg-[#e89f15] disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer transition"
        >
          {running ? ui('Running...') : ui('Run')}
        </button>
      </div>
    </DraggableModal>
  );
}
