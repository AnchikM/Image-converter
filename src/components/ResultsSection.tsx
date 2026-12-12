import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Expand,
  LayoutGrid,
  List,
  Loader2,
  Trash2,
} from 'lucide-react';
import { formatTranslation, type TranslationSchema } from '../i18n';
import type { ConvertedImageItem } from '../types/converter';
import { calculateReductionPercent, formatBytes } from '../utils/imageGeometry';

interface ResultsSectionProps {
  results: ConvertedImageItem[];
  isProcessing: boolean;
  isZipping: boolean;
  t: TranslationSchema;
  onDownloadSingle: (item: ConvertedImageItem) => void;
  onDownloadAllZip: () => void;
  onDeleteResult: (id: string) => void;
  onClearAll: () => void;
  onPreview: (item: ConvertedImageItem) => void;
}

export function ResultsSection({
  results,
  isProcessing,
  isZipping,
  t,
  onDownloadSingle,
  onDownloadAllZip,
  onDeleteResult,
  onClearAll,
  onPreview,
}: ResultsSectionProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeVersionTab, setActiveVersionTab] = useState<string>('all');

  // Collect distinct output version groups in order of appearance
  const versionGroups: Array<{ id: string; name: string; count: number }> = [];
  const groupIndexMap = new Map<string, number>();
  for (const item of results) {
    const existingIdx = groupIndexMap.get(item.versionId);
    if (existingIdx !== undefined) {
      versionGroups[existingIdx].count += 1;
    } else {
      groupIndexMap.set(item.versionId, versionGroups.length);
      versionGroups.push({
        id: item.versionId,
        name: item.versionName,
        count: 1,
      });
    }
  }

  const hasMultipleVersions = versionGroups.length > 1;

  useEffect(() => {
    if (
      activeVersionTab !== 'all' &&
      !versionGroups.some((group) => group.id === activeVersionTab)
    ) {
      setActiveVersionTab('all');
    }
  }, [activeVersionTab, results.length]);

  if (results.length === 0) {
    return null;
  }

  const visibleResults =
    hasMultipleVersions && activeVersionTab !== 'all'
      ? results.filter((item) => item.versionId === activeVersionTab)
      : results;

  const successfulResults = results.filter((item) => item.status === 'success');
  const failedResults = results.filter((item) => item.status === 'error');

  const totalOriginalBytes = successfulResults.reduce((acc, item) => acc + item.originalSize, 0);
  const totalFinalBytes = successfulResults.reduce((acc, item) => acc + item.finalSize, 0);
  const totalReduction = calculateReductionPercent(totalOriginalBytes, totalFinalBytes);

  return (
    <section
      id="results-section"
      aria-labelledby="results-heading"
      className="anchikm-surface rounded-2xl border border-indigo-300/75 p-4 sm:p-5 backdrop-blur-md dark:border-indigo-300/25"
    >
      <div className="flex flex-col gap-3 pb-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2
            id="results-heading"
            className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50"
          >
            {t.results.title}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 font-mono-tabular dark:text-indigo-100/75">
            <span>{formatTranslation(t.results.convertedCount, { count: successfulResults.length })}</span>
            {failedResults.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-600 dark:text-rose-400">
                  {formatTranslation(t.results.failedCount, { count: failedResults.length })}
                </span>
              </>
            )}
            {successfulResults.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">
                  {formatBytes(totalOriginalBytes)} → {formatBytes(totalFinalBytes)}
                </span>
                {totalReduction !== null && (
                  <span className="whitespace-nowrap font-semibold text-emerald-700 dark:text-emerald-400">
                    (-{totalReduction}%)
                  </span>
                )}
              </>
            )}
          </p>
        </div>

        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <div
            role="group"
            aria-label={t.results.title}
            className="order-1 inline-flex shrink-0 items-center rounded-xl border border-indigo-200/85 bg-indigo-50/55 p-0.5 dark:border-indigo-300/25 dark:bg-[#0b132e]"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              aria-label={t.results.gridView}
              title={t.results.gridView}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-900 shadow-xs dark:bg-transparent dark:bg-gradient-to-r dark:from-violet-600/45 dark:to-sky-500/45 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-indigo-100/75 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.results.gridView}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              aria-label={t.results.listView}
              title={t.results.listView}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-900 shadow-xs dark:bg-transparent dark:bg-gradient-to-r dark:from-violet-600/45 dark:to-sky-500/45 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-indigo-100/75 dark:hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.results.listView}</span>
            </button>
          </div>

          {successfulResults.length > 0 && (
            <button
              type="button"
              disabled={isProcessing || isZipping}
              onClick={onDownloadAllZip}
              className="anchikm-btn-primary order-3 inline-flex min-h-[38px] w-full basis-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-center text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 sm:order-2 sm:w-auto sm:basis-auto"
            >
              {isZipping ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                  <span className="truncate">{t.results.buildingZip}</span>
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.results.downloadAllZip}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={isProcessing || isZipping}
            onClick={onClearAll}
            className="order-2 ms-auto inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-300/75 bg-white px-3 py-2 text-center text-xs font-medium whitespace-nowrap text-rose-600 transition-colors hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 sm:order-3 sm:ms-0 sm:px-3.5 dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-rose-300 dark:hover:border-rose-400/40 dark:hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.results.clearAll}</span>
          </button>
        </div>
      </div>

      {/* Compact version group tabs when multiple output versions are present */}
      {hasMultipleVersions && (
        <div
          role="tablist"
          aria-label={t.settings.versionsTitle}
          className="mb-3 flex flex-wrap items-center gap-1.5 border-t border-indigo-200/70 pt-3 dark:border-indigo-400/20"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeVersionTab === 'all'}
            onClick={() => setActiveVersionTab('all')}
            className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              activeVersionTab === 'all'
                ? 'border-indigo-400 bg-gradient-to-r from-violet-500/14 via-indigo-500/12 to-sky-500/16 text-indigo-900 dark:border-sky-400 dark:from-violet-500/25 dark:to-sky-500/25 dark:text-sky-100'
                : 'border-indigo-200/80 bg-indigo-50/50 text-slate-600 hover:bg-indigo-50 dark:border-indigo-300/20 dark:bg-[#10183a]/75 dark:text-indigo-100/80'
            }`}
          >
            {t.results.allVersionsTab} ({results.length})
          </button>

          {versionGroups.map((group) => {
            const active = activeVersionTab === group.id;
            return (
              <button
                key={group.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveVersionTab(group.id)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-indigo-400 bg-gradient-to-r from-violet-500/14 via-indigo-500/12 to-sky-500/16 text-indigo-900 dark:border-sky-400 dark:from-violet-500/25 dark:to-sky-500/25 dark:text-sky-100'
                    : 'border-indigo-200/80 bg-indigo-50/50 text-slate-600 hover:bg-indigo-50 dark:border-indigo-300/20 dark:bg-[#10183a]/75 dark:text-indigo-100/80'
                }`}
              >
                {group.name} ({group.count})
              </button>
            );
          })}
        </div>
      )}

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-3 border-t border-indigo-200/70 pt-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 dark:border-indigo-400/20">
          {visibleResults.map((item) => {
            if (item.status === 'error') {
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-rose-300/70 bg-rose-50/70 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <p className="truncate font-semibold">{item.outputName}</p>
                    </div>
                    {hasMultipleVersions && activeVersionTab === 'all' && (
                      <p className="mt-1 text-[10px] font-medium opacity-75">{item.versionName}</p>
                    )}
                    <p className="mt-2 text-[11px]">
                      {formatTranslation(t.results.conversionFailed, {
                        error: item.errorMessage || t.results.defaultError,
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteResult(item.id)}
                    aria-label={formatTranslation(t.results.deleteAria, { name: item.outputName })}
                    className="mt-2.5 inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-300/80 bg-white/80 px-2.5 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-100/70 whitespace-nowrap dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.results.delete}</span>
                  </button>
                </div>
              );
            }

            const reduction = calculateReductionPercent(item.originalSize, item.finalSize);

            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-indigo-200/80 bg-indigo-50/40 transition-colors hover:border-sky-300 dark:border-indigo-300/20 dark:bg-[#10183a]/85 dark:hover:border-sky-300/45"
              >
                <button
                  type="button"
                  onClick={() => onPreview(item)}
                  aria-label={formatTranslation(t.results.previewAria, { name: item.outputName })}
                  className="group relative flex h-52 w-full cursor-pointer items-center justify-center overflow-hidden border-b border-indigo-200/70 p-2 checkerboard-bg focus-visible:outline-2 focus-visible:outline-indigo-500 sm:h-auto sm:aspect-[4/3] dark:border-indigo-400/20"
                >
                  <img
                    src={item.thumbnailUrl}
                    alt={item.outputName}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  <span className="absolute end-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/60 text-white opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.outputName}
                      </p>
                      {hasMultipleVersions && activeVersionTab === 'all' && (
                        <span className="shrink-0 text-[10px] font-medium text-indigo-700 dark:text-sky-300">
                          {item.versionName}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 font-mono-tabular dark:text-indigo-100/70">
                      <span className="uppercase">{item.outputFormat}</span> · {item.outputWidth}×
                      {item.outputHeight}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 font-mono-tabular dark:text-indigo-100/70">
                      {formatBytes(item.originalSize)} → {formatBytes(item.finalSize)}
                      {reduction !== null && (
                        <span className="ms-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          (-{reduction}%)
                        </span>
                      )}
                    </p>

                    {item.targetSizeBytes !== undefined && (
                      <p
                        className={`mt-1 flex items-center gap-1 text-[10px] font-medium ${
                          item.targetSizeMet
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {item.targetSizeMet ? (
                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {formatTranslation(
                            item.targetSizeMet
                              ? t.results.targetMetBadge
                              : t.results.targetMissedBadge,
                            { target: formatBytes(item.targetSizeBytes) }
                          )}
                        </span>
                      </p>
                    )}

                    {item.warningMessage && (
                      <p className="mt-1 text-[10px] leading-tight text-amber-700 dark:text-amber-300">
                        {item.warningMessage}
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDownloadSingle(item)}
                      className="inline-flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-indigo-300/75 bg-white px-2.5 py-1 text-xs font-medium text-indigo-900 transition-colors hover:bg-indigo-50 whitespace-nowrap dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-sky-100 dark:hover:bg-indigo-500/20"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.results.download}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteResult(item.id)}
                      aria-label={formatTranslation(t.results.deleteAria, { name: item.outputName })}
                      title={t.results.delete}
                      className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-indigo-200/80 bg-white text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-indigo-400/25 dark:bg-indigo-500/10 dark:text-indigo-100/70 dark:hover:border-rose-400/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-indigo-200/60 border-t border-indigo-200/70 dark:divide-indigo-400/15 dark:border-indigo-400/20">
          {visibleResults.map((item) => {
            if (item.status === 'error') {
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2.5 py-3 text-xs text-rose-700 sm:flex-row sm:items-center sm:justify-between dark:text-rose-300"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-rose-300/70 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-950/30">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.outputName}
                      </p>
                      <p className="mt-0.5 text-[11px]">
                        {formatTranslation(t.results.conversionFailed, {
                          error: item.errorMessage || t.results.defaultError,
                        })}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteResult(item.id)}
                    aria-label={formatTranslation(t.results.deleteAria, { name: item.outputName })}
                    className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-300/80 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 whitespace-nowrap sm:shrink-0 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.results.delete}</span>
                  </button>
                </div>
              );
            }

            const reduction = calculateReductionPercent(item.originalSize, item.finalSize);

            return (
              <div
                key={item.id}
                className="flex flex-col gap-2.5 py-3 transition-colors hover:bg-indigo-50/40 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2.5 dark:hover:bg-indigo-500/5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onPreview(item)}
                    aria-label={formatTranslation(t.results.previewAria, { name: item.outputName })}
                    className="group relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-indigo-200/80 checkerboard-bg p-0.5 focus-visible:outline-2 focus-visible:outline-indigo-500 sm:h-12 sm:w-12 sm:rounded-lg dark:border-indigo-400/25"
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt={item.outputName}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-900/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                      <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.outputName}
                      </p>
                      {hasMultipleVersions && activeVersionTab === 'all' && (
                        <span className="shrink-0 text-[10px] font-medium text-indigo-700 dark:text-sky-300">
                          · {item.versionName}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 font-mono-tabular dark:text-indigo-100/70">
                      <span className="uppercase">{item.outputFormat}</span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">
                        {item.outputWidth} × {item.outputHeight} px
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">
                        {formatBytes(item.originalSize)} → {formatBytes(item.finalSize)}
                      </span>
                      {reduction !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap font-semibold text-emerald-700 dark:text-emerald-400">
                            -{reduction}%
                          </span>
                        </>
                      )}
                      {item.targetSizeBytes !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              item.targetSizeMet
                                ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                : 'font-medium text-amber-700 dark:text-amber-300'
                            }
                          >
                            {formatTranslation(
                              item.targetSizeMet
                                ? t.results.targetMetBadge
                                : t.results.targetMissedBadge,
                              { target: formatBytes(item.targetSizeBytes) }
                            )}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => onPreview(item)}
                    className="inline-flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-indigo-300/75 bg-white px-2.5 py-1 text-xs font-medium text-indigo-900 transition-colors hover:bg-indigo-50 whitespace-nowrap sm:flex-initial dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-sky-100 dark:hover:bg-indigo-500/20"
                  >
                    <Expand className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.results.preview}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadSingle(item)}
                    className="inline-flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-indigo-300/75 bg-white px-2.5 py-1 text-xs font-medium text-indigo-900 transition-colors hover:bg-indigo-50 whitespace-nowrap sm:flex-initial dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-sky-100 dark:hover:bg-indigo-500/20"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.results.download}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteResult(item.id)}
                    aria-label={formatTranslation(t.results.deleteAria, { name: item.outputName })}
                    title={t.results.delete}
                    className="inline-flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 whitespace-nowrap sm:flex-initial dark:border-indigo-400/25 dark:bg-indigo-500/10 dark:text-indigo-100/80 dark:hover:border-rose-400/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.results.delete}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
