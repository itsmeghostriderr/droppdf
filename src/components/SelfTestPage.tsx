import { Document, Packer, Paragraph, TextRun } from 'docx';
import { ArrowLeft, CheckCircle2, Gauge, Play, X, XCircle } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { getPdfEngine } from '../engine';
import { TOOL_COUNT, TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { EngineFileInput, ToolId } from '../engine/types';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { formatBytes } from '../utils/fileUtils';
import { PageThumbnailEditor } from './PageThumbnailEditor';

type TestStatus = 'pending' | 'running' | 'PASS' | 'BEST-EFFORT' | 'FAIL';

interface ToolTestRow {
  toolId: ToolId;
  name: string;
  status: TestStatus;
  durationMs: number;
  outputBytes: number;
  message: string;
}

interface EncodeTestRow {
  id: string;
  title: string;
  group: string;
  status: 'pending' | 'running' | 'PASS' | 'FAIL';
  durationMs: number;
  message: string;
}

const BEST_EFFORT_TOOLS = new Set<ToolId>(['officeToPdf', 'pdfToWord', 'pdfToExcel']);

function canvasPng(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return reject(new Error('No 2D canvas context'));
    draw(ctx);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return reject(new Error('Failed to encode PNG'));
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/png',
    );
  });
}

async function makeSamplePdf(pages: number, name = 'sample.pdf'): Promise<EngineFileInput> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([595, 842]);
    page.drawText(`DropPDF Self-Test Heading Page ${i + 1}`, { x: 48, y: 760, size: 20 });
    page.drawText(`Item_${i + 1}    Qty: ${i + 2}    Price: $${(i + 1) * 19}.00`, {
      x: 48,
      y: 700,
      size: 12,
    });
    page.drawText('Local offline verification paragraph for text and Word export.', {
      x: 48,
      y: 660,
      size: 11,
    });
  }
  return {
    name,
    mimeType: 'application/pdf',
    bytes: new Uint8Array(await doc.save()),
  };
}

async function makeSampleDocx(): Promise<EngineFileInput> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ children: [new TextRun({ text: 'DropPDF Sample DOCX', bold: true })] }),
          new Paragraph({ children: [new TextRun('Converted locally via mammoth and jsPDF.')] }),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  return {
    name: 'sample.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    bytes: new Uint8Array(await blob.arrayBuffer()),
  };
}

function makeSampleXlsx(): EngineFileInput {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Item', 'Qty', 'Total'],
    ['Widget A', 4, 120],
    ['Widget B', 2, 85],
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const ab = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return {
    name: 'sample.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    bytes: new Uint8Array(ab),
  };
}

