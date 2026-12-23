import { ChevronDown, Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getNavToolGroups, PRIMARY_NAV_ITEMS } from '../config/nav';
import { isTauriRuntime } from '../engine/native';
import type { ToolId } from '../engine/types';
import { getLanguageMeta, getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { LanguageSelectorModal } from './LanguageSelectorModal';
import { SupportButton } from './SupportButton';
import { AdSlot } from './AdSlot';

export interface SiteHeaderProps {
  onNavigate?: (path: string) => void;
  onOpenApp?: () => void;
  onOpenTool?: (toolId: ToolId) => void;
  onOpenEncode?: () => void;
  onOpenDocs?: () => void;
  onOpenDownload?: () => void;
  maxWidthClass?: string;
  activePath?: string;
}

export function SiteHeader({
  onNavigate,
  onOpenApp,
  onOpenTool,
  onOpenEncode,
  onOpenDocs,
  onOpenDownload,
  maxWidthClass = 'max-w-[1200px]',
  activePath,
}: SiteHeaderProps) {
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);
  const inTauri = isTauriRuntime();

  const [toolsOpen, setToolsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [mobileToolsExpanded, setMobileToolsExpanded] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const toolGroups = useMemo(() => getNavToolGroups(), []);
  const navItems = useMemo(
    () => PRIMARY_NAV_ITEMS.filter((item) => !(inTauri && item.hideInTauri)),
    [inTauri],
  );

  useEffect(() => {
    if (!toolsOpen && !drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !langModalOpen) {
        setToolsOpen(false);
        setDrawerOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (toolsOpen && dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [toolsOpen, drawerOpen, langModalOpen]);

  const toggleQuickTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setThemeMode(isCurrentlyDark ? 'light' : 'dark');
  };

  const labelFor = (id: 'tools' | 'encode' | 'docs' | 'download' | 'faq', fallback: string): string => {
    switch (id) {
      case 'tools':
        return t.navTools;
      case 'encode':
        return t.encode.navLabel;
      case 'docs':
        return t.navDocs;
      case 'download':
        return t.landing.navDownload;
      case 'faq':
        return t.landing.navFaq;
      default:
        return fallback;
    }
  };

  const navigateHref = (href: string, e?: React.MouseEvent) => {
    setToolsOpen(false);
    setDrawerOpen(false);

    if (href === '/encode' && onOpenEncode) {
      e?.preventDefault();
      onOpenEncode();
      return;
    }
    if (href === '/docs' && onOpenDocs) {
      e?.preventDefault();
      onOpenDocs();
      return;
    }
    if (href === '/download' && onOpenDownload) {
      e?.preventDefault();
      onOpenDownload();
      return;
    }
    if (href.startsWith('/#')) {
      const hash = href.slice(1);
      const isHome =
        typeof window !== 'undefined' &&
        (window.location.pathname === '/' || window.location.pathname === '');
      if (isHome) {
        e?.preventDefault();
        const el = document.querySelector(hash);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
        else window.location.hash = hash;
        return;
      }
      if (onNavigate) {
        e?.preventDefault();
        onNavigate('/');
        setTimeout(() => {
          document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
        return;
      }
    }
    if (onNavigate) {
      e?.preventDefault();
      onNavigate(href);
    }
  };

  const handleOpenToolLink = (toolId: ToolId, path: string, e: React.MouseEvent) => {
    setToolsOpen(false);
    setDrawerOpen(false);
    if (onOpenTool) {
      e.preventDefault();
      onOpenTool(toolId);
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const handleOpenAppClick = (e: React.MouseEvent) => {
    setToolsOpen(false);
    setDrawerOpen(false);
    if (onOpenApp) {
      e.preventDefault();
      onOpenApp();
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate('/app');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] win-glass">
        <a href="#main-content" className="skip-to-content">
          {t.a11y.skipToContent}
        </a>
        <div className={`mx-auto ${maxWidthClass} px-4 sm:px-6 h-14 flex items-center justify-between gap-3`}>
          <a
            href="/"
            onClick={(e) => navigateHref('/', e)}
            className="text-lg font-bold tracking-tight text-[var(--color-text)] hover:text-[var(--color-primary-dark)] dark:hover:text-[var(--color-primary)] whitespace-nowrap shrink-0"
          >
            DropPDF
          </a>

          <nav
            aria-label={t.common.primaryNavAria}
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-[var(--color-text-muted)]"
          >
            {navItems.map((item) => {
              if (item.isDropdown) {
                return (
                  <div key={item.id} className="relative" ref={dropdownRef}>
                    <button
                      type="button"
                      aria-expanded={toolsOpen}
                      aria-haspopup="true"
                      onClick={() => setToolsOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1 hover:text-[var(--color-text)] whitespace-nowrap shrink-0 cursor-pointer py-1"
                    >
                      <span>{labelFor(item.labelKey, item.fallbackLabel)}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${toolsOpen ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {toolsOpen && (
                      <div
                        role="menu"
                        aria-label={t.common.allToolsMenuAria}
                        className="absolute start-0 top-full mt-2 w-[680px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-80px)] overflow-y-auto rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xl z-40"
                      >
                        <div className="grid grid-cols-3 gap-x-5 gap-y-4">
                          {toolGroups.map((group) => (
                            <div key={group.category} className="space-y-1.5">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                                {t.categories[group.labelKey as keyof typeof t.categories] || group.fallbackLabel}
                              </div>
                              <ul className="space-y-0.5">
                                {group.tools.map((tool) => (
                                  <li key={tool.id}>
                                    <a
                                      href={tool.path}
                                      role="menuitem"
                                      onClick={(e) => handleOpenToolLink(tool.id, tool.path, e)}
                                      className="block rounded-[8px] px-2 py-1 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-primary-dark)] dark:hover:text-[var(--color-primary)] transition-colors"
                                    >
                                      {t.tools[tool.id]?.name || tool.name}
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              const isActive = activePath && activePath === item.routePath && !item.hash;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => navigateHref(item.href, e)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 hover:text-[var(--color-text)] ${
                    isActive ? 'text-[var(--color-text)] font-semibold' : ''
                  }`}
                >
                  {labelFor(item.labelKey, item.fallbackLabel)}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLangModalOpen(true)}
              aria-label={t.common.selectLanguage}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
              <span>{langMeta.nativeName}</span>
            </button>

            <SupportButton variant="ghost" className="hidden xl:inline-flex" />

            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={t.common.toggleTheme}
              className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 min-h-[44px] min-w-[44px] lg:min-h-0 lg:min-w-0 inline-flex items-center justify-center text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer shrink-0"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>

            <a
              href="/app"
              onClick={handleOpenAppClick}
              className="hidden sm:inline-flex items-center justify-center rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition"
            >
              {t.landing.openApp}
            </a>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? t.common.closeMenuAria : t.common.openMenuAria}
              aria-expanded={drawerOpen}
              className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
            >
              {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div
            className="lg:hidden border-t border-[var(--color-border)] bg-[var(--color-surface)] max-h-[calc(100dvh-56px)] overflow-y-auto"
            role="dialog"
            aria-label={t.common.mobileNavAria}
          >
            <div className="px-4 py-3 space-y-1">
              <button
                type="button"
                onClick={() => setMobileToolsExpanded((prev) => !prev)}
                aria-expanded={mobileToolsExpanded}
                className="w-full min-h-[44px] px-3 flex items-center justify-between rounded-[10px] text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
              >
                <span>{t.navTools}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${mobileToolsExpanded ? 'rotate-180' : ''}`}
                />
              </button>

              {mobileToolsExpanded && (
                <div className="ps-3 pe-1 pb-2 space-y-3 border-s border-[var(--color-border)] ms-3">
                  {toolGroups.map((group) => (
                    <div key={group.category}>
                      <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                        {t.categories[group.labelKey as keyof typeof t.categories] || group.fallbackLabel}
                      </div>
                      <div className="space-y-0.5">
                        {group.tools.map((tool) => (
                          <a
                            key={tool.id}
                            href={tool.path}
                            onClick={(e) => handleOpenToolLink(tool.id, tool.path, e)}
                            className="min-h-[44px] px-2 flex items-center rounded-[8px] text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                          >
                            {t.tools[tool.id]?.name || tool.name}
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {navItems
                .filter((item) => !item.isDropdown)
                .map((item) => (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={(e) => navigateHref(item.href, e)}
                    className="min-h-[44px] px-3 flex items-center rounded-[10px] text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                  >
                    {labelFor(item.labelKey, item.fallbackLabel)}
                  </a>
                ))}

              <div className="pt-2 mt-2 border-t border-[var(--color-border)] space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setLangModalOpen(true);
                  }}
                  aria-label={t.common.selectLanguage}
                  className="w-full min-h-[44px] rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 flex items-center justify-between text-sm font-medium text-[var(--color-text)] hover:border-[var(--color-primary)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                    <span>{langMeta.nativeName}</span>
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">{langMeta.englishName}</span>
                </button>

                <div className="flex flex-wrap items-center gap-2 px-1">
                  <SupportButton variant="outline" className="min-h-[44px] flex-1 min-w-[130px] justify-center" />
                  <a
                    href="/app"
                    onClick={handleOpenAppClick}
                    className="min-h-[44px] flex-1 min-w-[130px] inline-flex items-center justify-center rounded-[10px] bg-[var(--color-primary-dark)] hover:brightness-110 px-4 text-center text-sm font-semibold text-white"
                  >
                    {t.landing.openApp}
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      <AdSlot placement="header" />

      <LanguageSelectorModal
        open={langModalOpen}
        value={language}
        uiLanguage={language}
        onSelect={(nextLang) => setLanguage(nextLang)}
        onClose={() => setLangModalOpen(false)}
      />
    </>
  );
}
