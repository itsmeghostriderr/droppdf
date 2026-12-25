import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FolderOpen,
  GripVertical,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyRingPreset,
  DEFAULT_RING_SETTINGS,
  getEligibleToolsForGroup,
  getMinSegmentsForGroup,
  getRingToolMeta,
  normalizeRingSettings,
  reorderRingTools,
  RING_MAX_SEGMENTS,
  RING_SIZE_RADII,
  type ImageConvertTargetSetting,
  type RingDiagnostics,
  type RingFileGroup,
  type RingPresetId,
  type RingSettings,
  type RingSizePreset,
  type RingToolKey,
  type RingTriggerMode,
  getEffectiveToolInputMode,
  toggleRingToolInGroup,
} from '../config/ringSettings';
import {
  canRunToolWithDefaults,
  MULTI_FILE_EXTRA_OPTIONS,
  type MultiFileRuleKey,
  type RingToolInputMode,
} from '../config/ringTools';
import { APP_VERSION } from '../config/releases';
import { isStoreMsixBuild } from '../config/storeBuild';
import { captureHotkey, isValidHotkey } from '../config/hotkeys';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { getPlatform } from '../platform';
import { useLatestVersion } from '../hooks/useLatestVersion';
import { SupportButton } from './SupportButton';
import { ToolIcon } from './ToolIcon';

const FILE_GROUP_TABS: { id: RingFileGroup; label: string }[] = [
  { id: 'pdf', label: 'PDF files' },
  { id: 'image', label: 'Images' },
  { id: 'office', label: 'Word / Excel files' },
];

type HotkeyChoice = 'default' | 'none' | 'custom';

function getHotkeyChoice(hotkey: string): HotkeyChoice {
  if (!hotkey) return 'none';
  return hotkey === DEFAULT_RING_SETTINGS.hotkey ? 'default' : 'custom';
}

