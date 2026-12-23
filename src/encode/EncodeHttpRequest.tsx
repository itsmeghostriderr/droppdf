import { AlertTriangle, Check, Copy, Download, Plus, Send, Trash2, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { saveAs } from 'file-saver';
import { encodeBytesToBase64 } from '../utils/base64Ops';
import { formatBytes } from '../utils/fileUtils';
import { useAppStore } from '../store/useAppStore';
import { getEncodeText } from './encodeLocalization';
import { buildApiSnippets, explainHttpRequestError } from './encodeCore';

interface HeaderRow {
  key: string;
  value: string;
}

export function EncodeHttpRequest({
  initialBody,
  onSendOutput,
}: {
  initialBody?: string;
  onSendOutput: (payload: string, target: string) => void;
}) {
  const language = useAppStore((s) => s.language);
  const tx = (source: string) => getEncodeText(language, source);
  const [method, setMethod] = useState<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'>('GET');
  const [url, setUrl] = useState('https://httpbin.org/get');
  const [headers, setHeaders] = useState<HeaderRow[]>([{ key: 'Accept', value: 'application/json' }]);
  const [bodyMode, setBodyMode] = useState<'text' | 'json' | 'base64'>(initialBody ? 'base64' : 'text');
  const [body, setBody] = useState(initialBody || '');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [response, setResponse] = useState<{
    status: number;
    statusText: string;
    timeMs: number;
    sizeBytes: number;
    headers: Array<[string, string]>;
    bodyText: string;
    bodyBase64: string;
  } | null>(null);

  useEffect(() => {
    if (initialBody) {
      setBody(initialBody);
      setBodyMode('base64');
      setMethod('POST');
    }
  }, [initialBody]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const snippets = useMemo(
    () =>
      buildApiSnippets({
        method,
        url,
        headers,
        body: method === 'GET' ? '' : body,
      }),
    [method, url, headers, body],
  );

  const copy = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleSend = async () => {
    setError(null);
    setResponse(null);
    if (!isOnline) {
      setError(explainHttpRequestError(null, false));
      return;
    }
    const trimmedUrl = url.trim();
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setError(tx('Enter a full http:// or https:// URL.'));
      return;
    }
    setSending(true);
    const started = performance.now();
    try {
      const hdrs: Record<string, string> = {};
      for (const h of headers) {
        if (h.key.trim()) hdrs[h.key.trim()] = h.value;
      }
      if (bodyMode === 'json' && !Object.keys(hdrs).some((k) => k.toLowerCase() === 'content-type')) {
        hdrs['Content-Type'] = 'application/json';
      }
      const res = await fetch(trimmedUrl, {
        method,
        headers: hdrs,
        body: method === 'GET' ? undefined : body,
      });
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const timeMs = Math.round(performance.now() - started);
      const bodyText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      const bodyBase64 = encodeBytesToBase64(bytes);
      const respHeaders: Array<[string, string]> = [];
      res.headers.forEach((v, k) => respHeaders.push([k, v]));
      setResponse({
        status: res.status,
        statusText: res.statusText,
        timeMs,
        sizeBytes: bytes.byteLength,
        headers: respHeaders,
        bodyText,
        bodyBase64,
      });
    } catch (err) {
      setError(explainHttpRequestError(err, typeof navigator !== 'undefined' ? navigator.onLine : true));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as typeof method)}
          className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
        >
          {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/endpoint"
          className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-mono text-[var(--color-text)]"
        />
      </div>

      {/* Headers editor */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--color-text-muted)]">{tx('Headers')}</span>
          <button
            type="button"
            onClick={() => setHeaders((prev) => [...prev, { key: '', value: '' }])}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            {tx('Add header')}
          </button>
        </div>
        {headers.map((h, idx) => (
          <div key={idx} className="grid grid-cols-1 min-[420px]:grid-cols-[1fr_1fr_auto] gap-2">
            <input
              type="text"
              placeholder={tx('Header name')}
              value={h.key}
              onChange={(e) =>
                setHeaders((prev) => prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r)))
              }
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-mono"
            />
            <input
              type="text"
              placeholder={tx('Value')}
              value={h.value}
              onChange={(e) =>
                setHeaders((prev) => prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))
              }
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setHeaders((prev) => prev.filter((_, i) => i !== idx))}
              aria-label={tx('Remove header')}
              className="rounded-lg border border-[var(--color-border)] p-1.5 text-[var(--color-text-muted)] hover:text-red-500 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Body */}
      {method !== 'GET' && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">{tx('Body format:')}</span>
            {(['text', 'json', 'base64'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setBodyMode(m)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  bodyMode === m
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
                }`}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={4}
            placeholder={tx('Request body (never saved or sent to DropPDF)...')}
            className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs font-mono text-[var(--color-text)]"
          />
        </div>
      )}

      {/* Mandatory CORS/privacy warning directly above Send */}
      <div className="flex items-start gap-2.5 rounded-[10px] border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <span>
          {tx('This sends your request from your browser directly to the server you typed. DropPDF does not proxy, record or store it. Browsers only allow requests to servers that permit it (CORS).')}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSend}
          disabled={!isOnline || sending}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[#1B2A2A] hover:brightness-95 disabled:opacity-50 cursor-pointer"
        >
          {!isOnline ? <WifiOff className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
          <span>{sending ? tx('Sending...') : !isOnline ? tx('Offline — Send disabled') : tx('Send')}</span>
        </button>
        <span className="text-[11px] text-[var(--color-text-muted)]">
          {tx('Nothing is saved to disk or localStorage.')}
        </span>
      </div>

      {error && (
        <div className="rounded-[10px] border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          {tx(error)}
        </div>
      )}

      {response && (
        <div className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-[var(--color-text)]">
                {tx('Status')} {response.status} {response.statusText}
              </span>
              <span className="text-[var(--color-text-muted)] tabular-nums">{response.timeMs} ms</span>
              <span className="text-[var(--color-text-muted)] tabular-nums">{formatBytes(response.sizeBytes)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copy('resp-body', response.bodyText)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] cursor-pointer"
              >
                {copiedKey === 'resp-body' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedKey === 'resp-body' ? tx('Copied') : tx('Copy body')}
              </button>
              <button
                type="button"
                onClick={() =>
                  saveAs(
                    new Blob([response.bodyText], { type: 'text/plain;charset=utf-8' }),
                    'response.txt',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] cursor-pointer"
              >
                <Download className="w-3 h-3" />
                {tx('Download')}
              </button>
              <button
                type="button"
                onClick={() => onSendOutput(response.bodyBase64, 'decode-file')}
                className="rounded-lg bg-[var(--color-primary)]/15 px-2.5 py-1 text-[11px] font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] cursor-pointer"
              >
                {tx('Send Base64 → File')}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-[var(--color-text-muted)]">{tx('Response headers')}</div>
            <pre className="max-h-28 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-[11px] font-mono">
              {response.headers.map(([k, v]) => `${k}: ${v}`).join('\n') || tx('(none exposed by CORS)')}
            </pre>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-[var(--color-text-muted)]">{tx('Response body')}</div>
            <pre className="max-h-56 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-[11px] font-mono whitespace-pre-wrap break-all">
              {response.bodyText.slice(0, 20000)}
            </pre>
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--color-text-muted)]">
              <span>{tx('Base64 of response body')}</span>
              <button
                type="button"
                onClick={() => copy('resp-b64', response.bodyBase64)}
                className="underline cursor-pointer"
              >
                {copiedKey === 'resp-b64' ? tx('Copied') : tx('Copy Base64')}
              </button>
            </div>
            <pre className="max-h-24 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-[11px] font-mono break-all">
              {response.bodyBase64.slice(0, 4000)}
            </pre>
          </div>
        </div>
      )}

      {/* Generated snippets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--color-surface-muted)]/60 px-3 py-1.5 text-[11px] font-semibold">
            <span>{tx('fetch snippet')}</span>
            <button type="button" onClick={() => copy('fetch', snippets.fetchSnippet)} className="cursor-pointer underline">
              {copiedKey === 'fetch' ? tx('Copied') : tx('Copy')}
            </button>
          </div>
          <pre className="overflow-x-auto p-3 text-[11px] font-mono">{snippets.fetchSnippet}</pre>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--color-surface-muted)]/60 px-3 py-1.5 text-[11px] font-semibold">
            <span>{tx('cURL snippet')}</span>
            <button type="button" onClick={() => copy('curl', snippets.curlSnippet)} className="cursor-pointer underline">
              {copiedKey === 'curl' ? tx('Copied') : tx('Copy')}
            </button>
          </div>
          <pre className="overflow-x-auto p-3 text-[11px] font-mono">{snippets.curlSnippet}</pre>
        </div>
      </div>
    </div>
  );
}
