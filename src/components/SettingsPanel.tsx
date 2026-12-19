import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Loader2 } from 'lucide-react';
import { formatTranslation, type TranslationSchema } from '../i18n';
import type {
  BatchProgress,
  ConversionSettings,
  OutputFormat,
  ResizeMode,
  SizingMode,
  TargetSizeUnit,
  UploadedImageItem,
  UserPreset,
} from '../types/converter';
import {
  FORMAT_META,
  MAX_IMAGE_DIMENSION,
  formatSupportsQuality,
  getActiveOutputVersions,
  parseDimensionInput,
} from '../utils/imageGeometry';
import { detectAvifEncodeSupport } from '../utils/imageProcessor';
import { BatchExtrasSections } from './BatchExtrasSections';
import { OutputFormatSelect } from './OutputFormatSelect';
import { PresetControls } from './PresetControls';

interface SettingsPanelProps {
  settings: ConversionSettings;
  activeUserPresetId: string | null;
  isPresetModified: boolean;
  userPresets: UserPreset[];
  uploadedImages: UploadedImageItem[];
  hasResults: boolean;
  hasOutdatedResults: boolean;
  progress: BatchProgress;
  t: TranslationSchema;
  onChangeSettings: (next: ConversionSettings) => void;
  onSelectBuiltInPreset: (mode: SizingMode) => void;
  onSelectUserPreset: (preset: UserPreset) => void;
  onSaveNewPreset: (name: string) => void;
  onUpdateActivePreset: () => void;
  onRenameUserPreset: (id: string, nextName: string) => void;
  onDeleteUserPreset: (id: string) => void;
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
  activeUserPresetId,
  isPresetModified,
  userPresets,
  uploadedImages,
  hasResults,
  hasOutdatedResults,
  progress,
  t,
  onChangeSettings,
  onSelectBuiltInPreset,
  onSelectUserPreset,
  onSaveNewPreset,
  onUpdateActivePreset,
  onRenameUserPreset,
  onDeleteUserPreset,
  onConvert,
}: SettingsPanelProps) {
  const widthInputRef = useRef<HTMLInputElement | null>(null);
  const [avifSupported, setAvifSupported] = useState<boolean>(true);

  const imageCount = uploadedImages.length;
  const activeUserPreset = activeUserPresetId
    ? userPresets.find((p) => p.id === activeUserPresetId) ?? null
    : null;
  const activePresetName =
    activeUserPreset && !isPresetModified ? activeUserPreset.name : null;
  const activeVersions = getActiveOutputVersions(
    settings,
    userPresets,
    activePresetName,
    t.settings.presetOriginal
  );
  const expectedTotalOutputs = imageCount * activeVersions.length;
  const hasAnimatedInputs = uploadedImages.some((item) => Boolean(item.isAnimated));

  const anyVersionUsesAvif = activeVersions.some((v) => v.outputFormat === 'avif');
  const anyVersionUsesGif = activeVersions.some((v) => v.outputFormat === 'gif');

  useEffect(() => {
    if (!anyVersionUsesAvif) return;
    let cancelled = false;
    detectAvifEncodeSupport().then((supported) => {
      if (!cancelled) {
        setAvifSupported(supported);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [anyVersionUsesAvif]);

  const isOriginalMode = settings.sizingMode === 'original';
  const parsedWidth = isOriginalMode ? null : parseDimensionInput(settings.widthInput);
  const parsedHeight = isOriginalMode ? null : parseDimensionInput(settings.heightInput);
  const bothDimensionsSet = !isOriginalMode && parsedWidth !== null && parsedHeight !== null;

  const resizeModes: Array<{ id: ResizeMode; label: string; description: string }> = [
    { id: 'fit', label: t.settings.modeFit, description: t.settings.modeFitDesc },
    { id: 'crop', label: t.settings.modeCrop, description: t.settings.modeCropDesc },
    { id: 'stretch', label: t.settings.modeStretch, description: t.settings.modeStretchDesc },
  ];

  const handleDimensionChange = (field: 'widthInput' | 'heightInput', value: string) => {
    const cleaned = value.replace(/[^0-9]/g, '');
    onChangeSettings({
      ...settings,
      sizingMode: 'custom',
      [field]: cleaned,
    });
  };

  const getSizingBehaviorSummary = (): string => {
    if (isOriginalMode) {
      return t.settings.summaryOriginal;
    }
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
      case 'gif':
        return t.settings.formatGifHint;
      case 'pdf':
        return t.settings.formatPdfHint;
      case 'svg':
        return t.settings.formatSvgHint;
      case 'avif':
        return t.settings.formatAvifHint;
      case 'ico':
        return t.settings.formatIcoHint;
      case 'bmp':
        return t.settings.formatBmpHint;
      case 'tiff':
        return t.settings.formatTiffHint;
    }
  };

  const supportsQuality = formatSupportsQuality(settings.outputFormat);
  const icoPresetKey =
    settings.icoSizes.length === 0
      ? 'custom'
      : settings.icoSizes.length > 3
        ? 'full'
        : 'favicon';

  const progressPercent =
    progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0;

  return (
    <section
      id="settings-section"
      aria-labelledby="settings-heading"
      className="anchikm-surface rounded-2xl border border-indigo-300/75 p-4 sm:p-5 backdrop-blur-md dark:border-indigo-300/25"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2
            id="settings-heading"
            className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50"
          >
            {t.settings.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-indigo-100/75">
            {t.settings.subtitle}
          </p>
        </div>
        {imageCount > 0 && (
          <span className="text-xs font-medium text-indigo-700 font-mono-tabular dark:text-sky-300">
            {formatTranslation(t.settings.queuedCount, { count: imageCount })}
          </span>
        )}
      </div>

      {/* Presets Dropdown + Save Preset */}
      <PresetControls
        sizingMode={settings.sizingMode}
        activeUserPresetId={activeUserPresetId}
        isModified={isPresetModified}
        userPresets={userPresets}
        disabled={progress.isProcessing}
        t={t}
        onSelectBuiltIn={(mode) => {
          onSelectBuiltInPreset(mode);
          if (mode === 'custom') {
            setTimeout(() => widthInputRef.current?.focus(), 20);
          }
        }}
        onSelectUserPreset={onSelectUserPreset}
        onSaveNewPreset={onSaveNewPreset}
        onUpdateActivePreset={onUpdateActivePreset}
        onRenameUserPreset={onRenameUserPreset}
        onDeleteUserPreset={onDeleteUserPreset}
      />

      {/* Width & Height Fields */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor="resize-width"
            className="block text-xs font-medium text-slate-700 dark:text-indigo-100/90"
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
            placeholder={
              isOriginalMode ? t.settings.originalPlaceholder : t.settings.autoPlaceholder
            }
            disabled={progress.isProcessing || isOriginalMode}
            value={isOriginalMode ? '' : settings.widthInput}
            onChange={(event) => handleDimensionChange('widthInput', event.target.value)}
            className="mt-1 block w-full min-h-[38px] rounded-xl border border-indigo-200/90 bg-white px-3 py-1.5 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-55 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100 dark:placeholder:text-indigo-200/45"
          />
        </div>

        <div>
          <label
            htmlFor="resize-height"
            className="block text-xs font-medium text-slate-700 dark:text-indigo-100/90"
          >
            {t.settings.heightLabel}
          </label>
          <input
            id="resize-height"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_IMAGE_DIMENSION}
            placeholder={
              isOriginalMode ? t.settings.originalPlaceholder : t.settings.autoPlaceholder
            }
            disabled={progress.isProcessing || isOriginalMode}
            value={isOriginalMode ? '' : settings.heightInput}
            onChange={(event) => handleDimensionChange('heightInput', event.target.value)}
            className="mt-1 block w-full min-h-[38px] rounded-xl border border-indigo-200/90 bg-white px-3 py-1.5 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-55 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100 dark:placeholder:text-indigo-200/45"
          />
        </div>
      </div>

      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-indigo-100/65">
        {getSizingBehaviorSummary()}
      </p>

      {/* Resize Mode with Visual Icons */}
      {bothDimensionsSet && (
        <div className="mt-3.5">
          <span className="block text-xs font-medium text-slate-700 dark:text-indigo-100/90">
            {t.settings.resizeModeLabel}
          </span>
          <div
            role="radiogroup"
            aria-label={t.settings.resizeModeLabel}
            className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-indigo-200/85 bg-indigo-50/55 p-1 dark:border-indigo-300/20 dark:bg-[#0b132e]/90"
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
                  className={`inline-flex min-h-[36px] min-w-0 cursor-pointer items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium transition-colors sm:gap-1.5 sm:px-2 sm:text-xs focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSelected
                      ? 'border border-indigo-400/70 bg-white text-indigo-900 shadow-xs dark:border-sky-400/55 dark:bg-transparent dark:bg-gradient-to-r dark:from-violet-600/45 dark:via-indigo-500/40 dark:to-sky-500/45 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-indigo-100/75 dark:hover:text-white'
                  }`}
                >
                  <ResizeModeIcon mode={mode.id} />
                  <span className="truncate">{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Format & Quality / Target File Size */}
      <div className="mt-3.5 border-t border-indigo-200/70 pt-3.5 dark:border-indigo-400/20">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div>
            <label
              htmlFor="output-format"
              className="block text-xs font-medium text-slate-700 dark:text-indigo-100/90"
            >
              {t.settings.outputFormatLabel}
            </label>
            <OutputFormatSelect
              id="output-format"
              disabled={progress.isProcessing}
              value={settings.outputFormat}
              t={t}
              onChange={(nextFormat) =>
                onChangeSettings({
                  ...settings,
                  outputFormat: nextFormat,
                })
              }
            />
          </div>

          <div>
            {supportsQuality ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label={t.settings.qualityLabel}
                    className="inline-flex max-w-full rounded-lg border border-indigo-200/85 bg-indigo-50/60 p-0.5 text-[11px] dark:border-indigo-300/25 dark:bg-[#0b132e]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={settings.optimizationMode === 'quality'}
                      disabled={progress.isProcessing}
                      onClick={() =>
                        onChangeSettings({ ...settings, optimizationMode: 'quality' })
                      }
                      className={`cursor-pointer rounded-md px-2 py-0.5 font-medium transition-colors ${
                        settings.optimizationMode === 'quality'
                          ? 'bg-white text-indigo-900 shadow-2xs dark:bg-transparent dark:bg-gradient-to-r dark:from-violet-600/45 dark:to-sky-500/45 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-indigo-100/75'
                      }`}
                    >
                      {t.settings.qualityLabel}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={settings.optimizationMode === 'targetSize'}
                      disabled={progress.isProcessing}
                      onClick={() =>
                        onChangeSettings({ ...settings, optimizationMode: 'targetSize' })
                      }
                      className={`cursor-pointer rounded-md px-2 py-0.5 font-medium transition-colors ${
                        settings.optimizationMode === 'targetSize'
                          ? 'bg-white text-indigo-900 shadow-2xs dark:bg-transparent dark:bg-gradient-to-r dark:from-violet-600/45 dark:to-sky-500/45 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-indigo-100/75'
                      }`}
                    >
                      {t.settings.targetSizeLabel}
                    </button>
                  </div>

                  {settings.optimizationMode === 'quality' && (
                    <span className="text-xs font-semibold text-indigo-700 font-mono-tabular dark:text-sky-300">
                      {settings.quality}%
                    </span>
                  )}
                </div>

                {settings.optimizationMode === 'quality' ? (
                  <input
                    id="output-quality"
                    type="range"
                    min={1}
                    max={100}
                    step={1}
                    disabled={progress.isProcessing}
                    value={settings.quality}
                    onChange={(event) =>
                      onChangeSettings({
                        ...settings,
                        quality: Number(event.target.value),
                      })
                    }
                    className="mt-3 block w-full cursor-pointer accent-indigo-600 disabled:cursor-not-allowed disabled:opacity-40 dark:accent-sky-400"
                  />
                ) : (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <input
                      id="target-file-size"
                      type="number"
                      min={1}
                      step="any"
                      disabled={progress.isProcessing}
                      value={settings.targetSizeValue}
                      aria-label={t.settings.targetSizeMaxLabel}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          targetSizeValue: e.target.value,
                        })
                      }
                      className="min-h-[36px] min-w-0 flex-1 rounded-xl border border-indigo-200/90 bg-white px-2.5 py-1 text-sm font-mono-tabular text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100"
                    />
                    <select
                      disabled={progress.isProcessing}
                      value={settings.targetSizeUnit}
                      aria-label={t.settings.targetSizeUnitLabel}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          targetSizeUnit: e.target.value as TargetSizeUnit,
                        })
                      }
                      className="min-h-[36px] cursor-pointer rounded-xl border border-indigo-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100"
                    >
                      <option value="KB">KB</option>
                      <option value="MB">MB</option>
                    </select>
                  </div>
                )}
              </>
            ) : settings.outputFormat === 'ico' ? (
              <div>
                <label
                  htmlFor="ico-size-preset"
                  className="block text-xs font-medium text-slate-700 dark:text-indigo-100/90"
                >
                  {t.settings.icoSizesLabel}
                </label>
                <select
                  id="ico-size-preset"
                  disabled={progress.isProcessing}
                  value={icoPresetKey}
                  onChange={(e) => {
                    const val = e.target.value;
                    const icoSizes =
                      val === 'favicon'
                        ? [16, 32, 48]
                        : val === 'full'
                          ? [16, 32, 48, 64, 128, 256]
                          : [];
                    onChangeSettings({ ...settings, icoSizes });
                  }}
                  className="mt-1 block w-full min-h-[38px] cursor-pointer rounded-xl border border-indigo-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100"
                >
                  <option value="favicon">{t.settings.icoFaviconSet}</option>
                  <option value="full">{t.settings.icoFullSet}</option>
                  <option value="custom">{t.settings.icoCustomSize}</option>
                </select>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <span className="block text-xs font-medium text-slate-700 dark:text-indigo-100/90">
                    {t.settings.qualityLabel}
                  </span>
                  <span className="text-xs font-semibold text-indigo-700 font-mono-tabular dark:text-sky-300">
                    {settings.outputFormat === 'gif'
                      ? t.settings.palette256
                      : FORMAT_META[settings.outputFormat].supportsTransparency
                        ? t.settings.lossless
                        : t.settings.qualityUnsupportedBadge}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full rounded-full bg-indigo-100/90 dark:bg-indigo-950/70" />
              </div>
            )}
          </div>
        </div>

        <p className="mt-2 text-[11px] text-slate-500 dark:text-indigo-100/65">
          {supportsQuality && settings.optimizationMode === 'targetSize'
            ? t.settings.targetSizeHint
            : getFormatHint(settings.outputFormat)}
        </p>

        {/* Browser AVIF capability warning */}
        {anyVersionUsesAvif && !avifSupported && (
          <div
            role="alert"
            className="mt-2 flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50/90 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.settings.formatAvifUnsupported}</span>
          </div>
        )}

        {/* Animated GIF warning */}
        {anyVersionUsesGif && hasAnimatedInputs && (
          <div
            role="status"
            className="mt-2 flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50/90 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.settings.gifAnimatedWarning}</span>
          </div>
        )}
      </div>

      {/* Collapsible Advanced Batch Controls (all collapsed by default) */}
      <BatchExtrasSections
        settings={settings}
        userPresets={userPresets}
        activeUserPresetId={activeUserPresetId}
        isPresetModified={isPresetModified}
        firstUploadedImage={uploadedImages[0] ?? null}
        uploadedImages={uploadedImages}
        disabled={progress.isProcessing}
        t={t}
        onChangeSettings={onChangeSettings}
      />

      {/* Primary Convert Action directly below settings */}
      <div
        id="convert-section"
        className="mt-4 border-t border-indigo-200/70 pt-4 dark:border-indigo-400/20"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={imageCount === 0 || progress.isProcessing}
            onClick={onConvert}
            className="anchikm-btn-primary inline-flex min-h-[44px] min-w-[180px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-100/80 disabled:text-indigo-400 dark:disabled:bg-[#18224c] dark:disabled:text-indigo-200/45"
          >
            {progress.isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t.settings.converting}</span>
              </>
            ) : (
              <>
                <span>
                  {hasResults ? t.settings.reconvertButton : t.settings.convertButton}
                </span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </>
            )}
          </button>

          {activeVersions.length > 1 && imageCount > 0 && !progress.isProcessing && (
            <span className="shrink-0 rounded-xl border border-indigo-300/75 bg-indigo-50/75 px-3 py-2.5 text-xs font-semibold text-indigo-900 font-mono-tabular dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-sky-200">
              {formatTranslation(t.settings.expectedTotalBadge, {
                count: expectedTotalOutputs,
              })}
            </span>
          )}
        </div>

        {progress.isProcessing && (
          <div className="mt-3 space-y-1.5" aria-live="polite">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-indigo-100/80">
              <span className="truncate">
                {progress.currentFileName || t.settings.processingBatch}
              </span>
              <span className="shrink-0 font-semibold font-mono-tabular">
                {progress.processed} / {progress.total}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-400 to-sky-400 transition-all duration-150"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {!progress.isProcessing && hasResults && (
          hasOutdatedResults ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-2.5 flex min-h-[2rem] items-start gap-1.5 text-[11px] leading-snug font-medium text-amber-700 dark:text-amber-300"
            >
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>{t.settings.outdatedResultsWarning}</span>
            </div>
          ) : (
            <p className="mt-2.5 min-h-[2rem] text-[11px] leading-snug text-slate-500 dark:text-indigo-100/65">
              {t.settings.reconvertHint}
            </p>
          )
        )}
      </div>
    </section>
  );
}
