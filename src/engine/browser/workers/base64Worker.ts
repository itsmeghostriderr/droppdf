import {
  decodeBase64ToBytes,
  detectFileTypeFromMagicBytes,
  encodeBytesToBase64,
  type DetectedFileType,
} from '../../../utils/base64Ops';
import { formatFriendlyWorkerError } from '../../../config/fileLimits';

export type Base64WorkerRequest =
  | {
      type: 'encode';
      jobId: string;
      bytes: Uint8Array;
      urlSafe: boolean;
      wrap76: boolean;
      dataUriMime?: string;
    }
  | {
      type: 'decode';
      jobId: string;
      text: string;
    }
  | {
      type: 'abort';
      jobId: string;
    };

export type Base64WorkerResponse =
  | {
      type: 'progress';
      jobId: string;
      percent: number;
      message?: string;
    }
  | {
      type: 'encode-result';
      jobId: string;
      text: string;
    }
  | {
      type: 'decode-result';
      jobId: string;
      bytes: Uint8Array;
      detected: DetectedFileType;
      declaredMime: string | null;
    }
  | {
      type: 'error';
      jobId: string;
      message: string;
      aborted?: boolean;
    };

const controllers = new Map<string, AbortController>();

self.onmessage = (event: MessageEvent<Base64WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'abort') {
    controllers.get(msg.jobId)?.abort();
    controllers.delete(msg.jobId);
    return;
  }

  const controller = new AbortController();
  controllers.set(msg.jobId, controller);

  try {
    if (msg.type === 'encode') {
      const text = encodeBytesToBase64(msg.bytes, {
        urlSafe: msg.urlSafe,
        wrap76: msg.wrap76,
        dataUriMime: msg.dataUriMime,
        signal: controller.signal,
        onProgress: (percent, message) => {
          const prog: Base64WorkerResponse = { type: 'progress', jobId: msg.jobId, percent, message };
          self.postMessage(prog);
        },
      });
      const res: Base64WorkerResponse = { type: 'encode-result', jobId: msg.jobId, text };
      self.postMessage(res);
    } else if (msg.type === 'decode') {
      const { bytes, declaredMime } = decodeBase64ToBytes(msg.text, {
        signal: controller.signal,
        onProgress: (percent, message) => {
          const prog: Base64WorkerResponse = { type: 'progress', jobId: msg.jobId, percent, message };
          self.postMessage(prog);
        },
      });
      const detected = detectFileTypeFromMagicBytes(bytes, declaredMime);
      const res: Base64WorkerResponse = {
        type: 'decode-result',
        jobId: msg.jobId,
        bytes,
        detected,
        declaredMime,
      };
      // Transfer underlying buffer back with zero copy
      (self as unknown as Worker).postMessage(res, [bytes.buffer]);
    }
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    const out: Base64WorkerResponse = {
      type: 'error',
      jobId: msg.jobId,
      message: isAbort ? 'Operation cancelled.' : formatFriendlyWorkerError(err),
      aborted: isAbort,
    };
    self.postMessage(out);
  } finally {
    controllers.delete(msg.jobId);
  }
};
