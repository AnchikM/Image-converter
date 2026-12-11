import { useRef } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { formatTranslation, type TranslationSchema } from '../i18n';
import type {
  BatchProgress,
  ConversionSettings,
  OutputFormat,
  PresetId,
  ResizeMode,
} from '../types/converter';
import {
  MAX_IMAGE_DIMENSION,
  PRESET_DIMENSIONS,
  detectPreset,
  parseDimensionInput,
} from '../utils/imageGeometry';

interface SettingsPanelProps {
  settings: ConversionSettings;
  imageCount: number;
  hasResults: boolean;
  progress: BatchProgress;
  t: TranslationSchema;
  onChangeSettings: (next: ConversionSettings) => void;
  onConvert: () => void;
}

function ResizeModeIcon({ mode }: { mode: ResizeMode }) {
  if (mode === 'fit') {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect
          x="2.5"
          y="3.5"
          width="15"
          height="13"
          rx="2"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="2.2 1.8"
          opacity="0.6"
        />
        <rect
          x="5.5"
          y="5.5"
          width="9"
          height="9"
          rx="1.2"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (mode === 'crop') {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect
          x="1.5"
          y="5.5"
          width="17"
          height="9"
          rx="1.2"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="2 1.8"
          opacity="0.55"
        />
        <rect
          x="4.5"
          y="3.5"
          width="11"
          height="13"
          rx="1.5"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      </svg>
    );
  }

  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect
        x="2.5"
        y="3.5"
        width="15"
        height="13"
        rx="1.8"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5.5 10H14.5M5.5 10L7.5 8M5.5 10L7.5 12M14.5 10L12.5 8M14.5 10L12.5 12"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SettingsPanel({
  settings,
  imageCount,
  hasResults,
  progress,
  t,
  onChangeSettings,
  onConvert,
}: SettingsPanelProps) {
  const widthInputRef = useRef<HTMLInputElement | null>(null);
  const activePreset = detectPreset(settings.widthInput, settings.heightInput);
  const parsedWidth = parseDimensionInput(settings.widthInput);
  const parsedHeight = parseDimensionInput(settings.heightInput);
  const bothDimensionsSet = parsedWidth !== null && parsedHeight !== null;

  const presetItems: Array<{ id: PresetId; label: string; hint: string }> = [
    { id: 'standard', label: t.settings.presetStandard, hint: t.settings.presetStandardHint },
    { id: 'thumbnail', label: t.settings.presetThumbnail, hint: t.settings.presetThumbnailHint },
    { id: 'original', label: t.settings.presetOriginal, hint: t.settings.presetOriginalHint },
    { id: 'custom', label: t.settings.presetCustom, hint: t.settings.presetCustomHint },
  ];

  const resizeModes: Array<{ id: ResizeMode; label: string; description: string }> = [
    { id: 'fit', label: t.settings.modeFit, description: t.settings.modeFitDesc },
    { id: 'crop', label: t.settings.modeCrop, description: t.settings.modeCropDesc },
    { id: 'stretch', label: t.settings.modeStretch, description: t.settings.modeStretchDesc },
  ];

  const handleSelectPreset = (preset: PresetId) => {
    if (preset === 'custom') {
      widthInputRef.current?.focus();
      return;
    }
    const presetDims = PRESET_DIMENSIONS[preset];
    onChangeSettings({
      ...settings,
      widthInput: presetDims.width,
      heightInput: presetDims.height,
    });
  };

  const handleDimensionChange = (field: 'widthInput' | 'heightInput', value: string) => {
    const cleaned = value.replace(/[^0-9]/g, '');
    onChangeSettings({
      ...settings,
      [field]: cleaned,
    });
  };

  const getSizingBehaviorSummary = (): string => {
    if (parsedWidth !== null && parsedHeight !== null) {
      const modeDesc = resizeModes.find((m) => m.id === settings.resizeMode)?.description ?? '';
      return formatTranslation(t.settings.summaryBoth, {
        width: parsedWidth,
        height: parsedHeight,
        mode: modeDesc,
      });
    }
    if (parsedWidth !== null && parsedHeight === null) {
      return formatTranslation(t.settings.summaryWidthOnly, { width: parsedWidth });
    }
    if (parsedWidth === null && parsedHeight !== null) {
      return formatTranslation(t.settings.summaryHeightOnly, { height: parsedHeight });
    }
    return t.settings.summaryOriginal;
  };

  const getFormatHint = (format: OutputFormat): string => {
    switch (format) {
      case 'webp':
        return t.settings.formatWebpHint;
      case 'png':
        return t.settings.formatPngHint;
      case 'jpg':
        return t.settings.formatJpgHint;
    }
  };

  const progressPercent =
    progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0;

  return (
    <section
      id="settings-section"
      aria-labelledby="settings-heading"
      className="rounded-2xl border border-purple-200/80 bg-white/85 p-4 sm:p-5 shadow-xs backdrop-blur-sm dark:border-purple-500/25 dark:bg-[#14102b]/85"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2
            id="settings-heading"
            className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50"
          >
            {t.settings.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-purple-200/70">
            {t.settings.subtitle}
          </p>
        </div>
        {imageCount > 0 && (
          <span className="text-xs font-medium text-purple-700 font-mono-tabular dark:text-purple-300">
            {formatTranslation(t.settings.queuedCount, { count: imageCount })}
          </span>
        )}
      </div>

      {/* Presets */}
      <div className="mt-4">
        <span className="block text-xs font-medium text-slate-700 dark:text-purple-100/90">
          {t.settings.presetsLabel}
        </span>
        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {presetItems.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={progress.isProcessing}
                onClick={() => handleSelectPreset(preset.id)}
                className={`flex min-h-[42px] cursor-pointer flex-col items-start justify-center rounded-xl border px-2.5 py-1.5 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isActive
                    ? 'border-purple-500 bg-purple-500/12 text-purple-800 dark:border-purple-400 dark:bg-purple-500/20 dark:text-purple-100'
                    : 'border-purple-200/80 bg-purple-50/40 text-slate-700 hover:border-purple-300 hover:bg-purple-50 dark:border-purple-500/20 dark:bg-[#1a1538]/70 dark:text-slate-200 dark:hover:border-purple-400/45'
                }`}
              >
                <span className="text-xs font-semibold whitespace-nowrap">{preset.label}</span>
                <span className="text-[11px] opacity-75 font-mono-tabular whitespace-nowrap">
                  {preset.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Width & Height Fields */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor="resize-width"
            className="block text-xs font-medium text-slate-700 dark:text-purple-100/90"
          >
            {t.settings.widthLabel}
          </label>
          <input
            ref={widthInputRef}
            id="resize-width"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_IMAGE_DIMENSION}
            placeholder={t.settings.autoPlaceholder}
            disabled={progress.isProcessing}
            value={settings.widthInput}
            onChange={(event) => handleDimensionChange('widthInput', event.target.value)}
            className="mt-1 block w-full min-h-[38px] rounded-xl border border-purple-200/90 bg-white px-3 py-1.5 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-purple-500/30 dark:bg-[#0e0b22] dark:text-slate-100 dark:placeholder:text-purple-300/40"
          />
        </div>

        <div>
          <label
            htmlFor="resize-height"
            className="block text-xs font-medium text-slate-700 dark:text-purple-100/90"
          >
            {t.settings.heightLabel}
          </label>
          <input
            id="resize-height"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_IMAGE_DIMENSION}
            placeholder={t.settings.autoPlaceholder}
            disabled={progress.isProcessing}
            value={settings.heightInput}
            onChange={(event) => handleDimensionChange('heightInput', event.target.value)}
            className="mt-1 block w-full min-h-[38px] rounded-xl border border-purple-200/90 bg-white px-3 py-1.5 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-purple-500/30 dark:bg-[#0e0b22] dark:text-slate-100 dark:placeholder:text-purple-300/40"
          />
        </div>
      </div>

      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-purple-200/65">
        {getSizingBehaviorSummary()}
      </p>

      {/* Resize Mode with Visual Icons */}
      {bothDimensionsSet && (
        <div className="mt-3.5">
          <span className="block text-xs font-medium text-slate-700 dark:text-purple-100/90">
            {t.settings.resizeModeLabel}
          </span>
          <div
            role="radiogroup"
            aria-label={t.settings.resizeModeLabel}
            className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-purple-200/70 bg-purple-50/50 p-1 dark:border-purple-500/20 dark:bg-[#0e0b22]/80"
          >
            {resizeModes.map((mode) => {
              const isSelected = settings.resizeMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  title={mode.description}
                  disabled={progress.isProcessing}
                  onClick={() => onChangeSettings({ ...settings, resizeMode: mode.id })}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-purple-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSelected
                      ? 'border border-purple-400/70 bg-white text-purple-800 shadow-xs dark:border-purple-400/40 dark:bg-purple-500/25 dark:text-purple-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-purple-200/70 dark:hover:text-white'
                  }`}
                >
                  <ResizeModeIcon mode={mode.id} />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Format & Quality */}
      <div className="mt-3.5 border-t border-purple-200/60 pt-3.5 dark:border-purple-500/20">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div>
            <label
              htmlFor="output-format"
              className="block text-xs font-medium text-slate-700 dark:text-purple-100/90"
            >
              {t.settings.outputFormatLabel}
            </label>
            <select
              id="output-format"
              disabled={progress.isProcessing}
              value={settings.outputFormat}
              onChange={(event) =>
                onChangeSettings({
                  ...settings,
                  outputFormat: event.target.value as OutputFormat,
                })
              }
              className="mt-1 block w-full min-h-[38px] cursor-pointer rounded-xl border border-purple-200/90 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-purple-500/30 dark:bg-[#0e0b22] dark:text-slate-100"
            >
              <option value="webp">WebP</option>
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="output-quality"
                className="block text-xs font-medium text-slate-700 dark:text-purple-100/90"
              >
                {t.settings.qualityLabel}
              </label>
              <span className="text-xs font-semibold text-purple-700 font-mono-tabular dark:text-purple-300">
                {settings.outputFormat === 'png' ? t.settings.lossless : `${settings.quality}%`}
              </span>
            </div>
            <input
              id="output-quality"
              type="range"
              min={1}
              max={100}
              step={1}
              disabled={progress.isProcessing || settings.outputFormat === 'png'}
              value={settings.outputFormat === 'png' ? 100 : settings.quality}
              onChange={(event) =>
                onChangeSettings({
                  ...settings,
                  quality: Number(event.target.value),
                })
              }
              className="mt-3 block w-full cursor-pointer accent-purple-600 disabled:cursor-not-allowed disabled:opacity-40 dark:accent-fuchsia-400"
            />
          </div>
        </div>

        <p className="mt-2 text-[11px] text-slate-500 dark:text-purple-200/65">
          {getFormatHint(settings.outputFormat)}
        </p>
      </div>

      {/* Primary Convert Action directly below settings */}
      <div id="convert-section" className="mt-4 border-t border-purple-200/60 pt-4 dark:border-purple-500/20">
        <button
          type="button"
          disabled={imageCount === 0 || progress.isProcessing}
          onClick={onConvert}
          className="anchikm-btn-primary inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none dark:disabled:bg-purple-950/60 dark:disabled:text-purple-300/40"
        >
          {progress.isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{t.settings.converting}</span>
            </>
          ) : (
            <>
              <span>{hasResults ? t.settings.reconvertButton : t.settings.convertButton}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </>
          )}
        </button>

        {progress.isProcessing && (
          <div className="mt-3 space-y-1.5" aria-live="polite">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-purple-200/80">
              <span className="truncate">{progress.currentFileName || t.settings.processingBatch}</span>
              <span className="shrink-0 font-semibold font-mono-tabular">
                {progress.processed} / {progress.total}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-purple-100 dark:bg-purple-950/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-pink-500 transition-all duration-150"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {!progress.isProcessing && hasResults && (
          <p className="mt-2.5 text-[11px] text-slate-500 dark:text-purple-200/65">
            {t.settings.reconvertHint}
          </p>
        )}
      </div>
    </section>
  );
}
