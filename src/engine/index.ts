import { BrowserPdfEngine } from './browser';
import { isTauriRuntime, TauriPdfEngine } from './native';
import type { PdfEngine } from './types';

let cachedEngine: PdfEngine | null = null;

function createTauriWithBrowserFallback(): PdfEngine {
  const native = new TauriPdfEngine();
  const browser = new BrowserPdfEngine();

  return new Proxy(browser, {
    get(target, prop, receiver) {
      if (prop === 'kind') return 'tauri';
      const browserMethod = Reflect.get(target, prop, receiver);
      const nativeMethod = Reflect.get(native, prop, native);
      if (typeof browserMethod !== 'function' || typeof nativeMethod !== 'function') {
        return browserMethod;
      }

      return async (...args: unknown[]) => {
        try {
          return await (nativeMethod as (...a: unknown[]) => Promise<unknown>).apply(native, args);
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            throw err;
          }
          // Missing native sidecars fall back seamlessly to the local BrowserPdfEngine
          return await (browserMethod as (...a: unknown[]) => Promise<unknown>).apply(target, args);
        }
      };
    },
  });
}

export function getPdfEngine(): PdfEngine {
  if (!cachedEngine) {
    cachedEngine = isTauriRuntime() ? createTauriWithBrowserFallback() : new BrowserPdfEngine();
  }
  return cachedEngine;
}

export * from './types';
export * from './toolsCatalog';
