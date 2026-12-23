import { Check, Copy, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { UiLanguage } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { getEncodeText } from './encodeLocalization';
import {
  explainBase64DecodeSteps,
  explainBase64EncodeSteps,
  getAsciiTable,
  getBase64AlphabetTable,
} from './encodeCore';
import { DATA_URI_GUIDE, DEV_SNIPPETS, LEARN_INTROS } from './encodeSnippets';

function CopyCodeButton({ code, language }: { code: string; language: UiLanguage }) {
  const [copied, setCopied] = useState(false);
  const tx = (source: string) => getEncodeText(language, source);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          // ignore
        }
      }}
      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
    >
      {copied ? <Check className="w-3 h-3 text-[var(--color-primary)]" /> : <Copy className="w-3 h-3" />}
      <span>{copied ? tx('Copied') : tx('Copy')}</span>
    </button>
  );
}

export function EncodeLearnView({
  toolId,
  language,
}: {
  toolId: string;
  language: UiLanguage;
}) {
  const tx = (source: string) => getEncodeText(language, source);
  const [algoMode, setAlgoMode] = useState<'encode' | 'decode'>('encode');
  const [algoInput, setAlgoInput] = useState('Drop');
  const [decodeInput, setDecodeInput] = useState('RHJvcA==');
  const [alphabetSample, setAlphabetSample] = useState('Hello+World/123=');
  const [asciiQuery, setAsciiQuery] = useState('');

  const encodeRows = useMemo(() => explainBase64EncodeSteps(algoInput.slice(0, 12)), [algoInput]);
  const decodeRows = useMemo(() => explainBase64DecodeSteps(decodeInput.slice(0, 24)), [decodeInput]);
  const alphabet = useMemo(() => getBase64AlphabetTable(), []);
  const asciiTable = useMemo(() => getAsciiTable(), []);

  const filteredAscii = useMemo(() => {
    const q = asciiQuery.trim().toLowerCase();
    if (!q) return asciiTable;
    return asciiTable.filter(
      (r) =>
        String(r.dec).includes(q) ||
        r.hex.toLowerCase().includes(q) ||
        r.display.toLowerCase().includes(q) ||
        tx(r.description).toLowerCase().includes(q),
    );
  }, [asciiTable, asciiQuery, language]);

  if (toolId === 'learn-what-is') {
    const intro = LEARN_INTROS.whatIs[language];
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[var(--color-text)]">{intro.heading}</h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{intro.firstParagraph}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">{tx('~33% size increase')}</h3>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              {tx('Every 3 bytes (24 bits) become 4 ASCII characters (6 bits each). A 300 KB image becomes roughly 400 KB of Base64 text.')}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">{tx('Encoding, NOT encryption')}</h3>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              {tx('There is no password or secret key. Never use Base64 to protect sensitive credentials or personal documents.')}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">{tx('Best real-world uses')}</h3>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              {tx('Small logos in HTML/CSS, binary attachments in JSON APIs, MIME email bodies, and inspecting JWT token parts.')}
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">{tx('Quick size estimator')}</h3>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-[var(--color-text-muted)]">{tx('1 KB binary → ~1.33 KB Base64')}</span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span className="text-[var(--color-text-muted)]">{tx('10 MB binary → ~13.33 MB Base64')}</span>
            <span className="text-[var(--color-text-muted)]">·</span>
            <span className="text-[var(--color-text-muted)]">{tx('50 MB binary → ~66.67 MB Base64')}</span>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'learn-algorithm') {
    const intro = LEARN_INTROS.algorithm[language];
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[var(--color-text)]">{intro.heading}</h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{intro.firstParagraph}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAlgoMode('encode')}
            className={`rounded-[10px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              algoMode === 'encode'
                ? 'bg-[var(--color-primary)] text-white'
                : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
            }`}
          >
            {tx('Encoding Algorithm')}
          </button>
          <button
            type="button"
            onClick={() => setAlgoMode('decode')}
            className={`rounded-[10px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              algoMode === 'decode'
                ? 'bg-[var(--color-primary)] text-white'
                : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
            }`}
          >
            {tx('Decoding Algorithm')}
          </button>
        </div>

        {algoMode === 'encode' ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-muted)] mb-1">
                {tx('Type short text (max 12 bytes shown)')}
              </label>
              <input
                type="text"
                value={algoInput}
                onChange={(e) => setAlgoInput(e.target.value)}
                className="w-full max-w-sm rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-mono text-[var(--color-text)]"
              />
            </div>
            <div className="space-y-3">
              {encodeRows.map((row) => (
                <div
                  key={row.chunkIndex}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-4 space-y-2 text-xs font-mono"
                >
                  <div className="font-sans font-semibold text-[var(--color-text)]">
                    {tx('Group')} {row.chunkIndex + 1}
                  </div>
                  <div className="text-[var(--color-text-muted)]">
                    {tx('Chars:')} {row.chars.join(' | ')} → {tx('Bytes:')} {row.bytes.join(', ')}
                  </div>
                  <div className="text-[var(--color-text)] break-all">
                    {tx('8-bit:')} {row.binary8.join(' ')}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {row.groups6.map((g, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border px-2.5 py-1.5 text-center ${
                          g.isPad
                            ? 'border-amber-500/40 bg-amber-500/10'
                            : 'border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10'
                        }`}
                      >
                        <div className="text-[10px] text-[var(--color-text-muted)]">{g.bits}</div>
                        <div className="font-bold text-[var(--color-text)]">
                          {g.isPad ? 'PAD' : g.value} → {g.char}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-muted)] mb-1">
                {tx('Paste Base64 (max 24 chars shown)')}
              </label>
              <input
                type="text"
                value={decodeInput}
                onChange={(e) => setDecodeInput(e.target.value)}
                className="w-full max-w-sm rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-mono text-[var(--color-text)]"
              />
            </div>
            <div className="space-y-3">
              {decodeRows.map((row) => (
                <div
                  key={row.chunkIndex}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-4 space-y-2 text-xs font-mono"
                >
                  <div className="font-sans font-semibold text-[var(--color-text)]">
                    {tx('Quad')} {row.chunkIndex + 1}: {row.chars.join(' ')}
                  </div>
                  <div className="text-[var(--color-text-muted)]">
                    {tx('Indices:')} {row.indices.map((i) => (i < 0 ? '=' : i)).join(', ')}
                  </div>
                  <div className="text-[var(--color-text)]">{tx('6-bit:')} {row.binary6.join(' ')}</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {row.outputBytes.map((b, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-2.5 py-1.5 text-center"
                      >
                        <div className="text-[10px] text-[var(--color-text-muted)]">{b.bits}</div>
                        <div className="font-bold text-[var(--color-text)]">
                          {b.byte} → {b.char}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (toolId === 'learn-characters') {
    const intro = LEARN_INTROS.characters[language];
    const used = new Set(alphabetSample.split(''));
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[var(--color-text)]">{intro.heading}</h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{intro.firstParagraph}</p>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--color-text-muted)] mb-1">
            {tx('Type or paste Base64 characters to highlight them below')}
          </label>
          <input
            type="text"
            value={alphabetSample}
            onChange={(e) => setAlphabetSample(e.target.value)}
            className="w-full max-w-md rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-mono text-[var(--color-text)]"
          />
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {alphabet.map((entry) => {
            const active = used.has(entry.standard) || used.has(entry.urlSafe);
            const differs = entry.standard !== entry.urlSafe;
            return (
              <div
                key={entry.index}
                className={`rounded-lg border p-2 text-center font-mono text-xs transition-colors ${
                  active
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/20 text-[var(--color-text)]'
                    : differs
                      ? 'border-amber-500/50 bg-amber-500/10 text-[var(--color-text)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]'
                }`}
              >
                <div className="text-[10px] opacity-75">{entry.index}</div>
                <div className="text-sm font-bold text-[var(--color-text)]">
                  {differs ? `${entry.standard} / ${entry.urlSafe}` : entry.standard}
                </div>
                <div className="text-[10px] opacity-70">{entry.binary}</div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // learn-ascii
  const intro = LEARN_INTROS.ascii[language];
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-[var(--color-text)]">{intro.heading}</h2>
        <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{intro.firstParagraph}</p>
      </div>
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute start-3 top-2.5 w-4 h-4 text-[var(--color-text-muted)]" />
        <input
          type="text"
          value={asciiQuery}
          onChange={(e) => setAsciiQuery(e.target.value)}
          placeholder={tx('Search decimal, hex, char, or control...')}
          className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] ps-9 pe-3 py-2 text-xs text-[var(--color-text)]"
        />
      </div>
      <div className="max-h-[460px] overflow-auto rounded-xl border border-[var(--color-border)]">
        <table className="w-full text-start text-xs border-collapse">
          <thead className="sticky top-0 bg-[var(--color-surface-muted)] text-[var(--color-text-muted)] border-b border-[var(--color-border)]">
            <tr>
              <th className="px-3 py-2 font-semibold">{tx('Dec')}</th>
              <th className="px-3 py-2 font-semibold">{tx('Hex')}</th>
              <th className="px-3 py-2 font-semibold">{tx('Binary')}</th>
              <th className="px-3 py-2 font-semibold">{tx('Char')}</th>
              <th className="px-3 py-2 font-semibold">{tx('Description')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]/70">
            {filteredAscii.map((row) => (
              <tr
                key={row.dec}
                className={row.isControl ? 'bg-amber-500/5' : 'bg-[var(--color-surface)]'}
              >
                <td className="px-3 py-1.5 font-mono tabular-nums">{row.dec}</td>
                <td className="px-3 py-1.5 font-mono tabular-nums">{row.hex}</td>
                <td className="px-3 py-1.5 font-mono tabular-nums text-[var(--color-text-muted)]">{row.bin}</td>
                <td className="px-3 py-1.5 font-mono font-bold text-[var(--color-text)]">{row.display}</td>
                <td className="px-3 py-1.5 text-[var(--color-text-muted)]">{tx(row.description)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EncodeDevView({ toolId, language }: { toolId: string; language: UiLanguage }) {
  const tx = (source: string) => getEncodeText(language, source);
  if (toolId === 'dev-data-uri') {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[var(--color-text)]">{tx('Data URI Guide & Common Mistakes')}</h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            {getUiText(language, 'A Data URI embeds a small file directly inside a URL string using the syntax below:')}
          </p>
          <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 font-mono text-xs text-[var(--color-text)] break-all">
            {DATA_URI_GUIDE.syntax}
          </div>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">{tx('Common MIME types')}</h3>
          <div className="rounded-xl border border-[var(--color-border)] overflow-x-auto">
            <table className="w-full text-start text-xs border-collapse">
              <tbody className="divide-y divide-[var(--color-border)]/70">
                {DATA_URI_GUIDE.mimeTypes.map((m) => (
                  <tr key={m.type} className="bg-[var(--color-surface)]">
                    <td className="px-3 py-2 font-mono font-semibold text-[var(--color-text)]">{m.type}</td>
                    <td className="px-3 py-2 text-[var(--color-text-muted)]">{m.use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">{tx('Practical size limits')}</h3>
          <ul className="list-disc ps-5 space-y-1 text-xs text-[var(--color-text-muted)]">
            {DATA_URI_GUIDE.sizeLimits.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">{tx('Common mistakes to avoid')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DATA_URI_GUIDE.mistakes.map((m) => (
              <div
                key={m.title}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5 space-y-1"
              >
                <div className="text-xs font-semibold text-[var(--color-text)]">{tx(m.title)}</div>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">{tx(m.detail)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const guide = DEV_SNIPPETS[toolId as keyof typeof DEV_SNIPPETS] ?? DEV_SNIPPETS['dev-javascript'];
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="text-xl font-bold text-[var(--color-text)]">{tx(guide.heading)}</h2>
        <p className="text-sm text-[var(--color-text-muted)]">{tx(guide.intro)}</p>
      </div>
      <div className="space-y-4">
        {guide.blocks.map((block) => (
          <div
            key={block.title}
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-4 py-2.5">
              <div>
                <div className="text-xs font-semibold text-[var(--color-text)]">{tx(block.title)}</div>
                <div className="text-[11px] text-[var(--color-text-muted)]">{tx(block.description)}</div>
              </div>
              <CopyCodeButton code={block.code} language={language} />
            </div>
            <pre className="overflow-x-auto p-4 text-xs font-mono leading-relaxed text-[var(--color-text)]">
              {block.code}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
