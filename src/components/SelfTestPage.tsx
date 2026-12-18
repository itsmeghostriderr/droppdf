import { Document, Packer, Paragraph, TextRun } from 'docx';
import { ArrowLeft, CheckCircle2, Gauge, Play, X, XCircle } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { getPdfEngine } from '../engine';
import { TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { EngineFileInput, ToolId } from '../engine/types';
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

  const updateRow = (toolId: ToolId, patch: Partial<ToolTestRow>) => {
    setRows((prev) => prev.map((r) => (r.toolId === toolId ? { ...r, ...patch } : r)));
  };

  const runAll22Tools = async () => {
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
      const r1 = await engine.officeToPdf(docxFile, { pageSize: 'a4' });
      const r2 = await engine.officeToPdf(xlsxFile, { pageSize: 'a4' });
      return {
        outBytes: r1.files[0].bytes.byteLength + r2.files[0].bytes.byteLength,
        msg: `DOCX + XLSX -> PDF (${r1.files[0].bytes.byteLength} + ${r2.files[0].bytes.byteLength} B)`,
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
      const r = await engine.pdfToWord(pdf3, { preserveHeadings: true });
      return { outBytes: r.files[0].bytes.byteLength, msg: r.summary };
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
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] p-6">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to App</span>
            </button>
            <div>
              <h1 className="text-xl font-semibold">DropPDF Dev Self-Test Suite (22 Tools)</h1>
              <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
                PASS: {passCount} · BEST-EFFORT: {bestEffortCount} · FAIL: {failCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={runningAll}
              onClick={runAll22Tools}
              className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[#1B2A2A] cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningAll ? 'Running 22 Tools...' : 'Run All 22 Tools'}</span>
            </button>
            <button
              type="button"
              disabled={benchRunning}
              onClick={run150PageBenchmark}
              className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>{benchRunning ? 'Running 150p Bench...' : 'Run 150-Page Benchmark'}</span>
            </button>
          </div>
        </div>

        {/* 22-Tool Results Table */}
        <div className="win-card overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                <th className="py-2.5 px-4 font-semibold">#</th>
                <th className="py-2.5 px-4 font-semibold">Tool</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Time</th>
                <th className="py-2.5 px-4 font-semibold text-right">Output</th>
                <th className="py-2.5 px-4 font-semibold">Details / Error</th>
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
                  <td className="py-2 px-4 text-right tabular-nums">
                    {r.durationMs ? `${r.durationMs} ms` : '—'}
                  </td>
                  <td className="py-2 px-4 text-right tabular-nums">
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
              <h2 className="text-sm font-semibold">150-Page PDF Worker &amp; Lazy Thumbnail Benchmark</h2>
              {benchRunning && (
                <button
                  type="button"
                  onClick={() => benchAbortRef.current?.abort()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Abort</span>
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
      </div>
    </div>
  );
}
