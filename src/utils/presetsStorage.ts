import type {
  BatchRenameConfig,
  BatchTransformConfig,
  ConversionSettings,
  OutputFormat,
  OutputVersionConfig,
  ResizeMode,
  RotateAngle,
  SizingMode,
  UserPreset,
} from '../types/converter';
import { ALL_OUTPUT_FORMATS, createDefaultSettings } from './imageGeometry';

const PRESETS_STORAGE_KEY = 'anchikm-user-presets-v1';

function isValidFormat(value: unknown): value is OutputFormat {
  return typeof value === 'string' && (ALL_OUTPUT_FORMATS as string[]).includes(value);
}

function isValidResizeMode(value: unknown): value is ResizeMode {
  return value === 'fit' || value === 'crop' || value === 'stretch';
}

function isValidSizingMode(value: unknown): value is SizingMode {
  return value === 'original' || value === 'custom';
}

function isValidRotate(value: unknown): value is RotateAngle {
  return value === 0 || value === 90 || value === 180 || value === 270;
}

function sanitizeVersionConfig(raw: unknown, fallbackIndex: number): OutputVersionConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const defaults = createDefaultSettings();

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : `ver-${fallbackIndex}`,
    presetId: typeof obj.presetId === 'string' && obj.presetId ? obj.presetId : undefined,
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.slice(0, 60) : `Version ${fallbackIndex + 1}`,
    sizingMode: isValidSizingMode(obj.sizingMode) ? obj.sizingMode : 'custom',
    widthInput: typeof obj.widthInput === 'string' ? obj.widthInput.replace(/[^0-9]/g, '') : '',
    heightInput: typeof obj.heightInput === 'string' ? obj.heightInput.replace(/[^0-9]/g, '') : '',
    resizeMode: isValidResizeMode(obj.resizeMode) ? obj.resizeMode : 'fit',
    outputFormat: isValidFormat(obj.outputFormat) ? obj.outputFormat : defaults.outputFormat,
    quality:
      typeof obj.quality === 'number' && Number.isFinite(obj.quality)
        ? Math.min(100, Math.max(1, Math.round(obj.quality)))
        : 90,
    optimizationMode: obj.optimizationMode === 'targetSize' ? 'targetSize' : 'quality',
    targetSizeValue:
      typeof obj.targetSizeValue === 'string'
        ? obj.targetSizeValue.replace(/[^0-9.]/g, '')
        : '150',
    targetSizeUnit: obj.targetSizeUnit === 'MB' ? 'MB' : 'KB',
    icoSizes: Array.isArray(obj.icoSizes)
      ? obj.icoSizes.filter((n): n is number => typeof n === 'number' && n >= 16 && n <= 256)
      : [16, 32, 48],
  };
}

export function sanitizeConversionSettings(raw: unknown): ConversionSettings {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const rawRename = (obj.rename && typeof obj.rename === 'object'
    ? obj.rename
    : {}) as Record<string, unknown>;
  const rename: BatchRenameConfig = {
    enabled: Boolean(rawRename.enabled),
    keepOriginalName:
      typeof rawRename.keepOriginalName === 'boolean' ? rawRename.keepOriginalName : true,
    prefix: typeof rawRename.prefix === 'string' ? rawRename.prefix.slice(0, 60) : '',
    suffix: typeof rawRename.suffix === 'string' ? rawRename.suffix.slice(0, 60) : '',
    sequentialNumbering: Boolean(rawRename.sequentialNumbering),
    startNumber:
      typeof rawRename.startNumber === 'number' && Number.isFinite(rawRename.startNumber)
        ? Math.max(0, Math.round(rawRename.startNumber))
        : 1,
    padding:
      typeof rawRename.padding === 'number' && Number.isFinite(rawRename.padding)
        ? Math.min(8, Math.max(1, Math.round(rawRename.padding)))
        : 3,
  };

  const rawTransform = (obj.transform && typeof obj.transform === 'object'
    ? obj.transform
    : {}) as Record<string, unknown>;
  const transform: BatchTransformConfig = {
    rotate: isValidRotate(rawTransform.rotate) ? rawTransform.rotate : 0,
    flipHorizontal: Boolean(rawTransform.flipHorizontal),
    flipVertical: Boolean(rawTransform.flipVertical),
  };

  const extraVersions: OutputVersionConfig[] = Array.isArray(obj.extraVersions)
    ? obj.extraVersions
        .map((v, idx) => sanitizeVersionConfig(v, idx + 1))
        .filter((v): v is OutputVersionConfig => v !== null)
        .slice(0, 10)
    : [];

  return {
    primaryVersionName:
      typeof obj.primaryVersionName === 'string' && obj.primaryVersionName.trim()
        ? obj.primaryVersionName.slice(0, 60)
        : defaults.primaryVersionName,
    sizingMode: isValidSizingMode(obj.sizingMode) ? obj.sizingMode : defaults.sizingMode,
    widthInput:
      typeof obj.widthInput === 'string'
        ? obj.widthInput.replace(/[^0-9]/g, '')
        : defaults.widthInput,
    heightInput:
      typeof obj.heightInput === 'string'
        ? obj.heightInput.replace(/[^0-9]/g, '')
        : defaults.heightInput,
    resizeMode: isValidResizeMode(obj.resizeMode) ? obj.resizeMode : defaults.resizeMode,
    outputFormat: isValidFormat(obj.outputFormat) ? obj.outputFormat : defaults.outputFormat,
    quality:
      typeof obj.quality === 'number' && Number.isFinite(obj.quality)
        ? Math.min(100, Math.max(1, Math.round(obj.quality)))
        : defaults.quality,
    optimizationMode: obj.optimizationMode === 'targetSize' ? 'targetSize' : 'quality',
    targetSizeValue:
      typeof obj.targetSizeValue === 'string'
        ? obj.targetSizeValue.replace(/[^0-9.]/g, '')
        : defaults.targetSizeValue,
    targetSizeUnit: obj.targetSizeUnit === 'MB' ? 'MB' : 'KB',
    icoSizes: Array.isArray(obj.icoSizes)
      ? obj.icoSizes.filter((n): n is number => typeof n === 'number' && n >= 16 && n <= 256)
      : defaults.icoSizes,
    multipleVersionsEnabled: Boolean(obj.multipleVersionsEnabled) && extraVersions.length > 0,
    extraVersions,
    rename,
    transform,
  };
}

export function cloneSettingsSnapshot(settings: ConversionSettings): ConversionSettings {
  return sanitizeConversionSettings(JSON.parse(JSON.stringify(settings)));
}

export function settingsEqual(a: ConversionSettings, b: ConversionSettings): boolean {
  return JSON.stringify(sanitizeConversionSettings(a)) === JSON.stringify(sanitizeConversionSettings(b));
}

export function loadUserPresets(): UserPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is UserPreset =>
          Boolean(item && typeof item === 'object' && typeof item.id === 'string' && typeof item.name === 'string')
      )
      .map((item) => ({
        id: item.id,
        name: item.name.trim().slice(0, 60) || 'Preset',
        settings: sanitizeConversionSettings(item.settings),
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

export function saveUserPresets(presets: UserPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota or restricted environments
  }
}
