import createQpdf from '@neslinesli93/qpdf-wasm';
import { PDFDocument } from 'pdf-lib';
import type {
  EngineContext,
  EngineFileInput,
  EngineResult,
  ProtectOptions,
  UnlockOptions,
} from '../types';
import { checkAborted, stripExtension } from './pdfLibOps';

function getQpdfWasmLocation(): string {
  if (typeof process !== 'undefined' && process.versions?.node) {
    return './node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm';
  }
  return '/wasm/qpdf.wasm';
}

async function createIsolatedQpdf() {
  return createQpdf({
    locateFile: () => getQpdfWasmLocation(),
  });
}

export async function protectPdfQpdfOp(
  file: EngineFileInput,
  options: ProtectOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  const userPwd = options.userPassword.trim();
  if (!userPwd) {
    throw new Error('Please enter a user password to lock this PDF.');
  }
  const ownerPwd = (options.ownerPassword || '').trim() || `${userPwd}_owner`;

  ctx?.onProgress?.(15, 'Loading qpdf AES-256 encryption engine...');
  const qpdf = await createIsolatedQpdf();
  checkAborted(ctx?.signal);

  const fs = qpdf.FS as unknown as {
    writeFile: (path: string, data: Uint8Array) => void;
    readFile: (path: string) => Uint8Array;
  };

  fs.writeFile('/input.pdf', file.bytes);

  const printFlag = options.allowPrint === false ? '--print=none' : '--print=full';
  const extractFlag = options.allowCopy === false ? '--extract=n' : '--extract=y';
  const modifyFlag = options.allowModify ? '--modify=all' : '--modify=none';

  ctx?.onProgress?.(55, 'Encrypting PDF with AES-256 (lossless)...');
  let exitCode = 1;
  try {
    exitCode = qpdf.callMain([
      '/input.pdf',
      '--encrypt',
      userPwd,
      ownerPwd,
      '256',
      printFlag,
      extractFlag,
      modifyFlag,
      '--',
      '/output.pdf',
    ]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Could not encrypt PDF: ${msg}`);
  }

  checkAborted(ctx?.signal);
  if (exitCode !== 0 && exitCode !== 3) {
    throw new Error('Could not encrypt this PDF. Check if the file is already password-protected.');
  }

  const outBytes = new Uint8Array(fs.readFile('/output.pdf'));
  let pageCount: number | undefined;
  try {
    const doc = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    pageCount = doc.getPageCount();
  } catch {
    pageCount = undefined;
  }

  ctx?.onProgress?.(100, 'Done');
  return {
    files: [
      {
        name: `${stripExtension(file.name)}_protected.pdf`,
        mimeType: 'application/pdf',
        bytes: outBytes,
      },
    ],
    summary: `Encrypted PDF with AES-256 lossless protection (vector text preserved).`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount,
    },
  };
}

export async function unlockPdfQpdfOp(
  file: EngineFileInput,
  options: UnlockOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  if (!options.password) {
    throw new Error('Enter the PDF password so DropPDF can decrypt it locally.');
  }

  ctx?.onProgress?.(15, 'Loading qpdf decryption engine...');
  const qpdf = await createIsolatedQpdf();
  checkAborted(ctx?.signal);

  const fs = qpdf.FS as unknown as {
    writeFile: (path: string, data: Uint8Array) => void;
    readFile: (path: string) => Uint8Array;
  };

  fs.writeFile('/encrypted.pdf', file.bytes);

  ctx?.onProgress?.(55, 'Decrypting PDF losslessly...');
  let exitCode = 1;
  try {
    exitCode = qpdf.callMain([
      `--password=${options.password}`,
      '--decrypt',
      '/encrypted.pdf',
      '/decrypted.pdf',
    ]);
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('password')) {
      throw new Error('Incorrect password. Check the password and try again.');
    }
    throw new Error('Incorrect password or corrupted PDF.');
  }

  checkAborted(ctx?.signal);
  if (exitCode !== 0 && exitCode !== 3) {
    throw new Error('Incorrect password. Check the password and try again.');
  }

  const outBytes = new Uint8Array(fs.readFile('/decrypted.pdf'));
  const decDoc = await PDFDocument.load(outBytes);
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_unlocked.pdf`,
        mimeType: 'application/pdf',
        bytes: outBytes,
      },
    ],
    summary: `Removed password protection losslessly across ${decDoc.getPageCount()} page(s); text remains selectable.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: decDoc.getPageCount(),
    },
  };
}
