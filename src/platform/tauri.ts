import { saveAs } from 'file-saver';
import {
  DEFAULT_RING_SETTINGS,
  normalizeRingSettings,
  readExtraRingSettings,
  writeExtraRingSettings,
  type RingDiagnostics,
  type RingSettings,
  type RingToolKey,
} from '../config/ringSettings';
import { matchesHotkey } from '../config/hotkeys';
import type { OutputFile } from '../engine/types';
import { stripPasswordsFromObject } from '../utils/ringHelpers';
import type {
  LaunchRequestPayload,
  OpenToolWithFilesPayload,
  OverlayDragPayload,
  OverlayStateKind,
  PlatformBridge,
  RingOverlayShowPayload,
  TaskbarProgressStatus,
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

function mergeWithExtra(raw: unknown): RingSettings {
  const extra = readExtraRingSettings();
  const base = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return normalizeRingSettings({ ...base, ...extra });
}

export class TauriPlatformBridge implements PlatformBridge {
  readonly isDesktop = true;
  private settingsListeners = new Set<(settings: RingSettings) => void>();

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

  registerHotkey(combo: string, handler: () => void): () => void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesHotkey(e, combo)) {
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
      return mergeWithExtra(raw);
    } catch {
      return mergeWithExtra(DEFAULT_RING_SETTINGS);
    }
  }

  async saveRingSettings(settings: RingSettings): Promise<RingSettings> {
    const normalized = normalizeRingSettings(settings);
    // Persist extra Part 2 fields (never passwords) in shared origin localStorage so settings_store.rs stays untouched.
    writeExtraRingSettings(normalized);
    const saved = await invokeTauri<RingSettings>('platform_save_ring_settings', {
      settings: normalized,
    });
    const merged = mergeWithExtra(saved);
    this.settingsListeners.forEach((fn) => fn(merged));
    return merged;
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
    options?: Record<string, unknown>;
  }): Promise<void> {
    const safeOptions = options?.options ? stripPasswordsFromObject(options.options) : null;
    await invokeTauri<void>('platform_open_main_window', {
      toolId: options?.toolId ?? null,
      paths: options?.paths ?? [],
      openSettingsRing: options?.openSettingsRing ?? false,
      options: safeOptions,
    });
  }

  async fileExists(path: string): Promise<boolean> {
    if (!path) return false;
    try {
      return await invokeTauri<boolean>('platform_file_exists', { path });
    } catch {
      try {
        await invokeTauri('platform_read_file_path', { path });
        return true;
      } catch {
        return false;
      }
    }
  }

  async hideOverlayWindow(reason = 'frontend-close'): Promise<void> {
    await invokeTauri<void>('platform_hide_overlay_window', { reason });
  }

  async setOverlayFocusable(focusable: boolean): Promise<boolean> {
    try {
      const ok = await invokeTauri<boolean>('platform_set_overlay_focusable', { focusable });
      return typeof ok === 'boolean' ? ok : true;
    } catch {
      return false;
    }
  }

  async setOverlayDropping(dropping: boolean): Promise<void> {
    await invokeTauri<void>('platform_set_overlay_dropping', { dropping });
  }

  async setOverlayState(state: OverlayStateKind, resultHovered = false): Promise<void> {
    await invokeTauri<void>('platform_set_overlay_state', { state, resultHovered }).catch(() => {});
  }

  async setOverlayPopupSize(width: number, height: number, title?: string): Promise<void> {
    await invokeTauri<void>('platform_set_overlay_popup_size', {
      width,
      height,
      title: title ?? null,
    }).catch(() => {});
  }

  async startOverlayDrag(): Promise<void> {
    await invokeTauri<void>('platform_start_overlay_drag').catch(() => {});
  }

  async minimizeOverlay(): Promise<void> {
    await invokeTauri<void>('platform_minimize_overlay').catch(() => {});
  }

  async restoreOverlay(): Promise<void> {
    await invokeTauri<void>('platform_restore_overlay').catch(() => {});
  }

  async setTaskbarProgress(status: TaskbarProgressStatus, progress?: number): Promise<void> {
    await invokeTauri<void>('platform_set_taskbar_progress', {
      status,
      progress: typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : null,
    }).catch(() => {});
  }

  async requestAttention(critical = false): Promise<void> {
    await invokeTauri<void>('platform_request_attention', { critical }).catch(() => {});
  }

  async notifyUser(title: string, body: string): Promise<void> {
    const sent = await invokeTauri<boolean>('platform_notify', { title, body }).catch(() => false);
    if (!sent && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore restricted WebView notification errors
      }
    }
  }

  async recordPopoverActivity(): Promise<void> {
    await invokeTauri<void>('platform_record_popover_activity').catch(() => {});
  }

  async recordRingHighlight(segment: string | null): Promise<void> {
    await invokeTauri<void>('platform_record_ring_highlight', { segment }).catch(() => {});
  }

  async recordRingDropResult(
    tool: string | null,
    result: string,
    optionNames?: string[],
  ): Promise<void> {
    const safeNames = optionNames
      ? optionNames.filter((n) => !/pass|pwd|secret|token/i.test(n))
      : null;
    await invokeTauri<void>('platform_record_ring_drop_result', {
      tool,
      result,
      optionNames: safeNames,
    }).catch(() => {});
  }

  async recordOpenInApp(toolId: string, optionNames: string[]): Promise<void> {
    const safeNames = optionNames.filter((n) => !/pass|pwd|secret|token/i.test(n));
    await invokeTauri<void>('platform_record_open_in_app', {
      toolId,
      optionNames: safeNames,
    }).catch(() => {});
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

  async openExternalUrl(url: string): Promise<void> {
    try {
      await invokeTauri<void>('platform_open_external_url', { url });
    } catch (primaryErr) {
      try {
        await invokeTauri<void>('plugin:opener|open_url', { url });
      } catch {
        throw primaryErr;
      }
    }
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

  async isStoreBuildNative(): Promise<boolean> {
    return invokeTauri<boolean>('platform_is_store_build');
  }

  async convertOfficeToPdfNative(
    fileName: string,
    bytes: Uint8Array,
    options?: { fitToPageWidth?: boolean; orientation?: string },
  ) {
    return invokeTauri<{
      status: 'converted' | 'unavailable' | 'failed';
      engineUsed?: 'microsoft-office' | 'libreoffice' | null;
      detail?: string | null;
      pdfBytes?: number[] | null;
      isStoreBuild?: boolean;
    }>('platform_convert_office_to_pdf', {
      fileName,
      bytes: Array.from(bytes),
      options: options ?? {},
    });
  }

  listenRingSettingsChanged(handler: (settings: RingSettings) => void): () => void {
    this.settingsListeners.add(handler);
    const unlistenTauri = listenTauriEvent<RingSettings>('droppdf://ring-settings-changed', (raw) => {
      handler(mergeWithExtra(raw));
    });
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'droppdf.ringSettings.v2.extra') {
        this.getRingSettings().then(handler).catch(() => {});
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
    }
    return () => {
      this.settingsListeners.delete(handler);
      unlistenTauri();
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', onStorage);
      }
    };
  }

  listenOverlayShow(handler: (payload: RingOverlayShowPayload) => void): () => void {
    return listenTauriEvent<RingOverlayShowPayload>('droppdf://ring-overlay-show', (raw) => {
      handler({
        ...raw,
        settings: mergeWithExtra(raw.settings),
      });
    });
  }

  listenOverlayDrag(handler: (payload: OverlayDragPayload) => void): () => void {
    return listenTauriEvent<OverlayDragPayload>('droppdf://overlay-drag-event', handler);
  }

  listenMainDrag(handler: (payload: OverlayDragPayload) => void): () => void {
    return listenTauriEvent<OverlayDragPayload>('droppdf://main-drag-event', handler);
  }

  listenOverlayHide(handler: (reason: string) => void): () => void {
    return listenTauriEvent<string>('droppdf://ring-overlay-hide', handler);
  }

  listenMainOpenRequest(
    handler: (payload: {
      toolId?: RingToolKey;
      paths?: string[];
      openSettingsRing?: boolean;
      options?: Record<string, unknown>;
    }) => void,
  ): () => void {
    return listenTauriEvent('droppdf://main-open-request', handler);
  }

  listenOpenToolWithFiles(handler: (payload: OpenToolWithFilesPayload) => void): () => void {
    return listenTauriEvent<OpenToolWithFilesPayload>('open-tool-with-files', handler);
  }
}
