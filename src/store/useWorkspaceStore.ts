import { create } from 'zustand';
import { isTauriRuntime } from '../engine/native';
import { detectFileKind } from '../engine/toolsCatalog';
import type { EngineFileInput, OutputFile, ToolId } from '../engine/types';
import type { PlatformBridge } from '../platform/types';

export type WorkFileKind = 'pdf' | 'image' | 'office' | 'other';

export type WorkFileSource =
  | { type: 'web'; file: File }
  | { type: 'desktop'; path: string }
  | { type: 'result'; file: OutputFile };

export interface WorkFile {
  id: string;
  name: string;
  size: number;
  kind: WorkFileKind;
  mimeType: string;
  source: WorkFileSource;
  pageCount?: number;
  thumbnail?: string;
  addedAt: number;
  missing?: boolean;
}

export interface PendingToolOptions {
  toolId: ToolId;
  options: Record<string, unknown>;
}

interface PersistedDesktopRecent {
  id: string;
  name: string;
  size: number;
  kind: WorkFileKind;
  mimeType: string;
  path: string;
  pageCount?: number;
  addedAt: number;
}

export const DESKTOP_RECENTS_STORAGE_KEY = 'droppdf.desktopRecents';
export const MAX_WORKSPACE_RECENTS = 10;

let idCounter = 1;
function nextWorkFileId(): string {
  return `wf_${Date.now()}_${idCounter++}`;
}

export function guessMimeFromName(name: string, fallback = 'application/octet-stream'): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) return 'image/heic';
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  if (lower.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (lower.endsWith('.ppt')) return 'application/vnd.ms-powerpoint';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return 'text/plain';
  return fallback;
}

export function extractFileNameFromPath(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

function workFileDedupKey(file: WorkFile): string {
  if (file.source.type === 'desktop') {
    return `path:${file.source.path.toLowerCase()}`;
  }
  return `${file.source.type}:${file.name.toLowerCase()}:${file.size}:${file.kind}`;
}

function mergeRecents(existing: WorkFile[], incoming: WorkFile[]): WorkFile[] {
  const combined = [...incoming.slice().reverse(), ...existing];
  const seen = new Set<string>();
  const out: WorkFile[] = [];
  for (const item of combined) {
    const key = workFileDedupKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= MAX_WORKSPACE_RECENTS) break;
  }
  return out;
}

function persistDesktopRecents(recents: WorkFile[]): void {
  if (typeof window === 'undefined' || !isTauriRuntime()) return;
  try {
    const desktopOnly: PersistedDesktopRecent[] = recents
      .filter((r): r is WorkFile & { source: { type: 'desktop'; path: string } } => r.source.type === 'desktop')
      .slice(0, MAX_WORKSPACE_RECENTS)
      .map((r) => ({
        id: r.id,
        name: r.name,
        size: r.size,
        kind: r.kind,
        mimeType: r.mimeType,
        path: r.source.path,
        pageCount: r.pageCount,
        addedAt: r.addedAt,
      }));
    window.localStorage.setItem(DESKTOP_RECENTS_STORAGE_KEY, JSON.stringify(desktopOnly));
  } catch {
    // ignore storage errors
  }
}

export function loadPersistedDesktopRecents(): WorkFile[] {
  if (typeof window === 'undefined' || !isTauriRuntime()) return [];
  try {
    const raw = window.localStorage.getItem(DESKTOP_RECENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PersistedDesktopRecent[];
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_WORKSPACE_RECENTS).map((r) => ({
      id: r.id || nextWorkFileId(),
      name: r.name || extractFileNameFromPath(r.path),
      size: typeof r.size === 'number' ? r.size : 0,
      kind: r.kind || detectFileKind(r.name || r.path, r.mimeType || ''),
      mimeType: r.mimeType || guessMimeFromName(r.name || r.path),
      source: { type: 'desktop', path: r.path },
      pageCount: r.pageCount,
      addedAt: typeof r.addedAt === 'number' ? r.addedAt : Date.now(),
    }));
  } catch {
    return [];
  }
}

export function createWorkFileFromFile(file: File, extra?: Partial<WorkFile>): WorkFile {
  const mimeType = file.type || guessMimeFromName(file.name);
  return {
    id: nextWorkFileId(),
    name: file.name,
    size: file.size,
    kind: detectFileKind(file.name, mimeType),
    mimeType,
    source: { type: 'web', file },
    addedAt: Date.now(),
    ...extra,
  };
}

