import { saveAs } from 'file-saver';
import type { OutputFile } from '../engine/types';
import type { PlatformBridge } from './types';

async function invokeTauri<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const fn = window.__TAURI__?.core?.invoke || window.__TAURI_INTERNALS__?.invoke;
  if (!fn) throw new Error('Tauri runtime not detected.');
  return fn<T>(cmd, args);
}

export class TauriPlatformBridge implements PlatformBridge {
  readonly isDesktop = true;

  async saveFile(file: OutputFile): Promise<void> {
    try {
      await invokeTauri<void>('platform_save_file', {
        name: file.name,
        bytes: Array.from(file.bytes),
      });
    } catch {
      const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
      saveAs(blob, file.name);
    }
  }

  registerHotkey(_combo: string, handler: () => void): () => void {
    // Global Ctrl+Shift+D is registered in Rust via tauri-plugin-global-shortcut;
    // keep local window listener as a secondary helper when focused.
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }

  async getInitialLaunchFiles(): Promise<File[]> {
    try {
      const paths = await invokeTauri<string[]>('platform_get_launch_files');
      if (!paths?.length) return [];
      const files: File[] = [];
      for (const filePath of paths) {
        const dto = await invokeTauri<{ name: string; mimeType: string; bytes: number[] }>(
          'platform_read_file_path',
          { path: filePath },
        );
        files.push(new File([new Uint8Array(dto.bytes)], dto.name, { type: dto.mimeType }));
      }
      return files;
    } catch {
      return [];
    }
  }

  async setContextMenuIntegration(enabled: boolean): Promise<void> {
    await invokeTauri<void>('platform_toggle_context_menu', { enabled });
  }

  async getSidecarStatus(): Promise<Record<string, boolean>> {
    return invokeTauri<Record<string, boolean>>('platform_sidecar_status');
  }
}
