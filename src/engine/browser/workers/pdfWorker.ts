import { formatFriendlyWorkerError } from '../../../config/fileLimits';
import type {
  AnnotateOptions,
  DeletePagesOptions,
  EngineFileInput,
  EngineResult,
  FlattenOptions,
  ImagesToPdfOptions,
  MergeOptions,
  PageNumbersOptions,
  PdfMetadataOptions,
  ProtectOptions,
  ReorderOptions,
  RotateOptions,
  SplitOptions,
  UnlockOptions,
  WatermarkOptions,
} from '../../types';
import {
  annotatePdfOp,
  deletePagesOp,
  editMetadataOp,
  flattenPdfOp,
  imagesToPdfOp,
  mergePdfsOp,
  pageNumbersOp,
  reorderPagesOp,
  rotatePdfOp,
  splitPdfOp,
  watermarkPdfOp,
} from '../pdfLibOps';
import { protectPdfQpdfOp, unlockPdfQpdfOp } from '../qpdfOps';

export type WorkerOpName =
  | 'merge'
  | 'split'
  | 'rotate'
  | 'reorder'
  | 'deletePages'
  | 'imagesToPdf'
  | 'protect'
  | 'unlock'
  | 'watermark'
  | 'pageNumbers'
  | 'editMetadata'
  | 'flatten'
  | 'annotate';

export interface WorkerRunMessage {
  type: 'run';
  jobId: string;
  op: WorkerOpName;
  files: EngineFileInput[];
  options: unknown;
}

export interface WorkerAbortMessage {
  type: 'abort';
  jobId: string;
}

export type WorkerInboundMessage = WorkerRunMessage | WorkerAbortMessage;

export type WorkerOutboundMessage =
  | { type: 'progress'; jobId: string; percent: number; message?: string }
  | { type: 'result'; jobId: string; result: EngineResult }
  | { type: 'error'; jobId: string; message: string; aborted?: boolean };

const controllers = new Map<string, AbortController>();

self.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const data = event.data;
  if (data.type === 'abort') {
    const ctrl = controllers.get(data.jobId);
    if (ctrl) ctrl.abort();
    return;
  }

  const controller = new AbortController();
  controllers.set(data.jobId, controller);

  const ctx = {
    signal: controller.signal,
    onProgress: (percent: number, message?: string) => {
      const msg: WorkerOutboundMessage = {
        type: 'progress',
        jobId: data.jobId,
        percent,
        message,
      };
      self.postMessage(msg);
    },
  };

  try {
    let result: EngineResult;
    const { op, files, options } = data;

    switch (op) {
      case 'merge':
        result = await mergePdfsOp(files, options as MergeOptions, ctx);
        break;
      case 'split':
        result = await splitPdfOp(files[0], options as SplitOptions, ctx);
        break;
      case 'rotate':
        result = await rotatePdfOp(files[0], options as RotateOptions, ctx);
        break;
      case 'reorder':
        result = await reorderPagesOp(files[0], options as ReorderOptions, ctx);
        break;
      case 'deletePages':
        result = await deletePagesOp(files[0], options as DeletePagesOptions, ctx);
        break;
      case 'imagesToPdf':
        result = await imagesToPdfOp(files, options as ImagesToPdfOptions, ctx);
        break;
      case 'protect':
        result = await protectPdfQpdfOp(files[0], options as ProtectOptions, ctx);
        break;
      case 'unlock':
        result = await unlockPdfQpdfOp(files[0], options as UnlockOptions, ctx);
        break;
      case 'watermark':
        result = await watermarkPdfOp(files[0], options as WatermarkOptions, ctx);
        break;
      case 'pageNumbers':
        result = await pageNumbersOp(files[0], options as PageNumbersOptions, ctx);
        break;
      case 'editMetadata':
        result = await editMetadataOp(files[0], options as PdfMetadataOptions, ctx);
        break;
      case 'flatten':
        result = await flattenPdfOp(files[0], options as FlattenOptions, ctx);
        break;
      case 'annotate':
        result = await annotatePdfOp(files[0], options as AnnotateOptions, ctx);
        break;
      default:
        throw new Error(`Unsupported worker operation: ${op}`);
    }

    const msg: WorkerOutboundMessage = { type: 'result', jobId: data.jobId, result };
    self.postMessage(msg);
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    const message = isAbort
      ? err.message
      : formatFriendlyWorkerError(err);
    const msg: WorkerOutboundMessage = {
      type: 'error',
      jobId: data.jobId,
      message,
      aborted: isAbort,
    };
    self.postMessage(msg);
  } finally {
    controllers.delete(data.jobId);
  }
};
