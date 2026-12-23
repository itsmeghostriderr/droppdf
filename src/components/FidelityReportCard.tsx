import { AlertTriangle, CheckCircle2, FileText, Image as ImageIcon, Layers, Table2 } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { FidelityReport } from '../utils/docConversionHelpers';

interface FidelityReportCardProps {
  report: FidelityReport;
}

export function FidelityReportCard({ report }: FidelityReportCardProps) {
  const language = useAppStore((s) => s.language);
  const dc = getTranslations(language).docConvert;
  const hasSimWarning = report.avgSimilarityPct !== undefined && report.avgSimilarityPct < 90;

  return (
    <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 text-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text)] min-w-0 break-words">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
          <span>{dc.fidelityTitle}</span>
        </div>
        {report.avgSimilarityPct !== undefined && (
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums shrink-0 ${
              hasSimWarning
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
            }`}
          >
            {dc.fidelitySimilarity}: {report.avgSimilarityPct}%
          </span>
        )}
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10px] text-[var(--color-text-muted)]">
            <FileText className="h-3 w-3" />
            {dc.fidelityPages}
          </div>
          <div className="mt-0.5 font-semibold text-[var(--color-text)] tabular-nums">{report.totalPages}</div>
        </div>

        {report.sourceWords !== undefined && (
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-1.5">
            <div className="text-[10px] text-[var(--color-text-muted)]">{dc.fidelityWords}</div>
            <div className="mt-0.5 font-semibold text-[var(--color-text)] tabular-nums">
              {report.outputWords !== undefined
                ? `${report.outputWords} / ${report.sourceWords}`
                : report.sourceWords}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10px] text-[var(--color-text-muted)]">
            <ImageIcon className="h-3 w-3" />
            {dc.fidelityImages}
          </div>
          <div className="mt-0.5 font-semibold text-[var(--color-text)] tabular-nums">
            {report.imagesPlaced} / {report.imagesFound}
          </div>
        </div>

        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10px] text-[var(--color-text-muted)]">
            <Table2 className="h-3 w-3" />
            {dc.fidelityTables}
          </div>
          <div className="mt-0.5 font-semibold text-[var(--color-text)] tabular-nums">{report.tablesFound}</div>
        </div>
      </div>

      {/* Extra counters */}
      {(report.backgroundImagesFound ||
        report.watermarksMovedToHeader ||
        report.pagesOcr ||
        (report.fallbackPages && report.fallbackPages.length > 0)) ? (
        <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--color-text-muted)]">
          {report.backgroundImagesFound ? (
            <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-0.5">
              <Layers className="h-3 w-3 text-[var(--color-primary)]" />
              {dc.fidelityBackgrounds}: {report.backgroundImagesFound}
            </span>
          ) : null}
          {report.watermarksMovedToHeader ? (
            <span className="rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-0.5">
              {dc.fidelityWatermarksHeader}: {report.watermarksMovedToHeader}
            </span>
          ) : null}
          {report.pagesOcr ? (
            <span className="rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-0.5">
              {dc.fidelityOcrPages}: {report.pagesOcr}
            </span>
          ) : null}
          {report.fallbackPages && report.fallbackPages.length > 0 ? (
            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-300">
              {dc.fidelityFallbackPages}: {report.fallbackPages.join(', ')}
            </span>
          ) : null}
        </div>
      ) : null}

      {report.fontsSubstituted && report.fontsSubstituted.length > 0 && (
        <div className="text-[11px] text-[var(--color-text-muted)]">
          <span className="font-medium text-[var(--color-text)]">{dc.fidelityFontsSub}:</span>{' '}
          {report.fontsSubstituted.slice(0, 6).join(', ')}
          {report.fontsSubstituted.length > 6 ? ` (+${report.fontsSubstituted.length - 6})` : ''}
        </div>
      )}

      {/* Per-page breakdown */}
      {report.pages.length > 0 && (
        <div className="max-h-44 overflow-auto rounded-lg border border-[var(--color-border)]">
          <table className="w-full text-start text-[11px]">
            <thead className="sticky top-0 bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]">
              <tr>
                <th className="px-2.5 py-1.5 font-medium">{dc.fidelityColPage}</th>
                <th className="px-2.5 py-1.5 font-medium">{dc.fidelityColMode}</th>
                <th className="px-2.5 py-1.5 font-medium">{dc.fidelityImages}</th>
                <th className="px-2.5 py-1.5 font-medium">{dc.fidelityTables}</th>
                <th className="px-2.5 py-1.5 font-medium">{dc.fidelityColScore}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {report.pages.map((p) => (
                <tr key={p.page}>
                  <td className="px-2.5 py-1 font-medium text-[var(--color-text)] tabular-nums">#{p.page}</td>
                  <td className="px-2.5 py-1">
                    <span className="rounded bg-[var(--color-primary)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-primary)]">
                      {p.modeUsed}
                      {p.ocrUsed ? ' +OCR' : ''}
                    </span>
                  </td>
                  <td className="px-2.5 py-1 text-[var(--color-text-muted)] tabular-nums">{p.images ?? 0}</td>
                  <td className="px-2.5 py-1 text-[var(--color-text-muted)] tabular-nums">{p.tables ?? 0}</td>
                  <td className="px-2.5 py-1 tabular-nums">
                    {p.similarityPct !== undefined ? (
                      <span
                        className={
                          p.similarityPct < 90
                            ? 'font-semibold text-amber-600 dark:text-amber-400'
                            : 'font-semibold text-[var(--color-primary)]'
                        }
                      >
                        {p.similarityPct}%
                      </span>
                    ) : (
                      <span className="text-[var(--color-text-muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {report.warnings.some((w) => w.includes('below 90%') || w.includes('mismatch')) && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{dc.fidelitySimilarity} &lt; 90%</span>
        </div>
      )}
    </div>
  );
}
