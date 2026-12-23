import { CheckCircle2, FileSpreadsheet, FileText, Image as ImageIcon, Play } from 'lucide-react';
import { useCallback, useMemo, useReducer, useRef, useState } from 'react';
import {
  type DesktopRingMachineAction,
  desktopRingReducer,
  INITIAL_DESKTOP_RING_MACHINE_STATE,
} from '../config/desktopRingMachine';
import {
  DEFAULT_RING_SETTINGS,
  type RingFileGroup,
  type RingSettings,
  type RingToolKey,
  resolveRingToolsForFiles,
} from '../config/ringSettings';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { RadialDropRing } from './RadialDropRing';
import { RingSettingsPanel } from './RingSettingsPanel';
import { hitTestRingSegment } from './ringGeometry';

interface SamplePreset {
  id: string;
  label: string;
  group: RingFileGroup;
  files: { name: string; mimeType: string }[];
}

const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'single-pdf',
    label: '1 PDF (Tax papers.pdf)',
    group: 'pdf',
    files: [{ name: 'Tax papers.pdf', mimeType: 'application/pdf' }],
  },
  {
    id: 'multi-pdf',
    label: '2 PDFs (Triggers Merge)',
    group: 'pdf',
    files: [
      { name: 'Contract_Part1.pdf', mimeType: 'application/pdf' },
      { name: 'Contract_Part2.pdf', mimeType: 'application/pdf' },
    ],
  },
  {
    id: 'single-image',
    label: '1 Image (Portrait.png)',
    group: 'image',
    files: [{ name: 'Portrait.png', mimeType: 'image/png' }],
  },
  {
    id: 'multi-image',
    label: '2 Images (Triggers Images to PDF)',
    group: 'image',
    files: [
      { name: 'Receipt_1.jpg', mimeType: 'image/jpeg' },
      { name: 'Receipt_2.jpg', mimeType: 'image/jpeg' },
    ],
  },
  {
    id: 'office',
    label: 'Word / Excel (.xlsx)',
    group: 'office',
    files: [{ name: 'Q4_Budget.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }],
  },
];

export function SimulateRingPage() {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const [settings, setSettings] = useState<RingSettings>(DEFAULT_RING_SETTINGS);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('single-pdf');
  const [simState, dispatch] = useReducer(
    desktopRingReducer,
    INITIAL_DESKTOP_RING_MACHINE_STATE,
  );
  const [highlightedTool, setHighlightedTool] = useState<RingToolKey | null>(null);
  const [simResult, setSimResult] = useState<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; down: boolean }>({ x: 0, y: 0, down: false });

  const activePreset = useMemo(
    () => SAMPLE_PRESETS.find((p) => p.id === selectedPresetId) || SAMPLE_PRESETS[0],
    [selectedPresetId],
  );

  const resolved = useMemo(
    () => resolveRingToolsForFiles(activePreset.files, settings),
    [activePreset.files, settings],
  );

  const openSimulatorAt = useCallback(
    (x: number, y: number, overrideGroup?: RingFileGroup, overrideSettings?: RingSettings) => {
      const targetPreset = overrideGroup
        ? SAMPLE_PRESETS.find((p) => p.group === overrideGroup) || activePreset
        : activePreset;
      if (overrideGroup) setSelectedPresetId(targetPreset.id);

      const usedSettings = overrideSettings ?? settings;
      const effResolved = resolveRingToolsForFiles(targetPreset.files, usedSettings);
      const ev: DesktopRingMachineAction = {
        type: 'DRAG_START',
        x,
        y,
        paths: targetPreset.files.map((f) => f.name),
        fileGroup: effResolved.group,
      };
      dispatch({ type: 'RESET' });
      dispatch(ev);
      if (effResolved.tools.length > 0) {
        setHighlightedTool(null);
        setSimResult(null);
      }
    },
    [activePreset, settings],
  );

  const handleSelectSimTool = (toolId: RingToolKey) => {
    const meta = resolved.tools.find((t) => t.id === toolId);
    const outName = `${activePreset.files[0].name.replace(/\.[^.]+$/, '')}_${toolId}.pdf`;
    setSimResult(`Simulated "${meta?.name || toolId}" on ${activePreset.files.length} file(s) -> saved beside original as ${outName}`);
    dispatch({ type: 'DROP_ON_SEGMENT', toolId });
    setHighlightedTool(null);
  };

  const ringVisible = simState.phase === 'ring-visible';

  return (
    <div className="space-y-8">
      {/* Interactive Desktop Ring Simulator Stage */}
      <section className="win-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[var(--color-text)]">
              {ui('Desktop Ring Simulator')}
            </h1>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {ui('Test customized ring layouts, sizes, presets, and file-type detection directly in your browser using the shared Ring state machine.')}
            </p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              openSimulatorAt(rect.left + rect.width / 2, Math.max(240, window.innerHeight / 2 - 40));
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{ui('Open Ring at Center')}</span>
          </button>
        </div>

        {/* Sample file presets */}
        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setSelectedPresetId(preset.id);
                setSimResult(null);
              }}
              className={`rounded-[9px] border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                selectedPresetId === preset.id
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/50'
              }`}
            >
              {ui(preset.label)}
            </button>
          ))}
        </div>

        {/* Draggable Surface */}
        <div
          className="relative h-56 rounded-[14px] border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 flex flex-col items-center justify-center gap-3 select-none overflow-hidden"
          onPointerMove={(e) => {
            if (!dragStartRef.current.down) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            if (!ringVisible && Math.hypot(dx, dy) >= 8) {
              openSimulatorAt(e.clientX, e.clientY);
            } else if (ringVisible) {
              const hit = hitTestRingSegment(
                { x: e.clientX, y: e.clientY },
                simState.ringCenter,
                resolved.tools.map((t) => t.id),
              );
              setHighlightedTool(hit);
            }
          }}
          onPointerUp={() => {
            dragStartRef.current.down = false;
            if (ringVisible && highlightedTool) {
              handleSelectSimTool(highlightedTool);
            }
          }}
        >
          <div
            onPointerDown={(e) => {
              dragStartRef.current = { x: e.clientX, y: e.clientY, down: true };
            }}
            className="win-card max-w-[calc(100%-16px)] px-4 sm:px-5 py-4 flex items-center gap-3 cursor-grab active:cursor-grabbing shadow-md hover:border-[var(--color-primary)] transition"
          >
            {activePreset.group === 'pdf' && <FileText className="w-6 h-6 shrink-0 text-[var(--color-primary)]" />}
            {activePreset.group === 'image' && <ImageIcon className="w-6 h-6 shrink-0 text-[var(--color-primary)]" />}
            {activePreset.group === 'office' && <FileSpreadsheet className="w-6 h-6 shrink-0 text-[var(--color-primary)]" />}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--color-text)] break-words">
                {activePreset.files.map((f) => f.name).join(' + ')}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                {ui('Drag this card anywhere here to pop the customized ring')}
              </p>
            </div>
          </div>

          {simResult && (
            <div className="inline-flex max-w-[calc(100%-16px)] items-center gap-2 rounded-[10px] border border-[var(--color-primary)]/40 bg-[var(--color-surface)] px-3.5 py-2 text-xs text-[var(--color-text)] shadow-sm">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
              <span className="min-w-0 break-words">{simResult}</span>
            </div>
          )}
        </div>
      </section>

      {/* Live Ring Settings Editor */}
      <section className="win-card p-6">
        <RingSettingsPanel
          isSimulator
          onSettingsChange={setSettings}
          onSimulateRing={(nextSettings, group) => {
            openSimulatorAt(window.innerWidth / 2, window.innerHeight / 2, group, nextSettings);
          }}
        />
      </section>

      <RadialDropRing
        demoMode={{
          open: ringVisible,
          center: simState.ringCenter,
          isDragging: false,
          tools: resolved.tools,
          highlightedToolId: highlightedTool,
          centerTitle: `${activePreset.files.length} ${resolved.group.toUpperCase()}`,
          centerSubtitle: highlightedTool ? 'Click to run' : 'Pick a tool',
          privacyLine: '100% Offline',
          sizePreset: settings.ringSize,
          animationsEnabled: settings.animationsEnabled,
          onHoverTool: setHighlightedTool,
          onSelectTool: handleSelectSimTool,
          onCenterClick: () => {
            setSimResult('Simulated center-hub click: would open main DropPDF window with queued files.');
            dispatch({ type: 'RESET' });
          },
          onClose: () => dispatch({ type: 'RESET' }),
        }}
      />
    </div>
  );
}
