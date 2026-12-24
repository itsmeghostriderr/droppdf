import { saveAs } from 'file-saver';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LanguageSelectorModal } from '../components/LanguageSelectorModal';
import { PdfPreviewPane, isPdfOutput } from '../components/PdfPreviewPane';
import { checkFileLimits, formatFriendlyWorkerError } from '../config/fileLimits';
import { getEncodeRouteBySlug, PAGE_ROUTES, resolveLegacyEncodeHashRedirect } from '../config/routes';
import { encodeUrl } from '../config/site';
import { getLanguageMeta, getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { getEncodeTranslations, getEncodeText } from './encodeLocalization';
import { formatBytes } from '../utils/fileUtils';
import { applyPageMeta } from '../utils/seo';
import {
  DEFAULT_ENCODE_TOOL_ID,
  ENCODE_GROUPS,
  ENCODE_SUBTOOLS,
  getEncodeSubTool,
  type EncodeGroupId,
} from './encodeCatalog';
import { resolveActiveEncodeSidebarId } from './encodeSidebarState';
import {
  analyzeCompressedBytes,
  buildApiSnippets,
  buildCssUsageSnippets,
  buildHtmlDataUri,
  buildImageSnippets,
  buildMediaSnippets,
  cssRuleToImageDataUri,
  decodeBase64ToBytes,
  decodeBase64ToUrlText,
  decodeBasicAuth,
  encodeBytesWithOptions,
  encodeTextToBytes,
  encodeUrlTextToBase64,
  estimateGzipSavings,
  isValidPdfBytes,
  type Base64StandardDetection,
  type Base64ValidationResult,
  type CharacterEncodingDetectionResult,
  type DetectedFileType,
  type GzipAnalysisResult,
  type NewlineMode,
  type RepairBase64Result,
  type TextCharEncoding,
  type WrapWidth,
} from './encodeCore';
import { EncodeHttpRequest } from './EncodeHttpRequest';
import { EncodeDevView, EncodeLearnView } from './EncodeLearnAndDev';
import type { EncodeWorkerRequest, EncodeWorkerResponse } from './encodeWorker';

interface HistoryEntry {
  id: string;
  toolId: string;
  timestamp: string;
  summary: string;
  preview: string;
}

const SEND_TO_TARGETS = [
  { id: 'decode-text', label: 'Base64 to Text' },
  { id: 'decode-ascii', label: 'Base64 to ASCII' },
  { id: 'decode-hex', label: 'Base64 to Hex' },
  { id: 'decode-file', label: 'Base64 to File' },
  { id: 'decode-image', label: 'Base64 to Image' },
  { id: 'decode-pdf', label: 'Base64 to PDF' },
  { id: 'decode-audio', label: 'Base64 to Audio' },
  { id: 'decode-video', label: 'Base64 to Video' },
  { id: 'basic-auth-decode', label: 'Basic Auth Decode' },
  { id: 'encode-text', label: 'Text to Base64' },
  { id: 'validate', label: 'Validate Base64' },
  { id: 'repair', label: 'Repair Base64' },
  { id: 'normalize', label: 'Normalize Base64' },
  { id: 'detect-standard', label: 'Standard Detector' },
  { id: 'detect-encoding', label: 'Encoding Detector' },
  { id: 'data-url-to-image', label: 'Data URL to Image' },
  { id: 'css-data-uri', label: 'CSS Data URI' },
  { id: 'check-gzip', label: 'Check gzip' },
  { id: 'api-snippet', label: 'API Snippets' },
  { id: 'http-request', label: 'HTTP Request' },
];

function parseEncodeToolId(initialSlug?: string): string {
  if (initialSlug && ENCODE_SUBTOOLS.some((s) => s.id === initialSlug)) return initialSlug;
  if (typeof window === 'undefined') return DEFAULT_ENCODE_TOOL_ID;
  const pathMatch = window.location.pathname.match(/^\/encode\/([^/]+)\/?$/);
  if (pathMatch && ENCODE_SUBTOOLS.some((s) => s.id === pathMatch[1])) return pathMatch[1];
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
  if (ENCODE_SUBTOOLS.some((s) => s.id === rawHash)) return rawHash;
  return DEFAULT_ENCODE_TOOL_ID;
}

async function convertImageBytes(
  sourceBytes: Uint8Array,
  sourceMime: string,
  opts: {
    targetMime: 'image/png' | 'image/jpeg' | 'image/webp';
    quality: number;
    maxWidth?: number;
  },
): Promise<{ bytes: Uint8Array; width: number; height: number; mimeType: string }> {
  const blob = new Blob([new Uint8Array(sourceBytes)], { type: sourceMime || 'image/png' });
  const bitmap = await createImageBitmap(blob);
  const scale =
    opts.maxWidth && opts.maxWidth > 0 && bitmap.width > opts.maxWidth
      ? opts.maxWidth / bitmap.width
      : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas for image conversion.');
  if (opts.targetMime === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const outBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image conversion failed.'))),
      opts.targetMime,
      opts.targetMime === 'image/png' ? undefined : Math.max(0.1, Math.min(1, opts.quality / 100)),
    );
  });
  const outBuf = await outBlob.arrayBuffer();
  return { bytes: new Uint8Array(outBuf), width, height, mimeType: opts.targetMime };
}

