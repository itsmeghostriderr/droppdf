import { BrowserPdfEngine } from './browser';
import { isTauriRuntime, TauriPdfEngine } from './native';
import type { PdfEngine } from './types';

let cachedEngine: PdfEngine | null = null;

export function getPdfEngine(): PdfEngine {
  if (!cachedEngine) {
    cachedEngine = isTauriRuntime() ? new TauriPdfEngine() : new BrowserPdfEngine();
  }
  return cachedEngine;
}

export * from './types';
export * from './toolsCatalog';
