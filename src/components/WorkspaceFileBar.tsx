import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, Clock, FilePlus2, FileText, GripVertical, Image as ImageIcon, RefreshCw, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ToolDefinition } from '../engine/toolsCatalog';
import { getComponentCopy } from '../i18n/componentCopy';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import {
  filterCompatibleRecents,
  useWorkspaceStore,
  type WorkFile,
} from '../store/useWorkspaceStore';
import { formatBytes } from '../utils/fileUtils';

export interface WorkspaceFileBarProps {
  tool: ToolDefinition;
  /** Currently active files in this tool's workspace slot (already compatibility-filtered). */
  workFiles: WorkFile[];
  /** True for Merge / Images to PDF multi-file list mode. */
  isMultiList: boolean;
  /** Optional thumbnail preview URL for the primary file. */
  primaryThumbnail?: string | null;
  /** Optional measured PDF page count for the primary file. */
  primaryPageCount?: number;
  /** Called when the user selects file(s) from the picker or drop to replace existing file(s). */
  onReplaceFiles: (files: File[]) => void;
  /** Called when the user appends file(s) to a multi-file list. */
  onAddFiles: (files: File[]) => void;
  /** Called when the user picks an item from the Recent dropdown. */
  onPickRecent: (id: string, append: boolean) => void;
  /** Called when the user removes a file by its WorkFile id. */
  onRemoveFile: (id: string) => void;
  /** Called when the user clears all files for this tool. */
  onClearAll: () => void;
  /** Called to move an item up/down inside a multi-file list. */
  onMoveFile?: (index: number, dir: -1 | 1) => void;
  /** Called to reorder an item via drag-and-drop inside a multi-file list. */
  onReorderFile?: (from: number, to: number) => void;
}