export function EncodePage({
  onBackToApp,
  initialSlug,
}: {
  onBackToApp: () => void;
  initialSlug?: string;
}) {
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const fullT = getTranslations(language);
  const langMeta = getLanguageMeta(language);
  const t = fullT.encode;
  const localized = useMemo(() => getEncodeTranslations(language), [language]);
  const tx = (source: string) => getEncodeText(language, source);

  const [activeId, setActiveId] = useState<string>(() => parseEncodeToolId(initialSlug));
  const [search, setSearch] = useState('');
  const [mobileGroup, setMobileGroup] = useState<EncodeGroupId>(() => getEncodeSubTool(parseEncodeToolId(initialSlug)).group);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);

  // Common input / output state (memory only — nothing saved to disk/localStorage)
  const [textInput, setTextInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<{ name: string; mimeType: string; bytes: Uint8Array } | null>(null);
  const [textOutput, setTextOutput] = useState('');
  const [binaryOutput, setBinaryOutput] = useState<{
    bytes: Uint8Array;
    mimeType: string;
    filename: string;
    detected?: DetectedFileType;
    objectUrl?: string;
    width?: number;
    height?: number;
  } | null>(null);
  const [metaNote, setMetaNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [sendTarget, setSendTarget] = useState('validate');

  // Specialized structured results
  const [validationResult, setValidationResult] = useState<Base64ValidationResult | null>(null);
  const [repairResult, setRepairResult] = useState<RepairBase64Result | null>(null);
  const [stdResult, setStdResult] = useState<Base64StandardDetection | null>(null);
  const [encDetectResult, setEncDetectResult] = useState<CharacterEncodingDetectionResult | null>(null);
  const [basicAuthResult, setBasicAuthResult] = useState<{ username: string; password: string; hasColon: boolean } | null>(null);
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [gzipResult, setGzipResult] = useState<GzipAnalysisResult | null>(null);
  const [gzipSavings, setGzipSavings] = useState<{ originalBytes: number; gzippedBytes: number; savingsPercent: number; gzipped: Uint8Array } | null>(null);
  const [imageSnippets, setImageSnippets] = useState<ReturnType<typeof buildImageSnippets> | null>(null);
  const [mediaSnippets, setMediaSnippets] = useState<ReturnType<typeof buildMediaSnippets> | null>(null);
  const [htmlSnippets, setHtmlSnippets] = useState<ReturnType<typeof buildHtmlDataUri> | null>(null);
  const [cssSnippets, setCssSnippets] = useState<ReturnType<typeof buildCssUsageSnippets> | null>(null);
  const [apiSnippets, setApiSnippets] = useState<ReturnType<typeof buildApiSnippets> | null>(null);

  // Tool options
  const [charset, setCharset] = useState<TextCharEncoding>('utf-8');
  const [wrapWidth, setWrapWidth] = useState<WrapWidth>('none');
  const [urlSafe, setUrlSafe] = useState(false);
  const [keepPadding, setKeepPadding] = useState(true);
  const [newlineMode, setNewlineMode] = useState<NewlineMode>('preserve');
  const [dataUriHeaderMode, setDataUriHeaderMode] = useState<'keep' | 'strip' | 'add'>('keep');
  const [customMime, setCustomMime] = useState('application/octet-stream');
  const [hexUpper, setHexUpper] = useState(false);
  const [hexSep, setHexSep] = useState<'space' | 'colon' | 'none'>('space');
  const [hexOffset, setHexOffset] = useState(true);
  const [hexAscii, setHexAscii] = useState(true);
  const [imgConvertBefore, setImgConvertBefore] = useState(false);
  const [imgTargetMime, setImgTargetMime] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/webp');
  const [imgQuality, setImgQuality] = useState(85);
  const [imgMaxWidth, setImgMaxWidth] = useState('');
  const [urlMode, setUrlMode] = useState<'encode' | 'decode'>('encode');
  const [uuMode, setUuMode] = useState<'decode' | 'encode'>('decode');
  const [cssMode, setCssMode] = useState<'to-css' | 'from-css'>('to-css');
  const [snippetMethod, setSnippetMethod] = useState('POST');
  const [snippetUrl, setSnippetUrl] = useState('https://api.example.com/upload');
  const [httpInitialBody, setHttpInitialBody] = useState<string | undefined>(undefined);

  // Worker / progress / cancel
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const workerRef = useRef<Worker | null>(null);
  const activeJobRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeTool = useMemo(() => getEncodeSubTool(activeId), [activeId]);

  const navigateTool = useCallback((id: string) => {
    setActiveId(id);
    setMobileGroup(getEncodeSubTool(id).group);
    if (typeof window !== 'undefined') {
      const targetPath = `/encode/${id}`;
      if (window.location.pathname !== targetPath || window.location.hash) {
        window.history.pushState({}, '', targetPath);
      }
    }
    setError(null);
    setMetaNote(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const redirected = resolveLegacyEncodeHashRedirect(window.location.pathname, window.location.hash);
    if (redirected) {
      window.history.replaceState({}, '', redirected);
      const next = parseEncodeToolId();
      setActiveId(next);
      setMobileGroup(getEncodeSubTool(next).group);
    }
  }, []);

  useEffect(() => {
    const routeMeta = getEncodeRouteBySlug(activeId);
    if (routeMeta) {
      const copy = localized.tools[activeId];
      applyPageMeta({
        title: `${copy.title} | DropPDF`,
        description: copy.summary,
        path: routeMeta.path,
        canonicalUrl: encodeUrl(routeMeta.slug),
      });
    } else {
      applyPageMeta({
        title: `${t.navLabel} | DropPDF`,
        description: t.bannerText,
        path: PAGE_ROUTES.encode.path,
        canonicalUrl: encodeUrl(),
      });
    }
  }, [activeId, localized.tools, t.bannerText, t.navLabel]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseEncodeToolId();
      setActiveId(next);
      setMobileGroup(getEncodeSubTool(next).group);
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Revoke object URLs when binaryOutput changes or unmounts
  useEffect(() => {
    return () => {
      if (binaryOutput?.objectUrl) URL.revokeObjectURL(binaryOutput.objectUrl);
    };
  }, [binaryOutput]);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const clearOutputs = () => {
    setTextOutput('');
    setBinaryOutput(null);
    setMetaNote(null);
    setError(null);
    setValidationResult(null);
    setRepairResult(null);
    setStdResult(null);
    setEncDetectResult(null);
    setBasicAuthResult(null);
    setGzipResult(null);
    setGzipSavings(null);
    setImageSnippets(null);
    setMediaSnippets(null);
    setHtmlSnippets(null);
    setCssSnippets(null);
    setApiSnippets(null);
  };

  const pushHistory = (toolId: string, summary: string, preview: string) => {
    setHistory((prev) =>
      [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          toolId,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          summary,
          preview: preview.slice(0, 120),
        },
        ...prev,
      ].slice(0, 10),
    );
  };

  const limitCheck = useMemo(() => {
    const bytes = selectedFile ? selectedFile.bytes.byteLength : textInput.length;
    if (!bytes) return null;
    return checkFileLimits('base64', [{ name: selectedFile?.name || 'input.txt', sizeBytes: bytes }]);
  }, [selectedFile, textInput.length]);

  const ensureWorker = () => {
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL('./encodeWorker.ts', import.meta.url), {
        type: 'module',
      });
    }
    return workerRef.current;
  };

  const cancelJob = () => {
    if (workerRef.current && activeJobRef.current) {
      workerRef.current.postMessage({ type: 'abort', jobId: activeJobRef.current } satisfies EncodeWorkerRequest);
    }
    activeJobRef.current = null;
    setBusy(false);
    setProgress(0);
    setProgressMsg(tx('Cancelled.'));
  };

  const runWorker = (
    req: EncodeWorkerRequest extends infer T
      ? T extends { type: 'abort' }
        ? never
        : T extends { jobId: string }
          ? Omit<T, 'jobId'>
          : never
      : never,
  ) => {
    return new Promise<EncodeWorkerResponse>((resolve, reject) => {
      const worker = ensureWorker();
      const jobId = `enc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      activeJobRef.current = jobId;
      setBusy(true);
      setProgress(5);
      setProgressMsg(tx('Working locally...'));

      const onMsg = (ev: MessageEvent<EncodeWorkerResponse>) => {
        if (ev.data.jobId !== jobId) return;
        if (ev.data.type === 'progress') {
          setProgress(ev.data.percent);
          setProgressMsg(tx(ev.data.message || 'Working locally...'));
          return;
        }
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
        activeJobRef.current = null;
        setBusy(false);
        setProgress(100);
        if (ev.data.type === 'error') {
          reject(new Error(ev.data.message));
        } else {
          resolve(ev.data);
        }
      };

      const onErr = (ev: ErrorEvent) => {
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
        activeJobRef.current = null;
        setBusy(false);
        reject(new Error(formatFriendlyWorkerError(ev.message || 'Worker error')));
      };

      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', onErr);
      const payload = { ...req, jobId } as EncodeWorkerRequest;
      worker.postMessage(payload);
    });
  };

  const handleCopy = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    const buf = await file.arrayBuffer();
    setSelectedFile({
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      bytes: new Uint8Array(buf),
    });
    setError(null);
  };

  const handleRun = async () => {
    clearOutputs();
    try {
      switch (activeId) {
        case 'decode-text': {
          const res = await runWorker({ type: 'decode-text', text: textInput, encoding: charset });
          if (res.type === 'text-result') {
            setTextOutput(res.text);
            setMetaNote(`Decoded ${res.meta?.byteLength ?? 0} bytes as ${charset.toUpperCase()}.`);
            pushHistory(activeId, `Decoded to ${charset.toUpperCase()}`, res.text);
          }
          break;
        }
        case 'decode-ascii': {
          const res = await runWorker({ type: 'decode-ascii', text: textInput });
          if (res.type === 'text-result') {
            setTextOutput(res.text);
            setMetaNote(
              `${res.meta?.byteLength ?? 0} bytes · ${res.meta?.nonPrintableCount ?? 0} control chars · ${res.meta?.highByteCount ?? 0} high bytes`,
            );
            pushHistory(activeId, 'Decoded ASCII view', res.text);
          }
          break;
        }
        case 'decode-hex': {
          const res = await runWorker({
            type: 'decode-hex',
            text: textInput,
            uppercase: hexUpper,
            separator: hexSep,
            showOffset: hexOffset,
            showAscii: hexAscii,
          });
          if (res.type === 'text-result') {
            setTextOutput(res.text);
            setMetaNote(`Hex dump of ${res.meta?.byteLength ?? 0} bytes.`);
            pushHistory(activeId, 'Decoded to hex dump', res.text);
          }
          break;
        }
        case 'decode-file':
        case 'decode-image':
        case 'data-url-to-image':
        case 'decode-pdf':
        case 'decode-audio':
        case 'decode-video': {
          const res = await runWorker({ type: 'decode-bytes', text: textInput });
          if (res.type === 'bytes-result') {
            const detected = res.meta?.detected as DetectedFileType;
            const declaredMime = (res.meta?.declaredMime as string | null) || null;
            if (activeId === 'decode-pdf' && !isValidPdfBytes(res.bytes)) {
              setError(tx('Decoded bytes do not start with a valid %PDF- header.'));
              return;
            }
            const mime =
              activeId === 'decode-pdf'
                ? 'application/pdf'
                : declaredMime || detected.mimeType;
            const ext =
              activeId === 'decode-pdf' ? 'pdf' : detected.extension || 'bin';
            const url = URL.createObjectURL(new Blob([new Uint8Array(res.bytes)], { type: mime }));
            let width: number | undefined;
            let height: number | undefined;
            if (mime.startsWith('image/')) {
              try {
                const bmp = await createImageBitmap(new Blob([new Uint8Array(res.bytes)], { type: mime }));
                width = bmp.width;
                height = bmp.height;
                bmp.close();
              } catch {
                // ignore preview probe failure
              }
            }
            setBinaryOutput({
              bytes: res.bytes,
              mimeType: mime,
              filename: `decoded.${ext}`,
              detected,
              objectUrl: url,
              width,
              height,
            });
            setMetaNote(
              `${detected.label} (${mime}) · ${formatBytes(res.bytes.byteLength)}${
                width && height ? ` · ${width}×${height}px` : ''
              }`,
            );
            pushHistory(activeId, `Decoded ${detected.label} (${formatBytes(res.bytes.byteLength)})`, mime);
          }
          break;
        }
        case 'basic-auth-decode': {
          const parsed = decodeBasicAuth(textInput);
          setBasicAuthResult(parsed);
          setShowAuthPassword(false);
          pushHistory(activeId, `Decoded Basic Auth user "${parsed.username}"`, parsed.username);
          break;
        }
        case 'encode-text': {
          const res = await runWorker({
            type: 'encode-text',
            text: textInput,
            encoding: charset,
            wrap: wrapWidth,
            urlSafe,
            padding: keepPadding,
            newlineMode,
          });
          if (res.type === 'text-result') {
            setTextOutput(res.text);
            setMetaNote(`Encoded using ${charset.toUpperCase()} · ${res.text.length} characters.`);
            pushHistory(activeId, `Encoded text (${charset.toUpperCase()})`, res.text);
          }
          break;
        }
        case 'encode-file':
        case 'encode-pdf': {
          if (!selectedFile) {
            setError(tx('Choose a file first.'));
            return;
          }
          const mime =
            activeId === 'encode-pdf' ? 'application/pdf' : selectedFile.mimeType || 'application/octet-stream';
          const res = await runWorker({
            type: 'encode-bytes',
            bytes: selectedFile.bytes,
            urlSafe,
            wrap: wrapWidth,
            padding: keepPadding,
            dataUriMime: dataUriHeaderMode === 'add' ? mime : undefined,
          });
          if (res.type === 'text-result') {
            setTextOutput(res.text);
            setMetaNote(
              `${formatBytes(selectedFile.bytes.byteLength)} → ${res.text.length.toLocaleString()} Base64 chars`,
            );
            pushHistory(activeId, `Encoded ${selectedFile.name}`, res.text);
          }
          break;
        }
        case 'encode-image': {
          if (!selectedFile) {
            setError(tx('Choose an image first.'));
            return;
          }
          let bytes = selectedFile.bytes;
          let mime = selectedFile.mimeType || 'image/png';
          if (imgConvertBefore) {
            const conv = await convertImageBytes(bytes, mime, {
              targetMime: imgTargetMime,
              quality: imgQuality,
              maxWidth: imgMaxWidth ? Number(imgMaxWidth) : undefined,
            });
            bytes = conv.bytes;
            mime = conv.mimeType;
            setMetaNote(`Optimized to ${conv.width}×${conv.height}px (${mime}, ${formatBytes(bytes.byteLength)}).`);
          }
          const b64 = encodeBytesWithOptions(bytes, { urlSafe: false, padding: true });
          const snips = buildImageSnippets(b64, mime, selectedFile.name);
          setImageSnippets(snips);
          setTextOutput(snips.dataUri);
          pushHistory(activeId, `Encoded image ${selectedFile.name}`, snips.dataUri);
          break;
        }
        case 'encode-audio':
        case 'encode-video': {
          if (!selectedFile) {
            setError(`Choose ${activeId === 'encode-audio' ? 'an audio' : 'a video'} file first.`);
            return;
          }
          const kind = activeId === 'encode-audio' ? 'audio' : 'video';
          const fallbackMime = kind === 'audio' ? 'audio/mpeg' : 'video/mp4';
          const b64 = encodeBytesWithOptions(selectedFile.bytes, { urlSafe: false, padding: true });
          const snips = buildMediaSnippets(b64, selectedFile.mimeType || fallbackMime, kind);
          setMediaSnippets(snips);
          setTextOutput(snips.dataUri);
          pushHistory(activeId, `Encoded ${kind} ${selectedFile.name}`, snips.dataUri);
          break;
        }
        case 'encode-hex': {
          const res = await runWorker({
            type: 'encode-hex',
            hex: textInput,
            urlSafe,
            padding: keepPadding,
            wrap: wrapWidth,
          });
          if (res.type === 'text-result') {
            setTextOutput(res.text);
            setMetaNote(`Converted ${res.meta?.byteLength ?? 0} hex bytes to Base64.`);
            pushHistory(activeId, 'Converted Hex → Base64', res.text);
          }
          break;
        }
        case 'encode-url': {
          if (urlMode === 'encode') {
            const out = encodeUrlTextToBase64(textInput, urlSafe);
            setTextOutput(out);
            setMetaNote(tx('Encoded URL as text only (no network fetch performed).'));
            pushHistory(activeId, 'Encoded URL string', out);
          } else {
            const out = decodeBase64ToUrlText(textInput);
            setTextOutput(out);
            setMetaNote(tx('Decoded Base64 back to URL text.'));
            pushHistory(activeId, 'Decoded URL string', out);
          }
          break;
        }
        case 'encode-html': {
          const snips = buildHtmlDataUri(textInput, { urlSafe });
          setHtmlSnippets(snips);
          setTextOutput(snips.dataUri);
          pushHistory(activeId, 'Encoded HTML snippet', snips.dataUri);
          break;
        }
        case 'encode-css': {
          const snips = buildCssUsageSnippets(textInput, { urlSafe });
          setCssSnippets(snips);
          setTextOutput(snips.dataUri);
          pushHistory(activeId, 'Encoded CSS snippet', snips.dataUri);
          break;
        }
        case 'validate': {
          const res = await runWorker({ type: 'validate', text: textInput });
          if (res.type === 'json-result') {
            const data = res.data as Base64ValidationResult;
            setValidationResult(data);
            pushHistory(activeId, data.valid ? 'Valid Base64' : `Invalid (${data.issues.length} issues)`, textInput);
          }
          break;
        }
        case 'repair': {
          const res = await runWorker({ type: 'repair', text: textInput, preserveDataUri: true });
          if (res.type === 'json-result') {
            const data = res.data as RepairBase64Result;
            setRepairResult(data);
            setTextOutput(data.repaired);
            pushHistory(activeId, `Repaired (${data.changes.length} note${data.changes.length === 1 ? '' : 's'})`, data.repaired);
          }
          break;
        }
        case 'normalize': {
          const res = await runWorker({
            type: 'normalize',
            text: textInput,
            options: {
              urlSafe,
              padding: keepPadding,
              wrap: wrapWidth,
              dataUriHeader: dataUriHeaderMode,
              mimeType: customMime,
            },
          });
          if (res.type === 'text-result') {
            setTextOutput(res.text);
            pushHistory(activeId, 'Normalized Base64', res.text);
          }
          break;
        }
        case 'detect-standard': {
          const res = await runWorker({ type: 'detect-standard', text: textInput });
          if (res.type === 'json-result') {
            const data = res.data as Base64StandardDetection;
            setStdResult(data);
            pushHistory(activeId, data.label, textInput);
          }
          break;
        }
        case 'detect-encoding': {
          const res = await runWorker({ type: 'detect-encoding', text: textInput });
          if (res.type === 'json-result') {
            const data = res.data as CharacterEncodingDetectionResult;
            setEncDetectResult(data);
            pushHistory(activeId, `Best guess: ${data.bestGuess.toUpperCase()}`, data.note);
          }
          break;
        }
        case 'css-data-uri': {
          if (cssMode === 'from-css') {
            const uri = cssRuleToImageDataUri(textInput);
            setTextOutput(uri);
            pushHistory(activeId, 'Extracted data URI from CSS', uri);
          } else {
            const snips = buildImageSnippets(textInput, customMime || 'image/png');
            setTextOutput(snips.cssBackground);
            pushHistory(activeId, 'Built CSS background-image rule', snips.cssBackground);
          }
          break;
        }
        case 'check-gzip': {
          const bytes = selectedFile ? selectedFile.bytes : decodeBase64ToBytes(textInput).bytes;
          const analysis = await analyzeCompressedBytes(bytes);
          setGzipResult(analysis);
          if (analysis.decompressedData) {
            setTextOutput(new TextDecoder('utf-8', { fatal: false }).decode(analysis.decompressedData));
          }
          pushHistory(activeId, `Gzip check: ${analysis.format}`, analysis.message);
          break;
        }
        case 'uuencode': {
          if (uuMode === 'decode') {
            const res = await runWorker({ type: 'uudecode', text: textInput });
            if (res.type === 'bytes-result') {
              const filename = (res.meta?.filename as string) || 'decoded.bin';
              const detected = res.meta?.detected as DetectedFileType;
              const url = URL.createObjectURL(new Blob([new Uint8Array(res.bytes)], { type: detected.mimeType }));
              setBinaryOutput({ bytes: res.bytes, mimeType: detected.mimeType, filename, detected, objectUrl: url });
              setMetaNote(`Decoded ${filename} (${formatBytes(res.bytes.byteLength)})`);
              pushHistory(activeId, `Uuencoded → ${filename}`, filename);
            }
          } else {
            const bytes = selectedFile ? selectedFile.bytes : encodeTextToBytes(textInput, 'utf-8');
            const name = selectedFile?.name || 'message.txt';
            const res = await runWorker({ type: 'uuencode', bytes, filename: name });
            if (res.type === 'text-result') {
              setTextOutput(res.text);
              pushHistory(activeId, `Uuencoded ${name}`, res.text);
            }
          }
          break;
        }
        case 'api-snippet': {
          const out = buildApiSnippets({
            method: snippetMethod,
            url: snippetUrl,
            headers: [{ key: 'Content-Type', value: 'application/json' }],
            body: JSON.stringify({ payload: textInput }),
          });
          setApiSnippets(out);
          setTextOutput(out.fetchSnippet);
          pushHistory(activeId, 'Generated fetch/cURL/axios snippets', snippetUrl);
          break;
        }
      }
    } catch (err) {
      setError(tx(err instanceof Error ? err.message : String(err)));
    }
  };

  const handleShrinkTest = async () => {
    setError(null);
    try {
      const bytes = selectedFile ? selectedFile.bytes : encodeTextToBytes(textInput, 'utf-8');
      const res = await estimateGzipSavings(bytes);
      setGzipSavings(res);
      pushHistory(activeId, `Gzip test: ${res.savingsPercent}% shrink`, `${res.originalBytes}B -> ${res.gzippedBytes}B`);
    } catch (err) {
      setError(tx(err instanceof Error ? err.message : String(err)));
    }
  };

  const handleConvertDecodedImage = async (target: 'image/png' | 'image/jpeg' | 'image/webp') => {
    if (!binaryOutput) return;
    try {
      const conv = await convertImageBytes(binaryOutput.bytes, binaryOutput.mimeType, {
        targetMime: target,
        quality: imgQuality,
      });
      const ext = target === 'image/png' ? 'png' : target === 'image/jpeg' ? 'jpg' : 'webp';
      saveAs(new Blob([new Uint8Array(conv.bytes)], { type: target }), `converted.${ext}`);
    } catch (err) {
      setError(tx(err instanceof Error ? err.message : String(err)));
    }
  };

  const handleSendTo = (targetId: string, payload?: string) => {
    const val =
      payload ??
      textOutput ??
      (binaryOutput ? encodeBytesWithOptions(binaryOutput.bytes, { urlSafe: false, padding: true }) : '');
    if (!val && !binaryOutput) return;
    const finalVal =
      val || (binaryOutput ? encodeBytesWithOptions(binaryOutput.bytes, { urlSafe: false, padding: true }) : '');
    if (targetId === 'http-request') {
      setHttpInitialBody(finalVal);
    } else {
      setTextInput(finalVal);
    }
    navigateTool(targetId);
  };

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ENCODE_SUBTOOLS;
    return ENCODE_SUBTOOLS.filter(
      (s) =>
        localized.tools[s.id].title.toLowerCase().includes(q) ||
        localized.tools[s.id].summary.toLowerCase().includes(q) ||
        localized.tools[s.id].useCase.toLowerCase().includes(q) ||
        localized.groups[s.group].toLowerCase().includes(q),
    );
  }, [search, localized]);

  const activeSidebarId = useMemo(
    () => resolveActiveEncodeSidebarId(activeId, filteredTools),
    [activeId, filteredTools],
  );

  const isFileTool =
    activeId === 'encode-file' ||
    activeId === 'encode-image' ||
    activeId === 'encode-pdf' ||
    activeId === 'encode-audio' ||
    activeId === 'encode-video';

  const supportsOptionalFile = activeId === 'check-gzip' || (activeId === 'uuencode' && uuMode === 'encode');

  const toggleQuickTheme = () => {
    const dark = document.documentElement.classList.contains('dark');
    setThemeMode(dark ? 'light' : 'dark');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
        <a href="#main-content" className="skip-to-content">
          {fullT.a11y.skipToContent}
        </a>
        <div className="mx-auto max-w-[1380px] px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackToApp}
              aria-label={t.backToApp}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.backToApp}</span>
            </button>
            <div className="min-w-0 truncate">
              <span className="text-sm sm:text-base font-bold tracking-tight text-[var(--color-text)]">
                DropPDF
              </span>
              <span className="mx-1.5 sm:mx-2 text-[var(--color-border)]">/</span>
              <span className="text-xs sm:text-sm font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                {t.navLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(encodeUrl(activeId)).catch(() => {});
                setCopied('tool-link');
                setTimeout(() => setCopied((c) => (c === 'tool-link' ? null : c)), 1800);
              }}
              aria-label={copied === 'tool-link' ? tx('Copied') : t.copyLink}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 sm:px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
            >
              {copied === 'tool-link' ? <Check className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
              <span className="hidden sm:inline">{copied === 'tool-link' ? tx('Copied') : t.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              aria-label={t.historyLabel}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 sm:px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.historyLabel}</span>
              <span className="tabular-nums text-[var(--color-text-muted)]">({history.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLangModalOpen(true)}
              aria-label={fullT.common.selectLanguage}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 sm:px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{langMeta.nativeName}</span>
              <span className="sm:hidden">{langMeta.shortLabel}</span>
            </button>
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={fullT.common.toggleTheme}
              className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 sm:p-2 text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>
          </div>
        </div>
      </header>

      <LanguageSelectorModal
        open={langModalOpen}
        value={language}
        uiLanguage={language}
        onSelect={(nextLang) => setLanguage(nextLang)}
        onClose={() => setLangModalOpen(false)}
      />

      {/* Non-dismissible top banner */}
      <div className="border-b border-[var(--color-primary)]/30 bg-[var(--color-primary)]/10">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text)]">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]" />
          <span>{t.bannerText}</span>
          {!isOnline && (
            <span className="ms-auto inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              <WifiOff className="w-3 h-3" />
              {tx('Offline')}
            </span>
          )}
        </div>
      </div>

      {/* Mobile group tabs */}
      <div className="lg:hidden border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-2 w-3.5 h-3.5 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={tx('Filter Encode tools')}
            className="w-full min-h-[44px] rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] ps-8 pe-3 py-1.5 text-xs"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {ENCODE_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setMobileGroup(g.id)}
              className={`shrink-0 min-h-[44px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                mobileGroup === g.id
                  ? 'bg-[var(--color-primary-dark)] text-white'
                  : 'bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]'
              }`}
            >
              {localized.groups[g.id]}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {filteredTools
            .filter((s) => search.trim() || s.group === mobileGroup)
            .map((s) => (
              <button
                key={s.id}
                type="button"
                aria-current={activeSidebarId === s.id ? 'page' : undefined}
                onClick={() => navigateTool(s.id)}
                className={`shrink-0 min-h-[44px] rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  activeSidebarId === s.id
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-text)] font-semibold'
                    : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                }`}
              >
                {localized.tools[s.id].shortTitle}
              </button>
            ))}
        </div>
      </div>

      {/* Main layout */}
      <div className="flex-1 mx-auto w-full max-w-[1380px] px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block sticky top-20 win-card p-3 space-y-4 max-h-[calc(100vh-100px)] overflow-y-auto">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-2.5 w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={tx('Filter Encode tools')}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] ps-8 pe-3 py-2 text-xs text-[var(--color-text)]"
            />
          </div>

          {ENCODE_GROUPS.map((group) => {
            const items = filteredTools.filter((s) => s.group === group.id);
            if (items.length === 0) return null;
            return (
              <div key={group.id} className="space-y-1">
                <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  {localized.groups[group.id]}
                </div>
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={activeSidebarId === item.id ? 'page' : undefined}
                    onClick={() => navigateTool(item.id)}
                    className={`w-full text-start rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      activeSidebarId === item.id
                        ? 'bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] font-semibold'
                        : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {localized.tools[item.id].title}
                  </button>
                ))}
              </div>
            );
          })}
        </aside>

        {/* Active Sub-tool Workspace */}
        <main id="main-content" tabIndex={-1} className="space-y-4 min-w-0">
          {historyOpen && (
            <div className="win-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--color-text)]">
                  {t.historyLabel} ({tx('memory only, last 10')})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--color-text-muted)] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    {tx('Clear')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    aria-label={tx('Close history')}
                    className="p-1 text-[var(--color-text-muted)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-[var(--color-text-muted)]">{tx('No operations yet in this tab.')}</p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-auto">
                  {history.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => navigateTool(h.toolId)}
                      className="w-full text-start flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 px-3 py-1.5 text-xs hover:border-[var(--color-primary)] cursor-pointer"
                    >
                      <span className="truncate">
                        <strong className="text-[var(--color-text)]">{localized.tools[h.toolId].title}:</strong>{' '}
                        <span className="text-[var(--color-text-muted)]">{tx(h.summary)}</span>
                      </span>
                      <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums shrink-0">
                        {h.timestamp}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="win-card p-5 sm:p-6 space-y-5">
            {activeTool.group !== 'learn' && activeTool.group !== 'developers' && (
              <div className="border-b border-[var(--color-border)]/70 pb-3 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-[var(--color-text)]">{localized.tools[activeId].title}</h1>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                    {localized.groups[activeTool.group]}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">{localized.tools[activeId].summary}</p>
                <p className="text-xs text-[var(--color-text-muted)]">{localized.tools[activeId].useCase}</p>
              </div>
            )}

            {activeTool.group === 'learn' ? (
              <EncodeLearnView toolId={activeId} language={language} />
            ) : activeTool.group === 'developers' ? (
              <EncodeDevView toolId={activeId} language={language} />
            ) : activeId === 'http-request' ? (
              <EncodeHttpRequest initialBody={httpInitialBody} onSendOutput={(val, target) => handleSendTo(target, val)} />
            ) : (
              <>
                {/* Large-file warning from fileLimits.ts (warn 20 MB, strong 50 MB) */}
                {limitCheck && limitCheck.level !== 'ok' && (
                  <div
                    className={`flex items-start gap-2.5 rounded-[10px] border p-3 text-xs ${
                      limitCheck.level === 'strong'
                        ? 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">
                        {tx(limitCheck.level === 'strong' ? 'Large input warning (50 MB+)' : 'Size warning (20 MB+)')}
                      </div>
                      <p className="mt-0.5">{limitCheck.message} {tx('Very large inputs can slow or freeze a browser tab.')}</p>
                    </div>
                  </div>
                )}

                {/* Mode toggles for dual tools */}
                {activeId === 'encode-url' && (
                  <div className="flex items-center gap-2 text-xs">
                    {(['encode', 'decode'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setUrlMode(m)}
                        className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                          urlMode === m
                            ? 'bg-[var(--color-primary)] text-white'
                            : 'border border-[var(--color-border)] bg-[var(--color-surface)]'
                        }`}
                      >
                        {m === 'encode' ? 'URL → Base64' : 'Base64 → URL'}
                      </button>
                    ))}
                  </div>
                )}

                {activeId === 'uuencode' && (
                  <div className="flex items-center gap-2 text-xs">
                    {(['decode', 'encode'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setUuMode(m)}
                        className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                          uuMode === m
                            ? 'bg-[var(--color-primary)] text-white'
                            : 'border border-[var(--color-border)] bg-[var(--color-surface)]'
                        }`}
                      >
                        {m === 'decode' ? tx('Decode Uuencode') : tx('Encode to Uuencode')}
                      </button>
                    ))}
                  </div>
                )}

                {activeId === 'css-data-uri' && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setCssMode('to-css')}
                      className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                        cssMode === 'to-css'
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'border border-[var(--color-border)] bg-[var(--color-surface)]'
                      }`}
                    > {getUiText(language, "Image Data URI → CSS Rule")} </button>
                    <button
                      type="button"
                      onClick={() => setCssMode('from-css')}
                      className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                        cssMode === 'from-css'
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'border border-[var(--color-border)] bg-[var(--color-surface)]'
                      }`}
                    > {getUiText(language, "CSS Rule → Image Data URI")} </button>
                  </div>
                )}

                {/* Input Area */}
                {(isFileTool || supportsOptionalFile) && (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={
                        activeId === 'encode-image'
                          ? 'image/*'
                          : activeId === 'encode-pdf'
                            ? 'application/pdf,.pdf'
                            : activeId === 'encode-audio'
                              ? 'audio/*'
                              : activeId === 'encode-video'
                                ? 'video/*'
                                : '*/*'
                      }
                      onChange={(e) => handleFilePick(e.target.files?.[0])}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                      <span>{tx(selectedFile ? 'Replace file' : 'Choose file')}</span>
                    </button>
                    {selectedFile ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-[var(--color-text)]">{selectedFile.name}</span>
                        <span className="text-[var(--color-text-muted)]">
                          ({formatBytes(selectedFile.bytes.byteLength)})
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedFile(null)}
                          className="text-[var(--color-text-muted)] hover:text-red-500 cursor-pointer"
                          aria-label={tx('Clear file')}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--color-text-muted)]">
                        {tx(isFileTool ? 'Select a file from your device.' : 'Optional: pick a file instead of pasting text.')}
                      </span>
                    )}
                  </div>
                )}

                {!isFileTool && (
                  <textarea
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    rows={6}
                    placeholder={
                      activeId === 'basic-auth-decode'
                        ? 'Basic dXNlcjpwYTpzcyE='
                        : activeId === 'encode-hex'
                          ? '0x48 65 6c:6c 6f'
                          : activeId === 'encode-url' && urlMode === 'encode'
                            ? 'https://example.com/search?q=hello'
                            : activeId === 'encode-html'
                              ? '<h1>Hello from DropPDF</h1>'
                              : activeId === 'encode-css'
                                ? 'body { color: #0f9d8a; }'
                                : activeId === 'uuencode' && uuMode === 'decode'
                                  ? 'begin 644 hello.txt\n...\n`\nend'
                                  : tx('Paste input here...')
                    }
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs font-mono text-[var(--color-text)]"
                  />
                )}

                {/* Contextual options */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {(activeId === 'decode-text' || activeId === 'encode-text') && (
                    <label className="flex items-center gap-1.5">
                      <span className="text-[var(--color-text-muted)]">{tx('Encoding:')}</span>
                      <select
                        value={charset}
                        onChange={(e) => setCharset(e.target.value as TextCharEncoding)}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                      >
                        <option value="utf-8">UTF-8</option>
                        <option value="utf-16le">UTF-16 LE</option>
                        <option value="utf-16be">UTF-16 BE</option>
                        <option value="iso-8859-1">ISO-8859-1</option>
                        <option value="windows-1252">Windows-1252</option>
                        <option value="ascii">ASCII</option>
                      </select>
                    </label>
                  )}

                  {(activeId === 'encode-text' ||
                    activeId === 'encode-file' ||
                    activeId === 'encode-pdf' ||
                    activeId === 'encode-hex' ||
                    activeId === 'normalize') && (
                    <>
                      <label className="flex items-center gap-1.5">
                        <span className="text-[var(--color-text-muted)]">{tx('Wrap:')}</span>
                        <select
                          value={String(wrapWidth)}
                          onChange={(e) =>
                            setWrapWidth(e.target.value === 'none' ? 'none' : (Number(e.target.value) as 64 | 76))
                          }
                          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                        >
                          <option value="none">{tx('None')}</option>
                          <option value="64">64 {tx('chars')}</option>
                          <option value="76">76 {tx('chars')} (MIME)</option>
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />
                        <span>{tx('URL-safe (- / _)')}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={keepPadding}
                          onChange={(e) => setKeepPadding(e.target.checked)}
                        />
                        <span>{tx('Keep = padding')}</span>
                      </label>
                    </>
                  )}

                  {activeId === 'encode-text' && (
                    <label className="flex items-center gap-1.5">
                      <span className="text-[var(--color-text-muted)]">{tx('Newlines:')}</span>
                      <select
                        value={newlineMode}
                        onChange={(e) => setNewlineMode(e.target.value as NewlineMode)}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                      >
                        <option value="preserve">{tx('Preserve')}</option>
                        <option value="lf">LF (\n)</option>
                        <option value="crlf">CRLF (\r\n)</option>
                        <option value="strip">{tx('Strip')}</option>
                      </select>
                    </label>
                  )}

                  {(activeId === 'normalize' || activeId === 'encode-file' || activeId === 'encode-pdf') && (
                    <label className="flex items-center gap-1.5">
                      <span className="text-[var(--color-text-muted)]">{tx('Data URI header:')}</span>
                      <select
                        value={dataUriHeaderMode}
                        onChange={(e) => setDataUriHeaderMode(e.target.value as 'keep' | 'strip' | 'add')}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                      >
                        <option value="keep">{tx('Keep if present')}</option>
                        <option value="strip">{tx('Strip header')}</option>
                        <option value="add">{tx('Add header')}</option>
                      </select>
                    </label>
                  )}

                  {(activeId === 'normalize' || (activeId === 'css-data-uri' && cssMode === 'to-css')) && (
                    <input
                      type="text"
                      value={customMime}
                      onChange={(e) => setCustomMime(e.target.value)}
                      placeholder={tx('MIME type')}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-mono"
                    />
                  )}

                  {activeId === 'decode-hex' && (
                    <>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={hexUpper} onChange={(e) => setHexUpper(e.target.checked)} />
                        <span>{tx('Uppercase')}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={hexOffset} onChange={(e) => setHexOffset(e.target.checked)} />
                        <span>{tx('Offset')}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={hexAscii} onChange={(e) => setHexAscii(e.target.checked)} />
                        <span>{tx('ASCII col')}</span>
                      </label>
                      <select
                        value={hexSep}
                        onChange={(e) => setHexSep(e.target.value as 'space' | 'colon' | 'none')}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                      >
                        <option value="space">{tx('Space separator')}</option>
                        <option value="colon">{tx('Colon separator')}</option>
                        <option value="none">{tx('No separator')}</option>
                      </select>
                    </>
                  )}

                  {activeId === 'encode-image' && (
                    <div className="flex flex-wrap items-center gap-3 w-full">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={imgConvertBefore}
                          onChange={(e) => setImgConvertBefore(e.target.checked)}
                        />
                        <span>{tx('Resize / compress / convert first')}</span>
                      </label>
                      {imgConvertBefore && (
                        <>
                          <select
                            value={imgTargetMime}
                            onChange={(e) => setImgTargetMime(e.target.value as typeof imgTargetMime)}
                            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                          >
                            <option value="image/webp">WebP</option>
                            <option value="image/jpeg">JPG</option>
                            <option value="image/png">PNG</option>
                          </select>
                          <input
                            type="number"
                            min={16}
                            placeholder={tx('Max width px')}
                            value={imgMaxWidth}
                            onChange={(e) => setImgMaxWidth(e.target.value)}
                            className="w-32 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                          />
                          <label className="flex items-center gap-1.5">
                            <span>{tx('Quality')} {imgQuality}%</span>
                            <input
                              type="range"
                              min={10}
                              max={100}
                              value={imgQuality}
                              onChange={(e) => setImgQuality(Number(e.target.value))}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  )}

                  {activeId === 'api-snippet' && (
                    <div className="flex flex-wrap items-center gap-2 w-full">
                      <select
                        value={snippetMethod}
                        onChange={(e) => setSnippetMethod(e.target.value)}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs font-semibold"
                      >
                        <option value="POST">POST</option>
                        <option value="PUT">PUT</option>
                        <option value="PATCH">PATCH</option>
                        <option value="GET">GET</option>
                      </select>
                      <input
                        type="url"
                        value={snippetUrl}
                        onChange={(e) => setSnippetUrl(e.target.value)}
                        className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-mono"
                      />
                    </div>
                  )}
                </div>

                {/* Primary Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRun}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 disabled:opacity-60 cursor-pointer"
                  >
                    <span>{busy ? tx('Processing...') : tx('Run')}</span>
                  </button>
                  {activeId === 'check-gzip' && (
                    <button
                      type="button"
                      onClick={handleShrinkTest}
                      className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3.5 py-2 text-xs font-medium cursor-pointer"
                    >
                      {tx('How much would this shrink?')}
                    </button>
                  )}
                  {busy && (
                    <button
                      type="button"
                      onClick={cancelJob}
                      className="rounded-[10px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                    >
                      {tx('Cancel')}
                    </button>
                  )}
                </div>

                {busy && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                      <div
                        className="h-full bg-[var(--color-primary)] transition-all"
                        style={{ width: `${Math.max(5, progress)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--color-text-muted)]">{progressMsg}</p>
                  </div>
                )}

                {error && (
                  <div className="rounded-[10px] border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                    {tx(error)}
                  </div>
                )}

                {metaNote && (
                  <p className="text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                    {tx(metaNote)}
                  </p>
                )}

                {/* Structured Results */}
                {basicAuthResult && (
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-4 space-y-2 text-xs">
                    <div>
                      <span className="font-semibold text-[var(--color-text-muted)]">{tx('Username: ')}</span>
                      <span className="font-mono text-[var(--color-text)]">{basicAuthResult.username}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--color-text-muted)]">{tx('Password: ')}</span>
                      <span className="font-mono text-[var(--color-text)]">
                        {showAuthPassword
                          ? basicAuthResult.password
                          : '•'.repeat(Math.max(6, basicAuthResult.password.length))}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAuthPassword((v) => !v)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] cursor-pointer"
                      >
                        {showAuthPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {tx(showAuthPassword ? 'Hide' : 'Show')}
                      </button>
                    </div>
                    {!basicAuthResult.hasColon && (
                      <p className="text-amber-700 dark:text-amber-300">
                        {tx('Note: no ":" separator found in the decoded value.')}
                      </p>
                    )}
                  </div>
                )}

                {validationResult && (
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={`font-bold ${validationResult.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                        {tx(validationResult.valid ? 'Valid Base64' : 'Invalid Base64')}
                      </span>
                      <span className="text-[var(--color-text-muted)]">
                        {tx('Length:')} {validationResult.cleanLength} {tx('chars')} · {tx('Padding:')} {validationResult.paddingCount}
                        {validationResult.decodedByteLength !== null
                          ? ` · ${tx('Decoded size:')} ${formatBytes(validationResult.decodedByteLength)}`
                          : ''}
                      </span>
                    </div>
                    {validationResult.issues.length > 0 && (
                      <ul className="list-disc ps-5 space-y-1">
                        {validationResult.issues.map((iss, idx) => (
                          <li
                            key={idx}
                            className={iss.severity === 'error' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'}
                          >
                            {tx(iss.message)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {repairResult && (
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4 space-y-1.5 text-xs">
                    <div className="font-semibold text-[var(--color-text)]">{tx('Repair Diff Summary')}</div>
                    <ul className="list-disc ps-5 space-y-0.5 text-[var(--color-text-muted)]">
                      {repairResult.changes.map((c, idx) => (
                        <li key={idx}>{tx(c)}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {stdResult && (
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4 space-y-1.5 text-xs">
                    <div className="text-sm font-bold text-[var(--color-text)]">{tx(stdResult.label)}</div>
                    <ul className="list-disc ps-5 space-y-0.5 text-[var(--color-text-muted)]">
                      {stdResult.evidence.map((e, i) => (
                        <li key={i}>{tx(e)}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {encDetectResult && (
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--color-text)]">
                        {tx('Best guess:')} {encDetectResult.bestGuess.toUpperCase()}
                      </span>
                      <span className="text-[var(--color-text-muted)]">
                        ({Math.round(encDetectResult.confidence * 100)}% {tx('heuristic confidence')})
                      </span>
                    </div>
                    {encDetectResult.bom && (
                      <div className="text-[var(--color-text)]">BOM: {encDetectResult.bom}</div>
                    )}
                    <ul className="list-disc ps-5 space-y-0.5 text-[var(--color-text-muted)]">
                      {encDetectResult.candidates.map((c, i) => (
                        <li key={i}>
                          <strong>{c.encoding.toUpperCase()}</strong> ({Math.round(c.confidence * 100)}%): {tx(c.reason)}
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] italic text-[var(--color-text-muted)]">{tx(encDetectResult.note)}</p>
                  </div>
                )}

                {gzipResult && (
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4 space-y-2 text-xs">
                    <div className="font-semibold text-[var(--color-text)]">{tx(gzipResult.message)}</div>
                    {gzipResult.decompressedData && (
                      <button
                        type="button"
                        onClick={() =>
                          saveAs(
                            new Blob([new Uint8Array(gzipResult.decompressedData!)], { type: 'application/octet-stream' }),
                            'decompressed.bin',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> {getUiText(language, "Download decompressed file")} </button>
                    )}
                  </div>
                )}

                {gzipSavings && (
                  <div className="rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span> {getUiText(language, "Shrink test:")} <strong>{formatBytes(gzipSavings.originalBytes)}</strong> →{' '}
                      <strong>{formatBytes(gzipSavings.gzippedBytes)}</strong> ({gzipSavings.savingsPercent}{getUiText(language, "% smaller)")} </span>
                    <button
                      type="button"
                      onClick={() =>
                        saveAs(new Blob([new Uint8Array(gzipSavings.gzipped)], { type: 'application/gzip' }), 'data.gz')
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] px-3 py-1 text-xs cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> {getUiText(language, "Download .gz")} </button>
                  </div>
                )}

                {/* Binary Output Preview */}
                {binaryOutput && (
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-[var(--color-text-muted)]">{tx('Filename:')}</span>
                        <input
                          type="text"
                          value={binaryOutput.filename}
                          onChange={(e) =>
                            setBinaryOutput((prev) => (prev ? { ...prev, filename: e.target.value } : null))
                          }
                          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-mono"
                        />
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            saveAs(
                              new Blob([new Uint8Array(binaryOutput.bytes)], { type: binaryOutput.mimeType }),
                              binaryOutput.filename,
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-[#1B2A2A] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {tx('Download')}
                        </button>
                        {(activeId === 'decode-image' || activeId === 'data-url-to-image') && (
                          <>
                            <button type="button" onClick={() => handleConvertDecodedImage('image/png')} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs cursor-pointer">{tx('Save PNG')}</button>
                            <button type="button" onClick={() => handleConvertDecodedImage('image/jpeg')} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs cursor-pointer">{tx('Save JPG')}</button>
                            <button type="button" onClick={() => handleConvertDecodedImage('image/webp')} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs cursor-pointer">{tx('Save WebP')}</button>
                          </>
                        )}
                      </div>
                    </div>
                    {binaryOutput.objectUrl && binaryOutput.mimeType.startsWith('image/') && (
                      <img src={binaryOutput.objectUrl} alt={tx('Decoded preview')} className="max-h-72 rounded-lg border border-[var(--color-border)] object-contain bg-white/80" />
                    )}
                    {binaryOutput.objectUrl && isPdfOutput({ name: binaryOutput.filename, mimeType: binaryOutput.mimeType, bytes: binaryOutput.bytes }) && (
                      <PdfPreviewPane
                        bytes={binaryOutput.bytes}
                        fileName={binaryOutput.filename}
                        objectUrl={binaryOutput.objectUrl}
                        heightClass="h-96"
                        onDownload={() =>
                          saveAs(
                            new Blob([new Uint8Array(binaryOutput.bytes)], { type: binaryOutput.mimeType }),
                            binaryOutput.filename,
                          )
                        }
                      />
                    )}
                    {binaryOutput.objectUrl && binaryOutput.mimeType.startsWith('audio/') && (
                      <audio controls src={binaryOutput.objectUrl} className="w-full" />
                    )}
                    {binaryOutput.objectUrl && binaryOutput.mimeType.startsWith('video/') && (
                      <video controls src={binaryOutput.objectUrl} className="max-h-80 rounded-lg border border-[var(--color-border)]" />
                    )}
                  </div>
                )}

                {/* HTML sandboxed iframe preview */}
                {htmlSnippets && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--color-text-muted)]">
                      {tx('Sandboxed iframe preview (scripts & same-origin blocked)')}
                    </div>
                    <iframe
                      sandbox=""
                      src={htmlSnippets.dataUri}
                      title={tx('Sandboxed HTML preview')}
                      className="w-full h-48 rounded-xl border border-[var(--color-border)] bg-white"
                    />
                  </div>
                )}

                {/* Multi-snippet outputs */}
                {(imageSnippets || mediaSnippets || cssSnippets || apiSnippets) && (
                  <div className="space-y-2">
                    {Object.entries(
                      imageSnippets
                        ? {
                            Plain: imageSnippets.plain,
                            'Data URI': imageSnippets.dataUri,
                            'CSS background-image': imageSnippets.cssBackground,
                            'HTML <img>': imageSnippets.htmlImg,
                            Markdown: imageSnippets.markdown,
                          }
                        : mediaSnippets
                          ? {
                              Plain: mediaSnippets.plain,
                              'Data URI': mediaSnippets.dataUri,
                              'HTML Tag': mediaSnippets.htmlTag,
                            }
                          : cssSnippets
                            ? {
                                Plain: cssSnippets.plain,
                                'Data URI': cssSnippets.dataUri,
                                '@import Rule': cssSnippets.importRule,
                                '<link> Tag': cssSnippets.linkTag,
                              }
                            : {
                                fetch: apiSnippets!.fetchSnippet,
                                cURL: apiSnippets!.curlSnippet,
                                axios: apiSnippets!.axiosSnippet,
                              },
                    ).map(([label, code]) => (
                      <div key={label} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
                        <div className="flex items-center justify-between bg-[var(--color-surface-muted)]/60 px-3 py-1.5 text-[11px] font-semibold">
                          <span>{tx(label)}</span>
                          <button type="button" onClick={() => handleCopy(label, code)} className="underline cursor-pointer">
                            {copied === label ? tx('Copied') : tx('Copy')}
                          </button>
                        </div>
                        <pre className="max-h-32 overflow-auto p-3 text-[11px] font-mono break-all whitespace-pre-wrap">
                          {code.slice(0, 8000)}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}

                {/* Primary text output + Copy / Download / Send to */}
                {(textOutput || binaryOutput) && (
                  <div className="space-y-2 pt-2 border-t border-[var(--color-border)]/70">
                    {textOutput && (
                      <textarea
                        readOnly
                        value={textOutput}
                        rows={6}
                        className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-3 text-xs font-mono text-[var(--color-text)]"
                      />
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {textOutput && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopy('main', textOutput)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3 py-1.5 text-xs font-medium cursor-pointer"
                            >
                              {copied === 'main' ? <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copied === 'main' ? tx('Copied') : tx('Copy')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                saveAs(
                                  new Blob([textOutput], { type: 'text/plain;charset=utf-8' }),
                                  `${activeId}-output.txt`,
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] px-3 py-1.5 text-xs font-medium cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{tx('Download .txt')}</span>
                            </button>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={sendTarget}
                          onChange={(e) => setSendTarget(e.target.value)}
                          aria-label={tx('Send result to sub-tool')}
                          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-xs"
                        >
                          {SEND_TO_TARGETS.filter((st) => st.id !== activeId).map((st) => (
                            <option key={st.id} value={st.id}>
                              {localized.tools[st.id].title}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleSendTo(sendTarget)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          <span>{tx('Send to')}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
