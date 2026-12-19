import type {
  BatchRenameConfig,
  BatchTransformConfig,
  ConversionSettings,
  OutputFormat,
  OutputVersionConfig,
  TargetSizeUnit,
  UserPreset,
} from '../types/converter';

export const MAX_IMAGE_DIMENSION = 16384;

export const PRIMARY_FORMATS: OutputFormat[] = ['webp', 'png', 'jpg', 'gif'];
export const MORE_FORMATS: OutputFormat[] = ['pdf', 'svg', 'avif', 'ico', 'bmp', 'tiff'];
export const ALL_OUTPUT_FORMATS: OutputFormat[] = [...PRIMARY_FORMATS, ...MORE_FORMATS];

export const FORMAT_META: Record<
  OutputFormat,
  {
    label: string;
    extension: string;
    mimeType: string;
    supportsQuality: boolean;
    supportsTargetSize: boolean;
    supportsTransparency: boolean;
    browserDisplaysImg: boolean;
  }
> = {
  webp: {
    label: 'WebP',
    extension: 'webp',
    mimeType: 'image/webp',
    supportsQuality: true,
    supportsTargetSize: true,
    supportsTransparency: true,
    browserDisplaysImg: true,
  },
  png: {
    label: 'PNG',
    extension: 'png',
    mimeType: 'image/png',
    supportsQuality: false,
    supportsTargetSize: false,
    supportsTransparency: true,
    browserDisplaysImg: true,
  },
  jpg: {
    label: 'JPG',
    extension: 'jpg',
    mimeType: 'image/jpeg',
    supportsQuality: true,
    supportsTargetSize: true,
    supportsTransparency: false,
    browserDisplaysImg: true,
  },
  gif: {
    label: 'GIF',
    extension: 'gif',
    mimeType: 'image/gif',
    supportsQuality: false,
    supportsTargetSize: false,
    supportsTransparency: true,
    browserDisplaysImg: true,
  },
  pdf: {
    label: 'PDF',
    extension: 'pdf',
    mimeType: 'application/pdf',
    supportsQuality: false,
    supportsTargetSize: false,
    supportsTransparency: false,
    browserDisplaysImg: false,
  },
  svg: {
    label: 'SVG',
    extension: 'svg',
    mimeType: 'image/svg+xml',
    supportsQuality: false,
    supportsTargetSize: false,
    supportsTransparency: true,
    browserDisplaysImg: true,
  },
  avif: {
    label: 'AVIF',
    extension: 'avif',
    mimeType: 'image/avif',
    supportsQuality: true,
    supportsTargetSize: true,
    supportsTransparency: true,
    browserDisplaysImg: true,
  },
  ico: {
    label: 'ICO',
    extension: 'ico',
    mimeType: 'image/x-icon',
    supportsQuality: false,
    supportsTargetSize: false,
    supportsTransparency: true,
    browserDisplaysImg: true,
  },
  bmp: {
    label: 'BMP',
    extension: 'bmp',
    mimeType: 'image/bmp',
    supportsQuality: false,
    supportsTargetSize: false,
    supportsTransparency: true,
    browserDisplaysImg: true,
  },
  tiff: {
    label: 'TIFF',
    extension: 'tiff',
    mimeType: 'image/tiff',
    supportsQuality: false,
    supportsTargetSize: false,
    supportsTransparency: true,
    browserDisplaysImg: false,
  },
};

export function createDefaultSettings(): ConversionSettings {
  return {
    primaryVersionName: 'Main',
    sizingMode: 'custom',
    widthInput: '',
    heightInput: '',
    resizeMode: 'fit',
    outputFormat: 'webp',
    quality: 100,
    optimizationMode: 'quality',
    targetSizeValue: '150',
    targetSizeUnit: 'KB',
    icoSizes: [16, 32, 48],
    multipleVersionsEnabled: false,
    extraVersions: [],
    rename: {
      enabled: false,
      keepOriginalName: true,
      prefix: '',
      suffix: '',
      sequentialNumbering: false,
      startNumber: 1,
      padding: 3,
    },
    transform: {
      rotate: 0,
      flipHorizontal: false,
      flipVertical: false,
    },
  };
}

export function parseDimensionInput(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(parsed)));
}

export function parseTargetSizeBytes(value: string, unit: TargetSizeUnit): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const multiplier = unit === 'MB' ? 1024 * 1024 : 1024;
  return Math.max(512, Math.round(parsed * multiplier));
}

