import type { OutputFile } from '../engine/types';

export interface PlatformBridge {
  readonly isDesktop: boolean;
  saveFile(file: OutputFile): Promise<void>;
  registerHotkey(combo: string, handler: () => void): () => void;
  getInitialLaunchFiles(): Promise<File[]>;
  setContextMenuIntegration?(enabled: boolean): Promise<void>;
  getSidecarStatus?(): Promise<Record<string, boolean>>;
}
