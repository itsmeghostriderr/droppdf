import { ArrowRight, CheckCircle2, Download, Laptop, Monitor, ShieldAlert, Terminal, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export interface DownloadAppProps {
  label?: string;
  className?: string;
  onLaunchApp?: () => void;
}

export function DownloadApp({
  label = 'Download for Windows',
  className = '',
  onLaunchApp,
}: DownloadAppProps) {
  const [open, setOpen] = useState(false);
  const [platformTab, setPlatformTab] = useState<'windows' | 'linux' | 'pwa'>('windows');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const handleAction = () => {
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className={`inline-flex items-center justify-center gap-2 rounded-[12px] bg-[var(--color-accent)] hover:brightness-95 px-5 py-3 text-sm font-semibold text-[#1B2A2A] shadow-sm transition cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${className}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Download DropPDF Desktop or Install Offline App"
        >
          <div
            className="win-card w-full max-w-lg max-h-[88vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
              <div>
                <h2 className="text-lg font-bold text-[var(--color-text)]">
                  Get DropPDF on your device
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  100% offline · No account · No telemetry
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close download modal"
                className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Platform selector tabs */}
            <div className="mt-4 grid grid-cols-3 gap-2 p-1 rounded-[12px] bg-[var(--color-surface-muted)]">
              <button
                type="button"
                onClick={() => setPlatformTab('windows')}
                className={`flex items-center justify-center gap-1.5 rounded-[9px] py-2 text-xs font-medium cursor-pointer ${
                  platformTab === 'windows'
                    ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Windows</span>
              </button>
              <button
                type="button"
                onClick={() => setPlatformTab('linux')}
                className={`flex items-center justify-center gap-1.5 rounded-[9px] py-2 text-xs font-medium cursor-pointer ${
                  platformTab === 'linux'
                    ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Linux</span>
              </button>
              <button
                type="button"
                onClick={() => setPlatformTab('pwa')}
                className={`flex items-center justify-center gap-1.5 rounded-[9px] py-2 text-xs font-medium cursor-pointer ${
                  platformTab === 'pwa'
                    ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>Offline App</span>
              </button>
            </div>

            {platformTab === 'windows' && (
              <div className="mt-5 space-y-4">
                <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/55 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text)]">
                      Windows 10 &amp; 11 (x64 · Tauri Desktop)
                    </span>
                    <span className="text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                      v0.1.0
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Includes global <kbd className="px-1.5 py-0.5 rounded bg-[var(--color-surface)] border border-[var(--color-border)] font-mono">Ctrl+Shift+D</kbd> ring launcher, File Explorer context menu integration, and local WASM/native processing with zero network access.
                  </p>
                  <div className="mt-3 rounded-[10px] bg-[var(--color-surface)] border border-[var(--color-border)] p-3 text-[11px] font-mono text-[var(--color-text)]">
                    npm run build &amp;&amp; cargo tauri build
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--color-border)] p-3.5 text-xs text-[var(--color-text-muted)]">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-[var(--color-accent)] mt-0.5" />
                  <div>
                    <strong className="text-[var(--color-text)]">First open on Windows:</strong>{' '}
                    Community builds without a paid EV certificate may show Microsoft SmartScreen. Click <em>More info</em> then <em>Run anyway</em>.
                  </div>
                </div>
              </div>
            )}

            {platformTab === 'linux' && (
              <div className="mt-5 space-y-4">
                <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/55 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text)]">
                      Linux Desktop (.AppImage / .deb)
                    </span>
                    <span className="text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                      v0.1.0
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Uses the identical React + TypeScript interface over WebKitGTK and Rust IPC (`src-tauri/`). Build locally for Ubuntu, Fedora, or Arch.
                  </p>
                  <div className="mt-3 rounded-[10px] bg-[var(--color-surface)] border border-[var(--color-border)] p-3 text-[11px] font-mono text-[var(--color-text)]">
                    cargo tauri build --bundles appimage,deb
                  </div>
                </div>
              </div>
            )}

            {platformTab === 'pwa' && (
              <div className="mt-5 space-y-3">
                <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/55 p-4">
                  <p className="text-sm font-semibold text-[var(--color-text)]">
                    Install directly from your browser
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Installs DropPDF as a standalone desktop window with all 22 tools, OCR language packs, and background removal cached offline.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-4 border-t border-[var(--color-border)]">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install Offline Desktop App (PWA)</span>
                </button>
              )}
              {isInstalled && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Installed offline on this device</span>
                </span>
              )}
              {isIOS && !isInstallable && !isInstalled && (
                <span className="text-xs text-[var(--color-text-muted)]">
                  Safari: Share &rarr; Add to Home Screen
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onLaunchApp?.();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] hover:brightness-95 px-4 py-2.5 text-xs font-semibold text-[#1B2A2A] transition cursor-pointer"
              >
                <span>Open All 22 Tools Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