export function createWorkFileFromDesktopPath(
  filePath: string,
  meta?: { name?: string; size?: number; mimeType?: string; pageCount?: number },
): WorkFile {
  const name = meta?.name || extractFileNameFromPath(filePath);
  const mimeType = meta?.mimeType || guessMimeFromName(name);
  return {
    id: nextWorkFileId(),
    name,
    size: meta?.size ?? 0,
    kind: detectFileKind(name, mimeType),
    mimeType,
    source: { type: 'desktop', path: filePath },
    pageCount: meta?.pageCount,
    addedAt: Date.now(),
  };
}

export function createWorkFileFromOutput(outputFile: OutputFile): WorkFile {
  const mimeType = outputFile.mimeType || guessMimeFromName(outputFile.name);
  return {
    id: nextWorkFileId(),
    name: outputFile.name,
    size: outputFile.bytes.byteLength,
    kind: detectFileKind(outputFile.name, mimeType),
    mimeType,
    source: { type: 'result', file: outputFile },
    addedAt: Date.now(),
  };
}

export function createWorkFileFromEngineInput(input: EngineFileInput): WorkFile {
  const mimeType = input.mimeType || guessMimeFromName(input.name);
  return {
    id: nextWorkFileId(),
    name: input.name,
    size: input.bytes.byteLength,
    kind: detectFileKind(input.name, mimeType),
    mimeType,
    source: { type: 'result', file: input },
    addedAt: Date.now(),
  };
}

export function isWorkFileCompatible(
  file: Pick<WorkFile, 'kind'>,
  acceptKinds: ('pdf' | 'image' | 'office')[],
): boolean {
  if (file.kind === 'other') return acceptKinds.length >= 3;
  return acceptKinds.includes(file.kind);
}

export function filterCompatibleRecents(
  recents: WorkFile[],
  acceptKinds: ('pdf' | 'image' | 'office')[],
): WorkFile[] {
  return recents.filter((f) => isWorkFileCompatible(f, acceptKinds));
}

export interface WorkspaceSnapshot {
  currentPdf: WorkFile | null;
  currentPdfs: WorkFile[];
  currentImage: WorkFile | null;
  currentImages: WorkFile[];
  currentOffice: WorkFile | null;
}

/**
 * Resolves which workspace file(s) should preload when opening a tool.
 * Never returns incompatible file types.
 */
export function resolvePreloadForTool(
  state: WorkspaceSnapshot,
  acceptKinds: ('pdf' | 'image' | 'office')[],
  allowMultipleList: boolean,
): WorkFile[] {
  if (allowMultipleList) {
    if (acceptKinds.includes('pdf') && state.currentPdfs.length > 0) {
      return state.currentPdfs;
    }
    if (acceptKinds.includes('image') && state.currentImages.length > 0) {
      return state.currentImages;
    }
  }
  const candidates = [state.currentPdf, state.currentImage, state.currentOffice].filter(
    (f): f is WorkFile => Boolean(f && isWorkFileCompatible(f, acceptKinds)),
  );
  if (candidates.length === 0) return [];
  // Prefer the most recently added compatible file when a tool accepts multiple kinds (e.g. OCR / Base64)
  candidates.sort((a, b) => b.addedAt - a.addedAt);
  return [candidates[0]];
}

/**
 * Pure helper enforcing: cancelling the file picker (empty selection) keeps the existing file(s).
 */
export function applyFilePickerSelection<T>(
  current: T[],
  picked: T[] | null | undefined,
  mode: 'replace' | 'append',
): T[] {
  if (!picked || picked.length === 0) return current;
  return mode === 'append' ? [...current, ...picked] : picked;
}

/**
 * Loads bytes on demand from a WorkFile source.
 * - Web: reads the live File handle in memory without duplicating to disk.
 * - Desktop: verifies path exists and reads bytes via the platform API.
 * - Result: returns the existing OutputFile bytes directly.
 */
