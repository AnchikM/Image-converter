import { useState, type ReactNode } from 'react';
import {
  ChevronDown,
  FileText,
  FlipHorizontal2,
  FlipVertical2,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
} from 'lucide-react';
import { formatTranslation, type TranslationSchema } from '../i18n';
import type {
  BatchRenameConfig,
  BatchTransformConfig,
  ConversionSettings,
  OutputVersionConfig,
  RotateAngle,
  UploadedImageItem,
  UserPreset,
} from '../types/converter';
import {
  ORIGINAL_COPY_PRESET_ID,
  buildRenamedBaseFilename,
  formatSupportsQuality,
  getExtensionForFormat,
  resolveOutputVersion,
} from '../utils/imageGeometry';

interface CollapsibleSectionProps {
  icon: ReactNode;
  title: string;
  activeSummary?: string | null;
  children: ReactNode;
}

function CollapsibleSection({
  icon,
  title,
  activeSummary,
  children,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/45 dark:border-indigo-300/25 dark:bg-[#10183a]/80">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-start transition-colors hover:bg-indigo-100/40 dark:hover:bg-indigo-500/10"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="text-indigo-600 dark:text-sky-300 shrink-0">{icon}</span>
          <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
            {title}
          </span>
          {!isOpen && activeSummary && (
            <span className="truncate text-[11px] font-medium text-indigo-700 dark:text-sky-300">
              · {activeSummary}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-indigo-600 transition-transform duration-150 dark:text-sky-300 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="border-t border-indigo-200/75 px-3 py-3 dark:border-indigo-400/20">
          {children}
        </div>
      )}
    </div>
  );
}

interface BatchExtrasSectionsProps {
  settings: ConversionSettings;
  userPresets: UserPreset[];
  activeUserPresetId: string | null;
  isPresetModified: boolean;
  firstUploadedImage: UploadedImageItem | null;
  uploadedImages: UploadedImageItem[];
  disabled?: boolean;
  t: TranslationSchema;
  onChangeSettings: (next: ConversionSettings) => void;
}

export function BatchExtrasSections({
  settings,
  userPresets,
  activeUserPresetId,
  isPresetModified,
  firstUploadedImage,
  uploadedImages,
  disabled = false,
  t,
  onChangeSettings,
}: BatchExtrasSectionsProps) {
  const activePreset = activeUserPresetId
    ? userPresets.find((p) => p.id === activeUserPresetId) ?? null
    : null;
  const activePresetName = activePreset && !isPresetModified ? activePreset.name : null;

  const activeVersionCount =
    settings.multipleVersionsEnabled && settings.extraVersions.length > 0
      ? 1 + settings.extraVersions.length
      : 1;

  const versionsSummary =
    activeVersionCount > 1
      ? formatTranslation(t.settings.versionsSummary, { count: activeVersionCount })
      : null;

  const previewSampleInputs =
    uploadedImages.length > 0
      ? uploadedImages.slice(0, 3).map((item) => item.name)
      : ['tarot_card.png', 'moon_phase.jpg', 'star_light.webp'];

  const renamePreviewList = previewSampleInputs.map((name, idx) => {
    const base = buildRenamedBaseFilename(name, idx, settings.rename);
    return `${base}.${getExtensionForFormat(settings.outputFormat)}`;
  });

  const renameSummary = settings.rename.enabled ? renamePreviewList[0] : null;

  const transformParts: string[] = [];
  if (settings.transform.rotate !== 0) {
    transformParts.push(`${settings.transform.rotate}°`);
  }
  if (settings.transform.flipHorizontal) {
    transformParts.push(t.settings.transformFlipHShort);
  }
  if (settings.transform.flipVertical) {
    transformParts.push(t.settings.transformFlipVShort);
  }
  const transformSummary = transformParts.length > 0 ? transformParts.join(' · ') : null;

  const createCopyFromPresetId = (presetId: string): OutputVersionConfig => {
    if (presetId === ORIGINAL_COPY_PRESET_ID) {
      return {
        id: `ver-${crypto.randomUUID()}`,
        presetId: ORIGINAL_COPY_PRESET_ID,
        name: t.settings.presetOriginal,
        sizingMode: 'original',
        widthInput: '',
        heightInput: '',
        resizeMode: settings.resizeMode,
        outputFormat: settings.outputFormat,
        quality: settings.quality,
        optimizationMode: settings.optimizationMode,
        targetSizeValue: settings.targetSizeValue,
        targetSizeUnit: settings.targetSizeUnit,
        icoSizes: settings.icoSizes,
      };
    }

    const preset = userPresets.find((p) => p.id === presetId);
    if (preset) {
      return {
        id: `ver-${crypto.randomUUID()}`,
        presetId: preset.id,
        name: preset.name,
        sizingMode: preset.settings.sizingMode,
        widthInput: preset.settings.widthInput,
        heightInput: preset.settings.heightInput,
        resizeMode: preset.settings.resizeMode,
        outputFormat: preset.settings.outputFormat,
        quality: preset.settings.quality,
        optimizationMode: preset.settings.optimizationMode,
        targetSizeValue: preset.settings.targetSizeValue,
        targetSizeUnit: preset.settings.targetSizeUnit,
        icoSizes: preset.settings.icoSizes,
      };
    }

    return createCopyFromPresetId(ORIGINAL_COPY_PRESET_ID);
  };

  const pickDefaultPresetId = (): string => {
    const usedIds = new Set(
      settings.extraVersions.map((v) => v.presetId).filter((id): id is string => Boolean(id))
    );
    if (activePresetName && activeUserPresetId) {
      usedIds.add(activeUserPresetId);
    }
    const unusedPreset = userPresets.find((p) => !usedIds.has(p.id));
    if (unusedPreset) return unusedPreset.id;
    if (userPresets.length > 0) return userPresets[0].id;
    return ORIGINAL_COPY_PRESET_ID;
  };

  const handleAddVersion = () => {
    const chosenPresetId = pickDefaultPresetId();
    const newVersion = createCopyFromPresetId(chosenPresetId);

    onChangeSettings({
      ...settings,
      multipleVersionsEnabled: true,
      extraVersions: [...settings.extraVersions, newVersion],
    });
  };

  const handleSelectCopyPreset = (copyId: string, nextPresetId: string) => {
    const nextConfig = createCopyFromPresetId(nextPresetId);
    onChangeSettings({
      ...settings,
      extraVersions: settings.extraVersions.map((v) =>
        v.id === copyId ? { ...nextConfig, id: v.id } : v
      ),
    });
  };

  const handleRemoveExtraVersion = (id: string) => {
    const nextExtra = settings.extraVersions.filter((v) => v.id !== id);
    onChangeSettings({
      ...settings,
      multipleVersionsEnabled: nextExtra.length > 0 ? settings.multipleVersionsEnabled : false,
      extraVersions: nextExtra,
    });
  };

  const describeVersion = (ver: OutputVersionConfig): string => {
    const resolved = resolveOutputVersion(ver, settings, userPresets, t.settings.presetOriginal);
    const dims =
      resolved.sizingMode === 'original'
        ? t.settings.presetOriginal
        : `${resolved.widthInput || t.settings.autoPlaceholder}×${
            resolved.heightInput || t.settings.autoPlaceholder
          }`;
    const fmt = resolved.outputFormat.toUpperCase();
    const opt = formatSupportsQuality(resolved.outputFormat)
      ? resolved.optimizationMode === 'targetSize'
        ? `≤ ${resolved.targetSizeValue || '150'} ${resolved.targetSizeUnit}`
        : `${resolved.quality}%`
      : null;

    return [dims, fmt, opt].filter(Boolean).join(' · ');
  };

  const updateRename = (patch: Partial<BatchRenameConfig>) => {
    onChangeSettings({
      ...settings,
      rename: {
        ...settings.rename,
        ...patch,
      },
    });
  };

  const updateTransform = (patch: Partial<BatchTransformConfig>) => {
    onChangeSettings({
      ...settings,
      transform: {
        ...settings.transform,
        ...patch,
      },
    });
  };

  const rotateBy = (delta: 90 | 180 | 270) => {
    const nextAngle = ((settings.transform.rotate + delta) % 360) as RotateAngle;
    updateTransform({ rotate: nextAngle });
  };

  return (
    <div className="mt-3.5 space-y-2 border-t border-indigo-200/70 pt-3.5 dark:border-indigo-400/20">
      {/* 1. Multiple Output Versions */}
      <CollapsibleSection
        icon={<Layers className="h-3.5 w-3.5" aria-hidden="true" />}
        title={t.settings.versionsTitle}
        activeSummary={versionsSummary}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-indigo-100">
              <input
                type="checkbox"
                disabled={disabled}
                checked={settings.multipleVersionsEnabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  if (checked && settings.extraVersions.length === 0) {
                    handleAddVersion();
                  } else {
                    onChangeSettings({
                      ...settings,
                      multipleVersionsEnabled: checked,
                    });
                  }
                }}
                className="h-3.5 w-3.5 rounded accent-indigo-600 dark:accent-sky-400"
              />
              <span>{t.settings.versionsEnabled}</span>
            </label>

            <button
              type="button"
              disabled={disabled || settings.extraVersions.length >= 10}
              onClick={handleAddVersion}
              className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-indigo-300/75 bg-white px-2.5 py-1 text-xs font-medium text-indigo-900 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-sky-100 dark:hover:bg-indigo-500/25"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.settings.addVersion}</span>
            </button>
          </div>

          {/* Copy #1 (Main settings summary) */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-white/90 px-2.5 py-2 dark:border-indigo-300/20 dark:bg-[#0b132e]/85">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-[11px] font-semibold text-indigo-700 dark:text-sky-300 shrink-0">
                #1
              </span>
              <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                {activePresetName || t.settings.primaryVersionLabel}
              </span>
            </div>
            <span className="shrink-0 text-[10px] text-slate-500 font-mono-tabular dark:text-indigo-100/65">
              {settings.sizingMode === 'original'
                ? t.settings.presetOriginal
                : `${settings.widthInput || t.settings.autoPlaceholder}×${
                    settings.heightInput || t.settings.autoPlaceholder
                  }`}{' '}
              · {settings.outputFormat.toUpperCase()}
            </span>
          </div>

          {/* Preset-based Extra Copies */}
          {settings.extraVersions.map((ver, index) => {
            const hasSavedMatch = Boolean(
              ver.presetId && userPresets.some((preset) => preset.id === ver.presetId)
            );
            const isOriginalCopy = ver.presetId === ORIGINAL_COPY_PRESET_ID;
            const selectValue = isOriginalCopy
              ? ORIGINAL_COPY_PRESET_ID
              : hasSavedMatch && ver.presetId
                ? ver.presetId
                : '__snapshot__';

            return (
              <div
                key={ver.id}
                className="rounded-xl border border-indigo-200/85 bg-white/95 p-2.5 space-y-1.5 dark:border-indigo-300/20 dark:bg-[#0b132e]/85"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-sky-300 shrink-0">
                    #{index + 2}
                  </span>

                  <select
                    disabled={disabled}
                    value={selectValue}
                    aria-label={formatTranslation(t.settings.versionNumber, { num: index + 2 })}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      if (nextId !== '__snapshot__') {
                        handleSelectCopyPreset(ver.id, nextId);
                      }
                    }}
                    className="min-h-[34px] min-w-0 flex-1 cursor-pointer rounded-lg border border-indigo-200/90 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#081026] dark:text-slate-100"
                  >
                    {selectValue === '__snapshot__' && (
                      <option value="__snapshot__">{ver.name}</option>
                    )}

                    {userPresets.length > 0 && (
                      <optgroup label={t.settings.myPresetsGroup}>
                        {userPresets.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.name}
                          </option>
                        ))}
                      </optgroup>
                    )}

                    <optgroup label={t.settings.presetsLabel}>
                      <option value={ORIGINAL_COPY_PRESET_ID}>{t.settings.presetOriginal}</option>
                    </optgroup>
                  </select>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveExtraVersion(ver.id)}
                    aria-label={formatTranslation(t.settings.removeVersionAria, { name: ver.name })}
                    className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-indigo-200/60 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="ps-6 text-[11px] text-slate-500 font-mono-tabular dark:text-indigo-100/65">
                  {describeVersion(ver)}
                </p>
              </div>
            );
          })}

          {userPresets.length === 0 && (
            <p className="rounded-lg border border-indigo-200/75 bg-white/80 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600 dark:border-indigo-300/20 dark:bg-[#0b132e]/80 dark:text-indigo-100/75">
              {t.settings.copiesNoPresetsHint}
            </p>
          )}
        </div>
      </CollapsibleSection>

      {/* 2. Batch Rename */}
      <CollapsibleSection
        icon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
        title={t.settings.renameTitle}
        activeSummary={renameSummary}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-indigo-100">
              <input
                type="checkbox"
                disabled={disabled}
                checked={settings.rename.enabled}
                onChange={(e) => updateRename({ enabled: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-indigo-600 dark:accent-sky-400"
              />
              <span>{t.settings.renameEnabled}</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-indigo-100/80">
              <input
                type="checkbox"
                disabled={disabled || !settings.rename.enabled}
                checked={settings.rename.keepOriginalName}
                onChange={(e) => updateRename({ keepOriginalName: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-indigo-600 dark:accent-sky-400"
              />
              <span>{t.settings.renameKeepOriginal}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-indigo-100/80">
                {t.settings.renamePrefix}
              </label>
              <input
                type="text"
                maxLength={60}
                disabled={disabled || !settings.rename.enabled}
                value={settings.rename.prefix}
                placeholder="tarot_"
                onChange={(e) => updateRename({ prefix: e.target.value })}
                className="mt-1 block w-full rounded-lg border border-indigo-200/90 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-indigo-100/80">
                {t.settings.renameSuffix}
              </label>
              <input
                type="text"
                maxLength={60}
                disabled={disabled || !settings.rename.enabled}
                value={settings.rename.suffix}
                placeholder="_web"
                onChange={(e) => updateRename({ suffix: e.target.value })}
                className="mt-1 block w-full rounded-lg border border-indigo-200/90 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <label className="inline-flex min-h-[30px] cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-indigo-100">
              <input
                type="checkbox"
                disabled={disabled || !settings.rename.enabled}
                checked={settings.rename.sequentialNumbering}
                onChange={(e) => updateRename({ sequentialNumbering: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-indigo-600 dark:accent-sky-400"
              />
              <span>{t.settings.renameNumbering}</span>
            </label>

            {settings.rename.sequentialNumbering && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-500 dark:text-indigo-100/70">
                    {t.settings.renameStartNumber}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999}
                    disabled={disabled || !settings.rename.enabled}
                    value={settings.rename.startNumber}
                    onChange={(e) =>
                      updateRename({
                        startNumber: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-14 rounded-lg border border-indigo-200/90 bg-white px-2 py-1 text-xs font-mono-tabular text-slate-900 disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-500 dark:text-indigo-100/70">
                    {t.settings.renamePadding}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    disabled={disabled || !settings.rename.enabled}
                    value={settings.rename.padding}
                    onChange={(e) =>
                      updateRename({
                        padding: Math.min(6, Math.max(1, Number(e.target.value) || 1)),
                      })
                    }
                    className="w-12 rounded-lg border border-indigo-200/90 bg-white px-2 py-1 text-xs font-mono-tabular text-slate-900 disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-slate-100"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-indigo-200/75 bg-white/85 px-2.5 py-2 text-[11px] dark:border-indigo-300/20 dark:bg-[#0b132e]/85">
            <span className="font-medium text-slate-500 dark:text-indigo-100/65">
              {t.settings.renamePreviewLabel}
            </span>
            <ul className="mt-1 space-y-0.5 font-mono-tabular text-slate-800 dark:text-indigo-100">
              {renamePreviewList.map((fileName, idx) => (
                <li key={idx} className="truncate">
                  {fileName}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </CollapsibleSection>

      {/* 3. Batch Rotate & Flip */}
      <CollapsibleSection
        icon={<RotateCw className="h-3.5 w-3.5" aria-hidden="true" />}
        title={t.settings.transformTitle}
        activeSummary={transformSummary}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              title={t.settings.rotateCcw}
              aria-label={t.settings.rotateCcw}
              onClick={() => rotateBy(270)}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-indigo-200/90 bg-white text-slate-700 transition-colors hover:border-sky-400 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-sky-200 dark:hover:bg-indigo-500/20"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={disabled}
              title={t.settings.rotate180}
              aria-label={t.settings.rotate180}
              onClick={() => rotateBy(180)}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-indigo-200/90 bg-white text-slate-700 transition-colors hover:border-sky-400 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-sky-200 dark:hover:bg-indigo-500/20"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={disabled}
              title={t.settings.rotateCw}
              aria-label={t.settings.rotateCw}
              onClick={() => rotateBy(90)}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-indigo-200/90 bg-white text-slate-700 transition-colors hover:border-sky-400 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-sky-200 dark:hover:bg-indigo-500/20"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={disabled}
              title={t.settings.flipHorizontal}
              aria-label={t.settings.flipHorizontal}
              aria-pressed={settings.transform.flipHorizontal}
              onClick={() =>
                updateTransform({ flipHorizontal: !settings.transform.flipHorizontal })
              }
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors disabled:opacity-50 ${
                settings.transform.flipHorizontal
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:border-sky-400 dark:bg-sky-500/25 dark:text-sky-200'
                  : 'border-indigo-200/90 bg-white text-slate-700 hover:border-sky-400 hover:bg-indigo-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-sky-200 dark:hover:bg-indigo-500/20'
              }`}
            >
              <FlipHorizontal2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={disabled}
              title={t.settings.flipVertical}
              aria-label={t.settings.flipVertical}
              aria-pressed={settings.transform.flipVertical}
              onClick={() =>
                updateTransform({ flipVertical: !settings.transform.flipVertical })
              }
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors disabled:opacity-50 ${
                settings.transform.flipVertical
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:border-sky-400 dark:bg-sky-500/25 dark:text-sky-200'
                  : 'border-indigo-200/90 bg-white text-slate-700 hover:border-sky-400 hover:bg-indigo-50 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-sky-200 dark:hover:bg-indigo-500/20'
              }`}
            >
              <FlipVertical2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={
                disabled ||
                (settings.transform.rotate === 0 &&
                  !settings.transform.flipHorizontal &&
                  !settings.transform.flipVertical)
              }
              title={t.settings.resetTransform}
              aria-label={t.settings.resetTransform}
              onClick={() =>
                updateTransform({
                  rotate: 0,
                  flipHorizontal: false,
                  flipVertical: false,
                })
              }
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-indigo-200/90 bg-white text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-indigo-300/25 dark:bg-[#0b132e] dark:text-indigo-200/70 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Live visual transformation preview */}
          <div className="flex items-center gap-2">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-indigo-200/80 checkerboard-bg p-1 dark:border-indigo-400/30">
              {firstUploadedImage ? (
                <img
                  src={firstUploadedImage.thumbnailUrl}
                  alt={firstUploadedImage.name}
                  style={{
                    transform: `rotate(${settings.transform.rotate}deg) scaleX(${
                      settings.transform.flipHorizontal ? -1 : 1
                    }) scaleY(${settings.transform.flipVertical ? -1 : 1})`,
                  }}
                  className="h-full w-full object-contain transition-transform duration-200"
                />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  style={{
                    transform: `rotate(${settings.transform.rotate}deg) scaleX(${
                      settings.transform.flipHorizontal ? -1 : 1
                    }) scaleY(${settings.transform.flipVertical ? -1 : 1})`,
                  }}
                  className="h-7 w-7 text-indigo-600 transition-transform duration-200 dark:text-sky-300"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="3"
                    y="4"
                    width="18"
                    height="16"
                    rx="2.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <circle cx="8.5" cy="9" r="1.5" fill="currentColor" />
                  <path
                    d="M5 17l4.5-4.5 3.5 3.5 2.5-2.5L19 17"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
            <span className="max-w-[140px] text-[10px] leading-tight text-slate-500 dark:text-indigo-100/65">
              {t.settings.transformPreviewLabel}
            </span>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
}
