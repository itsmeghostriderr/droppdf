import {
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Lock,
  MousePointer,
  PenTool,
  ScanText,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';

export type StoryArtKind = 'merge' | 'ocr' | 'bg' | 'split' | 'convert' | 'lock';

export function StoryIllustration({ kind }: { kind: StoryArtKind }) {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  return (
    <div
      className="win-card relative h-52 w-full overflow-hidden flex items-center justify-center bg-[var(--color-surface-muted)]/55 p-6"
      aria-hidden="true"
    >
      {kind === 'merge' && (
        <div className="relative flex items-center justify-center w-64 h-36">
          <div className="absolute left-4 top-5 w-16 h-22 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm -rotate-12 flex flex-col items-center justify-center">
            <FileText className="w-5 h-5 text-[var(--color-text-muted)]" />
            <span className="mt-1 text-[10px] text-[var(--color-text-muted)]">P.1</span>
          </div>
          <div className="absolute right-4 top-5 w-16 h-22 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm rotate-12 flex flex-col items-center justify-center">
            <FileText className="w-5 h-5 text-[var(--color-text-muted)]" />
            <span className="mt-1 text-[10px] text-[var(--color-text-muted)]">P.3</span>
          </div>
          <div className="relative z-10 w-24 h-28 rounded-[14px] border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-lg flex flex-col items-center justify-center transition-transform duration-500 hover:scale-105 motion-reduce:transition-none">
            <FileText className="w-7 h-7 text-[var(--color-primary)]" />
            <span className="mt-1.5 text-xs font-semibold text-[var(--color-text)]">{ui('Combined')}</span>
            <span className="text-[10px] text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] tabular-nums">
              1 PDF
            </span>
          </div>
        </div>
      )}

      {kind === 'ocr' && (
        <div className="w-64 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-md space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
            <span className="inline-flex items-center gap-1.5">
              <ScanText className="w-4 h-4" />
              <span>eng · hin · guj</span>
            </span>
            <span className="text-[10px] text-[var(--color-text-muted)]">{ui('Local OCR')}</span>
          </div>
          <div className="space-y-2">
            <div className="h-3 w-full rounded bg-[var(--color-accent)]/40 animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-5/6 rounded bg-[var(--color-primary)]/25" />
            <div className="h-3 w-4/5 rounded bg-[var(--color-accent)]/40 animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      )}

      {kind === 'bg' && (
        <div className="flex items-center gap-5">
          <div className="w-24 h-28 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-primary)]/18 flex items-center justify-center">
            <div className="w-11 h-14 rounded-t-full bg-[var(--color-text-muted)]/60" />
          </div>
          <Sparkles className="w-5 h-5 text-[var(--color-accent)]" />
          <div className="checkerboard-bg w-24 h-28 rounded-[14px] border-2 border-[var(--color-primary)] shadow-md flex items-center justify-center">
            <div className="w-11 h-14 rounded-t-full bg-[var(--color-primary)] shadow" />
          </div>
        </div>
      )}

      {kind === 'split' && (
        <div className="flex items-center gap-2.5">
          {[1, 2, 3].map((page) => (
            <div
              key={page}
              className={`w-16 h-24 rounded-[12px] border bg-[var(--color-surface)] shadow-sm flex flex-col items-center justify-center ${
                page === 2
                  ? 'border-2 border-[var(--color-primary)] -translate-y-2 shadow-md'
                  : 'border-[var(--color-border)] opacity-75'
              }`}
            >
              <Scissors className="w-4 h-4 text-[var(--color-primary)]" />
              <span className="mt-1.5 text-[11px] font-semibold tabular-nums text-[var(--color-text)]">
                {ui('Page')} {page}
              </span>
            </div>
          ))}
        </div>
      )}

      {kind === 'convert' && (
        <div className="flex items-center gap-4">
          <div className="w-20 h-24 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm flex flex-col items-center justify-center">
            <FileText className="w-6 h-6 text-[var(--color-text-muted)]" />
            <span className="mt-1 text-xs font-medium text-[var(--color-text-muted)]">.pdf</span>
          </div>
          <div className="h-0.5 w-8 bg-[var(--color-primary)] rounded-full" />
          <div className="w-22 h-26 rounded-[14px] border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center">
            <FileSpreadsheet className="w-7 h-7 text-[var(--color-primary)]" />
            <span className="mt-1 text-xs font-semibold text-[var(--color-text)]">.xlsx / .docx</span>
          </div>
        </div>
      )}

      {kind === 'lock' && (
        <div className="flex items-center gap-4">
          <div className="w-24 h-28 rounded-[14px] border-2 border-[var(--color-primary)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center p-2">
            <Lock className="w-6 h-6 text-[var(--color-primary)]" />
            <span className="mt-2 text-[11px] font-semibold text-[var(--color-text)]">AES-256</span>
          </div>
          <div className="w-24 h-28 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm flex flex-col items-center justify-center p-2">
            <PenTool className="w-6 h-6 text-[var(--color-accent)]" />
            <div className="mt-3 h-1 w-14 rounded-full bg-[var(--color-text)]/70" />
            <span className="mt-1 text-[10px] text-[var(--color-text-muted)]">{ui('Signed')}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function WindowsRingLoopIllustration() {
  const slots = [
    { x: 180, y: 46, label: 'Merge' },
    { x: 244, y: 110, label: 'Compress', active: true },
    { x: 180, y: 174, label: 'Split' },
    { x: 116, y: 110, label: 'Protect' },
  ];

  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  return (
    <div
      className="win-card relative overflow-hidden bg-[var(--color-surface-muted)]/60 p-5"
      aria-hidden="true"
    >
      {/* Windows Explorer chrome */}
      <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]/70 text-[11px] text-[var(--color-text-muted)]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-text)]">
            <FolderOpen className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            <span>{ui('Explorer › Invoices')}</span>
          </span>
          <span className="font-mono text-[10px]">Ctrl+Shift+D</span>
        </div>

        <div className="relative h-56 flex items-center justify-center bg-[var(--color-bg)]/45">
          <svg
            viewBox="0 0 360 220"
            className="w-full max-w-[360px] h-full"
            role="presentation"
          >
            {/* Dashed ring orbit */}
            <circle
              cx="180"
              cy="110"
              r="64"
              fill="none"
              stroke="var(--color-primary)"
              strokeOpacity="0.4"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
            {/* Center hub */}
            <circle
              cx="180"
              cy="110"
              r="30"
              fill="var(--color-surface)"
              stroke="var(--color-border)"
              strokeWidth="1.5"
            />
            <text
              x="180"
              y="108"
              textAnchor="middle"
              fill="var(--color-text)"
              fontSize="9"
              fontWeight="600"
            >
              Invoice.pdf
            </text>
            <text
              x="180"
              y="120"
              textAnchor="middle"
              fill="var(--color-text-muted)"
              fontSize="8"
            >
              {ui('Drop here')}
            </text>

            {/* 4 orbital tool nodes */}
            {slots.map((s) => (
              <g key={s.label}>
                <rect
                  x={s.x - 28}
                  y={s.y - 16}
                  width="56"
                  height="32"
                  rx="9"
                  fill={s.active ? 'var(--color-primary)' : 'var(--color-surface)'}
                  stroke={s.active ? 'var(--color-primary-dark)' : 'var(--color-border)'}
                  strokeWidth="1.5"
                />
                <text
                  x={s.x}
                  y={s.y + 3}
                  textAnchor="middle"
                  fill={s.active ? '#ffffff' : 'var(--color-text)'}
                  fontSize="9"
                  fontWeight="600"
                >
                  {s.label}
                </text>
              </g>
            ))}
          </svg>

          {/* Animated cursor badge */}
          <div className="pointer-events-none absolute end-[24%] top-[44%] flex items-center gap-1 rounded-lg bg-[var(--color-accent)] px-2 py-1 text-[10px] font-semibold text-[#1B2A2A] shadow animate-bounce motion-reduce:animate-none">
            <MousePointer className="w-3 h-3" />
            <span>{ui('Drop')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