export async function workFileToEngineInput(
  workFile: WorkFile,
  platform: Pick<PlatformBridge, 'isDesktop' | 'readFilesFromPaths' | 'fileExists'>,
): Promise<{ input: EngineFileInput | null; missing: boolean }> {
  if (workFile.source.type === 'web') {
    const ab = await workFile.source.file.arrayBuffer();
    return {
      input: {
        name: workFile.name,
        mimeType: workFile.mimeType || guessMimeFromName(workFile.name),
        bytes: new Uint8Array(ab),
      },
      missing: false,
    };
  }
  if (workFile.source.type === 'result') {
    return {
      input: {
        name: workFile.source.file.name,
        mimeType: workFile.source.file.mimeType || guessMimeFromName(workFile.name),
        bytes: workFile.source.file.bytes,
      },
      missing: false,
    };
  }
  // Desktop path
  const filePath = workFile.source.path;
  if (platform.fileExists) {
    const exists = await platform.fileExists(filePath).catch(() => false);
    if (!exists) {
      return { input: null, missing: true };
    }
  }
  if (!platform.readFilesFromPaths) {
    return { input: null, missing: true };
  }
  try {
    const files = await platform.readFilesFromPaths([filePath]);
    if (!files || files.length === 0) {
      return { input: null, missing: true };
    }
    const f = files[0];
    const ab = await f.arrayBuffer();
    return {
      input: {
        name: f.name || workFile.name,
        mimeType: f.type || workFile.mimeType || guessMimeFromName(f.name || workFile.name),
        bytes: new Uint8Array(ab),
      },
      missing: false,
    };
  } catch {
    return { input: null, missing: true };
  }
}

export interface WorkspaceStoreState {
  currentPdf: WorkFile | null;
  currentPdfs: WorkFile[];
  currentImage: WorkFile | null;
  currentImages: WorkFile[];
  currentOffice: WorkFile | null;
  recents: WorkFile[];
  pendingToolOptions: PendingToolOptions | null;

  setCurrent: (kind: WorkFileKind, files: WorkFile[]) => void;
  addToCurrent: (kind: WorkFileKind, files: WorkFile[]) => void;
  replaceCurrent: (kind: WorkFileKind, file: WorkFile) => void;
  clearCurrent: (kind: WorkFileKind) => void;
  removeFromList: (kind: WorkFileKind, id: string) => void;
  useResultAsCurrent: (outputFile: OutputFile) => WorkFile;
  pickFromRecents: (id: string, acceptKinds?: ('pdf' | 'image' | 'office')[], appendList?: boolean) => WorkFile | null;
  clearRecents: () => void;
  markFileMissing: (id: string, missing: boolean) => void;
  updateFileMeta: (id: string, patch: Partial<Pick<WorkFile, 'pageCount' | 'thumbnail' | 'missing' | 'size'>>) => void;
  setPendingToolOptions: (toolId: ToolId, options: Record<string, unknown>) => void;
  consumePendingToolOptions: (toolId: ToolId) => Record<string, unknown> | null;
  resetAll: () => void;
}

function patchItem(item: WorkFile | null, id: string, patch: Partial<WorkFile>): WorkFile | null {
  if (!item || item.id !== id) return item;
  return { ...item, ...patch };
}

function patchList(list: WorkFile[], id: string, patch: Partial<WorkFile>): WorkFile[] {
  return list.map((f) => (f.id === id ? { ...f, ...patch } : f));
}