export function getTransformedDimensions(
  width: number,
  height: number,
  transform?: BatchTransformConfig
): { width: number; height: number } {
  if (!transform) return { width, height };
  if (transform.rotate === 90 || transform.rotate === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

export function calculateResizeGeometry(
  origWidth: number,
  origHeight: number,
  targetWidth: number | null,
  targetHeight: number | null,
  mode: ConversionSettings['resizeMode']
) {
  if (origWidth <= 0 || origHeight <= 0) {
    throw new Error('Original image dimensions must be positive numbers.');
  }

  const safeW =
    targetWidth !== null ? Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(targetWidth))) : null;
  const safeH =
    targetHeight !== null ? Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(targetHeight))) : null;

  // Both empty -> preserve original dimensions
  if (safeW === null && safeH === null) {
    return {
      outputWidth: Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(origWidth))),
      outputHeight: Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(origHeight))),
      sourceX: 0,
      sourceY: 0,
      sourceWidth: origWidth,
      sourceHeight: origHeight,
    };
  }

  // Only width specified -> auto-calculate height preserving aspect ratio
  if (safeW !== null && safeH === null) {
    return {
      outputWidth: safeW,
      outputHeight: Math.min(
        MAX_IMAGE_DIMENSION,
        Math.max(1, Math.round(origHeight * (safeW / origWidth)))
      ),
      sourceX: 0,
      sourceY: 0,
      sourceWidth: origWidth,
      sourceHeight: origHeight,
    };
  }

  // Only height specified -> auto-calculate width preserving aspect ratio
  if (safeW === null && safeH !== null) {
    return {
      outputWidth: Math.min(
        MAX_IMAGE_DIMENSION,
        Math.max(1, Math.round(origWidth * (safeH / origHeight)))
      ),
      outputHeight: safeH,
      sourceX: 0,
      sourceY: 0,
      sourceWidth: origWidth,
      sourceHeight: origHeight,
    };
  }

  // Both width and height specified
  const targetW = safeW as number;
  const targetH = safeH as number;

  if (mode === 'stretch') {
    return {
      outputWidth: targetW,
      outputHeight: targetH,
      sourceX: 0,
      sourceY: 0,
      sourceWidth: origWidth,
      sourceHeight: origHeight,
    };
  }

  if (mode === 'fit') {
    const scale = Math.min(targetW / origWidth, targetH / origHeight);
    return {
      outputWidth: Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(origWidth * scale))),
      outputHeight: Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(origHeight * scale))),
      sourceX: 0,
      sourceY: 0,
      sourceWidth: origWidth,
      sourceHeight: origHeight,
    };
  }

  // mode === 'crop' (cover target dimensions, center-cropping excess)
  const sourceAspect = origWidth / origHeight;
  const targetAspect = targetW / targetH;

  if (sourceAspect > targetAspect) {
    const croppedWidth = origHeight * targetAspect;
    return {
      outputWidth: targetW,
      outputHeight: targetH,
      sourceX: (origWidth - croppedWidth) / 2,
      sourceY: 0,
      sourceWidth: croppedWidth,
      sourceHeight: origHeight,
    };
  }

  if (sourceAspect < targetAspect) {
    const croppedHeight = origWidth / targetAspect;
    return {
      outputWidth: targetW,
      outputHeight: targetH,
      sourceX: 0,
      sourceY: (origHeight - croppedHeight) / 2,
      sourceWidth: origWidth,
      sourceHeight: croppedHeight,
    };
  }

  return {
    outputWidth: targetW,
    outputHeight: targetH,
    sourceX: 0,
    sourceY: 0,
    sourceWidth: origWidth,
    sourceHeight: origHeight,
  };
}

export function getExtensionForFormat(format: OutputFormat): string {
  return FORMAT_META[format].extension;
}

export function getMimeTypeForFormat(format: OutputFormat): string {
  return FORMAT_META[format].mimeType;
}

export function formatSupportsQuality(format: OutputFormat): boolean {
  return FORMAT_META[format].supportsQuality;
}

export function formatSupportsTargetSize(format: OutputFormat): boolean {
  return FORMAT_META[format].supportsTargetSize;
}

