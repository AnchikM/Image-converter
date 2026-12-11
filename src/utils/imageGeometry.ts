import type { OutputFormat, PresetId, ResizeGeometry, ResizeMode } from '../types/converter';

export const MAX_IMAGE_DIMENSION = 16384;

export const PRESET_DIMENSIONS: Record<Exclude<PresetId, 'custom'>, { width: string; height: string }> = {
  standard: { width: '333', height: '500' },
  thumbnail: { width: '160', height: '240' },
  original: { width: '', height: '' },
};

export function parseDimensionInput(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.min(MAX_IMAGE_DIMENSION, Math.max(1, Math.round(parsed)));
}

export function detectPreset(widthInput: string, heightInput: string): PresetId {
  const w = widthInput.trim();
  const h = heightInput.trim();

  if (w === '' && h === '') return 'original';
  if (w === PRESET_DIMENSIONS.standard.width && h === PRESET_DIMENSIONS.standard.height) {
    return 'standard';
  }
  if (w === PRESET_DIMENSIONS.thumbnail.width && h === PRESET_DIMENSIONS.thumbnail.height) {
    return 'thumbnail';
  }
  return 'custom';
}

export function calculateResizeGeometry(
  origWidth: number,
  origHeight: number,
  targetWidth: number | null,
  targetHeight: number | null,
  mode: ResizeMode
): ResizeGeometry {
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
    // Source is wider -> crop left and right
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
    // Source is taller -> crop top and bottom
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
  return format;
}

export function getMimeTypeForFormat(format: OutputFormat): string {
  switch (format) {
    case 'webp':
      return 'image/webp';
    case 'png':
      return 'image/png';
    case 'jpg':
      return 'image/jpeg';
  }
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

export function deduplicateOutputFilename(
  originalName: string,
  outputFormat: OutputFormat,
  usedNamesLower: Set<string>
): string {
  const safeBase = sanitizeBaseFilename(originalName);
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

  const ext = file.name.split('.').pop()?.toUpperCase();
  return ext && ext.length <= 5 ? ext : 'IMAGE';
}