export function WorkspaceFileBar({
  tool,
  workFiles,
  isMultiList,
  primaryThumbnail,
  primaryPageCount,
  onReplaceFiles,
  onAddFiles,
  onPickRecent,
  onRemoveFile,
  onClearAll,
  onMoveFile,
  onReorderFile,
}: WorkspaceFileBarProps) {
  const language = useAppStore((s) => s.language);
  const translations = getTranslations(language);
  const ws = translations.workspace;
  const copy = getComponentCopy(language);
  const recents = useWorkspaceStore((s) => s.recents);
  const compatibleRecents = filterCompatibleRecents(recents, tool.acceptKinds);

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const appendInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const [recentOpen, setRecentOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);

  const handleRowPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (!onReorderFile) return;
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.stopPropagation();
    event.preventDefault();
    dragPointerIdRef.current = event.pointerId;
    setDragIdx(idx);
    setDropTargetIdx(idx);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleRowPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragPointerIdRef.current !== event.pointerId || dragIdx === null) return;
    event.stopPropagation();
    const listEl = listRef.current;
    if (!listEl) return;
    const rows = Array.from(listEl.querySelectorAll<HTMLElement>('[data-file-row]'));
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

  const finishRowPointerDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragPointerIdRef.current !== event.pointerId) return;
    event.stopPropagation();
    if (
      onReorderFile &&
      dragIdx !== null &&
      dropTargetIdx !== null &&
      dragIdx !== dropTargetIdx
    ) {
      onReorderFile(dragIdx, dropTargetIdx);
    }
    dragPointerIdRef.current = null;
    setDragIdx(null);
    setDropTargetIdx(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  useEffect(() => {
    if (!recentOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setRecentOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [recentOpen]);

  const handleReplaceInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only replace if the user actually chose file(s); Cancel keeps the old file untouched.
    const list = e.target.files;
    if (list && list.length > 0) {
      onReplaceFiles(Array.from(list));
    }
    e.target.value = '';
  };

  const handleAppendInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (list && list.length > 0) {
      onAddFiles(Array.from(list));
    }
    e.target.value = '';
  };

  const renderRecentDropdown = (append: boolean) => (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setRecentOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
        aria-haspopup="listbox"
        aria-expanded={recentOpen}
      >
        <Clock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
        <span>{ws.recent}</span>
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>

      {recentOpen && (
        <div
          role="listbox"
          className="absolute end-0 top-full z-40 mt-1.5 w-64 max-w-[calc(100vw-48px)] max-h-60 overflow-y-auto rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg p-1"
        >
          {compatibleRecents.length === 0 ? (
            <div className="px-2.5 py-2 text-[11px] text-[var(--color-text-muted)]">
              {ws.noCompatibleRecents}
            </div>
          ) : (
            compatibleRecents.map((item) => (
              <button
                key={item.id}
                type="button"
                role="option"
                onClick={() => {
                  setRecentOpen(false);
                  onPickRecent(item.id, append);
                }}
                className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-start hover:bg-[var(--color-surface-muted)] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--color-text)] truncate">
                    {item.name}
                  </p>
                  <p className="text-[10px] text-[var(--color-text-muted)] tabular-nums">
                    {formatBytes(item.size)}
                    {item.pageCount ? ` · ${item.pageCount} ${ws.pagesLabel}` : ''}
                    {item.missing ? ` · ${ws.fileNotFound}` : ''}
                  </p>
                </div>
                <span className="text-[10px] uppercase font-medium text-[var(--color-primary)] shrink-0">
                  {item.kind}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  const primary = workFiles[0];
  const acceptAttr = tool.accepts;

  return (
    <div className="space-y-2">
      <input
        ref={replaceInputRef}
        type="file"
        accept={acceptAttr}
        multiple={isMultiList}
        onChange={handleReplaceInput}
        className="hidden"
        data-testid="workspace-replace-input"
      />
      <input
        ref={appendInputRef}
        type="file"
        accept={acceptAttr}
        multiple={tool.allowMultiple}
        onChange={handleAppendInput}
        className="hidden"
        data-testid="workspace-append-input"
      />

      {/* Toolbar row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--color-text)]">
          {ws.currentFilesLabel} ({workFiles.length})
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {isMultiList ? (
            <>
              <button
                type="button"
                onClick={() => appendInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                <span>{ws.addMore}</span>
              </button>
              <button
                type="button"
                onClick={() => replaceInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                <span>{ws.startNewList}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => replaceInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{ws.newFile}</span>
            </button>
          )}
          {renderRecentDropdown(isMultiList)}
        </div>
      </div>

      {/* Empty state drop zone */}
      {workFiles.length === 0 ? (
        <button
          type="button"
          onClick={() => replaceInputRef.current?.click()}
          className="w-full rounded-[12px] border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg)] py-8 px-4 text-center hover:border-[var(--color-primary)] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--color-text)]">{ws.dropHint}</p>
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
            {ws.acceptedLabel}: {tool.acceptKinds.join(', ').toUpperCase()}
          </p>
        </button>
      ) : !isMultiList && primary ? (
        /* Single-file shared workspace card */
        <div
          className={`flex items-center gap-3 rounded-[12px] border p-2.5 ${
            primary.missing
              ? 'border-amber-500/40 bg-amber-500/8'
              : 'border-[var(--color-primary)]/35 bg-[var(--color-bg)]'
          }`}
        >
          <div className="h-12 w-10 shrink-0 overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center">
            {primaryThumbnail || primary.thumbnail ? (
              <img
                src={primaryThumbnail || primary.thumbnail}
                alt={primary.name}
                className="h-full w-full object-cover"
              />
            ) : primary.kind === 'image' ? (
              <ImageIcon className="w-4 h-4 text-[var(--color-primary)]" />
            ) : (
              <FileText className="w-4 h-4 text-[var(--color-primary)]" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--color-text)] truncate">
              {primary.name}
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
              {formatBytes(primary.size)}
              {(primaryPageCount ?? primary.pageCount)
                ? ` · ${primaryPageCount ?? primary.pageCount} ${ws.pagesLabel}`
                : ''}
            </p>
            {primary.missing && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3 h-3" />
                <span>{ws.fileNotFound}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onRemoveFile(primary.id)}
            className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:text-red-600 hover:bg-[var(--color-surface-muted)] cursor-pointer shrink-0"
            aria-label={ws.remove}
            title={ws.remove}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        /* Multi-file list */
        <div ref={listRef} className="space-y-1.5 max-h-48 overflow-y-auto pe-1">
          {workFiles.map((file, idx) => {
            const isDragging = dragIdx === idx;
            const showDropBefore =
              dragIdx !== null && dropTargetIdx === idx && idx < dragIdx;
            const showDropAfter =
              dragIdx !== null && dropTargetIdx === idx && idx > dragIdx;
            return (
              <div key={file.id} data-file-row={idx} className="relative">
                {showDropBefore && (
                  <div className="absolute inset-x-0 -top-1 h-0.5 rounded-full bg-[var(--color-primary)] pointer-events-none z-10" />
                )}
                <div
                  className={`flex items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 transition-opacity ${
                    isDragging ? 'opacity-50' : ''
                  } ${
                    file.missing
                      ? 'border-amber-500/40 bg-amber-500/8'
                      : 'border-[var(--color-border)] bg-[var(--color-bg)]'
                  }`}
                >
                  {onReorderFile && workFiles.length > 1 && (
                    <button
                      type="button"
                      onPointerDown={(e) => handleRowPointerDown(e, idx)}
                      onPointerMove={handleRowPointerMove}
                      onPointerUp={finishRowPointerDrag}
                      onPointerCancel={finishRowPointerDrag}
                      className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-muted)] cursor-grab active:cursor-grabbing touch-none shrink-0"
                      aria-label={getUiText(language, 'Drag to reorder')}
                      title={getUiText(language, 'Drag to reorder')}
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[var(--color-text)] truncate">
                      {file.name}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                      {formatBytes(file.size)}
                      {file.pageCount ? ` · ${file.pageCount} ${ws.pagesLabel}` : ''}
                      {file.missing ? ` · ${ws.fileNotFound}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onMoveFile && workFiles.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveFile(idx, -1)}
                          className="rounded p-1 hover:bg-[var(--color-surface-muted)] disabled:opacity-30 cursor-pointer"
                          aria-label={copy.moveUp}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === workFiles.length - 1}
                          onClick={() => onMoveFile(idx, 1)}
                          className="rounded p-1 hover:bg-[var(--color-surface-muted)] disabled:opacity-30 cursor-pointer"
                          aria-label={copy.moveDown}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveFile(file.id)}
                      className="rounded p-1 text-[var(--color-text-muted)] hover:text-red-600 cursor-pointer"
                      aria-label={ws.remove}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {showDropAfter && (
                  <div className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-[var(--color-primary)] pointer-events-none z-10" />
                )}
              </div>
            );
          })}
          {workFiles.length > 1 && (
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={onClearAll}
                className="text-[11px] text-[var(--color-text-muted)] hover:text-red-600 cursor-pointer"
              >
                {copy.removeAll}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