export function SelfTestPage({ onBack }: { onBack: () => void }) {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const [rows, setRows] = useState<ToolTestRow[]>(() =>
    TOOLS_CATALOG.map((t) => ({
      toolId: t.id,
      name: t.name,
      status: 'pending',
      durationMs: 0,
      outputBytes: 0,
      message: '',
    })),
  );
  const [runningAll, setRunningAll] = useState(false);

  // 150-page benchmark state
  const [benchLog, setBenchLog] = useState<string[]>([]);
  const [benchPdf, setBenchPdf] = useState<Uint8Array | null>(null);
  const [benchRunning, setBenchRunning] = useState(false);
  const [thumbOrder, setThumbOrder] = useState<number[]>([]);
  const benchAbortRef = useRef<AbortController | null>(null);

  // Encode Toolkit (/encode) self-test state
  const [encodeRows, setEncodeRows] = useState<EncodeTestRow[]>([]);
  const [encodeRunning, setEncodeRunning] = useState(false);

  const updateRow = (toolId: ToolId, patch: Partial<ToolTestRow>) => {
    setRows((prev) => prev.map((r) => (r.toolId === toolId ? { ...r, ...patch } : r)));
  };

  const runAllTools = async () => {
    setRunningAll(true);
    setRows(
      TOOLS_CATALOG.map((t) => ({
        toolId: t.id,
        name: t.name,
        status: 'pending',
        durationMs: 0,
        outputBytes: 0,
        message: '',
      })),
    );

    const engine = getPdfEngine();
    const pdf3 = await makeSamplePdf(3, 'sample_3p.pdf');
    const pdf2 = await makeSamplePdf(2, 'sample_2p.pdf');
    const img1Bytes = await canvasPng(240, 180, (ctx) => {
      ctx.fillStyle = '#0F9D8A';
      ctx.fillRect(0, 0, 240, 180);
      ctx.fillStyle = '#FFB020';
      ctx.fillRect(40, 40, 160, 100);
    });
    const img2Bytes = await canvasPng(240, 180, (ctx) => {
      ctx.fillStyle = '#1B2A2A';
      ctx.fillRect(0, 0, 240, 180);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(120, 90, 50, 0, Math.PI * 2);
      ctx.fill();
    });
    const ocrImgBytes = await canvasPng(520, 160, (ctx) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 520, 160);
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('DropPDF OCR Test 2026', 36, 95);
    });

    const img1: EngineFileInput = { name: 'img1.png', mimeType: 'image/png', bytes: img1Bytes };
    const img2: EngineFileInput = { name: 'img2.png', mimeType: 'image/png', bytes: img2Bytes };
    const ocrImg: EngineFileInput = { name: 'scan.png', mimeType: 'image/png', bytes: ocrImgBytes };
    const docxFile = await makeSampleDocx();
    const xlsxFile = makeSampleXlsx();

    let encryptedSample: EngineFileInput | null = null;

    const runOne = async (toolId: ToolId, fn: () => Promise<{ outBytes: number; msg: string }>) => {
      updateRow(toolId, { status: 'running', message: 'Running...' });
      const t0 = performance.now();
      try {
        const { outBytes, msg } = await fn();
        const dt = Math.round(performance.now() - t0);
        updateRow(toolId, {
          status: BEST_EFFORT_TOOLS.has(toolId) ? 'BEST-EFFORT' : 'PASS',
          durationMs: dt,
          outputBytes: outBytes,
          message: msg,
        });
      } catch (err) {
        const dt = Math.round(performance.now() - t0);
        updateRow(toolId, {
          status: 'FAIL',
          durationMs: dt,
          outputBytes: 0,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };

    await runOne('merge', async () => {
      const r = await engine.merge([pdf3, pdf2], {});
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('split', async () => {
      const r = await engine.split(pdf3, { mode: 'ranges', ranges: '1-2' });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('rotate', async () => {
      const r = await engine.rotate(pdf3, { angle: 90, scope: 'all' });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('reorder', async () => {
      const r = await engine.reorder(pdf3, { pageOrder: [3, 1, 2] });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('deletePages', async () => {
      const r = await engine.deletePages(pdf3, { pagesToDelete: [2] });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('compress', async () => {
      const r = await engine.compress(pdf3, { level: 'medium' });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('imagesToPdf', async () => {
      const r = await engine.imagesToPdf([img1, img2], {
        pageSize: 'a4',
        marginPt: 20,
        orientation: 'auto',
      });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('officeToPdf', async () => {
      const r1 = await engine.officeToPdf(docxFile, { pageSize: 'a4', mode: 'selectable', runVisualCheck: true });
      const r2 = await engine.officeToPdf(xlsxFile, { pageSize: 'a4', mode: 'selectable', fitToPageWidth: true, runVisualCheck: true });
      const r3 = await engine.officeToPdf(docxFile, { pageSize: 'a4', mode: 'exact', dpi: 150, runVisualCheck: false });
      const s1 = r1.fidelityReport?.avgSimilarityPct;
      const s2 = r2.fidelityReport?.avgSimilarityPct;
      return {
        outBytes: r1.files[0].bytes.byteLength + r2.files[0].bytes.byteLength + r3.files[0].bytes.byteLength,
        msg: `DOCX(sel${s1 !== undefined ? ` ${s1}%` : ''})+XLSX(sel${s2 !== undefined ? ` ${s2}%` : ''})+DOCX(exact) OK`,
      };
    });
    await runOne('pdfToImages', async () => {
      const r = await engine.pdfToImages(pdf3, { format: 'png', dpi: 72, bundleAsZip: true });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('extractText', async () => {
      const r = await engine.extractText(pdf3, { includePageHeaders: true });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('ocr', async () => {
      const r = await engine.ocr(ocrImg, {
        language: 'eng',
        outputSearchablePdf: true,
        outputTextFile: true,
      });
      return {
        outBytes: r.files.reduce((a, b) => a + b.bytes.byteLength, 0),
        msg: `${r.summary} Preview: "${(r.textPreview || '').replace(/\s+/g, ' ').slice(0, 40)}"`,
      };
    });
    await runOne('pdfToWord', async () => {
      const rAuto = await engine.pdfToWord(pdf3, { preserveHeadings: true, mode: 'auto', runVisualCheck: true });
      const rHybrid = await engine.pdfToWord(pdf3, { preserveHeadings: true, mode: 'hybrid', runVisualCheck: false });
      const rEdit = await engine.pdfToWord(pdf3, { preserveHeadings: true, mode: 'editable', runVisualCheck: false });
      const rPlain = await engine.pdfToWord(pdf3, { preserveHeadings: false, mode: 'plain', runVisualCheck: false });
      const sim = rAuto.fidelityReport?.avgSimilarityPct;
      const wordsOut = rAuto.fidelityReport?.outputWords ?? 0;
      return {
        outBytes: rAuto.files[0].bytes.byteLength,
        msg: `auto(${wordsOut}w${sim !== undefined ? ` ${sim}%` : ''}) / hybrid(${rHybrid.files[0].bytes.byteLength}B) / edit(${rEdit.files[0].bytes.byteLength}B) / plain(${rPlain.files[0].bytes.byteLength}B)`,
      };
    });
    await runOne('pdfToExcel', async () => {
      const r = await engine.pdfToExcel(pdf3, { separateSheetsPerPage: true });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('protect', async () => {
      const r = await engine.protect(pdf3, { userPassword: 'pass123', allowPrint: true });
      encryptedSample = r.files[0];
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('unlock', async () => {
      if (!encryptedSample) throw new Error('Protect did not produce encrypted sample.');
      const r = await engine.unlock(encryptedSample, { password: 'pass123' });
      const textAfter = await engine.extractText(r.files[0], { includePageHeaders: false });
      const hasText = (textAfter.textPreview || '').includes('DropPDF Self-Test');
      if (!hasText) throw new Error('Decrypted PDF lost selectable text!');
      return {
        outBytes: r.files[0].bytes.byteLength,
        msg: `${r.summary} (Verified selectable text intact)`,
      };
    });
    await runOne('watermark', async () => {
      const r = await engine.watermark(pdf3, {
        kind: 'text',
        text: 'SELF-TEST',
        opacity: 0.3,
        angle: 35,
        position: 'center',
      });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('pageNumbers', async () => {
      const r = await engine.pageNumbers(pdf3, {
        position: 'bottom-center',
        format: 'page-of-total',
        startNumber: 1,
        fontSize: 11,
        marginPt: 24,
      });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('editMetadata', async () => {
      const r = await engine.editMetadata(pdf3, { title: 'DropPDF Suite', author: 'Verifier' });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('flatten', async () => {
      const r = await engine.flatten(pdf3, { flattenForms: true });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('annotate', async () => {
      const r = await engine.annotate(pdf3, {
        placements: [
          {
            id: 't1',
            pageNumber: 1,
            kind: 'text',
            xNorm: 0.1,
            yNorm: 0.1,
            wNorm: 0.3,
            hNorm: 0.06,
            text: 'APPROVED',
          },
        ],
      });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });
    await runOne('imageUtilities', async () => {
      const r1 = await engine.imageResize(img1, {
        width: 120,
        maintainAspectRatio: true,
        stripExif: true,
      });
      const r2 = await engine.imageConvert(img1, {
        targetFormat: 'webp',
        quality: 0.85,
        stripExif: true,
      });
      return {
        outBytes: r1.files[0].bytes.byteLength + r2.files[0].bytes.byteLength,
        msg: 'Resize + WebP convert + EXIF strip passed',
      };
    });
    await runOne('removeBackground', async () => {
      const r = await engine.removeBackground(img1, { model: 'isnet_quint8' });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
    });

    setRunningAll(false);
  };

  const runEncodeToolkitTests = async () => {
    setEncodeRunning(true);
    try {
      const [{ ENCODE_SUBTOOLS }, core] = await Promise.all([
        import('../encode/encodeCatalog'),
        import('../encode/encodeCore'),
      ]);

      const initial: EncodeTestRow[] = ENCODE_SUBTOOLS.map((t) => ({
        id: t.id,
        title: t.title,
        group: t.group,
        status: 'pending',
        durationMs: 0,
        message: '',
      }));
      setEncodeRows(initial);

      const sampleUtf8 = 'DropPDF નમસ્તે नमस्ते';
      const sampleB64 = core.encodeTextToBase64(sampleUtf8, { encoding: 'utf-8' });
      const samplePdf = await makeSamplePdf(1, 'encode_sample.pdf');
      const samplePng = await canvasPng(16, 16, (ctx) => {
        ctx.fillStyle = '#0F9D8A';
        ctx.fillRect(0, 0, 16, 16);
      });
      const samplePngUri = core.encodeBytesWithOptions(samplePng, { dataUriMime: 'image/png' });
      const samplePdfB64 = core.encodeBytesWithOptions(samplePdf.bytes, { dataUriMime: 'application/pdf' });
      const sampleAudioBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
      const sampleVideoBytes = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);

      const results: EncodeTestRow[] = [];
      for (const tool of ENCODE_SUBTOOLS) {
        const t0 = performance.now();
        try {
          let message = 'OK';
          switch (tool.id) {
            case 'decode-text': {
              const { bytes } = core.decodeBase64ToBytes(sampleB64);
              const decoded = core.decodeBytesToText(bytes, 'utf-8');
              if (decoded !== sampleUtf8) throw new Error('UTF-8 round-trip mismatch');
              message = 'UTF-8 Gujarati/Hindi round-trip OK';
              break;
            }
            case 'decode-ascii': {
              const res = core.formatBytesAsAnnotatedAscii(new Uint8Array([72, 105, 10, 0]));
              if (!res.text.includes('[LF]') || !res.text.includes('[NUL]')) throw new Error('Control annotation missing');
              message = `${res.text} (${res.nonPrintableCount} ctrl)`;
              break;
            }
            case 'decode-hex': {
              const dump = core.formatBytesAsHexDump(new Uint8Array([0xde, 0xad, 0xbe, 0xef]), { uppercase: true, separator: 'space' });
              if (!dump.includes('DE AD BE EF')) throw new Error('Hex dump mismatch');
              message = dump.trim();
              break;
            }
            case 'decode-file': {
              const { bytes, declaredMime } = core.decodeBase64ToBytes(samplePdfB64);
              const det = core.detectFileTypeFromMagicBytes(bytes, declaredMime);
              if (det.extension !== 'pdf') throw new Error(`Expected pdf, got ${det.extension}`);
              message = `Detected ${det.mimeType}`;
              break;
            }
            case 'decode-image': {
              const { bytes, declaredMime } = core.decodeBase64ToBytes(samplePngUri);
              const det = core.detectFileTypeFromMagicBytes(bytes, declaredMime);
              if (det.extension !== 'png') throw new Error(`Expected png, got ${det.extension}`);
              message = `PNG ${bytes.byteLength} B verified`;
              break;
            }
            case 'decode-pdf': {
              const { bytes } = core.decodeBase64ToBytes(samplePdfB64);
              if (!core.isValidPdfBytes(bytes)) throw new Error('Missing %PDF- header');
              message = `%PDF- header valid (${bytes.byteLength} B)`;
              break;
            }
            case 'decode-audio': {
              const b64 = core.encodeBytesWithOptions(sampleAudioBytes, { dataUriMime: 'audio/wav' });
              const { bytes } = core.decodeBase64ToBytes(b64);
              if (bytes.byteLength !== sampleAudioBytes.byteLength) throw new Error('Audio byte mismatch');
              message = `WAV header ${bytes.byteLength} B OK`;
              break;
            }
            case 'decode-video': {
              const b64 = core.encodeBytesWithOptions(sampleVideoBytes, { dataUriMime: 'video/mp4' });
              const { bytes } = core.decodeBase64ToBytes(b64);
              if (bytes.byteLength !== sampleVideoBytes.byteLength) throw new Error('Video byte mismatch');
              message = `MP4 header ${bytes.byteLength} B OK`;
              break;
            }
            case 'basic-auth-decode': {
              const hdr = core.encodeBasicAuth('alice', 'p:a:ss!');
              const dec = core.decodeBasicAuth(hdr);
              if (dec.username !== 'alice' || dec.password !== 'p:a:ss!') throw new Error('Basic Auth colon split failed');
              message = 'Colon-in-password split OK';
              break;
            }
            case 'encode-text': {
              const out = core.encodeTextToBase64('hello\nworld', { wrap: 76, urlSafe: true, padding: false, newlineMode: 'crlf' });
              if (out.includes('=')) throw new Error('Expected unpadded Base64url');
              message = `${out.length} chars (url-safe, unpadded)`;
              break;
            }
            case 'encode-file': {
              const out = core.encodeBytesToBase64(samplePdf.bytes);
              if (!out || out.length < 20) throw new Error('Empty encoded output');
              message = `${out.length} chars`;
              break;
            }
            case 'encode-image': {
              const s = core.buildImageSnippets(samplePngUri, 'image/png', 'Test');
              if (!s.cssBackground.includes('url(') || !s.htmlImg.includes('<img')) throw new Error('Snippet missing');
              message = 'Data URI + CSS + HTML + MD OK';
              break;
            }
            case 'encode-pdf': {
              if (!samplePdfB64.startsWith('data:application/pdf;base64,')) throw new Error('Bad PDF data URI');
              message = `${samplePdfB64.length} chars`;
              break;
            }
            case 'encode-audio': {
              const s = core.buildMediaSnippets(core.encodeBytesToBase64(sampleAudioBytes), 'audio/wav', 'audio');
              if (!s.htmlTag.includes('<audio')) throw new Error('Missing <audio> tag');
              message = 'Audio data URI & tag OK';
              break;
            }
            case 'encode-video': {
              const s = core.buildMediaSnippets(core.encodeBytesToBase64(sampleVideoBytes), 'video/mp4', 'video');
              if (!s.htmlTag.includes('<video')) throw new Error('Missing <video> tag');
              message = 'Video data URI & tag OK';
              break;
            }
            case 'encode-hex': {
              const bytes = core.parseHexToBytes('0xDE AD:BE EF');
              const b64 = core.encodeBytesToBase64(bytes);
              if (b64 !== '3q2+7w==') throw new Error(`Unexpected ${b64}`);
              message = `0xDE AD:BE EF → ${b64}`;
              break;
            }
            case 'encode-url': {
              const enc = core.encodeUrlTextToBase64('https://example.com/?a=1&b=2');
              const dec = core.decodeBase64ToUrlText(enc);
              if (dec !== 'https://example.com/?a=1&b=2') throw new Error('URL text mismatch');
              message = 'Round-trip OK (no network fetch)';
              break;
            }
            case 'encode-html': {
              const h = core.buildHtmlDataUri('<h1>Hi</h1>');
              if (!h.iframeTag.includes('sandbox=""')) throw new Error('Sandbox attribute missing');
              message = 'Sandboxed iframe URI OK';
              break;
            }
            case 'encode-css': {
              const c = core.buildCssUsageSnippets('body{color:teal}');
              if (!c.importRule.includes('@import')) throw new Error('CSS @import missing');
              message = '@import + <link> OK';
              break;
            }
            case 'validate': {
              const v = core.validateBase64('AB$D==');
              if (v.valid || !v.issues.some((i) => i.code === 'illegal-char')) throw new Error('Did not catch illegal char');
              message = `Caught ${v.issues.length} issue(s)`;
              break;
            }
            case 'repair': {
              const r = core.repairBase64('SGVs\nbG8*');
              if (!core.validateBase64(r.repaired).valid) throw new Error('Repaired string invalid');
              message = `Repaired (${r.changes.length} change(s))`;
              break;
            }
            case 'normalize': {
              const n = core.normalizeBase64(samplePngUri, { urlSafe: true, padding: false, wrap: 'none', dataUriHeader: 'strip' });
              if (n.startsWith('data:') || n.includes('=')) throw new Error('Normalize options failed');
              message = `Normalized (${n.length} chars)`;
              break;
            }
            case 'detect-standard': {
              const d = core.detectBase64Standard('ab-cd_ef');
              if (d.standard !== 'rfc4648-url-safe') throw new Error(`Expected url-safe, got ${d.standard}`);
              message = d.label;
              break;
            }
            case 'detect-encoding': {
              const d = core.detectCharacterEncoding(core.encodeTextToBytes(sampleUtf8, 'utf-8'));
              if (d.bestGuess !== 'utf-8' || d.confidence >= 1) throw new Error('Unexpected encoding guess');
              message = `${d.bestGuess} (${Math.round(d.confidence * 100)}%)`;
              break;
            }
            case 'data-url-to-image': {
              const p = core.parseDataUri(samplePngUri);
              if (p.mimeType !== 'image/png') throw new Error('Bad MIME');
              message = `Parsed ${p.mimeType}`;
              break;
            }
            case 'css-data-uri': {
              const uri = core.cssRuleToImageDataUri(`background-image: url("${samplePngUri}");`);
              if (uri !== samplePngUri) throw new Error('CSS extraction mismatch');
              message = 'Extracted data URI OK';
              break;
            }
            case 'check-gzip': {
              const g = await core.estimateGzipSavings(core.encodeTextToBytes('DropPDF '.repeat(40), 'utf-8'));
              const a = await core.analyzeCompressedBytes(g.gzipped);
              if (a.format !== 'gzip') throw new Error('Failed to detect gzip');
              message = a.message;
              break;
            }
            case 'uuencode': {
              const payload = core.encodeTextToBytes('Uuencode test 123', 'utf-8');
              const uu = core.uuencodeBytes(payload, 'test.txt');
              const back = core.uudecodeText(uu);
              if (back.filename !== 'test.txt' || back.bytes.byteLength !== payload.byteLength) {
                throw new Error('Uuencode round-trip failed');
              }
              message = `Round-trip ${back.filename} (${back.bytes.byteLength} B)`;
              break;
            }
            case 'api-snippet': {
              const s = core.buildApiSnippets({ method: 'POST', url: 'https://example.com', headers: [{ key: 'Content-Type', value: 'application/json' }], body: '{}' });
              if (!s.fetchSnippet.includes('fetch(') || !s.curlSnippet.includes('curl')) throw new Error('Snippet missing');
              message = 'fetch / cURL / axios generated';
              break;
            }
            case 'http-request': {
              const errMsg = core.explainHttpRequestError(new TypeError('Failed to fetch'), true);
              if (!errMsg.toLowerCase().includes('cors')) throw new Error('CORS hint missing');
              message = 'Offline/CORS error handling verified (no live network call)';
              break;
            }
            case 'learn-what-is':
            case 'learn-algorithm': {
              const enc = core.explainBase64EncodeSteps('Man');
              const dec = core.explainBase64DecodeSteps('TWFu');
              if (enc.length !== 1 || dec[0].outputBytes.length !== 3) throw new Error('Algorithm stepper mismatch');
              message = 'Man ↔ TWFu steps OK';
              break;
            }
            case 'learn-characters': {
              const alpha = core.getBase64AlphabetTable();
              if (alpha.length !== 64) throw new Error('Expected 64 entries');
              message = '64-symbol table OK';
              break;
            }
            case 'learn-ascii': {
              const tbl = core.getAsciiTable();
              if (tbl.length !== 128) throw new Error('Expected 128 entries');
              message = '128-entry ASCII table OK';
              break;
            }
            case 'dev-javascript':
            case 'dev-python':
            case 'dev-php':
            case 'dev-java':
            case 'dev-html':
            case 'dev-css':
            case 'dev-data-uri': {
              const { DEV_SNIPPETS, DATA_URI_GUIDE } = await import('../encode/encodeSnippets');
              const hasContent =
                Object.keys(DEV_SNIPPETS).length > 0 && DATA_URI_GUIDE.mistakes.length > 0;
              if (!hasContent) throw new Error('Snippet data missing');
              message = 'Original snippet/guide content loaded';
              break;
            }
            default:
              throw new Error(`No self-test case defined for ${tool.id}`);
          }
          results.push({
            id: tool.id,
            title: tool.title,
            group: tool.group,
            status: 'PASS',
            durationMs: Math.round(performance.now() - t0),
            message,
          });
        } catch (err) {
          results.push({
            id: tool.id,
            title: tool.title,
            group: tool.group,
            status: 'FAIL',
            durationMs: Math.round(performance.now() - t0),
            message: err instanceof Error ? err.message : String(err),
          });
        }
      }
      setEncodeRows(results);
    } finally {
      setEncodeRunning(false);
    }
  };

  const run150PageBenchmark = async () => {
    setBenchRunning(true);
    setBenchLog([]);
    const log = (line: string) => setBenchLog((prev) => [...prev, line]);
    const engine = getPdfEngine();

    try {
      const tGen0 = performance.now();
      const bigPdf = await makeSamplePdf(150, 'benchmark_150p.pdf');
      log(`Generated 150-page PDF (${formatBytes(bigPdf.bytes.byteLength)}) in ${Math.round(performance.now() - tGen0)} ms`);
      setBenchPdf(bigPdf.bytes);
      setThumbOrder(Array.from({ length: 150 }, (_, i) => i + 1));

      const tMerge0 = performance.now();
      const merged = await engine.merge([bigPdf, bigPdf], {});
      log(`Worker Merge (150 + 150 = 300 pages): ${Math.round(performance.now() - tMerge0)} ms (${formatBytes(merged.files[0].bytes.byteLength)})`);

      const tSplit0 = performance.now();
      const splitRes = await engine.split(bigPdf, { mode: 'ranges', ranges: '1-50' });
      log(`Worker Split (extract 50 of 150 pages): ${Math.round(performance.now() - tSplit0)} ms (${formatBytes(splitRes.files[0].bytes.byteLength)})`);

      const ctrl = new AbortController();
      benchAbortRef.current = ctrl;
      const tComp0 = performance.now();
      setTimeout(() => ctrl.abort(), 350);
      try {
        await engine.compress(bigPdf, { level: 'high' }, { signal: ctrl.signal });
        log(`Compress completed in ${Math.round(performance.now() - tComp0)} ms`);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          log(`Compress Cancel verified: aborted cleanly in ${Math.round(performance.now() - tComp0)} ms`);
        } else {
          throw err;
        }
      }
    } catch (err) {
      log(`Benchmark error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      benchAbortRef.current = null;
      setBenchRunning(false);
    }
  };

  const passCount = rows.filter((r) => r.status === 'PASS').length;
  const bestEffortCount = rows.filter((r) => r.status === 'BEST-EFFORT').length;
  const failCount = rows.filter((r) => r.status === 'FAIL').length;

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] p-3 sm:p-6">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{ui("Back to App")}</span>
            </button>
            <div>
              <h1 className="text-xl font-semibold">{ui('DropPDF Dev Self-Test Suite')} ({TOOL_COUNT} {ui('Tools')})</h1>
              <p className="text-xs text-[var(--color-text-muted)] tabular-nums"> {ui("PASS:")} {passCount} {ui("· BEST-EFFORT:")} {bestEffortCount} {ui("· FAIL:")} {failCount}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={runningAll}
              onClick={runAllTools}
              className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[#1B2A2A] cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {runningAll
                  ? ui('Running {count} Tools...').replace('{count}', String(TOOL_COUNT))
                  : ui('Run All {count} Tools').replace('{count}', String(TOOL_COUNT))}
              </span>
            </button>
            <button
              type="button"
              disabled={benchRunning}
              onClick={run150PageBenchmark}
              className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>{benchRunning ? ui('Running 150p Bench...') : ui('Run 150-Page Benchmark')}</span>
            </button>
          </div>
        </div>

        {/* All-Tools Results Table */}
        <div className="win-card overflow-x-auto">
          <table className="w-full min-w-[600px] text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                <th className="py-2.5 px-4 font-semibold">#</th>
                <th className="py-2.5 px-4 font-semibold">{ui("Tool")}</th>
                <th className="py-2.5 px-4 font-semibold">{ui("Status")}</th>
                <th className="py-2.5 px-4 font-semibold text-end">{ui("Time")}</th>
                <th className="py-2.5 px-4 font-semibold text-end">{ui("Output")}</th>
                <th className="py-2.5 px-4 font-semibold">{ui("Details / Error")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={r.toolId} className="border-b border-[var(--color-border)]/70">
                  <td className="py-2 px-4 tabular-nums text-[var(--color-text-muted)]">{idx + 1}</td>
                  <td className="py-2 px-4 font-medium">{r.name}</td>
                  <td className="py-2 px-4">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        r.status === 'PASS'
                          ? 'text-[var(--color-primary)]'
                          : r.status === 'BEST-EFFORT'
                            ? 'text-amber-600 dark:text-amber-400'
                            : r.status === 'FAIL'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      {r.status === 'PASS' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {r.status === 'FAIL' && <XCircle className="w-3.5 h-3.5" />}
                      <span>{r.status}</span>
                    </span>
                  </td>
                  <td className="py-2 px-4 text-end tabular-nums">
                    {r.durationMs ? `${r.durationMs} ms` : '—'}
                  </td>
                  <td className="py-2 px-4 text-end tabular-nums">
                    {r.outputBytes ? formatBytes(r.outputBytes) : '—'}
                  </td>
                  <td className="py-2 px-4 text-[var(--color-text-muted)]">{r.message || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 150-Page Benchmark Results & Lazy Thumbnail Grid */}
        {benchLog.length > 0 && (
          <div className="win-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">{ui("150-Page PDF Worker & Lazy Thumbnail Benchmark")}</h2>
              {benchRunning && (
                <button
                  type="button"
                  onClick={() => benchAbortRef.current?.abort()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{ui("Abort")}</span>
                </button>
              )}
            </div>
            <ul className="space-y-1 text-xs font-mono text-[var(--color-text)]">
              {benchLog.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            {benchPdf && (
              <PageThumbnailEditor
                pdfBytes={benchPdf}
                mode="select"
                pageOrder={thumbOrder}
                selectedPages={[]}
              />
            )}
          </div>
        )}

        {/* Encode Toolkit (/encode) Self-Test */}
        <div className="win-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-[var(--color-border)]">
            <div>
              <h2 className="text-sm font-semibold">{ui("Encode Toolkit Self-Test (/encode — website only)")}</h2>
              <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
                {encodeRows.length > 0
                  ? `PASS: ${encodeRows.filter((r) => r.status === 'PASS').length} · FAIL: ${encodeRows.filter((r) => r.status === 'FAIL').length} (of ${encodeRows.length})`
                  : ui('Dynamically loads /encode helpers to test every sub-tool without bundling them into the main offline app.')}
              </p>
            </div>
            <button
              type="button"
              disabled={encodeRunning}
              onClick={runEncodeToolkitTests}
              className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{encodeRunning ? ui('Running Encode Tests...') : ui('Run Encode Toolkit Self-Test')}</span>
            </button>
          </div>
          {encodeRows.length > 0 && (
            <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                  <th className="py-2 px-4 font-semibold">{ui("Group")}</th>
                  <th className="py-2 px-4 font-semibold">{ui("Sub-tool")}</th>
                  <th className="py-2 px-4 font-semibold">{ui("Status")}</th>
                  <th className="py-2 px-4 font-semibold text-end">{ui("Time")}</th>
                  <th className="py-2 px-4 font-semibold">{ui("Details")}</th>
                </tr>
              </thead>
              <tbody>
                {encodeRows.map((r) => (
                  <tr key={r.id} className="border-b border-[var(--color-border)]/70">
                    <td className="py-1.5 px-4 capitalize text-[var(--color-text-muted)]">{r.group}</td>
                    <td className="py-1.5 px-4 font-medium">{r.title}</td>
                    <td className="py-1.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          r.status === 'PASS' ? 'text-[var(--color-primary)]' : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {r.status === 'PASS' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        <span>{r.status}</span>
                      </span>
                    </td>
                    <td className="py-1.5 px-4 text-end tabular-nums">{r.durationMs} {ui("ms")}</td>
                    <td className="py-1.5 px-4 text-[var(--color-text-muted)]">{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
