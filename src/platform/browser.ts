import { saveAs } from 'file-saver';
import {
  DEFAULT_RING_SETTINGS,
  type RingDiagnostics,
  type RingSettings,
  readBrowserRingSettings,
  writeBrowserRingSettings,
} from '../config/ringSettings';
import { matchesHotkey } from '../config/hotkeys';
import { APP_VERSION } from '../config/releases';
import type { OutputFile } from '../engine/types';
import type { OverlayStateKind, PlatformBridge, TaskbarProgressStatus } from './types';

export class BrowserPlatformBridge implements PlatformBridge {
  readonly isDesktop = false;
  private listeners = new Set<(settings: RingSettings) => void>();
  private lastPopoverState: string | null = null;
  private lastOptionNames: string[] = [];
  private lastOpenInApp: string | null = null;
  private baseDocumentTitle: string | null = null;

  async saveFile(file: OutputFile): Promise<void> {
    const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
    saveAs(blob, file.name);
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

  async getInitialLaunchFiles(): Promise<File[]> {
    return [];
  }

  async getRingSettings(): Promise<RingSettings> {
    return readBrowserRingSettings();
  }

  async saveRingSettings(settings: RingSettings): Promise<RingSettings> {
    const saved = writeBrowserRingSettings(settings);
    this.listeners.forEach((fn) => fn(saved));
    return saved;
  }

  async getRingDiagnostics(): Promise<RingDiagnostics> {
    return {
      watcherRunning: false,
      mouseHookInstalled: false,
      trayIconCreated: false,
      autostartEnabled: false,
      platform: 'browser',
      platformNote:
        'Browser simulator mode. Global Windows mouse hook, tray icon, and autostart are available only in the Windows desktop app.',
      lastDrag: null,
      lastHideReason: null,
      inputDeviceNote:
        'Automatic ring detection starts from mouse input. Touch and pen do not start it; touchpad closing uses button polling and native drag events.',
      lastError: null,
      appVersion: APP_VERSION,
      logFilePath: null,
      dragEnterCount: 0,
      dragOverCount: 0,
      dragLeaveCount: 0,
      dragDropCount: 0,
      lastRawPos: null,
      lastConvertedPos: null,
      lastScaleFactor: null,
      lastHighlightedSegment: null,
      lastDroppedTool: null,
      lastDropResult: null,
      popoverState: this.lastPopoverState,
      focusResult: 'browser-simulated',
      lastToolOptionNames: this.lastOptionNames,
      lastOpenInApp: this.lastOpenInApp,
    };
  }

  async writeDiagnosticsLog(): Promise<string> {
    return '';
  }

  async testRingNow(): Promise<void> {
    // Handled inside /simulate-ring UI in browser mode
  }

  async setAutostartEnabled(enabled: boolean): Promise<boolean> {
    const current = readBrowserRingSettings();
    await this.saveRingSettings({ ...current, startWithWindows: enabled });
    return enabled;
  }

  async isAutostartEnabled(): Promise<boolean> {
    return readBrowserRingSettings().startWithWindows;
  }

  async updateGlobalHotkey(_hotkey: string): Promise<void> {
    // Browser mode uses in-window hotkey listener
  }

  async openMainWindow(options?: {
    toolId?: string;
    paths?: string[];
    options?: Record<string, unknown>;
  }): Promise<void> {
    if (options?.toolId) {
      this.lastOpenInApp = options.toolId;
    }
  }

  async hideOverlayWindow(): Promise<void> {
    this.lastPopoverState = 'hidden';
  }

  async setOverlayFocusable(_focusable: boolean): Promise<boolean> {
    return true;
  }

  async setOverlayState(state: OverlayStateKind): Promise<void> {
    this.lastPopoverState = state;
  }

  async setTaskbarProgress(status: TaskbarProgressStatus, progress?: number): Promise<void> {
    if (typeof document === 'undefined') return;
    if (this.baseDocumentTitle === null && !/^(?:\(\d+%\)|\[!\])\s+/.test(document.title)) {
      this.baseDocumentTitle = document.title;
    }
    const base = this.baseDocumentTitle || 'DropPDF';
    if (status === 'normal' && typeof progress === 'number') {
      document.title = `(${Math.max(0, Math.min(100, Math.round(progress)))}%) ${base}`;
    } else if (status === 'indeterminate') {
      document.title = `(...) ${base}`;
    } else if (status === 'error') {
      document.title = `[!] ${base}`;
    } else {
      document.title = base;
      this.baseDocumentTitle = null;
    }
  }

  async requestAttention(): Promise<void> {
    // Browsers do not allow programmatic OS taskbar flashing from regular web pages.
  }

  async notifyUser(title: string, body: string): Promise<void> {
    if (typeof Notification === 'undefined') return;
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore restricted Notification errors
      }
    }
  }

  async recordPopoverActivity(): Promise<void> {
    // No-op in browser
  }

  async recordRingDropResult(
    _tool: string | null,
    _result: string,
    optionNames?: string[],
  ): Promise<void> {
    if (optionNames) {
      this.lastOptionNames = optionNames.filter((n) => !/pass|pwd|secret|token/i.test(n));
    }
  }

  async recordOpenInApp(toolId: string, optionNames: string[]): Promise<void> {
    this.lastOpenInApp = toolId;
    this.lastOptionNames = optionNames.filter((n) => !/pass|pwd|secret|token/i.test(n));
  }

  async saveOutputBesideOriginal(
    _sourcePath: string,
    _suffix: string,
    file: OutputFile,
  ): Promise<string> {
    await this.saveFile(file);
    return file.name;
  }

  async openFilePath(_path: string): Promise<void> {
    // Browser cannot open native paths
  }

  async showInFolder(_path: string): Promise<void> {
    // Browser cannot reveal native paths
  }

  async deleteFileUndo(_path: string): Promise<void> {
    // No-op in browser
  }

  async pickOutputFolder(): Promise<string | null> {
    return null;
  }

  listenRingSettingsChanged(handler: (settings: RingSettings) => void): () => void {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }

  async fileExists(_path: string): Promise<boolean> {
    return false;
  }

  listenOpenToolWithFiles(): () => void {
    return () => {};
  }
}

export { DEFAULT_RING_SETTINGS };
