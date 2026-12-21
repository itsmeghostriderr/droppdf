import { formatFriendlyWorkerError } from '../config/fileLimits';
import {
  decodeBase64ToBytes,
  decodeBytesToText,
  detectBase64Standard,
  detectCharacterEncoding,
  detectFileTypeFromMagicBytes,
  encodeBytesWithOptions,
  encodeTextToBase64,
  formatBytesAsAnnotatedAscii,
  formatBytesAsHexDump,
  normalizeBase64,
  parseHexToBytes,
  repairBase64,
  uudecodeText,
  uuencodeBytes,
  validateBase64,
  type NewlineMode,
  type NormalizeBase64Options,
  type TextCharEncoding,
  type WrapWidth,
} from './encodeCore';

export type EncodeWorkerRequest =
  | {
      type: 'encode-bytes';
      jobId: string;
      bytes: Uint8Array;
      urlSafe: boolean;
      wrap: WrapWidth;
      padding: boolean;
      dataUriMime?: string;
    }
  | {
      type: 'decode-bytes';
      jobId: string;
      text: string;
    }
  | {
      type: 'encode-text';
      jobId: string;
      text: string;
      encoding: TextCharEncoding;
      wrap: WrapWidth;
      urlSafe: boolean;
      padding: boolean;
      newlineMode: NewlineMode;
    }
  | {
      type: 'decode-text';
      jobId: string;
      text: string;
      encoding: TextCharEncoding;
    }
  | {
      type: 'decode-ascii';
      jobId: string;
      text: string;
    }
  | {
      type: 'decode-hex';
      jobId: string;
      text: string;
      uppercase: boolean;
      separator: 'space' | 'colon' | 'none';
      showOffset: boolean;
      showAscii: boolean;
    }
  | {
      type: 'encode-hex';
      jobId: string;
      hex: string;
      urlSafe: boolean;
      padding: boolean;
      wrap: WrapWidth;
    }
  | {
      type: 'validate';
      jobId: string;
      text: string;
    }
  | {
      type: 'repair';
      jobId: string;
      text: string;
      preserveDataUri: boolean;
    }
  | {
      type: 'normalize';
      jobId: string;
      text: string;
      options: NormalizeBase64Options;
    }
  | {
      type: 'detect-standard';
      jobId: string;
      text: string;
    }
  | {
      type: 'detect-encoding';
      jobId: string;
      text: string;
    }
  | {
      type: 'uuencode';
      jobId: string;
      bytes: Uint8Array;
      filename: string;
    }
  | {
      type: 'uudecode';
      jobId: string;
      text: string;
    }
  | {
      type: 'abort';
      jobId: string;
    };

export type EncodeWorkerResponse =
  | { type: 'progress'; jobId: string; percent: number; message?: string }
  | { type: 'text-result'; jobId: string; text: string; meta?: Record<string, unknown> }
  | {
      type: 'bytes-result';
      jobId: string;
      bytes: Uint8Array;
      meta?: Record<string, unknown>;
    }
  | { type: 'json-result'; jobId: string; data: unknown }
  | { type: 'error'; jobId: string; message: string; aborted?: boolean };

const controllers = new Map<string, AbortController>();

