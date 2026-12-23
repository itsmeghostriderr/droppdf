import { ArrowRight, CheckCircle2, FileText, Info, Lightbulb, ShieldCheck } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { TOOL_ROUTES, type ToolRouteEntry } from '../config/routes';
import {
  formatAcceptedTypes,
  getToolLimitGuidance,
  getToolPageContent,
  getToolPageLocalizedHeader,
  PUBLIC_TOOL_PAGE_UI,
} from '../content/toolPages';
import { isTauriRuntime } from '../engine/native';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { DownloadApp } from './DownloadApp';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { AdSlot } from './AdSlot';

const LazyToolWorkspace = lazy(() =>
  import('./ToolWorkspace').then((m) => ({ default: m.ToolWorkspace })),
);

export interface PublicToolPageProps {
  routeEntry: ToolRouteEntry;
  onNavigate: (path: string) => void;
  onOpenEncode: () => void;
}

export function PublicToolPage({
  routeEntry,
  onNavigate,
  onOpenEncode,
}: PublicToolPageProps) {
  const language = useAppStore((s) => s.language);
  const openTool = useAppStore((s) => s.openTool);
  const activeToolId = useAppStore((s) => s.activeToolId);
  const t = getTranslations(language);
  const inTauri = isTauriRuntime();

  useEffect(() => {
    if (activeToolId !== routeEntry.id) {
      openTool(routeEntry.id);
    }
  }, [routeEntry.id, activeToolId, openTool]);

  const content = getToolPageContent(routeEntry.id, language);
  const workflowSteps =
    content.howTo.length === 4
      ? [content.howTo[0], content.howTo[1], `${content.howTo[2]} ${content.howTo[3]}`]
      : content.howTo;
  const localizedHeader = getToolPageLocalizedHeader(routeEntry.id, language, routeEntry.h1);
  const acceptedTypes = formatAcceptedTypes(routeEntry.id);
  const limits = getToolLimitGuidance(routeEntry.id, language);
  const publicUi = PUBLIC_TOOL_PAGE_UI[language] ?? PUBLIC_TOOL_PAGE_UI.en;

  const related = TOOL_ROUTES.filter(
    (r) => r.category === routeEntry.category && r.id !== routeEntry.id,
  ).slice(0, 6);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <SiteHeader
        maxWidthClass="max-w-[1320px]"
        activePath={routeEntry.path}
        onNavigate={onNavigate}
        onOpenApp={() => onNavigate(routeEntry.appPath)}
        onOpenTool={(toolId) => {
          const found = TOOL_ROUTES.find((r) => r.id === toolId);
          if (found) onNavigate(found.path);
        }}
        onOpenEncode={onOpenEncode}
        onOpenDocs={() => onNavigate('/docs')}
        onOpenDownload={() => onNavigate('/download')}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 mx-auto w-full max-w-[1320px] px-4 sm:px-6 py-6 sm:py-8 space-y-10">
        {/* Heading + Privacy line + Pre-drop accepted file types & limits */}
        <section className="space-y-3">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text)]">
              {localizedHeader.h1}
            </h1>
            <p className="text-sm sm:text-base text-[var(--color-text-muted)] max-w-2xl">
              {localizedHeader.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--color-text-muted)]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{t.toolPage.neverLeaves}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>
                <strong className="text-[var(--color-text)]">{t.toolPage.acceptedTypes}:</strong>{' '}
                {acceptedTypes}
              </span>
            </span>
            {limits.summary && (
              <span className="inline-flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>
                  <strong className="text-[var(--color-text)]">{t.toolPage.sizeGuidance}:</strong>{' '}
                  {limits.summary}
                </span>
              </span>
            )}
          </div>
        </section>

        {/* Drop zone & working tool first */}
        <section>
          <Suspense
            fallback={
              <div className="win-card p-8 text-center text-sm text-[var(--color-text-muted)]">
                {publicUi.fallbackLoading} {t.tools[routeEntry.id].name}...
              </div>
            }
          >
            <LazyToolWorkspace />
          </Suspense>
        </section>

        <AdSlot placement="below-tool" />

        {/* How to + Tips */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 win-card p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--color-text)]">
              {t.toolPage.howToTitle}
            </h2>
            <ol className="space-y-2.5 text-sm text-[var(--color-text-muted)]">
              {workflowSteps.map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)]">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-5 win-card p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--color-text)] flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
              <span>{t.toolPage.tipsTitle}</span>
            </h2>
            <ul className="space-y-2.5 text-sm text-[var(--color-text-muted)]">
              {content.tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Limits */}
        <section className="win-card p-6 space-y-2.5">
          <h2 className="text-lg font-bold text-[var(--color-text)]">
            {t.toolPage.limitsTitle}
          </h2>
          <p className="text-sm text-[var(--color-text)] font-medium">
            {limits.summary || publicUi.fallbackThreshold}
          </p>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
            {content.limitsNote}
            {limits.note ? ` ${limits.note}` : ''}
          </p>
          <a
            href="/docs#important"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 pt-1"
          >
            <span>{publicUi.docsLimits}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </section>

        {/* FAQ */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[var(--color-text)]">
            {t.toolPage.faqTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {content.faq.map((item) => (
              <div key={item.q} className="win-card p-5 space-y-2">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  {item.q}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Desktop Ring Promo Box (hidden inside Tauri runtime) */}
        {!inTauri && (
          <section className="win-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="text-base sm:text-lg font-bold text-[var(--color-text)]">
                {t.toolPage.ringPromoTitle}
              </h2>
              <p className="text-sm text-[var(--color-text-muted)]">
                {publicUi.ringBody} <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-bg)]">Ctrl+Shift+D</kbd> {language === 'en' ? 'to open the Ring and keys' : language === 'hi' ? 'से रिंग खोलें और' : language === 'zh' ? '打开工具环，按数字键' : language === 'es' ? 'para abrir el anillo y las teclas' : language === 'fr' ? 'pour ouvrir l’anneau et les touches' : 'لفتح الحلقة ومفاتيح'} <kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-bg)]">1</kbd>–<kbd className="rounded border border-[var(--color-border)] px-1 py-0.5 text-[11px] bg-[var(--color-bg)]">8</kbd> {language === 'en' ? 'to jump between ring tools.' : language === 'hi' ? 'टूल बदलने के लिए इस्तेमाल करें।' : language === 'zh' ? '切换工具环中的工具。' : language === 'es' ? 'para cambiar entre herramientas.' : language === 'fr' ? 'pour changer d’outil.' : 'للتنقل بين أدوات الحلقة.'}
              </p>
              <a
                href="/download"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/download');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary-dark)] dark:text-[var(--color-primary)] hover:underline underline-offset-4 pt-1"
              >
                <span>{publicUi.ringInstallers}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="shrink-0">
              <DownloadApp align="start" showSecondaryLinks={false} />
            </div>
          </section>
        )}

        {/* Related tools */}
        {related.length > 0 && (
          <section className="pt-4 border-t border-[var(--color-border)] space-y-3">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              {t.toolPage.relatedTitle}
            </h2>
            <div className="flex flex-wrap gap-2">
              {related.map((item) => (
                <a
                  key={item.id}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.path);
                  }}
                  className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-primary)]"
                >
                  {t.tools[item.id].name}
                </a>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter
        maxWidthClass="max-w-[1320px]"
        onNavigate={onNavigate}
        onOpenEncode={onOpenEncode}
        onOpenApp={() => onNavigate('/app')}
      />
    </div>
  );
}
