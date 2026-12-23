import { formatFriendlyWorkerError } from '../../../config/fileLimits';
import type { BgModelId } from '../../../config/bgModels';
import {
  upscaleMaskBilinear,
} from '../../../utils/maskProcessing';

export type BgWorkerInbound =
  | {
      type: 'segment';
      jobId: string;
      imageBytes: Uint8Array;
      mimeType: string;
      model: BgModelId;
      publicPath: string;
      targetWidth: number;
      targetHeight: number;
    }
  | {
      type: 'abort';
      jobId: string;
    };

export type BgWorkerOutbound =
  | {
      type: 'progress';
      jobId: string;
      percent: number;
      message: string;
    }
  | {
      type: 'result';
      jobId: string;
      /** Single-channel alpha mask at exact (targetWidth x targetHeight). */
      mask: Uint8Array;
      width: number;
      height: number;
      modelUsed: BgModelId;
    }
  | {
      type: 'error';
      jobId: string;
      message: string;
      aborted?: boolean;
    };

const abortedJobs = new Set<string>();

self.onmessage = async (event: MessageEvent<BgWorkerInbound>) => {
  const msg = event.data;
  if (msg.type === 'abort') {
    abortedJobs.add(msg.jobId);
    return;
  }

  const checkAbort = () => {
    if (abortedJobs.has(msg.jobId)) {
      abortedJobs.delete(msg.jobId);
      throw new DOMException('Operation cancelled.', 'AbortError');
    }
  };

  try {
    const postProg = (percent: number, message: string) => {
      if (abortedJobs.has(msg.jobId)) return;
      const out: BgWorkerOutbound = { type: 'progress', jobId: msg.jobId, percent, message };
      self.postMessage(out);
    };

    postProg(8, 'Loading local background-removal engine...');
    const { segmentForeground } = await import('@imgly/background-removal');
    checkAbort();

    const inputBlob = new Blob([new Uint8Array(msg.imageBytes)], {
      type: msg.mimeType || 'image/png',
    });

    const maskBlob = await segmentForeground(inputBlob, {
      publicPath: msg.publicPath,
      model: msg.model,
      rescale: false,
      output: { format: 'image/png', quality: 1 },
      progress: (key, current, total) => {
        if (abortedJobs.has(msg.jobId)) return;
        const pct = total > 0 ? Math.round((current / total) * 76) : 35;
        const label = key.includes('fetch')
          ? `Loading ${msg.model} model...`
          : 'Running on-device segmentation...';
        postProg(Math.min(86, 10 + pct), label);
      },
    });
    checkAbort();

    postProg(89, 'Extracting full-resolution alpha mask...');
    const maskBitmap = await createImageBitmap(maskBlob);
    const mw = maskBitmap.width;
    const mh = maskBitmap.height;

    const canvas = new OffscreenCanvas(mw, mh);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      maskBitmap.close();
      throw new Error('Could not initialize offscreen canvas for mask extraction.');
    }
    ctx.drawImage(maskBitmap, 0, 0);
    maskBitmap.close();

    const imgData = ctx.getImageData(0, 0, mw, mh);
    const rawMask = new Uint8Array(mw * mh);
    const d = imgData.data;
    for (let i = 0; i < rawMask.length; i++) {
      rawMask[i] = d[i * 4 + 3];
    }
    checkAbort();

    postProg(95, 'Upscaling mask to original resolution...');
    const fullMask =
      mw === msg.targetWidth && mh === msg.targetHeight
        ? rawMask
        : upscaleMaskBilinear(rawMask, mw, mh, msg.targetWidth, msg.targetHeight);

    const out: BgWorkerOutbound = {
      type: 'result',
      jobId: msg.jobId,
      mask: fullMask,
      width: msg.targetWidth,
      height: msg.targetHeight,
      modelUsed: msg.model,
    };
    (self as unknown as Worker).postMessage(out, [fullMask.buffer]);
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    const out: BgWorkerOutbound = {
      type: 'error',
      jobId: msg.jobId,
      message: isAbort ? 'Operation cancelled.' : formatFriendlyWorkerError(err),
      aborted: isAbort,
    };
    self.postMessage(out);
  } finally {
    abortedJobs.delete(msg.jobId);
  }
};
