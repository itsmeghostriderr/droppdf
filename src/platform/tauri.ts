import { saveAs } from 'file-saver';
import {
  DEFAULT_RING_SETTINGS,
  normalizeRingSettings,
  type RingDiagnostics,
  type RingSettings,
  type RingToolKey,
} from '../config/ringSettings';
import type { OutputFile } from '../engine/types';
import type {
  LaunchRequestPayload,
  OverlayDragPayload,
  PlatformBridge,
  RingOverlayShowPayload,
} from './types';

interface TauriEventApi {
  listen: <T>(
    event: string,
    cb: (event: { payload: T }) => void,
  ) => Promise<() => void>;
}

interface TauriWindowShape {
  __TAURI__?: {
    core?: {
      invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
    };
    event?: TauriEventApi;
  };
  __TAURI_INTERNALS__?: {
    invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
}

async function invokeTauri<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const win = window as unknown as TauriWindowShape;
  const fn = win.__TAURI__?.core?.invoke || win.__TAURI_INTERNALS__?.invoke;
  if (!fn) throw new Error('Tauri runtime not detected.');
  return fn<T>(cmd, args);
}

function listenTauriEvent<T>(eventName: string, handler: (payload: T) => void): () => void {
  let active = true;
  let unlisten: (() => void) | null = null;
  const win = window as unknown as TauriWindowShape;
  const api = win.__TAURI__?.event;
  if (api?.listen) {
    api
      .listen<T>(eventName, (ev) => {
        if (active) handler(ev.payload);
      })
      .then((fn) => {
        if (!active) fn();
        else unlisten = fn;
      })
      .catch(() => {
        // ignore if event API unavailable
      });
  }
  return () => {
    active = false;
    unlisten?.();
  };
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
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }

  async readFilesFromPaths(paths: string[]): Promise<File[]> {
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
  }

  async getInitialLaunchRequest(): Promise<LaunchRequestPayload> {
    try {
      return await invokeTauri<LaunchRequestPayload>('platform_get_launch_request');
    } catch {
      const paths = await invokeTauri<string[]>('platform_get_launch_files').catch(() => []);
      return { paths: paths || [], toolId: null };
    }
  }

  async getInitialLaunchFiles(): Promise<File[]> {
    try {
      const req = await this.getInitialLaunchRequest();
      return await this.readFilesFromPaths(req.paths);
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

  async getRingSettings(): Promise<RingSettings> {
    try {
      const raw = await invokeTauri<RingSettings>('platform_get_ring_settings');
      return normalizeRingSettings(raw);
    } catch {
      return DEFAULT_RING_SETTINGS;
    }
  }

  async saveRingSettings(settings: RingSettings): Promise<RingSettings> {
    const normalized = normalizeRingSettings(settings);
    const saved = await invokeTauri<RingSettings>('platform_save_ring_settings', {
      settings: normalized,
    });
    return normalizeRingSettings(saved);
  }

  async getRingDiagnostics(): Promise<RingDiagnostics> {
    return invokeTauri<RingDiagnostics>('platform_get_ring_diagnostics');
  }

  async writeDiagnosticsLog(): Promise<string> {
    return invokeTauri<string>('platform_write_diagnostics_log');
  }

  async testRingNow(): Promise<void> {
    await invokeTauri<void>('platform_test_ring_now');
  }

  async setAutostartEnabled(enabled: boolean): Promise<boolean> {
    return invokeTauri<boolean>('platform_set_autostart', { enabled });
  }

  async isAutostartEnabled(): Promise<boolean> {
    return invokeTauri<boolean>('platform_is_autostart_enabled');
  }

  async updateGlobalHotkey(hotkey: string): Promise<void> {
    await invokeTauri<void>('platform_update_global_hotkey', { hotkey });
  }

  async openMainWindow(options?: {
    toolId?: RingToolKey;
    paths?: string[];
    openSettingsRing?: boolean;
  }): Promise<void> {
    await invokeTauri<void>('platform_open_main_window', {
      toolId: options?.toolId ?? null,
      paths: options?.paths ?? [],
      openSettingsRing: options?.openSettingsRing ?? false,
    });
  }

  async hideOverlayWindow(reason = 'frontend-close'): Promise<void> {
    await invokeTauri<void>('platform_hide_overlay_window', { reason });
  }

  async setOverlayFocusable(focusable: boolean): Promise<void> {
    await invokeTauri<void>('platform_set_overlay_focusable', { focusable });
  }

  async setOverlayDropping(dropping: boolean): Promise<void> {
    await invokeTauri<void>('platform_set_overlay_dropping', { dropping });
  }

  async recordRingHighlight(segment: string | null): Promise<void> {
    await invokeTauri<void>('platform_record_ring_highlight', { segment }).catch(() => {});
  }

  async recordRingDropResult(tool: string | null, result: string): Promise<void> {
    await invokeTauri<void>('platform_record_ring_drop_result', { tool, result }).catch(() => {});
  }

  async saveOutputBesideOriginal(
    sourcePath: string,
    suffix: string,
    file: OutputFile,
    outputFolderMode: 'next-to-original' | 'custom' = 'next-to-original',
    customOutputFolder = '',
  ): Promise<string> {
    return invokeTauri<string>('platform_save_output_beside', {
      sourcePath,
      suffix,
      suggestedName: file.name,
      bytes: Array.from(file.bytes),
      outputFolderMode,
      customOutputFolder,
    });
  }

  async openFilePath(path: string): Promise<void> {
    await invokeTauri<void>('platform_open_file_path', { path });
  }

  async showInFolder(path: string): Promise<void> {
    await invokeTauri<void>('platform_show_in_folder', { path });
  }

  async deleteFileUndo(path: string): Promise<void> {
    await invokeTauri<void>('platform_delete_file_undo', { path });
  }

  async pickOutputFolder(): Promise<string | null> {
    return invokeTauri<string | null>('platform_pick_output_folder');
  }

  listenRingSettingsChanged(handler: (settings: RingSettings) => void): () => void {
    return listenTauriEvent<RingSettings>('droppdf://ring-settings-changed', (raw) => {
      handler(normalizeRingSettings(raw));
    });
  }

  listenOverlayShow(handler: (payload: RingOverlayShowPayload) => void): () => void {
    return listenTauriEvent<RingOverlayShowPayload>('droppdf://ring-overlay-show', (raw) => {
      handler({
        ...raw,
        settings: normalizeRingSettings(raw.settings),
      });
    });
  }

  listenOverlayDrag(handler: (payload: OverlayDragPayload) => void): () => void {
    return listenTauriEvent<OverlayDragPayload>('droppdf://overlay-drag-event', handler);
  }

  listenOverlayHide(handler: (reason: string) => void): () => void {
    return listenTauriEvent<string>('droppdf://ring-overlay-hide', handler);
  }

  listenMainOpenRequest(
    handler: (payload: {
      toolId?: RingToolKey;
      paths?: string[];
      openSettingsRing?: boolean;
    }) => void,
  ): () => void {
    return listenTauriEvent('droppdf://main-open-request', handler);
  }
}
