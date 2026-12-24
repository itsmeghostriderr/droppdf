import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileUp,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { checkFileLimits } from '../config/fileLimits';
import {
  formatComponentFileLimit,
  formatComponentWorkerError,
  getComponentCopy,
  getComponentStatus,
} from '../i18n/componentCopy';
import type {
  Base64WorkerRequest,
  Base64WorkerResponse,
} from '../engine/browser/workers/base64Worker';
import { isTauriRuntime } from '../engine/native';
import type { EngineFileInput, OutputFile } from '../engine/types';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { getPlatform } from '../platform';
import { useAppStore } from '../store/useAppStore';
import { formatBytes, stripExtension } from '../utils/fileUtils';
import type { DetectedFileType } from '../utils/base64Ops';
import { isPdfOutput, PdfPreviewPane } from './PdfPreviewPane';

const PREVIEW_CHAR_CAP = 25_000;

export function Base64Tool({
  stagedFile,
  onClearFile,
  onPickFile,
}: {
  stagedFile?: EngineFileInput;
  onClearFile?: () => void;
  onPickFile?: () => void;
}) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).base64;
  const tc = getTranslations(language);
  const copy = getComponentCopy(language);
  const status = getComponentStatus(language);

  const [mode, setMode] = useState<'encode' | 'decode'>('encode');

  // Encode state
  const [outputMode, setOutputMode] = useState<'plain' | 'dataUri'>('plain');
  const [wrapLines, setWrapLines] = useState(false);
  const [urlSafe, setUrlSafe] = useState(false);
  const [encodedFull, setEncodedFull] = useState('');
  const [copied, setCopied] = useState(false);

  // Decode state
  const [inputText, setInputText] = useState('');
  const [decodedBytes, setDecodedBytes] = useState<Uint8Array | null>(null);
  const [detected, setDetected] = useState<DetectedFileType | null>(null);
  const [outputName, setOutputName] = useState('decoded_file.bin');

  // Shared worker state
  const [running, setRunning] = useState(false);
  const [percent, setPercent] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const activeJobRef = useRef<string | null>(null);
  const txtInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');

  // Track active preview URL for encode or decode result
  useEffect(() => {
    let blob: Blob | null = null;
    let mime = '';
    if (mode === 'encode' && stagedFile) {
      mime = stagedFile.mimeType || '';
      if (mime.startsWith('image/') || isPdfOutput(stagedFile)) {
        mime = isPdfOutput(stagedFile) ? 'application/pdf' : mime;
        blob = new Blob([new Uint8Array(stagedFile.bytes)], { type: mime });
      }
    } else if (mode === 'decode' && decodedBytes && detected) {
      mime = detected.mimeType;
      if (mime.startsWith('image/') || isPdfOutput({ name: outputName, mimeType: mime, bytes: decodedBytes })) {
        mime = isPdfOutput({ name: outputName, mimeType: mime, bytes: decodedBytes }) ? 'application/pdf' : mime;
        blob = new Blob([new Uint8Array(decodedBytes)], { type: mime });
      }
    }
    if (!blob) {
      setPreviewUrl(null);
      setPreviewMime('');
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    setPreviewMime(mime);
    return () => {
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
    };
  }, [mode, stagedFile, decodedBytes, detected, outputName]);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const limitCheck = useMemo(() => {
    if (mode === 'encode' && stagedFile) {
      return checkFileLimits(
        'base64',
        [{ name: stagedFile.name, sizeBytes: stagedFile.bytes.byteLength }],
        undefined,
        { isTauri: isTauriRuntime() },
      );
    }
    if (mode === 'decode' && inputText.length > 0) {
      return checkFileLimits(
        'base64',
        [{ name: 'input.txt', sizeBytes: inputText.length }],
        undefined,
        { isTauri: isTauriRuntime() },
      );
    }
    return null;
  }, [mode, stagedFile, inputText]);
  const localizedLimit = limitCheck
    ? formatComponentFileLimit(language, 'base64', limitCheck)
    : null;

  const ensureWorker = (): Worker => {
    if (!workerRef.current) {
      workerRef.current = new Worker(
        new URL('../engine/browser/workers/base64Worker.ts', import.meta.url),
        { type: 'module' },
      );
    }
    return workerRef.current;
  };

  const handleCancel = () => {
    if (workerRef.current && activeJobRef.current) {
      const msg: Base64WorkerRequest = { type: 'abort', jobId: activeJobRef.current };
      workerRef.current.postMessage(msg);
      workerRef.current.terminate();
      workerRef.current = null;
      activeJobRef.current = null;
    }
    setRunning(false);
    setError(status.cancelled);
  };

  const handleEncode = () => {
    if (!stagedFile) return;
    setError(null);
    setEncodedFull('');
    setRunning(true);
    setPercent(2);
    setStatusMsg(status.encoding);

    const worker = ensureWorker();
    const jobId = `b64_enc_${Date.now()}`;
    activeJobRef.current = jobId;

    const onMessage = (ev: MessageEvent<Base64WorkerResponse>) => {
      const m = ev.data;
      if (m.jobId !== jobId) return;
      if (m.type === 'progress') {
        setPercent(m.percent);
        setStatusMsg(status.encoding);
      } else if (m.type === 'encode-result') {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onErr);
        setEncodedFull(m.text);
        setRunning(false);
        setPercent(100);
        activeJobRef.current = null;
      } else if (m.type === 'error') {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onErr);
        setError(formatComponentWorkerError(language, new Error(m.message)));
        setRunning(false);
        activeJobRef.current = null;
      }
    };

    const onErr = (ev: ErrorEvent) => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onErr);
      worker.terminate();
      workerRef.current = null;
      setError(formatComponentWorkerError(language, ev.message || copy.workerFailure));
      setRunning(false);
      activeJobRef.current = null;
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onErr);

    const payload: Base64WorkerRequest = {
      type: 'encode',
      jobId,
      bytes: new Uint8Array(stagedFile.bytes),
      urlSafe,
      wrap76: wrapLines && outputMode === 'plain',
      dataUriMime:
        outputMode === 'dataUri'
          ? stagedFile.mimeType || 'application/octet-stream'
          : undefined,
    };
    worker.postMessage(payload, [payload.bytes.buffer]);
  };

  const handleDecode = (textOverride?: string) => {
    const source = textOverride ?? inputText;
    if (!source.trim()) {
      setError(t.invalidInput);
      return;
    }
    setError(null);
    setDecodedBytes(null);
    setDetected(null);
    setRunning(true);
    setPercent(2);
    setStatusMsg(status.decoding);

    const worker = ensureWorker();
    const jobId = `b64_dec_${Date.now()}`;
    activeJobRef.current = jobId;

    const onMessage = (ev: MessageEvent<Base64WorkerResponse>) => {
      const m = ev.data;
      if (m.jobId !== jobId) return;
      if (m.type === 'progress') {
        setPercent(m.percent);
        setStatusMsg(status.decoding);
      } else if (m.type === 'decode-result') {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onErr);
        setDecodedBytes(m.bytes);
        setDetected(m.detected);
        setOutputName(`decoded_file.${m.detected.extension}`);
        setRunning(false);
        setPercent(100);
        activeJobRef.current = null;
      } else if (m.type === 'error') {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onErr);
        setError(formatComponentWorkerError(language, new Error(m.message)));
        setRunning(false);
        activeJobRef.current = null;
      }
    };

    const onErr = (ev: ErrorEvent) => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onErr);
      worker.terminate();
      workerRef.current = null;
      setError(formatComponentWorkerError(language, ev.message || copy.workerFailure));
      setRunning(false);
      activeJobRef.current = null;
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onErr);

    const payload: Base64WorkerRequest = { type: 'decode', jobId, text: source };
    worker.postMessage(payload);
  };

  const handleLoadTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      setInputText(text);
      setError(null);
      setOutputName(`${stripExtension(f.name)}.bin`);
      e.target.value = '';
    } catch (err) {
      setError(formatComponentWorkerError(language, err));
    }
  };

  const handleCopy = async () => {
    if (!encodedFull) return;
    try {
      await navigator.clipboard.writeText(encodedFull);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(copy.clipboardFailure);
    }
  };

  const handleDownloadTxt = async () => {
    if (!encodedFull) return;
    const bytes = new TextEncoder().encode(encodedFull);
    const out: OutputFile = {
      name: `${stagedFile ? stripExtension(stagedFile.name) : 'output'}.b64.txt`,
      mimeType: 'text/plain;charset=utf-8',
      bytes,
    };
    await getPlatform().saveFile(out);
  };

  const handleDownloadDecoded = async () => {
    if (!decodedBytes || !detected) return;
    const finalName = outputName.trim() || `decoded_file.${detected.extension}`;
    const out: OutputFile = {
      name: finalName,
      mimeType: detected.mimeType,
      bytes: decodedBytes,
    };
    await getPlatform().saveFile(out);
  };

  const displayEncoded =
    encodedFull.length > PREVIEW_CHAR_CAP
      ? encodedFull.slice(0, PREVIEW_CHAR_CAP)
      : encodedFull;

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[12px] bg-[var(--color-surface-muted)] max-w-md">
        {(
          [
            { id: 'encode', label: t.tabEncode },
            { id: 'decode', label: t.tabDecode },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setError(null);
            }}
            className={`rounded-[9px] py-2 text-xs font-semibold transition cursor-pointer ${
              mode === tab.id
                ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Size warnings from fileLimits (20 MB warn / 50 MB strong) */}
      {limitCheck && (limitCheck.level === 'warn' || limitCheck.level === 'strong') && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-[10px] border p-3 text-xs ${
            limitCheck.level === 'strong'
              ? 'border-red-300 dark:border-red-800 bg-red-500/10 text-red-700 dark:text-red-300'
              : 'border-amber-300 dark:border-amber-700 bg-amber-500/10 text-amber-800 dark:text-amber-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-medium">{localizedLimit?.message}</p>
            <p className="text-[11px] opacity-90">{localizedLimit?.suggestion}</p>
          </div>
        </div>
      )}

      {mode === 'encode' ? (
        <div className="space-y-4">
          {!stagedFile ? (
            <button
              type="button"
              onClick={onPickFile}
              className="w-full rounded-[12px] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] py-12 px-6 text-center hover:border-[var(--color-primary)] transition cursor-pointer"
            >
              <FileUp className="w-6 h-6 mx-auto text-[var(--color-primary)] mb-2" />
              <p className="text-sm font-medium text-[var(--color-text)]">{t.chooseAnyFile}</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t.emptyHint}</p>
            </button>
          ) : (
            <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--color-text)] truncate">
                  {stagedFile.name}
                </p>
                <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                  {t.originalSize}: {formatBytes(stagedFile.bytes.byteLength)} · {t.detectedMime}:{' '}
                  {stagedFile.mimeType || 'application/octet-stream'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onPickFile}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  {getUiText(language, 'Change file')}
                </button>
                {onClearFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setEncodedFull('');
                      onClearFile();
                    }}
                    className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:text-red-500 cursor-pointer"
                    aria-label={getUiText(language, 'Remove file')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Encode options */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
            <label className="text-xs space-y-1">
              <span className="font-medium block">{t.outputFormat}</span>
              <select
                value={outputMode}
                onChange={(e) => setOutputMode(e.target.value as 'plain' | 'dataUri')}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs"
              >
                <option value="plain">{t.plainB64}</option>
                <option value="dataUri">{t.dataUri}</option>
              </select>
            </label>

            <label className="text-xs space-y-1">
              <span className="font-medium block">{t.lineWrapping}</span>
              <select
                value={wrapLines ? 'wrap' : 'single'}
                disabled={outputMode === 'dataUri'}
                onChange={(e) => setWrapLines(e.target.value === 'wrap')}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs disabled:opacity-50"
              >
                <option value="single">{t.singleLine}</option>
                <option value="wrap">{t.wrap76}</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs sm:pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={urlSafe}
                onChange={(e) => setUrlSafe(e.target.checked)}
                className="accent-[var(--color-primary)]"
              />
              <span>{t.urlSafe}</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!stagedFile || running}
              onClick={handleEncode}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-4 py-2.5 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 disabled:opacity-45 cursor-pointer"
            >
              {running && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{running ? `${statusMsg} (${percent}%)` : t.encodeBtn}</span>
            </button>
            {running && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-border)] px-3 py-2.5 text-xs font-medium cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{tc.cancel}</span>
              </button>
            )}
          </div>

          {encodedFull && (
            <div className="space-y-3 rounded-[12px] border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/6 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                  <span>
                    {t.encodedSize}: <strong>{formatBytes(encodedFull.length)}</strong>
                  </span>
                  <span className="text-[var(--color-text-muted)]">
                    ({encodedFull.length.toLocaleString()} {getUiText(language, 'chars)')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.copied : t.copyBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.downloadTxt}</span>
                  </button>
                </div>
              </div>
              {encodedFull.length > PREVIEW_CHAR_CAP && (
                <p className="text-[11px] text-[var(--color-text-muted)]">{t.truncatedNotice}</p>
              )}
              <textarea
                readOnly
                value={displayEncoded}
                rows={7}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 font-mono text-[11px] text-[var(--color-text)]"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              ref={txtInputRef}
              type="file"
              accept=".txt,.b64,text/plain,*/*"
              onChange={handleLoadTxt}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => txtInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium cursor-pointer hover:border-[var(--color-primary)]"
            >
              <FileUp className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{t.loadTxt}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInputText('');
                setDecodedBytes(null);
                setDetected(null);
                setError(null);
              }}
              className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
            >
              {t.clearBtn}
            </button>
          </div>

          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t.pastePlaceholder}
            rows={7}
            className="w-full rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 font-mono text-xs text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)]"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!inputText.trim() || running}
              onClick={() => handleDecode()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-4 py-2.5 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 disabled:opacity-45 cursor-pointer"
            >
              {running && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{running ? `${statusMsg} (${percent}%)` : t.decodeBtn}</span>
            </button>
            {running && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-border)] px-3 py-2.5 text-xs font-medium cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{tc.cancel}</span>
              </button>
            )}
          </div>

          {decodedBytes && detected && (
            <div className="rounded-[12px] border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/6 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="block text-[11px] text-[var(--color-text-muted)]">
                    {t.detectedMime}
                  </span>
                  <strong className="font-mono text-[11px] break-all">{detected.mimeType}</strong>
                </div>
                <div>
                  <span className="block text-[11px] text-[var(--color-text-muted)]">{getUiText(language, 'Type')}</span>
                  <strong>{detected.label}</strong>
                </div>
                <div>
                  <span className="block text-[11px] text-[var(--color-text-muted)]">{getUiText(language, 'Size')}</span>
                  <strong className="tabular-nums">{formatBytes(decodedBytes.byteLength)}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <label className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px] text-xs space-y-1">
                  <span className="font-medium block">{t.suggestedName}</span>
                  <input
                    type="text"
                    value={outputName}
                    onChange={(e) => setOutputName(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-mono"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleDownloadDecoded}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.downloadFile}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-[10px] border border-red-300 dark:border-red-800 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {previewUrl && (
        <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 space-y-2">
          <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
            {t.previewLabel}
          </span>
          {previewMime === 'application/pdf' ? (
            <PdfPreviewPane
              bytes={mode === 'encode' && stagedFile ? stagedFile.bytes : decodedBytes || new Uint8Array()}
              fileName={mode === 'encode' && stagedFile ? stagedFile.name : outputName}
              objectUrl={previewUrl}
              heightClass="h-80"
            />
          ) : (
            <div className="checkerboard-bg rounded-lg p-2 flex justify-center">
              <img
                src={previewUrl}
                alt={getUiText(language, 'Preview')}
                className="max-h-64 object-contain rounded"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
