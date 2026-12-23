import { Compass, Download, FolderUp, Search } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { TOOL_CATEGORIES, TOOL_COUNT, TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { ToolCategory } from '../engine/types';
import { getTranslations } from '../i18n/translations';
import { getUiText } from '../i18n/uiText';
import { getPlatform } from '../platform';
import { useAppStore } from '../store/useAppStore';
import { filesToEngineInputs, formatBytes } from '../utils/fileUtils';
import { ToolIcon } from './ToolIcon';

export function HomeDashboard() {
  const openTool = useAppStore((s) => s.openTool);
  const openRing = useAppStore((s) => s.openRing);
  const results = useAppStore((s) => s.results);
  const setResultsOpen = useAppStore((s) => s.setResultsOpen);
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language);

  const [selectedCat, setSelectedCat] = useState<'all' | ToolCategory>('all');
  const [query, setQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleBrowseFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const loaded = await filesToEngineInputs(e.target.files);
    openRing(window.innerWidth / 2, window.innerHeight / 2, loaded);
    e.target.value = '';
  };

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS_CATALOG.filter((tool) => {
      if (selectedCat !== 'all' && tool.category !== selectedCat) return false;
      if (!q) return true;
      const localized = t.tools[tool.id];
      const name = (localized?.name || tool.name).toLowerCase();
      const desc = (localized?.description || tool.description).toLowerCase();
      return name.includes(q) || desc.includes(q);
    });
  }, [selectedCat, query, t]);

  const categoriesToShow =
    selectedCat === 'all'
      ? TOOL_CATEGORIES
      : TOOL_CATEGORIES.filter((c) => c.id === selectedCat);

  return (
    <div className="space-y-8">
      {/* Drop Hub */}
      <section className="win-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <h1
            className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--color-text)]"
            style={{ textWrap: 'balance' }}
          >
            {t.dropHubTitle}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed max-w-xl">
            {t.dropHubSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleBrowseFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex max-w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--color-accent)] px-5 py-3 text-sm font-semibold text-[#1B2A2A] shadow-sm hover:brightness-95 transition cursor-pointer text-center"
          >
            <FolderUp className="w-4 h-4 shrink-0" />
            <span>{t.dropHubButton}</span>
          </button>
          <button
            type="button"
            onClick={() => openRing(window.innerWidth / 2, window.innerHeight / 2, [])}
            className="inline-flex max-w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] transition cursor-pointer text-center"
          >
            <Compass className="w-4 h-4 shrink-0 text-[var(--color-primary)]" />
            <span>{t.dropHubShortcut}</span>
          </button>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-[var(--color-surface-muted)]">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`rounded-[9px] px-3 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              selectedCat === 'all'
                ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {getUiText(language, 'All')} ({TOOL_COUNT})
          </button>
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`rounded-[9px] px-3 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                selectedCat === cat.id
                  ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {t.categories[cat.labelKey]}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={getUiText(language, 'Filter tools...')}
            className="w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] ps-9 pe-3 py-2 text-xs text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
          />
        </div>
      </section>

      {/* Tool Grid Grouped by Category */}
      <div className="space-y-8">
        {categoriesToShow.map((cat) => {
          const items = filteredTools.filter((tool) => tool.category === cat.id);
          if (items.length === 0) return null;

          return (
            <section key={cat.id} className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  {t.categories[cat.labelKey]}
                </h2>
                <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                  {items.length} {getUiText(language, 'tools')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {items.map((tool) => {
                  const name = t.tools[tool.id]?.name || tool.name;
                  const description = t.tools[tool.id]?.description || tool.description;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => openTool(tool.id)}
                      className="group win-card p-4 text-start hover:border-[var(--color-primary)] transition-colors cursor-pointer flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-surface-muted)] text-[var(--color-primary)] group-hover:bg-[var(--color-primary)] group-hover:text-white transition-colors">
                          <ToolIcon toolId={tool.id} className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--color-text)] truncate">
                            {name}
                          </h3>
                          <p className="mt-1 text-xs text-[var(--color-text-muted)] leading-relaxed line-clamp-2">
                            {description}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)] pt-1 border-t border-[var(--color-border)]/70">
                        <span>{tool.acceptKinds.map((k) => k.toUpperCase()).join(' / ')}</span>
                        {tool.allowMultiple && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{getUiText(language, 'Batch')}</span>
                          </>
                        )}
                        {tool.requiresNetworkFirstUse && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{getUiText(language, '1st-use pack')}</span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}

        {filteredTools.length === 0 && (
          <div className="win-card p-10 text-center">
            <p className="text-sm text-[var(--color-text-muted)]">
              {getUiText(language, 'No tools match')} &ldquo;{query}&rdquo;.
            </p>
          </div>
        )}
      </div>

      {/* Recent Results Strip */}
      {results.length > 0 && (
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              {t.recentResults}
            </h2>
            <button
              type="button"
              onClick={() => setResultsOpen(true)}
              className="text-xs font-medium text-[var(--color-primary)] hover:underline cursor-pointer"
            >
              {getUiText(language, 'View all')} ({results.length})
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {results.slice(0, 3).map((item) => {
              const firstFile = item.result.files[0];
              return (
                <div
                  key={item.id}
                  className="win-card p-3.5 flex items-center justify-between gap-3 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--color-text)] truncate">
                      {firstFile?.name || item.toolName}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] truncate tabular-nums">
                      {item.toolName}
                      {firstFile ? ` · ${formatBytes(firstFile.bytes.byteLength)}` : ''}
                    </p>
                  </div>
                  {firstFile && (
                    <button
                      type="button"
                      onClick={() => getPlatform().saveFile(firstFile)}
                      className="rounded-lg bg-[var(--color-surface-muted)] p-2 text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white transition cursor-pointer shrink-0"
                      title={t.download}
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