self.onmessage = (ev: MessageEvent<EncodeWorkerRequest>) => {
  const msg = ev.data;
  if (msg.type === 'abort') {
    controllers.get(msg.jobId)?.abort();
    controllers.delete(msg.jobId);
    return;
  }

  const controller = new AbortController();
  controllers.set(msg.jobId, controller);

  const onProgress = (percent: number, message?: string) => {
    const p: EncodeWorkerResponse = { type: 'progress', jobId: msg.jobId, percent, message };
    self.postMessage(p);
  };

  try {
    switch (msg.type) {
      case 'encode-bytes': {
        const text = encodeBytesWithOptions(msg.bytes, {
          urlSafe: msg.urlSafe,
          wrap: msg.wrap,
          padding: msg.padding,
          dataUriMime: msg.dataUriMime,
          signal: controller.signal,
          onProgress,
        });
        const res: EncodeWorkerResponse = {
          type: 'text-result',
          jobId: msg.jobId,
          text,
          meta: { inputBytes: msg.bytes.byteLength, outputChars: text.length },
        };
        self.postMessage(res);
        break;
      }
      case 'decode-bytes': {
        const { bytes, declaredMime } = decodeBase64ToBytes(msg.text, {
          signal: controller.signal,
          onProgress,
        });
        const detected = detectFileTypeFromMagicBytes(bytes, declaredMime);
        const res: EncodeWorkerResponse = {
          type: 'bytes-result',
          jobId: msg.jobId,
          bytes,
          meta: { detected, declaredMime },
        };
        (self as unknown as Worker).postMessage(res, [bytes.buffer]);
        break;
      }
      case 'encode-text': {
        const text = encodeTextToBase64(msg.text, {
          encoding: msg.encoding,
          wrap: msg.wrap,
          urlSafe: msg.urlSafe,
          padding: msg.padding,
          newlineMode: msg.newlineMode,
          signal: controller.signal,
          onProgress,
        });
        self.postMessage({ type: 'text-result', jobId: msg.jobId, text } satisfies EncodeWorkerResponse);
        break;
      }
      case 'decode-text': {
        const { bytes } = decodeBase64ToBytes(msg.text, { signal: controller.signal, onProgress });
        const text = decodeBytesToText(bytes, msg.encoding);
        self.postMessage({
          type: 'text-result',
          jobId: msg.jobId,
          text,
          meta: { byteLength: bytes.byteLength },
        } satisfies EncodeWorkerResponse);
        break;
      }
      case 'decode-ascii': {
        const { bytes } = decodeBase64ToBytes(msg.text, { signal: controller.signal, onProgress });
        const info = formatBytesAsAnnotatedAscii(bytes);
        self.postMessage({
          type: 'text-result',
          jobId: msg.jobId,
          text: info.text,
          meta: {
            byteLength: bytes.byteLength,
            nonPrintableCount: info.nonPrintableCount,
            highByteCount: info.highByteCount,
          },
        } satisfies EncodeWorkerResponse);
        break;
      }
      case 'decode-hex': {
        const { bytes } = decodeBase64ToBytes(msg.text, { signal: controller.signal, onProgress });
        const text = formatBytesAsHexDump(bytes, {
          uppercase: msg.uppercase,
          separator: msg.separator,
          showOffset: msg.showOffset,
          showAscii: msg.showAscii,
        });
        self.postMessage({
          type: 'text-result',
          jobId: msg.jobId,
          text,
          meta: { byteLength: bytes.byteLength },
        } satisfies EncodeWorkerResponse);
        break;
      }
      case 'encode-hex': {
        const bytes = parseHexToBytes(msg.hex);
        const text = encodeBytesWithOptions(bytes, {
          urlSafe: msg.urlSafe,
          padding: msg.padding,
          wrap: msg.wrap,
          signal: controller.signal,
          onProgress,
        });
        self.postMessage({
          type: 'text-result',
          jobId: msg.jobId,
          text,
          meta: { byteLength: bytes.byteLength },
        } satisfies EncodeWorkerResponse);
        break;
      }
      case 'validate': {
        const data = validateBase64(msg.text);
        self.postMessage({ type: 'json-result', jobId: msg.jobId, data } satisfies EncodeWorkerResponse);
        break;
      }
      case 'repair': {
        const data = repairBase64(msg.text, msg.preserveDataUri);
        self.postMessage({ type: 'json-result', jobId: msg.jobId, data } satisfies EncodeWorkerResponse);
        break;
      }
      case 'normalize': {
        const text = normalizeBase64(msg.text, msg.options);
        self.postMessage({ type: 'text-result', jobId: msg.jobId, text } satisfies EncodeWorkerResponse);
        break;
      }
      case 'detect-standard': {
        const data = detectBase64Standard(msg.text);
        self.postMessage({ type: 'json-result', jobId: msg.jobId, data } satisfies EncodeWorkerResponse);
        break;
      }
      case 'detect-encoding': {
        const { bytes } = decodeBase64ToBytes(msg.text, { signal: controller.signal, onProgress });
        const data = detectCharacterEncoding(bytes);
        self.postMessage({ type: 'json-result', jobId: msg.jobId, data } satisfies EncodeWorkerResponse);
        break;
      }
      case 'uuencode': {
        const text = uuencodeBytes(msg.bytes, msg.filename);
        self.postMessage({ type: 'text-result', jobId: msg.jobId, text } satisfies EncodeWorkerResponse);
        break;
      }
      case 'uudecode': {
        const res = uudecodeText(msg.text);
        const detected = detectFileTypeFromMagicBytes(res.bytes);
        const out: EncodeWorkerResponse = {
          type: 'bytes-result',
          jobId: msg.jobId,
          bytes: res.bytes,
          meta: { filename: res.filename, mode: res.mode, detected },
        };
        (self as unknown as Worker).postMessage(out, [res.bytes.buffer]);
        break;
      }
    }
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    self.postMessage({
      type: 'error',
      jobId: msg.jobId,
      message: isAbort ? 'Operation cancelled.' : formatFriendlyWorkerError(err),
      aborted: isAbort,
    } satisfies EncodeWorkerResponse);
  } finally {
    controllers.delete(msg.jobId);
  }
};