export function sanitizeBaseFilename(originalName: string): string {
  const leafName = originalName.split(/[/\\]/).pop() ?? originalName;
  const lastDot = leafName.lastIndexOf('.');
  const rawBase = lastDot > 0 ? leafName.slice(0, lastDot) : leafName;
  const cleaned = rawBase
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 180);

  return cleaned || 'image';
}

export function sanitizeFilenameSegment(raw: string): string {
  return raw
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_')
    .replace(/\.{2,}/g, '.')
    .slice(0, 80);
}

export function sanitizeFolderName(raw: string, fallback = 'version'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*!@#$%^&+=,;'"`~()[\]{}]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 64);

  return cleaned || fallback;
}

export function buildRenamedBaseFilename(
  originalName: string,
  index: number,
  rename?: BatchRenameConfig
): string {
  const originalBase = sanitizeBaseFilename(originalName);
  if (!rename || !rename.enabled) {
    return originalBase;
  }

  const prefix = sanitizeFilenameSegment(rename.prefix);
  const suffix = sanitizeFilenameSegment(rename.suffix);
  const middle = rename.keepOriginalName ? originalBase : '';

  let seq = '';
  if (rename.sequentialNumbering) {
    const start = Number.isFinite(rename.startNumber) ? Math.max(0, Math.round(rename.startNumber)) : 1;
    const pad = Number.isFinite(rename.padding) ? Math.min(8, Math.max(1, Math.round(rename.padding))) : 3;
    seq = String(start + index).padStart(pad, '0');
  }

  // If prefix ends with _ or -, or middle exists without trailing separator, join naturally
  let combined = '';
  if (prefix && middle && seq) {
    combined = `${prefix}${middle}_${seq}${suffix}`;
  } else if (middle && seq) {
    combined = `${prefix}${middle}_${seq}${suffix}`;
  } else {
    combined = `${prefix}${middle}${seq}${suffix}`;
  }

  const sanitized = combined
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 180);

  return sanitized || `${originalBase}_${index + 1}`;
}

export function deduplicateOutputFilename(
  baseOrOriginalName: string,
  outputFormat: OutputFormat,
  usedNamesLower: Set<string>,
  alreadySanitizedBase = false
): string {
  const safeBase = alreadySanitizedBase
    ? (sanitizeFilenameSegment(baseOrOriginalName) || 'image')
    : sanitizeBaseFilename(baseOrOriginalName);
  const ext = getExtensionForFormat(outputFormat);

  let candidate = `${safeBase}.${ext}`;
  let counter = 1;

  while (usedNamesLower.has(candidate.toLowerCase())) {
    candidate = `${safeBase} (${counter}).${ext}`;
    counter += 1;
  }

  usedNamesLower.add(candidate.toLowerCase());
  return candidate;
}

export const ORIGINAL_COPY_PRESET_ID = '__original__';

