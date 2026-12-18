import { isTauriRuntime } from '../engine/native';
import { BrowserPlatformBridge } from './browser';
import { TauriPlatformBridge } from './tauri';
import type { PlatformBridge } from './types';

let cachedPlatform: PlatformBridge | null = null;

export function getPlatform(): PlatformBridge {
  if (!cachedPlatform) {
    cachedPlatform = isTauriRuntime()
      ? new TauriPlatformBridge()
      : new BrowserPlatformBridge();
  }
  return cachedPlatform;
}

export * from './types';
