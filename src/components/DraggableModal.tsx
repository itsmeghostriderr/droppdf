import { Minus, X } from 'lucide-react';
import { type PointerEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Portal } from './Portal';

interface ModalPosition {
  x: number;
  y: number;
}

interface ActivePointer {
  id: number;
  offsetX: number;
  offsetY: number;
}

function clampPosition(x: number, y: number, width: number, height: number): ModalPosition {
  const margin = 12;
  return {
    x: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
    y: Math.max(margin, Math.min(y, window.innerHeight - height - margin)),
  };
}

export function DraggableModal({
  title,
  subtitle,
  closeLabel,
  onClose,
  children,
  panelClassName = 'w-full max-w-lg p-5',
  contentClassName = 'min-h-0 flex-1 overflow-y-auto',
  backdropClassName = 'bg-black/35',
  onKeyDown,
  onMouseMove,
  ariaLabel,
  closeOnBackdropClick = true,
  closeDisabled = false,
  minimizeLabel,
  onMinimize,
  nativeWindowDrag = false,
  nativeWidth,
  onNativeDragStart,
  onNativeResize,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  panelClassName?: string;
  contentClassName?: string;
  backdropClassName?: string;
  onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  onMouseMove?: () => void;
  ariaLabel?: string;
  closeOnBackdropClick?: boolean;
  closeDisabled?: boolean;
  minimizeLabel?: string;
  onMinimize?: () => void;
  nativeWindowDrag?: boolean;
  nativeWidth?: number;
  onNativeDragStart?: () => void;
  onNativeResize?: (width: number, height: number) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const contentScrollRef = useRef<HTMLDivElement>(null);
  const contentInnerRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<ActivePointer | null>(null);
  const lastNativeSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const onNativeResizeRef = useRef(onNativeResize);
  onNativeResizeRef.current = onNativeResize;
  const [position, setPosition] = useState<ModalPosition | null>(null);
  const [needsScrollFallback, setNeedsScrollFallback] = useState(false);

  useLayoutEffect(() => {
    if (nativeWindowDrag) {
      setPosition(null);
      lastNativeSizeRef.current = { w: 0, h: 0 };
      return;
    }
    setNeedsScrollFallback(false);
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    if (rect.width >= window.innerWidth - 24 || rect.height >= window.innerHeight - 24) {
      setPosition(null);
      return;
    }
    setPosition(
      clampPosition(
        window.innerWidth / 2 - rect.width / 2,
        window.innerHeight / 2 - rect.height / 2,
        rect.width,
        rect.height,
      ),
    );
  }, [nativeWindowDrag]);

  useLayoutEffect(() => {
    if (nativeWindowDrag) return;
    const onResize = () => {
      const panel = panelRef.current;
      if (!panel) return;
      const rect = panel.getBoundingClientRect();
      if (rect.width >= window.innerWidth - 24 || rect.height >= window.innerHeight - 24) {
        setPosition(null);
        return;
      }
      setPosition((current) =>
        current
          ? clampPosition(current.x, current.y, rect.width, rect.height)
          : {
              x: window.innerWidth / 2 - rect.width / 2,
              y: window.innerHeight / 2 - rect.height / 2,
            },
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [nativeWindowDrag]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (nativeWindowDrag) {
      if (!onNativeResizeRef.current) return;
      lastNativeSizeRef.current = { w: 0, h: 0 };
      let rafId = 0;
      let settleTimer: number | null = null;
      let cancelled = false;

      const measureAndReport = () => {
        if (cancelled) return;
        const currentPanel = panelRef.current;
        if (!currentPanel) return;
        const headerEl = headerRef.current;
        const scrollEl = contentScrollRef.current;
        const innerEl = contentInnerRef.current;

        const panelStyle = window.getComputedStyle(currentPanel);
        const chromeY =
          (parseFloat(panelStyle.paddingTop) || 0) +
          (parseFloat(panelStyle.paddingBottom) || 0) +
          (parseFloat(panelStyle.borderTopWidth) || 0) +
          (parseFloat(panelStyle.borderBottomWidth) || 0);
        const headerH = headerEl ? headerEl.getBoundingClientRect().height : 0;

        let contentPadY = 0;
        if (scrollEl) {
          const scrollStyle = window.getComputedStyle(scrollEl);
          contentPadY =
            (parseFloat(scrollStyle.paddingTop) || 0) +
            (parseFloat(scrollStyle.paddingBottom) || 0);
        }

        const innerH = innerEl
          ? Math.max(innerEl.scrollHeight, innerEl.getBoundingClientRect().height)
          : scrollEl
            ? scrollEl.scrollHeight
            : currentPanel.scrollHeight;

        const partsHeight = chromeY + headerH + contentPadY + innerH;
        const naturalPanelHeight = Math.max(
          partsHeight,
          needsScrollFallback ? 0 : currentPanel.getBoundingClientRect().height,
          needsScrollFallback ? 0 : currentPanel.scrollHeight,
        );

        const w = Math.ceil(nativeWidth || currentPanel.getBoundingClientRect().width || 380);
        // +6px safety cushion ensures 125%/150% DPI fractional rounding never triggers a 1px scrollbar.
        const h = Math.ceil(naturalPanelHeight + 6);

        const maxScreenH = Math.max(220, (window.screen?.availHeight || window.innerHeight || 900) - 24);
        const hitScreenCap =
          h > maxScreenH && window.innerHeight > 120 && h > window.innerHeight + 2;
        setNeedsScrollFallback((prev) => (prev === hitScreenCap ? prev : hitScreenCap));

        const prev = lastNativeSizeRef.current;
        if (w > 0 && h > 0 && (Math.abs(w - prev.w) >= 1 || Math.abs(h - prev.h) >= 1)) {
          lastNativeSizeRef.current = { w, h };
          onNativeResizeRef.current?.(w, h);
        }
      };

      const scheduleReport = () => {
        if (cancelled) return;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(measureAndReport);
        if (settleTimer !== null) window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(measureAndReport, 60);
      };

      measureAndReport();
      scheduleReport();

      const observer = new ResizeObserver(scheduleReport);
      observer.observe(panel);
      if (headerRef.current) observer.observe(headerRef.current);
      if (contentInnerRef.current) observer.observe(contentInnerRef.current);

      const mutationObserver = new MutationObserver(scheduleReport);
      if (contentInnerRef.current) {
        mutationObserver.observe(contentInnerRef.current, {
          childList: true,
          subtree: true,
          attributes: true,
          characterData: true,
        });
      }
      if (headerRef.current) {
        mutationObserver.observe(headerRef.current, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      }

      window.addEventListener('resize', scheduleReport);
      const fonts = document.fonts;
      if (fonts) {
        void fonts.ready.then(scheduleReport);
        fonts.addEventListener?.('loadingdone', scheduleReport);
      }

      return () => {
        cancelled = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (settleTimer !== null) window.clearTimeout(settleTimer);
        observer.disconnect();
        mutationObserver.disconnect();
        window.removeEventListener('resize', scheduleReport);
        fonts?.removeEventListener?.('loadingdone', scheduleReport);
      };
    }
    const observer = new ResizeObserver(() => {
      const rect = panel.getBoundingClientRect();
      if (rect.width >= window.innerWidth - 24 || rect.height >= window.innerHeight - 24) {
        setPosition(null);
        return;
      }
      setPosition((current) => {
        if (!current) return current;
        const next = clampPosition(current.x, current.y, rect.width, rect.height);
        return next.x === current.x && next.y === current.y ? current : next;
      });
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [nativeWindowDrag, nativeWidth, needsScrollFallback]);

  const isInteractiveTarget = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(
      target.closest('button, a, input, select, textarea, [contenteditable="true"], [data-no-modal-drag]'),
    );

  const handleNativeHeaderMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!nativeWindowDrag || event.button !== 0 || isInteractiveTarget(event.target)) return;
    if (onNativeDragStart) {
      onNativeDragStart();
      return;
    }
    const tauri = (window as unknown as {
      __TAURI__?: {
        window?: { getCurrentWindow?: () => { startDragging?: () => Promise<void> } };
        core?: { invoke?: (cmd: string) => Promise<unknown> };
      };
    }).__TAURI__;
    const currentWin = tauri?.window?.getCurrentWindow?.();
    if (currentWin && typeof currentWin.startDragging === 'function') {
      void currentWin.startDragging().catch(() => {
        void tauri?.core?.invoke?.('plugin:window|start_dragging')?.catch(() => {});
      });
    } else {
      void tauri?.core?.invoke?.('plugin:window|start_dragging')?.catch(() => {});
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (nativeWindowDrag) return;
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (isInteractiveTarget(event.target)) return;

    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect || rect.width >= window.innerWidth - 24 || rect.height >= window.innerHeight - 24) return;
    activePointer.current = {
      id: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = activePointer.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    event.stopPropagation();
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    setPosition(
      clampPosition(
        event.clientX - pointer.offsetX,
        event.clientY - pointer.offsetY,
        rect.width,
        rect.height,
      ),
    );
  };

  const stopDragging = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointer.current?.id !== event.pointerId) return;
    activePointer.current = null;
    event.stopPropagation();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const headerNode = (
    <div
      ref={headerRef}
      className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--color-border)] pb-3 cursor-move touch-none select-none"
      onMouseDown={nativeWindowDrag ? handleNativeHeaderMouseDown : undefined}
      onPointerDown={nativeWindowDrag ? undefined : handlePointerDown}
      onPointerMove={nativeWindowDrag ? undefined : handlePointerMove}
      onPointerUp={nativeWindowDrag ? undefined : stopDragging}
      onPointerCancel={nativeWindowDrag ? undefined : stopDragging}
      onLostPointerCapture={
        nativeWindowDrag
          ? undefined
          : () => {
              activePointer.current = null;
            }
      }
    >
      <div className="min-w-0 pointer-events-none">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">{title}</h2>
        {subtitle && <div className="mt-0.5 text-xs text-[var(--color-text-muted)]">{subtitle}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {onMinimize && (
          <button
            type="button"
            onClick={onMinimize}
            className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] cursor-pointer"
            aria-label={minimizeLabel}
          >
            <Minus className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          disabled={closeDisabled}
          onClick={closeDisabled ? undefined : onClose}
          className="shrink-0 rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--color-text-muted)] cursor-pointer"
          aria-label={closeLabel}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  if (nativeWindowDrag) {
    const nativeWidthClasses: Record<number, string> = {
      340: 'w-[340px]',
      360: 'w-[360px]',
      380: 'w-[380px]',
      400: 'w-[400px]',
      420: 'w-[420px]',
      440: 'w-[440px]',
      460: 'w-[460px]',
      480: 'w-[480px]',
    };
    const panelTokens = panelClassName
      .split(/\s+/)
      .filter(
        (c) =>
          c &&
          c !== 'win-glass' &&
          c !== 'w-full' &&
          !c.startsWith('shadow-') &&
          !c.startsWith('max-w-'),
      );
    const hasCustomPadding = panelTokens.some((c) => /^p(?:[xytrbl])?-/.test(c));
    const widthClass =
      (nativeWidth ? nativeWidthClasses[Math.round(nativeWidth)] : undefined) || 'w-[380px]';
    const cleanPanelClasses = panelTokens.join(' ');
    const scrollTokens = new Set([
      'min-h-0',
      'flex-1',
      'overflow-y-auto',
      'overflow-auto',
      'overflow-hidden',
    ]);
    const contentTokens = contentClassName.split(/\s+/).filter(Boolean);
    const innerContentClasses = contentTokens.filter((c) => !scrollTokens.has(c)).join(' ');
    const outerScrollClasses = contentTokens.filter((c) => scrollTokens.has(c)).join(' ');
    return (
      <div
        ref={panelRef}
        className={`win-card flex max-w-full flex-col overflow-x-hidden shadow-none ${
          needsScrollFallback ? 'max-h-screen overflow-y-hidden' : ''
        } ${hasCustomPadding ? '' : 'p-4'} ${widthClass} ${cleanPanelClasses}`}
        onClick={(event) => event.stopPropagation()}
        onDragStart={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        onMouseMove={onMouseMove}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
      >
        {headerNode}
        <div
          ref={contentScrollRef}
          className={`pt-3 ${
            needsScrollFallback
              ? outerScrollClasses || 'min-h-0 flex-1 overflow-y-auto'
              : 'overflow-visible'
          }`}
        >
          <div ref={contentInnerRef} className={innerContentClasses}>
            {children}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Portal>
      <div
        className={`fixed inset-0 z-[9991] flex items-center justify-center p-3 ${backdropClassName}`}
        onClick={(event) => {
          event.stopPropagation();
          if (closeOnBackdropClick && !closeDisabled) onClose();
        }}
        onPointerDown={(event) => event.stopPropagation()}
        role="presentation"
      >
        <div
          ref={panelRef}
          className={`win-card win-glass fixed flex max-h-[calc(100dvh-24px)] flex-col overflow-hidden ${panelClassName}`}
          style={
            position
              ? { left: position.x, top: position.y, width: 'calc(100vw - 24px)' }
              : {
                  left: '50%',
                  top: '50%',
                  width: 'calc(100vw - 24px)',
                  transform: 'translate(-50%, -50%)',
                }
          }
          onClick={(event) => event.stopPropagation()}
          onDragStart={(event) => event.preventDefault()}
          onKeyDown={onKeyDown}
          onMouseMove={onMouseMove}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
        >
          {headerNode}
          <div className={`pt-3 ${contentClassName}`}>{children}</div>
        </div>
      </div>
    </Portal>
  );
}