export function resolveOutputVersion(
  ver: OutputVersionConfig,
  settings: ConversionSettings,
  userPresets: UserPreset[] = [],
  originalLabel = 'Original Size'
): OutputVersionConfig {
  if (ver.presetId === ORIGINAL_COPY_PRESET_ID) {
    return {
      ...ver,
      name: originalLabel,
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

  if (ver.presetId) {
    const matched = userPresets.find((p) => p.id === ver.presetId);
    if (matched) {
      return {
        id: ver.id,
        presetId: matched.id,
        name: matched.name,
        sizingMode: matched.settings.sizingMode,
        widthInput: matched.settings.widthInput,
        heightInput: matched.settings.heightInput,
        resizeMode: matched.settings.resizeMode,
        outputFormat: matched.settings.outputFormat,
        quality: matched.settings.quality,
        optimizationMode: matched.settings.optimizationMode,
        targetSizeValue: matched.settings.targetSizeValue,
        targetSizeUnit: matched.settings.targetSizeUnit,
        icoSizes: matched.settings.icoSizes,
      };
    }
  }

  return ver;
}

export function getActiveOutputVersions(
  settings: ConversionSettings,
  userPresets: UserPreset[] = [],
  activePresetName?: string | null,
  originalLabel = 'Original Size'
): OutputVersionConfig[] {
  const primary: OutputVersionConfig = {
    id: 'primary',
    name: activePresetName?.trim() || settings.primaryVersionName.trim() || 'Main',
    sizingMode: settings.sizingMode,
    widthInput: settings.widthInput,
    heightInput: settings.heightInput,
    resizeMode: settings.resizeMode,
    outputFormat: settings.outputFormat,
    quality: settings.quality,
    optimizationMode: settings.optimizationMode,
    targetSizeValue: settings.targetSizeValue,
    targetSizeUnit: settings.targetSizeUnit,
    icoSizes: settings.icoSizes,
  };

  if (!settings.multipleVersionsEnabled || settings.extraVersions.length === 0) {
    return [primary];
  }

  return [
    primary,
    ...settings.extraVersions.map((ver) =>
      resolveOutputVersion(ver, settings, userPresets, originalLabel)
    ),
  ];
}

export function getConversionSignature(
  settings: ConversionSettings,
  userPresets: UserPreset[] = [],
  activePresetName?: string | null
): string {
  const versions = getActiveOutputVersions(
    settings,
    userPresets,
    activePresetName,
    'Original Size'
  );
  const hasMultipleVersions = versions.length > 1;

  const normalizedVersions = versions.map((ver) => {
    const isOriginal = ver.sizingMode === 'original';
    const parsedW = isOriginal ? null : parseDimensionInput(ver.widthInput);
    const parsedH = isOriginal ? null : parseDimensionInput(ver.heightInput);
    const supportsQuality = formatSupportsQuality(ver.outputFormat);
    const supportsTargetSize = formatSupportsTargetSize(ver.outputFormat);
    const optMode = supportsQuality ? ver.optimizationMode : 'quality';
    const usesResizeMode =
      (parsedW !== null && parsedH !== null) ||
      (ver.outputFormat === 'ico' && ver.icoSizes.length > 0);

    return {
      name: hasMultipleVersions ? ver.name.trim() : '',
      sizingMode: ver.sizingMode,
      width: parsedW,
      height: parsedH,
      resizeMode: usesResizeMode ? ver.resizeMode : 'fit',
      outputFormat: ver.outputFormat,
      optimizationMode: optMode,
      quality: supportsQuality && optMode === 'quality' ? ver.quality : null,
      targetSizeValue:
        supportsTargetSize && optMode === 'targetSize' ? ver.targetSizeValue.trim() : '',
      targetSizeUnit:
        supportsTargetSize && optMode === 'targetSize' ? ver.targetSizeUnit : 'KB',
      icoSizes:
        ver.outputFormat === 'ico'
          ? [...new Set(ver.icoSizes.filter((s) => Number.isFinite(s) && s >= 16 && s <= 256))].sort(
              (a, b) => a - b
            )
          : [],
    };
  });

  const normalizedRename = !settings.rename.enabled
    ? { enabled: false }
    : {
        enabled: true,
        keepOriginalName: settings.rename.keepOriginalName,
        prefix: settings.rename.prefix,
        suffix: settings.rename.suffix,
        sequentialNumbering: settings.rename.sequentialNumbering,
        startNumber: settings.rename.sequentialNumbering ? settings.rename.startNumber : 1,
        padding: settings.rename.sequentialNumbering ? settings.rename.padding : 3,
      };

  const normalizedTransform = {
    rotate: settings.transform.rotate,
    flipHorizontal: settings.transform.flipHorizontal,
    flipVertical: settings.transform.flipVertical,
  };

  return JSON.stringify({
    versions: normalizedVersions,
    rename: normalizedRename,
    transform: normalizedTransform,
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function calculateReductionPercent(originalBytes: number, finalBytes: number): number | null {
  if (originalBytes <= 0 || finalBytes >= originalBytes) return null;
  const reduction = ((originalBytes - finalBytes) / originalBytes) * 100;
  return Number(reduction.toFixed(1));
}

export function extractFormatLabel(file: File): string {
  const mime = file.type.toLowerCase();
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'JPG';
  if (mime === 'image/png') return 'PNG';
  if (mime === 'image/webp') return 'WEBP';
  if (mime === 'image/gif') return 'GIF';
  if (mime === 'image/avif') return 'AVIF';
  if (mime === 'image/svg+xml') return 'SVG';
  if (mime === 'image/bmp') return 'BMP';
  if (mime === 'image/tiff') return 'TIFF';
  if (mime === 'image/x-icon' || mime === 'image/vnd.microsoft.icon') return 'ICO';

  const ext = file.name.split('.').pop()?.toUpperCase();
  return ext && ext.length <= 5 ? ext : 'IMAGE';
}