function RingLivePreview({
  group,
  toolIds,
  ringSize,
}: {
  group: RingFileGroup;
  toolIds: RingToolKey[];
  ringSize: RingSizePreset;
}) {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const previewScale = ringSize === 'small' ? 0.84 : ringSize === 'large' ? 1.06 : 0.95;
  const radius = Math.round(74 * previewScale);
  const groupLabel =
    group === 'pdf' ? ui('PDF file') : group === 'image' ? ui('Image') : ui('Office file');

  return (
    <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 flex flex-col items-center justify-center">
      <div className="w-full flex items-center justify-between text-[11px] text-[var(--color-text-muted)] mb-2">
        <span className="font-semibold text-[var(--color-text)]">{ui("Live Ring Preview")}</span>
        <span className="tabular-nums">
          {toolIds.length}/{RING_MAX_SEGMENTS} {ui("segments ·")} {RING_SIZE_RADII[ringSize]}{ui("px")} </span>
      </div>
      <div className="relative w-[228px] h-[228px] flex items-center justify-center select-none">
        <div
          className="absolute rounded-full border-2 border-dashed border-[var(--color-primary)]/45 bg-[var(--color-surface)]/40"
          style={{ width: radius * 2, height: radius * 2 }}
        />
        <div className="relative z-10 w-20 h-20 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] shadow-md flex flex-col items-center justify-center p-2 text-center">
          <span className="text-[10px] font-semibold text-[var(--color-text)] leading-tight">
            {groupLabel}
          </span>
          <span className="text-[9px] text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] font-semibold mt-0.5"> {ui("100% Offline")} </span>
        </div>

        {toolIds.map((toolId, index) => {
          const meta = getRingToolMeta(toolId);
          const angle = (index / Math.max(1, toolIds.length)) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          return (
            <div
              key={toolId}
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm flex flex-col items-center justify-center p-1"
              title={meta?.name || toolId}
            >
              <ToolIcon toolId={toolId} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span className="text-[8px] font-medium text-[var(--color-text)] truncate max-w-[42px] mt-0.5">
                {meta?.shortName || toolId}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RingSettingsPanel({
  isSimulator = false,
  onSettingsChange,
  onSimulateRing,
  onClose,
}: {
  isSimulator?: boolean;
  onSettingsChange?: (settings: RingSettings) => void;
  onSimulateRing?: (settings: RingSettings, group: RingFileGroup) => void;
  onClose?: () => void;
}) {
  const platform = getPlatform();
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const t = getTranslations(language);
  const [savedSettings, setSavedSettings] = useState<RingSettings>(DEFAULT_RING_SETTINGS);
  const [settings, setSettings] = useState<RingSettings>(DEFAULT_RING_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [activeGroup, setActiveGroup] = useState<RingFileGroup>('pdf');
  const [warning, setWarning] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [diagnostics, setDiagnostics] = useState<RingDiagnostics | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [testingRing, setTestingRing] = useState(false);
  const [hotkeyChoice, setHotkeyChoice] = useState<HotkeyChoice>('default');
  const [customHotkey, setCustomHotkey] = useState('');
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const dirtyRef = useRef(false);

  const syncHotkeyDraft = (hotkey: string) => {
    const choice = getHotkeyChoice(hotkey);
    setHotkeyChoice(choice);
    setCustomHotkey(choice === 'custom' ? hotkey : '');
    setHotkeyError(null);
  };

  const loadData = useCallback(async () => {
    const [loadedSettings, diag] = await Promise.all([
      platform.getRingSettings(),
      platform.getRingDiagnostics(),
    ]);
    const normalized = normalizeRingSettings(loadedSettings);
    setSavedSettings(normalized);
    setSettings(normalized);
    syncHotkeyDraft(normalized.hotkey);
    setSaveNotice(null);
    setSaveError(null);
    setDiagnostics(diag);
    setLoaded(true);
    onSettingsChange?.(normalized);
  }, [platform, onSettingsChange]);

  useEffect(() => {
    loadData();
    const unlisten = platform.listenRingSettingsChanged?.((next) => {
      const normalized = normalizeRingSettings(next);
      setSavedSettings(normalized);
      if (!dirtyRef.current) {
        setSettings(normalized);
        syncHotkeyDraft(normalized.hotkey);
      }
      onSettingsChange?.(normalized);
    });
    return () => unlisten?.();
  }, [loadData, platform, onSettingsChange]);

  const effectiveDraftHotkey =
    hotkeyChoice === 'default'
      ? DEFAULT_RING_SETTINGS.hotkey
      : hotkeyChoice === 'none'
        ? ''
        : customHotkey;
  const hotkeyInvalid = hotkeyChoice === 'custom' && !isValidHotkey(effectiveDraftHotkey);

  const isDirty = useMemo(() => {
    const draftNormalized = normalizeRingSettings({ ...settings, hotkey: effectiveDraftHotkey });
    const savedNormalized = normalizeRingSettings(savedSettings);
    return (
      JSON.stringify(draftNormalized) !== JSON.stringify(savedNormalized) || hotkeyInvalid
    );
  }, [settings, effectiveDraftHotkey, savedSettings, hotkeyInvalid]);

  useEffect(() => {
    dirtyRef.current = isDirty;
  }, [isDirty]);

  const updateDraft = useCallback((next: RingSettings) => {
    const normalized = normalizeRingSettings(next);
    setSettings(normalized);
    setSaveNotice(null);
    setSaveError(null);
  }, []);

  const selectedTools = settings.toolsByGroup[activeGroup];
  const eligibleTools = useMemo(
    () => getEligibleToolsForGroup(activeGroup),
    [activeGroup],
  );
  const minSegments = getMinSegmentsForGroup(activeGroup);

  const handleToggleTool = (toolId: RingToolKey, checked: boolean) => {
    const res = toggleRingToolInGroup(activeGroup, selectedTools, toolId, checked);
    setWarning(res.warning);
    if (res.warning) return;
    updateDraft({
      ...settings,
      toolsByGroup: {
        ...settings.toolsByGroup,
        [activeGroup]: res.tools,
      },
    });
  };

  const handleMoveTool = (fromIdx: number, toIdx: number) => {
    const reordered = reorderRingTools(selectedTools, fromIdx, toIdx);
    setWarning(null);
    updateDraft({
      ...settings,
      toolsByGroup: {
        ...settings.toolsByGroup,
        [activeGroup]: reordered,
      },
    });
  };

  const handleApplyPreset = (preset: RingPresetId) => {
    const nextGroupTools = applyRingPreset(activeGroup, preset);
    setWarning(null);
    updateDraft({
      ...settings,
      toolsByGroup: {
        ...settings.toolsByGroup,
        [activeGroup]: nextGroupTools,
      },
    });
  };

  const handleStartWithWindowsChange = (checked: boolean) => {
    updateDraft({
      ...settings,
      startWithWindows: checked,
    });
  };

  const handleSave = async () => {
    if (hotkeyChoice === 'custom' && !isValidHotkey(effectiveDraftHotkey)) {
      setHotkeyError(t.ringHotkey.invalid);
      setSaveError(t.ringHotkey.invalid);
      setSaveNotice(null);
      return;
    }

    setSaving(true);
    setHotkeyError(null);
    setSaveError(null);
    setSaveNotice(null);
    try {
      const toSave = normalizeRingSettings({ ...settings, hotkey: effectiveDraftHotkey });
      if (!isSimulator && toSave.startWithWindows !== savedSettings.startWithWindows) {
        const applied = await platform.setAutostartEnabled(toSave.startWithWindows);
        toSave.startWithWindows = applied;
        toSave.firstRunAutostartPrompted = true;
      }
      const saved = await platform.saveRingSettings(toSave);
      const normalizedSaved = normalizeRingSettings(saved);
      setSavedSettings(normalizedSaved);
      setSettings(normalizedSaved);
      syncHotkeyDraft(normalizedSaved.hotkey);
      onSettingsChange?.(normalizedSaved);
      if (!isSimulator) {
        const refreshed = await platform.getRingDiagnostics().catch(() => null);
        if (refreshed) setDiagnostics(refreshed);
      }
      setSaveNotice(t.common.saved);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setSaveError(msg);
      if (hotkeyChoice !== getHotkeyChoice(savedSettings.hotkey) || effectiveDraftHotkey !== savedSettings.hotkey) {
        setHotkeyError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setSettings(savedSettings);
    syncHotkeyDraft(savedSettings.hotkey);
    setWarning(null);
    setSaveNotice(null);
    setSaveError(null);
    setHotkeyError(null);
    onClose?.();
  };

  const handleBrowseFolder = async () => {
    const picked = await platform.pickOutputFolder();
    if (picked) {
      updateDraft({
        ...settings,
        outputFolderMode: 'custom',
        customOutputFolder: picked,
      });
    }
  };

  const handleTestRing = async () => {
    setTestingRing(true);
    try {
      if (onSimulateRing) {
        onSimulateRing(settings, activeGroup);
      } else {
        await platform.testRingNow();
      }
    } finally {
      setTimeout(() => setTestingRing(false), 350);
    }
  };

  const handleCopyDiagnostics = async () => {
    const logPath = await platform.writeDiagnosticsLog().catch(() => '');
    const refreshed = await platform.getRingDiagnostics();
    setDiagnostics(refreshed);
    const payload = {
      ...refreshed,
      logFilePath: logPath || refreshed.logFilePath,
      settings: {
        enabled: settings.enabled,
        triggerMode: settings.triggerMode,
        ringSize: settings.ringSize,
        hotkey: settings.hotkey,
        startWithWindows: settings.startWithWindows,
        runInBackground: settings.runInBackground,
        outputFolderMode: settings.outputFolderMode,
      },
    };
    const text = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDiag(true);
      setTimeout(() => setCopiedDiag(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const hookFailedBanner =
    diagnostics &&
    diagnostics.platform === 'windows' &&
    (!diagnostics.mouseHookInstalled || Boolean(diagnostics.lastError));

  if (!loaded) {
    return (
      <div className="py-8 text-center text-xs text-[var(--color-text-muted)]"> {ui("Loading ring preferences...")} </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Wayland / Hook failure notice */}
      {(diagnostics?.platformNote || diagnostics?.platform === 'linux-wayland' || diagnostics?.platform === 'linux-x11') && (
        <div className="rounded-[12px] border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-[var(--color-text)]">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            {diagnostics.platform === 'linux-wayland'
              ? t.ringHotkey.waylandDrag
              : diagnostics.platform === 'linux-x11'
                ? t.ringHotkey.x11Drag
                : diagnostics.platformNote}
          </span>
        </div>
      )}

      {hookFailedBanner && (
        <div className="rounded-[12px] border border-red-500/40 bg-red-500/10 p-3.5 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">{ui("Windows drag watcher needs attention")}</p>
            <p className="mt-0.5">
              {diagnostics?.lastError ||
                ui(
                  isStoreMsixBuild()
                    ? 'Global mouse hook could not be installed. You can still trigger the ring with your hotkey or Open with → DropPDF.'
                    : 'Global mouse hook could not be installed. You can still trigger the ring with your hotkey or Explorer right-click menu.',
                )}
            </p>
          </div>
        </div>
      )}

      {/* Master Switch + Core Triggers */}
      <div className="space-y-3">
        <label className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 cursor-pointer">
          <div className="min-w-0">
            <span className="block text-xs font-semibold text-[var(--color-text)]"> {ui("Show ring when I drag a file")} </span>
            <span className="block text-[11px] text-[var(--color-text-muted)] mt-0.5"> {ui("Watches Windows Explorer & Desktop drags locally — zero uploads, zero background cloud sync.")} </span>
          </div>
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => updateDraft({ ...settings, enabled: e.target.checked, pausedUntil: null })}
            className="h-4 w-4 shrink-0 accent-[var(--color-primary)] cursor-pointer"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Trigger Mode */}
          <div className="rounded-[12px] border border-[var(--color-border)] p-3.5">
            <span className="block text-xs font-semibold text-[var(--color-text)] mb-2"> {ui("Trigger Mode")} </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'automatic', label: ui('Automatic') },
                  { id: 'alt', label: ui('Hold Alt') },
                  { id: 'ctrl', label: ui('Hold Ctrl') },
                  { id: 'shift', label: ui('Hold Shift') },
                ] as { id: RingTriggerMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateDraft({ ...settings, triggerMode: opt.id })}
                  className={`rounded-[8px] border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                    settings.triggerMode === opt.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ring Size + Animation */}
          <div className="rounded-[12px] border border-[var(--color-border)] p-3.5 space-y-3">
            <div>
              <span className="block text-xs font-semibold text-[var(--color-text)] mb-2"> {ui("Ring Size")} </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['small', 'medium', 'large'] as RingSizePreset[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateDraft({ ...settings, ringSize: sz })}
                    className={`rounded-[8px] border py-1.5 text-xs font-medium transition cursor-pointer ${
                      settings.ringSize === sz
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/60'
                    }`}
                  >
                    {sz === 'small' ? ui('Small') : sz === 'medium' ? ui('Medium') : ui('Large')}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between gap-2 text-xs text-[var(--color-text)] cursor-pointer">
              <span className="min-w-0 font-medium">{ui("Smooth ring pop-in animation")}</span>
              <input
                type="checkbox"
                checked={settings.animationsEnabled}
                onChange={(e) =>
                  updateDraft({ ...settings, animationsEnabled: e.target.checked })
                }
                className="h-4 w-4 shrink-0 accent-[var(--color-primary)] cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Ring Tools Per File Type */}
      <div className="rounded-[12px] border border-[var(--color-border)] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-[var(--color-text)]"> {ui("Ring Tools by File Type")} </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]"> {ui("Choose up to")} {RING_MAX_SEGMENTS} {ui("tools (min")} {minSegments}{ui(") and drag to reorder clockwise.")} </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'simple', label: ui('Simple (5)') },
                { id: 'standard', label: ui('Standard (7)') },
                { id: 'all', label: ui('All (up to 8)') },
                { id: 'default', label: ui('Reset') },
              ] as { id: RingPresetId; label: string }[]
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.id)}
                className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
              >
                {preset.id === 'default' && <RotateCcw className="w-3 h-3" />}
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* File-type tabs */}
        <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-1.5 p-1 rounded-[10px] bg-[var(--color-surface-muted)]">
          {FILE_GROUP_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setWarning(null);
                setActiveGroup(tab.id);
              }}
              className={`min-w-0 truncate rounded-[8px] px-2 py-1.5 text-xs font-medium transition cursor-pointer ${
                activeGroup === tab.id
                  ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {ui(tab.label)}
            </button>
          ))}
        </div>

        {warning && (
          <div className="rounded-[8px] border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
            {warning}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {/* Active Order + Eligible Checkboxes */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--color-text-muted)] mb-1.5">
                <span>{ui("Active Order (")}{selectedTools.length}/{RING_MAX_SEGMENTS})</span>
                <span>{ui("Drag or arrows")}</span>
              </div>
              <div className="space-y-1.5 max-h-52 overflow-y-auto pe-1">
                {selectedTools.map((toolId, idx) => {
                  const meta = getRingToolMeta(toolId);
                  return (
                    <div
                      key={toolId}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== idx) {
                          handleMoveTool(dragIndex, idx);
                        }
                        setDragIndex(null);
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      className={`flex items-center justify-between gap-2 rounded-[9px] border bg-[var(--color-surface)] px-2.5 py-1.5 text-xs ${
                        dragIndex === idx
                          ? 'border-[var(--color-primary)] opacity-60'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0 cursor-grab" />
                        <ToolIcon toolId={toolId} className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                        <span className="font-medium text-[var(--color-text)] truncate">
                          {idx + 1}. {meta?.name || toolId}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveTool(idx, idx - 1)}
                          aria-label={ui('Move {name} up').replace('{name}', meta?.name || toolId)}
                          className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedTools.length - 1}
                          onClick={() => handleMoveTool(idx, idx + 1)}
                          aria-label={ui('Move {name} down').replace('{name}', meta?.name || toolId)}
                          className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[var(--color-text-muted)] mb-1.5"> {ui("Available Tools for")} {ui(FILE_GROUP_TABS.find((t) => t.id === activeGroup)?.label || '')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pe-1">
                {eligibleTools.map((tool) => {
                  const checked = selectedTools.includes(tool.id);
                  const atMax = !checked && selectedTools.length >= RING_MAX_SEGMENTS;
                  return (
                    <label
                      key={tool.id}
                      className={`flex items-center gap-2 rounded-[8px] border px-2.5 py-1.5 text-[11px] cursor-pointer transition ${
                        checked
                          ? 'border-[var(--color-primary)]/60 bg-[var(--color-primary)]/8 text-[var(--color-text)]'
                          : atMax
                            ? 'border-[var(--color-border)] opacity-55 text-[var(--color-text-muted)]'
                            : 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => handleToggleTool(tool.id, e.target.checked)}
                        className="h-3.5 w-3.5 accent-[var(--color-primary)] cursor-pointer"
                      />
                      <span className="truncate font-medium">{tool.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Diagram Preview */}
          <RingLivePreview
            group={activeGroup}
            toolIds={selectedTools}
            ringSize={settings.ringSize}
          />
        </div>

        {/* Image Convert Target settings (shown under Images tab) */}
        {activeGroup === 'image' && (
          <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-3.5 space-y-3">
            <span className="block text-xs font-semibold text-[var(--color-text)]">
              {t.ringExtra.convertImagesTo}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'png', label: 'PNG' },
                  { id: 'jpg', label: 'JPG' },
                  { id: 'webp', label: 'WebP' },
                  { id: 'ask', label: t.ringExtra.askEachTime },
                ] as { id: ImageConvertTargetSetting; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateDraft({ ...settings, imageConvertTarget: opt.id })}
                  className={`rounded-[8px] border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    settings.imageConvertTarget === opt.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[var(--color-text-muted)]">
                  <span>{t.ringExtra.qualityLabel}</span>
                  <span className="tabular-nums font-medium">{settings.imageConvertQuality}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={settings.imageConvertQuality}
                  onChange={(e) =>
                    updateDraft({ ...settings, imageConvertQuality: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--color-primary)]"
                />
              </div>
              <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-text)]">
                <span>{t.ringExtra.jpgBgLabel}</span>
                <input
                  type="color"
                  value={settings.imageConvertJpgBg}
                  onChange={(e) =>
                    updateDraft({ ...settings, imageConvertJpgBg: e.target.value })
                  }
                  className="h-7 w-10 rounded border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Popover Behavior, Remember Last Options & Per-Tool Input Mode */}
      <div className="rounded-[12px] border border-[var(--color-border)] p-4 space-y-3">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div className="min-w-0">
            <span className="block text-xs font-semibold text-[var(--color-text)]">
              {t.ringExtra.rememberLastOptions}
            </span>
            <span className="block text-[11px] text-[var(--color-text-muted)]">
              {t.ringExtra.rememberNeverPasswords}
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.rememberLastOptions}
            onChange={(e) =>
              updateDraft({ ...settings, rememberLastOptions: e.target.checked })
            }
            className="h-4 w-4 shrink-0 accent-[var(--color-primary)] cursor-pointer"
          />
        </label>

        <div className="pt-2 border-t border-[var(--color-border)] space-y-2">
          <h3 className="text-xs font-semibold text-[var(--color-text)]">
            {t.ringExtra.inputModeTitle}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                'protect',
                'unlock',
                'split',
                'deletePages',
                'rotate',
                'compress',
                'watermark',
                'imageResize',
                'imageConvert',
                'imageCompress',
              ] as RingToolKey[]
            ).map((tid) => {
              const meta = getRingToolMeta(tid);
              const mode = getEffectiveToolInputMode(settings, tid);
              const allowDefaults = canRunToolWithDefaults(tid);
              return (
                <div
                  key={tid}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--color-border)] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="min-w-0 font-medium text-[var(--color-text)] truncate">
                    {meta?.name || tid}
                  </span>
                  <select
                    value={mode}
                    onChange={(e) =>
                      updateDraft({
                        ...settings,
                        toolInputModes: {
                          ...settings.toolInputModes,
                          [tid]: e.target.value as RingToolInputMode,
                        },
                      })
                    }
                    className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 text-[11px] text-[var(--color-text)]"
                  >
                    <option value="quick">{t.ringExtra.modeQuick}</option>
                    <option value="open-in-app">{t.ringExtra.modeOpenInApp}</option>
                    {allowDefaults && (
                      <option value="defaults">{t.ringExtra.modeDefaults}</option>
                    )}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Multi-file Selection Rules */}
      <div className="rounded-[12px] border border-[var(--color-border)] p-4 space-y-3">
        <h3 className="text-xs font-semibold text-[var(--color-text)]">
          {t.ringExtra.multiFileTitle}
        </h3>
        <div className="space-y-2.5">
          {(
            [
              { key: 'pdfs', label: t.ringExtra.multiPdfs },
              { key: 'images', label: t.ringExtra.multiImages },
              { key: 'mixed', label: t.ringExtra.multiMixed },
              { key: 'office', label: t.ringExtra.multiOffice },
            ] as { key: MultiFileRuleKey; label: string }[]
          ).map(({ key, label }) => {
            const currentRule = settings.multiFileRules[key];
            const options = MULTI_FILE_EXTRA_OPTIONS[key];
            return (
              <div
                key={key}
                className="rounded-[9px] border border-[var(--color-border)] p-2.5 space-y-1.5"
              >
                <span className="block text-[11px] font-semibold text-[var(--color-text)]">
                  {label}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {options.map((tid) => {
                    const checked = currentRule.includes(tid);
                    const meta = getRingToolMeta(tid);
                    return (
                      <label
                        key={tid}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] cursor-pointer ${
                          checked
                            ? 'border-[var(--color-primary)]/60 bg-[var(--color-primary)]/10 text-[var(--color-text)] font-medium'
                            : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? Array.from(new Set([...currentRule, tid]))
                              : currentRule.filter((x) => x !== tid);
                            if (next.length === 0) return;
                            updateDraft({
                              ...settings,
                              multiFileRules: {
                                ...settings.multiFileRules,
                                [key]: next,
                              },
                            });
                          }}
                          className="h-3 w-3 accent-[var(--color-primary)]"
                        />
                        <span>{meta?.shortName || tid}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Output, Tray & Hotkey Preferences */}
      <div className="rounded-[12px] border border-[var(--color-border)] p-4 space-y-3">
        <h3 className="text-xs font-semibold text-[var(--color-text)]"> {ui("Desktop Behavior & Output")} </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {!isSimulator && (
            <label className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] px-3 py-2.5 text-xs cursor-pointer">
              <span className="min-w-0 font-medium text-[var(--color-text)]">{ui("Start with Windows")}</span>
              <input
                type="checkbox"
                checked={settings.startWithWindows}
                onChange={(e) => handleStartWithWindowsChange(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-[var(--color-primary)] cursor-pointer"
              />
            </label>
          )}

          {!isSimulator && (
            <label className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] px-3 py-2.5 text-xs cursor-pointer">
              <span className="min-w-0 font-medium text-[var(--color-text)]">{ui("Run in background (tray)")}</span>
              <input
                type="checkbox"
                checked={settings.runInBackground}
                onChange={(e) =>
                  updateDraft({ ...settings, runInBackground: e.target.checked })
                }
                className="h-4 w-4 shrink-0 accent-[var(--color-primary)] cursor-pointer"
              />
            </label>
          )}

          <label className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--color-border)] px-3 py-2.5 text-xs cursor-pointer">
            <span className="min-w-0 font-medium text-[var(--color-text)]">{ui("Open folder after done")}</span>
            <input
              type="checkbox"
              checked={settings.openFolderAfterDone}
              onChange={(e) =>
                updateDraft({ ...settings, openFolderAfterDone: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[var(--color-primary)] cursor-pointer"
            />
          </label>

          {!isSimulator && isStoreMsixBuild() && (
            <div className="sm:col-span-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-3 py-2 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
              {ui('Open with → DropPDF is available in File Explorer for PDF and image files.')}
            </div>
          )}

          <div className="rounded-[10px] border border-[var(--color-border)] px-3 py-2.5 text-xs space-y-2">
            <label htmlFor="ring-hotkey-choice" className="block font-medium text-[var(--color-text)]"> {ui("Global Hotkey")} </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="ring-hotkey-choice"
                value={hotkeyChoice}
                onChange={(event) => {
                  setHotkeyChoice(event.target.value as HotkeyChoice);
                  setHotkeyError(null);
                  setSaveNotice(null);
                  setSaveError(null);
                }}
                className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-xs text-[var(--color-text)]"
              >
                <option value="default">{t.ringHotkey.defaultOption} ({DEFAULT_RING_SETTINGS.hotkey})</option>
                <option value="none">{t.ringHotkey.noneOption}</option>
                <option value="custom">{t.ringHotkey.customOption}</option>
              </select>
              {hotkeyChoice === 'custom' && (
                <input
                  aria-label={t.ringHotkey.label}
                  readOnly
                  value={customHotkey}
                  placeholder={t.ringHotkey.pressKeys}
                  onKeyDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (event.key === 'Escape') {
                      event.currentTarget.blur();
                      return;
                    }
                    const captured = captureHotkey(event.nativeEvent);
                    if (captured) {
                      setCustomHotkey(captured);
                      setHotkeyError(null);
                      setSaveNotice(null);
                      setSaveError(null);
                    }
                  }}
                  className="min-w-0 w-full sm:w-auto sm:min-w-40 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-xs text-[var(--color-text)]"
                />
              )}
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
              {t.ringHotkey.conflictWarning}
            </p>
            {diagnostics?.platform === 'linux-wayland' && (
              <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                {t.ringHotkey.waylandShortcut}
              </p>
            )}
            {diagnostics?.lastError && (
              <p className="text-[11px] leading-relaxed text-red-700 dark:text-red-300">
                {diagnostics.lastError}
              </p>
            )}
            {hotkeyError && (
              <p role="alert" className="text-[11px] leading-relaxed text-red-700 dark:text-red-300">
                {hotkeyError}
              </p>
            )}
          </div>
        </div>

        {/* Default Output Folder */}
        <div className="rounded-[10px] border border-[var(--color-border)] p-3 space-y-2">
          <span className="block text-xs font-medium text-[var(--color-text)]"> {ui("Default output folder")} </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateDraft({ ...settings, outputFolderMode: 'next-to-original' })
              }
              className={`rounded-[8px] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                settings.outputFolderMode === 'next-to-original'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text)]'
              }`}
            > {ui("Next to original (with suffix)")} </button>
            <button
              type="button"
              onClick={() => updateDraft({ ...settings, outputFolderMode: 'custom' })}
              className={`rounded-[8px] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                settings.outputFolderMode === 'custom'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text)]'
              }`}
            > {ui("Custom folder")} </button>
            {settings.outputFolderMode === 'custom' && !isSimulator && (
              <button
                type="button"
                onClick={handleBrowseFolder}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{ui("Browse...")}</span>
              </button>
            )}
          </div>
          {settings.outputFolderMode === 'custom' && (
            <input
              type="text"
              value={settings.customOutputFolder}
              onChange={(e) =>
                updateDraft({ ...settings, customOutputFolder: e.target.value })
              }
              placeholder="C:\Users\You\Documents\DropPDF Output"
              className="w-full rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
            />
          )}
        </div>
      </div>

      {/* Diagnostics Panel */}
      <div className="rounded-[12px] border border-[var(--color-border)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-[var(--color-text)]">{ui("Diagnostics")}</h3>
            <p className="text-[11px] text-[var(--color-text-muted)]"> {ui("Local hook, tray, and drag-detection health check.")} </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestRing}
              disabled={testingRing}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{testingRing ? ui('Showing ring...') : ui('Test ring now')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyDiagnostics}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
            >
              {copiedDiag ? (
                <Check className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              ) : (
                <ClipboardCopy className="w-3.5 h-3.5" />
              )}
              <span>{copiedDiag ? ui('Copied!') : ui('Copy diagnostics')}</span>
            </button>
          </div>
        </div>

        {diagnostics && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-[8px] border border-[var(--color-border)] p-2.5">
              <span className="block text-[var(--color-text-muted)]">{ui("Watcher")}</span>
              <span className="font-semibold text-[var(--color-text)]">
                {diagnostics.watcherRunning ? ui('Running') : ui('Stopped')}
              </span>
            </div>
            <div className="rounded-[8px] border border-[var(--color-border)] p-2.5">
              <span className="block text-[var(--color-text-muted)]">{ui("Mouse Hook")}</span>
              <span className="font-semibold text-[var(--color-text)]">
                {diagnostics.mouseHookInstalled ? ui('Installed') : ui('Not active')}
              </span>
            </div>
            <div className="rounded-[8px] border border-[var(--color-border)] p-2.5">
              <span className="block text-[var(--color-text-muted)]">{ui("Tray Icon")}</span>
              <span className="font-semibold text-[var(--color-text)]">
                {diagnostics.trayIconCreated ? ui('Created') : ui('Not active')}
              </span>
            </div>
            <div className="rounded-[8px] border border-[var(--color-border)] p-2.5">
              <span className="block text-[var(--color-text-muted)]">{ui("Autostart")}</span>
              <span className="font-semibold text-[var(--color-text)]">
                {diagnostics.autostartEnabled ? ui('Enabled') : ui('Disabled')}
              </span>
            </div>
          </div>
        )}

        <div className="rounded-[8px] bg-[var(--color-surface-muted)] px-3 py-2 text-[11px] text-[var(--color-text-muted)] space-y-1">
          <div>
            <span className="font-semibold text-[var(--color-text)]">{ui("Last detected drag:")} </span>
            {diagnostics?.lastDrag ? (
              <span>
                {new Date(diagnostics.lastDrag.timestampMs).toLocaleTimeString()} ·{' '}
                {diagnostics.lastDrag.windowClass} · {diagnostics.lastDrag.fileCount} {ui("file(s) (")} {diagnostics.lastDrag.detectedType})
              </span>
            ) : (
              <span>{ui("None recorded yet in this session")}</span>
            )}
          </div>
          <div>
            <span className="font-semibold text-[var(--color-text)]">{ui("Last hide reason:")} </span>
            <span>{diagnostics?.lastHideReason || ui('None recorded yet')}</span>
          </div>
          <div>
            <span className="font-semibold text-[var(--color-text)]">{ui("Input device note:")} </span>
            <span>{diagnostics?.inputDeviceNote || ui('Not available')}</span>
          </div>
          {diagnostics && (
            <>
              <div className="pt-1.5 mt-1.5 border-t border-[var(--color-border)] flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <span>
                  <span className="font-semibold text-[var(--color-text)]">{ui("Drag enter:")} </span>
                  {diagnostics.dragEnterCount ?? 0}
                </span>
                <span>
                  <span className="font-semibold text-[var(--color-text)]">{ui("Over:")} </span>
                  {diagnostics.dragOverCount ?? 0}
                </span>
                <span>
                  <span className="font-semibold text-[var(--color-text)]">{ui("Leave:")} </span>
                  {diagnostics.dragLeaveCount ?? 0}
                </span>
                <span>
                  <span className="font-semibold text-[var(--color-text)]">{ui("Drop:")} </span>
                  {diagnostics.dragDropCount ?? 0}
                </span>
              </div>
              <div className="tabular-nums">
                <span className="font-semibold text-[var(--color-text)]">{ui("Last raw / CSS pos:")} </span>
                <span>
                  {diagnostics.lastRawPos
                    ? `${Math.round(diagnostics.lastRawPos[0])}, ${Math.round(diagnostics.lastRawPos[1])} px`
                    : '—'}{' '}
                  /{' '}
                  {diagnostics.lastConvertedPos
                    ? `${Math.round(diagnostics.lastConvertedPos[0])}, ${Math.round(diagnostics.lastConvertedPos[1])} css`
                    : '—'}
                  {diagnostics.lastScaleFactor ? ` (scale ${diagnostics.lastScaleFactor})` : ''}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[var(--color-text)]">{ui("Last highlighted segment:")} </span>
                <span>{diagnostics.lastHighlightedSegment || ui('None')}</span>
              </div>
              <div>
                <span className="font-semibold text-[var(--color-text)]">{ui("Last dropped tool:")} </span>
                <span>
                  {diagnostics.lastDroppedTool || ui('None')}
                  {diagnostics.lastDropResult ? ` · ${diagnostics.lastDropResult}` : ''}
                </span>
              </div>
              <div className="pt-1.5 mt-1.5 border-t border-[var(--color-border)] space-y-1">
                <div>
                  <span className="font-semibold text-[var(--color-text)]">{t.ringExtra.popoverStateLabel}: </span>
                  <span>{diagnostics.popoverState || 'idle'}</span>
                </div>
                <div>
                  <span className="font-semibold text-[var(--color-text)]">{t.ringExtra.focusResultLabel}: </span>
                  <span>{diagnostics.focusResult || '—'}</span>
                </div>
                <div>
                  <span className="font-semibold text-[var(--color-text)]">{t.ringExtra.lastOptionNamesLabel}: </span>
                  <span>
                    {diagnostics.lastToolOptionNames && diagnostics.lastToolOptionNames.length > 0
                      ? diagnostics.lastToolOptionNames.join(', ')
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-[var(--color-text)]">{t.ringExtra.lastOpenInAppLabel}: </span>
                  <span>{diagnostics.lastOpenInApp || '—'}</span>
                </div>
              </div>
            </>
          )}
          {diagnostics?.lastError && (
            <div className="text-red-600 dark:text-red-400">
              <span className="font-semibold">{ui("Last error:")} </span>
              {diagnostics.lastError}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Footer with Save / Cancel matching General tab */}
      <div
        className={
          onClose
            ? 'sticky -bottom-4 sm:-bottom-5 -mx-4 sm:-mx-6 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 sm:px-6 py-3 sm:py-3.5 space-y-2 z-10'
            : 'rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 space-y-2'
        }
      >
        {saveError && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400 break-words">
            {saveError}
          </p>
        )}
        {saveNotice && !saveError && (
          <p role="status" className="text-xs font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] break-words">
            {saveNotice}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
            {isDirty ? t.common.unsavedChanges : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2 ms-auto">
            <button
              type="button"
              disabled={!onClose && !isDirty}
              onClick={handleCancel}
              className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--color-primary)] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              disabled={!isDirty || saving || hotkeyInvalid}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>{saving ? t.common.saving : t.common.save}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AboutSafetyPanel() {
  const language = useAppStore((s) => s.language);
  const ui = (text: string) => getUiText(language, text);
  const { latestVersion, isUpdateAvailable } = useLatestVersion();
  const storeBuild = isStoreMsixBuild();

  return (
    <div className="space-y-4">
      <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
          <ShieldCheck className="w-4 h-4 text-[var(--color-primary)]" />
          <span>{ui("How the Drag Ring Stays Private & Offline")}</span>
        </div>
        <ul className="space-y-2 text-xs text-[var(--color-text-muted)] leading-relaxed list-disc ps-4">
          <li> {ui("DropPDF's Windows drag watcher only checks if a left-button drag started inside Windows Explorer or on the Desktop. It never logs keystrokes, screenshots, passwords, or non-drag mouse activity.")} </li>
          <li> {ui("All PDF, OCR, encryption, and image processing runs 100% locally on your device. Zero files, file names, or telemetry ever leave your computer.")} </li>
          <li> {ui("You can turn off or pause the drag ring at any moment using the switch in")} <strong>{ui("Settings → Ring")}</strong> {ui("or right-clicking the DropPDF system tray icon.")} </li>
        </ul>
      </div>

      {!storeBuild && (
        <div className="rounded-[12px] border border-amber-500/40 bg-amber-500/10 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{ui("About Windows SmartScreen & Antivirus Notices")}</span>
          </div>
          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed"> {ui("DropPDF is an independent desktop app and is not yet signed with a paid Windows Authenticode certificate. Windows SmartScreen or third-party antivirus software may show an “Unknown publisher” notice on first launch or flag global mouse drag hooks until signed.")} </p>
        </div>
      )}

      <div className="rounded-[12px] bg-[var(--color-surface-muted)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-text)]">
          <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)]" />
          <span>{ui("100% Offline • Local Processing")}</span>
        </span>
        <div className="flex items-center gap-3">
          <SupportButton variant="outline" />
          <div className="text-end">
            <span className="text-[var(--color-text-muted)] tabular-nums">v{APP_VERSION}</span>
            {!storeBuild && isUpdateAvailable && (
              <p className="text-[11px] text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]"> {ui("New version v")}{latestVersion} {ui("available")} </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