export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => ({
  currentPdf: null,
  currentPdfs: [],
  currentImage: null,
  currentImages: [],
  currentOffice: null,
  recents: loadPersistedDesktopRecents(),
  pendingToolOptions: null,

  setCurrent: (kind, files) =>
    set((s) => {
      if (files.length === 0) {
        if (kind === 'pdf') return { currentPdf: null, currentPdfs: [] };
        if (kind === 'image') return { currentImage: null, currentImages: [] };
        if (kind === 'office') return { currentOffice: null };
        return {};
      }
      const nextRecents = mergeRecents(s.recents, files);
      persistDesktopRecents(nextRecents);
      if (kind === 'pdf') {
        return { currentPdf: files[0], currentPdfs: files.slice(), recents: nextRecents };
      }
      if (kind === 'image') {
        return { currentImage: files[0], currentImages: files.slice(), recents: nextRecents };
      }
      if (kind === 'office') {
        return { currentOffice: files[0], recents: nextRecents };
      }
      return { recents: nextRecents };
    }),

  addToCurrent: (kind, files) =>
    set((s) => {
      if (files.length === 0) return {};
      const nextRecents = mergeRecents(s.recents, files);
      persistDesktopRecents(nextRecents);
      if (kind === 'pdf') {
        const nextList = [...s.currentPdfs, ...files];
        return {
          currentPdf: s.currentPdf || nextList[0] || null,
          currentPdfs: nextList,
          recents: nextRecents,
        };
      }
      if (kind === 'image') {
        const nextList = [...s.currentImages, ...files];
        return {
          currentImage: s.currentImage || nextList[0] || null,
          currentImages: nextList,
          recents: nextRecents,
        };
      }
      if (kind === 'office') {
        return { currentOffice: files[files.length - 1], recents: nextRecents };
      }
      return { recents: nextRecents };
    }),

  replaceCurrent: (kind, file) =>
    set((s) => {
      const nextRecents = mergeRecents(s.recents, [file]);
      persistDesktopRecents(nextRecents);
      if (kind === 'pdf') {
        return { currentPdf: file, currentPdfs: [file], recents: nextRecents };
      }
      if (kind === 'image') {
        return { currentImage: file, currentImages: [file], recents: nextRecents };
      }
      if (kind === 'office') {
        return { currentOffice: file, recents: nextRecents };
      }
      return { recents: nextRecents };
    }),

  clearCurrent: (kind) =>
    set(() => {
      if (kind === 'pdf') return { currentPdf: null, currentPdfs: [] };
      if (kind === 'image') return { currentImage: null, currentImages: [] };
      if (kind === 'office') return { currentOffice: null };
      return {};
    }),

  removeFromList: (kind, id) =>
    set((s) => {
      if (kind === 'pdf') {
        const nextList = s.currentPdfs.filter((f) => f.id !== id);
        return { currentPdfs: nextList, currentPdf: nextList[0] || null };
      }
      if (kind === 'image') {
        const nextList = s.currentImages.filter((f) => f.id !== id);
        return { currentImages: nextList, currentImage: nextList[0] || null };
      }
      if (kind === 'office' && s.currentOffice?.id === id) {
        return { currentOffice: null };
      }
      return {};
    }),

  useResultAsCurrent: (outputFile) => {
    const wf = createWorkFileFromOutput(outputFile);
    get().replaceCurrent(wf.kind, wf);
    return wf;
  },

  pickFromRecents: (id, acceptKinds, appendList = false) => {
    const state = get();
    const item = state.recents.find((r) => r.id === id);
    if (!item) return null;
    if (acceptKinds && !isWorkFileCompatible(item, acceptKinds)) return null;
    const bumped: WorkFile = { ...item, addedAt: Date.now() };
    if (appendList && (bumped.kind === 'pdf' || bumped.kind === 'image')) {
      get().addToCurrent(bumped.kind, [bumped]);
    } else {
      get().replaceCurrent(bumped.kind, bumped);
    }
    return bumped;
  },

  clearRecents: () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(DESKTOP_RECENTS_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    set({ recents: [] });
  },

  markFileMissing: (id, missing) =>
    get().updateFileMeta(id, { missing }),

  updateFileMeta: (id, patch) =>
    set((s) => {
      const nextRecents = patchList(s.recents, id, patch);
      persistDesktopRecents(nextRecents);
      return {
        currentPdf: patchItem(s.currentPdf, id, patch),
        currentPdfs: patchList(s.currentPdfs, id, patch),
        currentImage: patchItem(s.currentImage, id, patch),
        currentImages: patchList(s.currentImages, id, patch),
        currentOffice: patchItem(s.currentOffice, id, patch),
        recents: nextRecents,
      };
    }),

  setPendingToolOptions: (toolId, options) =>
    set({ pendingToolOptions: { toolId, options } }),

  consumePendingToolOptions: (toolId) => {
    const pending = get().pendingToolOptions;
    if (!pending || pending.toolId !== toolId) return null;
    set({ pendingToolOptions: null });
    return pending.options;
  },

  resetAll: () =>
    set({
      currentPdf: null,
      currentPdfs: [],
      currentImage: null,
      currentImages: [],
      currentOffice: null,
      recents: [],
      pendingToolOptions: null,
    }),
}));
