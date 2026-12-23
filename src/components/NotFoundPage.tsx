import { ArrowLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getSearchableRoutes,
  PAGE_ROUTES,
  POPULAR_TOOL_ROUTES,
} from '../config/routes';
import { buildContactMailto, isEmailConfigured, SUPPORT_EMAIL } from '../config/support';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { handleExternalAnchorClick } from '../utils/externalLinks';
import { SiteFooter } from './SiteFooter';
import { SupportButton } from './SupportButton';
import { ToolIcon } from './ToolIcon';

export interface NotFoundPageProps {
  onNavigate: (path: string) => void;
  onOpenEncode?: () => void;
}

export function NotFoundPage({ onNavigate, onOpenEncode }: NotFoundPageProps) {
  const language = useAppStore((s) => s.language);
  const t = getTranslations(language).notFound;
  const [query, setQuery] = useState('');

  const allRoutes = useMemo(() => getSearchableRoutes(), []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allRoutes
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.path.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [allRoutes, query]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <header className="border-b border-[var(--color-border)] win-glass">
        <div className="mx-auto max-w-[1040px] px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href={PAGE_ROUTES.home.path}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-[var(--color-text)] hover:text-[var(--color-primary)] whitespace-nowrap shrink-0"
          >
            DropPDF
          </a>
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <SupportButton variant="ghost" className="hidden sm:inline-flex" />
            <a
              href={PAGE_ROUTES.home.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 sm:px-3 py-1.5 text-xs font-medium hover:border-[var(--color-primary)] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{t.backHome}</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[820px] px-4 sm:px-6 py-14 space-y-8">
        <div className="text-center space-y-3">
          <div className="text-5xl font-bold tracking-tight text-[var(--color-primary)] tabular-nums">
            404
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text)]">
            {t.title}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] max-w-lg mx-auto">
            {t.body}
          </p>
        </div>

        {/* Client-side route search */}
        <div className="max-w-lg mx-auto space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] ps-10 pe-4 py-2.5 text-sm text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          {query.trim() && (
            <div className="win-card divide-y divide-[var(--color-border)] overflow-hidden">
              {filtered.length === 0 ? (
                <div className="px-4 py-3 text-xs text-[var(--color-text-muted)]">
                  {t.noMatches}
                </div>
              ) : (
                filtered.map((item) => (
                  <a
                    key={item.path}
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.path);
                    }}
                    className="block px-4 py-2.5 hover:bg-[var(--color-surface-muted)] transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium text-[var(--color-text)] min-w-0 break-words">
                        {item.name}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--color-text-muted)] break-all">
                        {item.path}
                      </span>
                    </div>
                  </a>
                ))
              )}
            </div>
          )}
        </div>

        {/* Popular tools */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)] uppercase tracking-wide text-center">
            {t.popularHeading}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {POPULAR_TOOL_ROUTES.map((tool) => (
              <a
                key={tool.id}
                href={tool.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(tool.path);
                }}
                className="win-card win-card-hover p-4 flex items-center gap-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-surface-muted)] text-[var(--color-primary)]">
                  <ToolIcon toolId={tool.id} className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--color-text)]">
                    {tool.name}
                  </span>
                  <span className="block text-[11px] text-[var(--color-text-muted)] truncate">
                    {tool.path}
                  </span>
                </span>
              </a>
            ))}
          </div>
        </section>

        <div className="text-center pt-2 space-y-3">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backHome}</span>
          </a>
          {isEmailConfigured() && (
            <p className="text-xs text-[var(--color-text-muted)]">
              {t.contactHint}{' '}
              <a
                href={buildContactMailto()}
                onClick={(e) => {
                  void handleExternalAnchorClick(e, buildContactMailto());
                }}
                className="font-medium text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
          )}
        </div>
      </main>

      <SiteFooter
        onNavigate={onNavigate}
        onOpenEncode={onOpenEncode}
        onOpenApp={() => onNavigate('/app')}
      />
    </div>
  );
}
