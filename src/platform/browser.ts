import { saveAs } from 'file-saver';
import type { OutputFile } from '../engine/types';
import type { PlatformBridge } from './types';

export class BrowserPlatformBridge implements PlatformBridge {
  readonly isDesktop = false;

  async saveFile(file: OutputFile): Promise<void> {
    const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
    saveAs(blob, file.name);
  }

  registerHotkey(combo: string, handler: () => void): () => void {
    const normalized = combo.toLowerCase();
    const onKeyDown = (e: KeyboardEvent) => {
      if (normalized === 'ctrl+shift+d' && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }

  async getInitialLaunchFiles(): Promise<File[]> {
    return [];
  }
}
