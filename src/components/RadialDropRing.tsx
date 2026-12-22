import { ArrowRight, X } from 'lucide-react';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  RING_SIZE_RADII,
  type RingSizePreset,
  type RingToolKey,
} from '../config/ringSettings';
import { getRingToolsForDroppedFiles } from '../config/ringTools';
import { TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { formatBytes } from '../utils/fileUtils';
import { clampRingToViewport } from './ringGeometry';
import { ToolIcon } from './ToolIcon';

export interface RingDisplayTool<T extends RingToolKey = RingToolKey> {
  id: T;
  shortName: string;
  name?: string;
}

export interface RadialDropRingDemoProps<T extends RingToolKey = RingToolKey> {
  open: boolean;
  center: { x: number; y: number };
  isDragging?: boolean;
  tools: RingDisplayTool<T>[];
  highlightedToolId: T | null;
  centerHighlighted?: boolean;
  centerTitle: string;
  centerSubtitle: string;
  privacyLine?: string;
  sizePreset?: RingSizePreset;
  animationsEnabled?: boolean;
  onHoverTool: (toolId: T | null) => void;
  onSelectTool: (toolId: T) => void;
  onCenterClick?: () => void;
  onClose: () => void;
}

export interface RadialDropRingProps<T extends RingToolKey = RingToolKey> {
  center?: { x: number; y: number };
  demoMode?: RadialDropRingDemoProps<T>;
  onSelectAppTool?: (toolId: ToolId) => void;
}

export function RadialDropRing<T extends RingToolKey = RingToolKey>({
  center,
  demoMode,
  onSelectAppTool,
}: RadialDropRingProps<T>) {
  const ring = useAppStore((s) => s.ring);
  const closeRing = useAppStore((s) => s.closeRing);
  const openTool = useAppStore((s) => s.openTool);
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language);

  const [showAllTools, setShowAllTools] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const isOpen = demoMode ? demoMode.open : ring.open;
  const ringTools: RingDisplayTool<T>[] = useMemo(
    () =>
      demoMode
        ? demoMode.tools
        : (getRingToolsForDroppedFiles(ring.files) as unknown as RingDisplayTool<T>[]),
    [demoMode, ring.files],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setShowAllTools(false);
      setFocusedIdx(0);
      return;
    }
    if (!demoMode) {
      const timer = setTimeout(() => {
        buttonRefs.current[0]?.focus();
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [isOpen, demoMode]);

  useEffect(() => {
    if (!isOpen || demoMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRing();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const next = (focusedIdx + 1) % ringTools.length;
        setFocusedIdx(next);
        buttonRefs.current[next]?.focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = (focusedIdx - 1 + ringTools.length) % ringTools.length;
        setFocusedIdx(prev);
        buttonRefs.current[prev]?.focus();
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < ringTools.length) {
          e.preventDefault();
          setFocusedIdx(idx);
          buttonRefs.current[idx]?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, demoMode, focusedIdx, ringTools.length, closeRing]);

  if (!isOpen || typeof document === 'undefined') return null;

  const baseRadius = demoMode?.sizePreset
    ? RING_SIZE_RADII[demoMode.sizePreset]
    : RING_SIZE_RADII.medium;
  const animationsEnabled = demoMode?.animationsEnabled ?? true;

  const rawCenter = center ?? (demoMode ? demoMode.center : { x: ring.x, y: ring.y });
  const layout = clampRingToViewport(rawCenter.x, rawCenter.y, viewport.vw, viewport.vh, {
    baseRadius,
  });
  const ringRadius = layout.baseRadius;
  const cx = layout.x;
  const cy = layout.y;
  const totalBytes = ring.files.reduce((acc, f) => acc + f.bytes.byteLength, 0);

  const handleSelectTool = (toolId: T | ToolId) => {
    if (demoMode) {
      demoMode.onSelectTool(toolId as T);
      return;
    }
    const appTool = toolId as ToolId;
    if (onSelectAppTool) {
      onSelectAppTool(appTool);
      return;
    }
    openTool(appTool, ring.files.length ? ring.files : undefined);
  };

  const handleClose = () => {
    if (demoMode) demoMode.onClose();
    else closeRing();
  };

  const isDemoDragging = Boolean(demoMode?.isDragging);
  const backdropClass = demoMode
    ? isDemoDragging
      ? 'pointer-events-none fixed inset-0 z-[9990]'
      : 'fixed inset-0 z-[9990] bg-transparent'
    : 'fixed inset-0 z-[9990] bg-black/30 backdrop-blur-[2px]';

  const ringStyle: CSSProperties & { '--ring-scale': number } = {
    left: cx,
    top: cy,
    width: ringRadius * 2 + 116,
    height: ringRadius * 2 + 116,
    '--ring-scale': layout.scale,
    ...(!animationsEnabled
      ? { transform: `translate(-50%, -50%) scale(${layout.scale})` }
      : {}),
  };

  const content = (
    <div
      className={backdropClass}
      onClick={isDemoDragging ? undefined : handleClose}
      role={demoMode ? undefined : 'dialog'}
      aria-modal={demoMode ? undefined : true}
      aria-label={t.ringHint}
    >
      {showAllTools && !demoMode ? (
        <div
          className="win-card win-glass fixed left-1/2 top-1/2 w-[min(92vw,720px)] max-h-[82vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text)]">{t.ringAllTools}</h2>
              <p className="text-xs text-[var(--color-text-muted)] tabular-nums mt-0.5">
                {ring.files.length > 0
                  ? `${ring.files.length} file(s) · ${formatBytes(totalBytes)}`
                  : t.ringHint}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] cursor-pointer"
              aria-label={t.ringCancel}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {TOOLS_CATALOG.map((tool) => {
              const label = t.tools[tool.id]?.name || tool.name;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleSelectTool(tool.id)}
                  className="flex items-center gap-2.5 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-left text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] transition-colors cursor-pointer"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-muted)] text-[var(--color-primary)]">
                    <ToolIcon toolId={tool.id} className="w-4 h-4" />
                  </span>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className={`fixed ${animationsEnabled ? 'animate-ring-in' : ''} ${isDemoDragging ? 'pointer-events-none' : 'pointer-events-auto'}`}
          style={ringStyle}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Subtle orbital ring guide */}
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-[var(--color-primary)]/45 bg-[var(--color-surface)]/15"
            style={{ width: ringRadius * 2, height: ringRadius * 2 }}
          />

          {/* Center hub */}
          <div
            onClick={demoMode?.onCenterClick}
            className={`win-glass absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border shadow-xl flex flex-col items-center justify-center p-3 text-center transition-transform duration-100 ${
              demoMode?.centerHighlighted
                ? 'scale-105 border-[var(--color-primary)] bg-[var(--color-primary)]/15 ring-2 ring-[var(--color-primary)]/40'
                : 'border-[var(--color-border)]'
            } ${
              demoMode?.onCenterClick ? 'cursor-pointer hover:border-[var(--color-primary)]' : ''
            }`}
          >
            <span className="text-xs font-semibold text-[var(--color-text)] truncate max-w-full">
              {demoMode
                ? demoMode.centerTitle
                : ring.files.length === 1
                  ? ring.files[0].name
                  : ring.files.length > 1
                    ? `${ring.files.length} files`
                    : 'DropPDF Ring'}
            </span>
            <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5 truncate max-w-full">
              {demoMode
                ? demoMode.centerSubtitle
                : ring.files.length > 0
                  ? formatBytes(totalBytes)
                  : t.ringHint}
            </span>
            {demoMode?.privacyLine && (
              <span className="text-[9px] font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] mt-0.5">
                {demoMode.privacyLine}
              </span>
            )}
            {!demoMode && (
              <button
                type="button"
                onClick={() => setShowAllTools(true)}
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] cursor-pointer whitespace-nowrap"
              >
                <span>{t.ringAllTools}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClose();
              }}
              className="mt-1 text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
            >
              {t.ringCancel}
            </button>
          </div>

          {/* Radial tool nodes (adapts cleanly 1–8 segments) */}
          {ringTools.map((tool, index) => {
            const angle = (index / ringTools.length) * Math.PI * 2 - Math.PI / 2;
            const nodeX = Math.cos(angle) * ringRadius;
            const nodeY = Math.sin(angle) * ringRadius;
            const localizedName = (t.tools as Record<string, { name?: string }>)[tool.id]?.name;
            const label = localizedName || tool.name || tool.shortName;
            const isHighlighted = demoMode?.highlightedToolId === tool.id;

            return (
              <button
                key={tool.id}
                ref={(el) => {
                  buttonRefs.current[index] = el;
                }}
                type="button"
                data-ring-tool={tool.id}
                aria-label={label}
                aria-pressed={isHighlighted}
                onMouseEnter={() => {
                  if (!isDemoDragging) demoMode?.onHoverTool(tool.id);
                }}
                onMouseLeave={() => {
                  if (!isDemoDragging) demoMode?.onHoverTool(null);
                }}
                onClick={() => handleSelectTool(tool.id)}
                onFocus={() => {
                  setFocusedIdx(index);
                  if (!isDemoDragging) demoMode?.onHoverTool(tool.id);
                }}
                style={{
                  left: `calc(50% + ${nodeX}px)`,
                  top: `calc(50% + ${nodeY}px)`,
                }}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center w-20 h-20 rounded-[14px] border shadow-lg transition-transform duration-100 cursor-pointer p-1.5 focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] ${
                  isHighlighted
                    ? 'scale-110 border-[#0F9D8A] bg-[#0F9D8A] text-white shadow-xl'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary)] hover:scale-105'
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${
                    isHighlighted
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--color-surface-muted)] text-[var(--color-primary)] group-hover:bg-[var(--color-primary)] group-hover:text-white'
                  }`}
                >
                  <ToolIcon toolId={tool.id} className="w-4 h-4" />
                </span>
                <span
                  className={`mt-1 text-[11px] font-medium truncate max-w-[70px] ${
                    isHighlighted ? 'text-white' : 'text-[var(--color-text)]'
                  }`}
                >
                  {tool.shortName}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return createPortal(content, document.body);
}
