import type { RingDiagnostics, RingFileGroup, RingSettings, RingToolKey } from '../config/ringSettings';
import type { OutputFile } from '../engine/types';

export interface RingOverlayShowPayload {
  files: string[];
  fileGroup: RingFileGroup;
  cursorX: number;
  cursorY: number;
  settings: RingSettings;
  preselectedTool?: RingToolKey | null;
}

export interface OverlayDragPayload {
  type: 'enter' | 'over' | 'drop' | 'leave';
  paths?: string[];
  x?: number;
  y?: number;
  rawX?: number;
  rawY?: number;
  scaleFactor?: number;
}

export interface LaunchRequestPayload {
  paths: string[];
  toolId?: RingToolKey | null;
  options?: Record<string, unknown>;
}

export interface OpenToolWithFilesPayload {
  toolId: RingToolKey;
  paths: string[];
  options?: Record<string, unknown>;
}

export interface NativeOfficeConvertResponse {
  status: 'converted' | 'unavailable' | 'failed';
  engineUsed?: 'microsoft-office' | 'libreoffice' | null;
  detail?: string | null;
  pdfBytes?: number[] | null;
  isStoreBuild?: boolean;
}

export type OverlayStateKind = 'ring-visible' | 'popover-open' | 'running' | 'result';
export type TaskbarProgressStatus = 'none' | 'normal' | 'indeterminate' | 'error' | 'paused';

export interface PlatformBridge {
  readonly isDesktop: boolean;
  saveFile(file: OutputFile): Promise<void>;
  registerHotkey(combo: string, handler: () => void): () => void;
  getInitialLaunchFiles(): Promise<File[]>;
  getInitialLaunchRequest?(): Promise<LaunchRequestPayload>;
  readFilesFromPaths?(paths: string[]): Promise<File[]>;
  fileExists?(path: string): Promise<boolean>;
  setContextMenuIntegration?(enabled: boolean): Promise<void>;
  getSidecarStatus?(): Promise<Record<string, boolean>>;
  isStoreBuildNative?(): Promise<boolean>;
  convertOfficeToPdfNative?(
    fileName: string,
    bytes: Uint8Array,
    options?: { fitToPageWidth?: boolean; orientation?: string },
  ): Promise<NativeOfficeConvertResponse>;

  // Desktop Ring & System Settings APIs (isolated from UI)
  getRingSettings(): Promise<RingSettings>;
  saveRingSettings(settings: RingSettings): Promise<RingSettings>;
  getRingDiagnostics(): Promise<RingDiagnostics>;
  writeDiagnosticsLog(): Promise<string>;
  testRingNow(): Promise<void>;
  setAutostartEnabled(enabled: boolean): Promise<boolean>;
  isAutostartEnabled(): Promise<boolean>;
  updateGlobalHotkey(hotkey: string): Promise<void>;
  openMainWindow(options?: {
    toolId?: RingToolKey;
    paths?: string[];
    openSettingsRing?: boolean;
    options?: Record<string, unknown>;
  }): Promise<void>;
  hideOverlayWindow(reason?: string): Promise<void>;
  setOverlayFocusable(focusable: boolean): Promise<boolean>;
  setOverlayDropping?(dropping: boolean): Promise<void>;
  setOverlayState?(state: OverlayStateKind, resultHovered?: boolean): Promise<void>;
  setOverlayPopupSize?(width: number, height: number, title?: string): Promise<void>;
  startOverlayDrag?(): Promise<void>;
  minimizeOverlay?(): Promise<void>;
  restoreOverlay?(): Promise<void>;
  setTaskbarProgress?(status: TaskbarProgressStatus, progress?: number): Promise<void>;
  requestAttention?(critical?: boolean): Promise<void>;
  notifyUser?(title: string, body: string): Promise<void>;
  recordPopoverActivity?(): Promise<void>;
  recordRingHighlight?(segment: string | null): Promise<void>;
  recordRingDropResult?(tool: string | null, result: string, optionNames?: string[]): Promise<void>;
  recordOpenInApp?(toolId: string, optionNames: string[]): Promise<void>;
  saveOutputBesideOriginal(
    sourcePath: string,
    suffix: string,
    file: OutputFile,
    outputFolderMode?: 'next-to-original' | 'custom',
    customOutputFolder?: string,
  ): Promise<string>;
  openFilePath(path: string): Promise<void>;
  openExternalUrl?(url: string): Promise<void>;
  showInFolder(path: string): Promise<void>;
  deleteFileUndo(path: string): Promise<void>;
  pickOutputFolder(): Promise<string | null>;

  listenRingSettingsChanged?(handler: (settings: RingSettings) => void): () => void;
  listenOverlayShow?(handler: (payload: RingOverlayShowPayload) => void): () => void;
  listenOverlayDrag?(handler: (payload: OverlayDragPayload) => void): () => void;
  listenMainDrag?(handler: (payload: OverlayDragPayload) => void): () => void;
  listenOverlayHide?(handler: (reason: string) => void): () => void;
  listenMainOpenRequest?(
    handler: (payload: {
      toolId?: RingToolKey;
      paths?: string[];
      openSettingsRing?: boolean;
      options?: Record<string, unknown>;
    }) => void,
  ): () => void;
  listenOpenToolWithFiles?(handler: (payload: OpenToolWithFilesPayload) => void): () => void;
}
