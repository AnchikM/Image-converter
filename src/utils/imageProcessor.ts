import type {
  BatchRenameConfig,
  BatchTransformConfig,
  ConversionSettings,
  ConvertedImageItem,
  OutputFormat,
  OutputVersionConfig,
  ResizeGeometry,
  UploadedImageItem,
  UserPreset,
} from '../types/converter';
import {
  FORMAT_META,
  buildRenamedBaseFilename,
  calculateResizeGeometry,
  deduplicateOutputFilename,
  extractFormatLabel,
  formatSupportsQuality,
  formatSupportsTargetSize,
  getActiveOutputVersions,
  getMimeTypeForFormat,
  parseDimensionInput,
  parseTargetSizeBytes,
  sanitizeFolderName,
} from './imageGeometry';
import { detectAnimatedImage } from './encoders/animatedDetect';

export interface DecodedImageSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

let cachedAvifSupport: boolean | null = null;

export async function detectAvifEncodeSupport(): Promise<boolean> {
  if (cachedAvifSupport !== null) return cachedAvifSupport;
  if (typeof document === 'undefined') return false;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/avif', 0.8);
    });
    canvas.width = 0;
    canvas.height = 0;
    cachedAvifSupport = Boolean(blob && blob.type === 'image/avif' && blob.size > 0);
  } catch {
    cachedAvifSupport = false;
  }

  return cachedAvifSupport;
}

/**
 * Decodes an image File into a CanvasImageSource with EXIF orientation applied.
 */
export async function decodeImageFile(file: File): Promise<DecodedImageSource> {
  if (typeof createImageBitmap === 'function' && file.type !== 'image/svg+xml') {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          bitmap.close();
        },
      };
    } catch {
      // Fall through to HTMLImageElement fallback
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Unable to decode image "${file.name}".`));
      image.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    if (!width || !height) {
      throw new Error(`Image "${file.name}" has invalid dimensions.`);
    }

    return {
      source: img,
      width,
      height,
      cleanup: () => {
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function createCanvas(width: number, height: number, alpha: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  canvas.getContext('2d', { alpha });
  return canvas;
}

function releaseCanvas(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

const MAX_CANVAS_PIXELS = 100_000_000;

/**
 * Applies batch rotation and flip transformations BEFORE resizing/cropping
 * so output dimensions always reflect the oriented image.
 */
export function applyTransformToDecoded(
  decoded: DecodedImageSource,
  transform?: BatchTransformConfig
): DecodedImageSource {
  if (
    !transform ||
    (transform.rotate === 0 && !transform.flipHorizontal && !transform.flipVertical)
  ) {
    return decoded;
  }

  const swap = transform.rotate === 90 || transform.rotate === 270;
  const outW = swap ? decoded.height : decoded.width;
  const outH = swap ? decoded.width : decoded.height;

  if (outW * outH > MAX_CANVAS_PIXELS) {
    throw new Error('Image dimensions exceed browser canvas safety limit.');
  }

  const canvas = createCanvas(outW, outH, true);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    releaseCanvas(canvas);
    throw new Error('Failed to initialize 2D canvas context for transformation.');
  }

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  if (transform.rotate !== 0) {
    ctx.rotate((transform.rotate * Math.PI) / 180);
  }
  ctx.scale(transform.flipHorizontal ? -1 : 1, transform.flipVertical ? -1 : 1);
  ctx.drawImage(decoded.source, -decoded.width / 2, -decoded.height / 2);
  ctx.restore();

  return {
    source: canvas,
    width: outW,
    height: outH,
    cleanup: () => {
      releaseCanvas(canvas);
      decoded.cleanup();
    },
  };
}

/**
 * Draws a source image into a target canvas using progressive half-step downscaling
 * to avoid aliasing and preserve fine detail and sharpness.
 */
export function renderResizedCanvas(
  decoded: DecodedImageSource,
  geometry: ResizeGeometry,
  outputFormat: OutputFormat
): HTMLCanvasElement {
  const { outputWidth, outputHeight, sourceX, sourceY, sourceWidth, sourceHeight } = geometry;
  if (outputWidth * outputHeight > MAX_CANVAS_PIXELS) {
    throw new Error('Target image dimensions exceed browser canvas safety limit.');
  }
  const preserveAlpha = FORMAT_META[outputFormat].supportsTransparency;

  let currentSource: CanvasImageSource = decoded.source;
  let sx = sourceX;
  let sy = sourceY;
  let sw = sourceWidth;
  let sh = sourceHeight;
  let tempCanvas: HTMLCanvasElement | null = null;

  // Step down by at most 50% per pass when downscaling > 2x
  while (sw * 0.5 > outputWidth || sh * 0.5 > outputHeight) {
    const nextW = sw * 0.5 > outputWidth ? Math.max(outputWidth, Math.round(sw * 0.5)) : outputWidth;
    const nextH = sh * 0.5 > outputHeight ? Math.max(outputHeight, Math.round(sh * 0.5)) : outputHeight;

    const stepCanvas = createCanvas(nextW, nextH, true);
    const stepCtx = stepCanvas.getContext('2d', { alpha: true });
    if (!stepCtx) {
      releaseCanvas(stepCanvas);
      releaseCanvas(tempCanvas);
      throw new Error('Failed to initialize 2D canvas context.');
    }

    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(currentSource, sx, sy, sw, sh, 0, 0, nextW, nextH);

    releaseCanvas(tempCanvas);
    tempCanvas = stepCanvas;
    currentSource = stepCanvas;
    sx = 0;
    sy = 0;
    sw = nextW;
    sh = nextH;
  }

  const targetCanvas = createCanvas(outputWidth, outputHeight, preserveAlpha);
  const targetCtx = targetCanvas.getContext('2d', { alpha: preserveAlpha });
  if (!targetCtx) {
    releaseCanvas(targetCanvas);
    releaseCanvas(tempCanvas);
    throw new Error('Failed to initialize output 2D canvas context.');
  }

  if (!preserveAlpha) {
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.fillRect(0, 0, outputWidth, outputHeight);
  }

  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.drawImage(currentSource, sx, sy, sw, sh, 0, 0, outputWidth, outputHeight);

  releaseCanvas(tempCanvas);
  return targetCanvas;
}

export function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser failed to encode ${mimeType} image.`));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export interface TargetSizeSearchResult<TBlob extends { size: number }> {
  blob: TBlob;
  targetMet: boolean;
  iterations: number;
}

/**
 * Pure binary-search quality optimizer for Target File Size mode.
 * Finds the highest quality <= targetBytes within <= 8 encode passes without resizing.
 */
export async function findBestQualityBlob<TBlob extends { size: number }>(
  targetBytes: number,
  encodeAtQuality: (quality01: number) => Promise<TBlob>
): Promise<TargetSizeSearchResult<TBlob>> {
  let iterations = 0;

  // First try near-max quality (0.95)
  const highAttempt = await encodeAtQuality(0.95);
  iterations += 1;
  if (highAttempt.size <= targetBytes) {
    // Check if 1.0 also fits for maximum possible quality
    const maxAttempt = await encodeAtQuality(1.0);
    iterations += 1;
    return {
      blob: maxAttempt.size <= targetBytes ? maxAttempt : highAttempt,
      targetMet: true,
      iterations,
    };
  }

  // Check minimum practical quality (0.02)
  const minAttempt = await encodeAtQuality(0.02);
  iterations += 1;
  if (minAttempt.size > targetBytes) {
    return {
      blob: minAttempt,
      targetMet: false,
      iterations,
    };
  }

  let low = 0.02;
  let high = 0.95;
  let bestBlob = minAttempt;

  for (let step = 0; step < 6; step += 1) {
    if (high - low < 0.015) break;
    if (bestBlob.size >= targetBytes * 0.98) break;

    const mid = Number(((low + high) / 2).toFixed(3));
    const candidate = await encodeAtQuality(mid);
    iterations += 1;

    if (candidate.size <= targetBytes) {
      bestBlob = candidate;
      low = mid;
    } else {
      high = mid;
    }
  }

  return {
    blob: bestBlob,
    targetMet: bestBlob.size <= targetBytes,
    iterations,
  };
}

async function createThumbnailUrlFromDecoded(decoded: DecodedImageSource): Promise<string> {
  const maxDim = 240;
  const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
  const thumbW = Math.max(1, Math.round(decoded.width * scale));
  const thumbH = Math.max(1, Math.round(decoded.height * scale));

  const thumbGeometry: ResizeGeometry = {
    outputWidth: thumbW,
    outputHeight: thumbH,
    sourceX: 0,
    sourceY: 0,
    sourceWidth: decoded.width,
    sourceHeight: decoded.height,
  };

  const thumbCanvas = renderResizedCanvas(decoded, thumbGeometry, 'webp');
  try {
    const thumbBlob = await canvasToBlobAsync(thumbCanvas, 'image/webp', 0.86);
    return URL.createObjectURL(thumbBlob);
  } catch {
    const fallbackBlob = await canvasToBlobAsync(thumbCanvas, 'image/png');
    return URL.createObjectURL(fallbackBlob);
  } finally {
    releaseCanvas(thumbCanvas);
  }
}

async function createPreviewUrlsFromCanvas(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  encodedBlob: Blob
): Promise<{ previewUrl: string; thumbnailUrl: string }> {
  const canBrowserDisplayDirectly = FORMAT_META[format].browserDisplaysImg;
  const previewBlob = canBrowserDisplayDirectly
    ? encodedBlob
    : await canvasToBlobAsync(
        canvas,
        FORMAT_META[format].supportsTransparency ? 'image/png' : 'image/jpeg',
        0.9
      );

  const previewUrl = URL.createObjectURL(previewBlob);

  const maxThumb = 600;
  const thumbScale = Math.min(1, maxThumb / Math.max(canvas.width, canvas.height));
  if (thumbScale >= 1) {
    return { previewUrl, thumbnailUrl: previewUrl };
  }

  const thumbW = Math.max(1, Math.round(canvas.width * thumbScale));
  const thumbH = Math.max(1, Math.round(canvas.height * thumbScale));
  const thumbDecoded: DecodedImageSource = {
    source: canvas,
    width: canvas.width,
    height: canvas.height,
    cleanup: () => {},
  };
  const thumbGeometry: ResizeGeometry = {
    outputWidth: thumbW,
    outputHeight: thumbH,
    sourceX: 0,
    sourceY: 0,
    sourceWidth: canvas.width,
    sourceHeight: canvas.height,
  };

  const thumbFormat: OutputFormat = FORMAT_META[format].supportsTransparency ? 'webp' : 'jpg';
  const thumbCanvas = renderResizedCanvas(thumbDecoded, thumbGeometry, thumbFormat);

  try {
    const thumbBlob = await canvasToBlobAsync(thumbCanvas, 'image/webp', 0.88).catch(() =>
      canvasToBlobAsync(thumbCanvas, 'image/png')
    );
    return {
      previewUrl,
      thumbnailUrl: URL.createObjectURL(thumbBlob),
    };
  } finally {
    releaseCanvas(thumbCanvas);
  }
}

export async function inspectUploadedFile(file: File): Promise<UploadedImageItem> {
  const [decoded, isAnimated] = await Promise.all([
    decodeImageFile(file),
    detectAnimatedImage(file),
  ]);
  try {
    const thumbnailUrl = await createThumbnailUrlFromDecoded(decoded);
    return {
      id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
      file,
      name: file.name,
      originalWidth: decoded.width,
      originalHeight: decoded.height,
      originalFormat: extractFormatLabel(file),
      originalSize: file.size,
      thumbnailUrl,
      isAnimated,
    };
  } finally {
    decoded.cleanup();
  }
}

async function encodeCanvasToFormat(
  sourceDecoded: DecodedImageSource,
  outputCanvas: HTMLCanvasElement,
  version: OutputVersionConfig
): Promise<{
  blob: Blob;
  outputWidth: number;
  outputHeight: number;
  targetSizeBytes?: number;
  targetSizeMet?: boolean;
}> {
  const format = version.outputFormat;

  // Formats supporting quality / target file size (WebP, JPG, AVIF)
  if (formatSupportsQuality(format)) {
    const mimeType = getMimeTypeForFormat(format);

    if (format === 'avif') {
      const supported = await detectAvifEncodeSupport();
      if (!supported) {
        throw new Error('AVIF encoding is not supported by this browser.');
      }
    }

    const encodeAt = async (q: number): Promise<Blob> => {
      const encoded = await canvasToBlobAsync(outputCanvas, mimeType, q);
      if (encoded.type !== mimeType) {
        throw new Error(
          `${FORMAT_META[format].label} encoding is not supported by this browser.`
        );
      }
      return encoded;
    };

    const targetBytes =
      version.optimizationMode === 'targetSize' && formatSupportsTargetSize(format)
        ? parseTargetSizeBytes(version.targetSizeValue, version.targetSizeUnit)
        : null;

    if (targetBytes !== null) {
      const result = await findBestQualityBlob(targetBytes, encodeAt);
      return {
        blob: result.blob,
        outputWidth: outputCanvas.width,
        outputHeight: outputCanvas.height,
        targetSizeBytes: targetBytes,
        targetSizeMet: result.targetMet,
      };
    }

    const qualityArg = Math.max(0.01, Math.min(1, version.quality / 100));
    const blob = await encodeAt(qualityArg);
    return {
      blob,
      outputWidth: outputCanvas.width,
      outputHeight: outputCanvas.height,
    };
  }

  if (format === 'png') {
    const blob = await canvasToBlobAsync(outputCanvas, 'image/png');
    return { blob, outputWidth: outputCanvas.width, outputHeight: outputCanvas.height };
  }

  if (format === 'gif') {
    const ctx = outputCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to read canvas pixels for GIF encoding.');
    const imageData = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
    const { encodeRgbaToGifBlob } = await import('./encoders/gifEncoder');
    const blob = await encodeRgbaToGifBlob(
      imageData.data,
      outputCanvas.width,
      outputCanvas.height
    );
    return { blob, outputWidth: outputCanvas.width, outputHeight: outputCanvas.height };
  }

  if (format === 'bmp') {
    const ctx = outputCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to read canvas pixels for BMP encoding.');
    const imageData = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
    const { encodeRgbaToBmpBlob } = await import('./encoders/bmpEncoder');
    const blob = encodeRgbaToBmpBlob(imageData.data, outputCanvas.width, outputCanvas.height);
    return { blob, outputWidth: outputCanvas.width, outputHeight: outputCanvas.height };
  }

  if (format === 'tiff') {
    const ctx = outputCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to read canvas pixels for TIFF encoding.');
    const imageData = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
    const { encodeRgbaToTiffBlob } = await import('./encoders/tiffEncoder');
    const blob = encodeRgbaToTiffBlob(imageData.data, outputCanvas.width, outputCanvas.height);
    return { blob, outputWidth: outputCanvas.width, outputHeight: outputCanvas.height };
  }

  if (format === 'svg') {
    const pngBlob = await canvasToBlobAsync(outputCanvas, 'image/png');
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const { encodePngBytesToSvgBlob } = await import('./encoders/svgEncoder');
    const blob = encodePngBytesToSvgBlob(pngBytes, outputCanvas.width, outputCanvas.height);
    return { blob, outputWidth: outputCanvas.width, outputHeight: outputCanvas.height };
  }

  if (format === 'pdf') {
    const jpegBlob = await canvasToBlobAsync(outputCanvas, 'image/jpeg', 0.92);
    const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
    const { encodeJpegBytesToPdfBlob } = await import('./encoders/pdfEncoder');
    const blob = encodeJpegBytesToPdfBlob(jpegBytes, outputCanvas.width, outputCanvas.height);
    return { blob, outputWidth: outputCanvas.width, outputHeight: outputCanvas.height };
  }

  if (format === 'ico') {
    const { encodePngEntriesToIcoBlob } = await import('./encoders/icoEncoder');
    const selectedSizes = version.icoSizes
      .filter((s) => Number.isFinite(s) && s >= 16 && s <= 256)
      .sort((a, b) => a - b);

    if (selectedSizes.length === 0) {
      // Single ICO from current canvas clamped to 256px max
      const maxDim = 256;
      const clampedW = Math.min(maxDim, outputCanvas.width);
      const clampedH = Math.min(maxDim, outputCanvas.height);
      let entryCanvas = outputCanvas;
      if (outputCanvas.width > maxDim || outputCanvas.height > maxDim) {
        const geo = calculateResizeGeometry(
          sourceDecoded.width,
          sourceDecoded.height,
          clampedW,
          clampedH,
          version.resizeMode
        );
        entryCanvas = renderResizedCanvas(sourceDecoded, geo, 'png');
      }
      try {
        const pngBlob = await canvasToBlobAsync(entryCanvas, 'image/png');
        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        const blob = encodePngEntriesToIcoBlob([
          { width: entryCanvas.width, height: entryCanvas.height, pngBytes },
        ]);
        return { blob, outputWidth: entryCanvas.width, outputHeight: entryCanvas.height };
      } finally {
        if (entryCanvas !== outputCanvas) releaseCanvas(entryCanvas);
      }
    }

    const entries: Array<{ width: number; height: number; pngBytes: Uint8Array }> = [];
    for (const size of selectedSizes) {
      const geo = calculateResizeGeometry(
        sourceDecoded.width,
        sourceDecoded.height,
        size,
        size,
        version.resizeMode === 'fit' ? 'crop' : version.resizeMode
      );
      const iconCanvas = renderResizedCanvas(sourceDecoded, geo, 'png');
      try {
        const pngBlob = await canvasToBlobAsync(iconCanvas, 'image/png');
        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        entries.push({ width: iconCanvas.width, height: iconCanvas.height, pngBytes });
      } finally {
        releaseCanvas(iconCanvas);
      }
    }

    const largest = entries[entries.length - 1];
    const blob = encodePngEntriesToIcoBlob(entries);
    return {
      blob,
      outputWidth: largest.width,
      outputHeight: largest.height,
    };
  }

  throw new Error(`Unsupported output format: ${format}`);
}

export async function convertSourceForVersion(
  item: UploadedImageItem,
  transformedSource: DecodedImageSource,
  version: OutputVersionConfig,
  outputName: string,
  animatedFirstFrameWarning?: string
): Promise<ConvertedImageItem> {
  const isOriginal = version.sizingMode === 'original';
  const targetW = isOriginal ? null : parseDimensionInput(version.widthInput);
  const targetH = isOriginal ? null : parseDimensionInput(version.heightInput);

  let geometry = calculateResizeGeometry(
    transformedSource.width,
    transformedSource.height,
    targetW,
    targetH,
    version.resizeMode
  );

  // ICO entries cannot exceed 256x256
  if (version.outputFormat === 'ico' && version.icoSizes.length > 0) {
    const maxIcon = Math.max(...version.icoSizes);
    geometry = calculateResizeGeometry(
      transformedSource.width,
      transformedSource.height,
      maxIcon,
      maxIcon,
      version.resizeMode === 'fit' ? 'crop' : version.resizeMode
    );
  } else if (
    version.outputFormat === 'ico' &&
    (geometry.outputWidth > 256 || geometry.outputHeight > 256)
  ) {
    geometry = calculateResizeGeometry(
      transformedSource.width,
      transformedSource.height,
      Math.min(256, geometry.outputWidth),
      Math.min(256, geometry.outputHeight),
      'fit'
    );
  }

  const outputCanvas = renderResizedCanvas(transformedSource, geometry, version.outputFormat);

  try {
    const encoded = await encodeCanvasToFormat(transformedSource, outputCanvas, version);
    const { previewUrl, thumbnailUrl } = await createPreviewUrlsFromCanvas(
      outputCanvas,
      version.outputFormat,
      encoded.blob
    );

    const warningMessage =
      version.outputFormat === 'gif' && item.isAnimated ? animatedFirstFrameWarning : undefined;

    return {
      id: `converted-${item.id}-${version.id}-${crypto.randomUUID()}`,
      sourceId: item.id,
      versionId: version.id,
      versionName: version.name,
      outputName,
      outputFormat: version.outputFormat,
      outputWidth: encoded.outputWidth,
      outputHeight: encoded.outputHeight,
      originalSize: item.originalSize,
      finalSize: encoded.blob.size,
      blob: encoded.blob,
      previewUrl,
      thumbnailUrl,
      status: 'success',
      warningMessage,
      targetSizeBytes: encoded.targetSizeBytes,
      targetSizeMet: encoded.targetSizeMet,
    };
  } finally {
    releaseCanvas(outputCanvas);
  }
}

export interface BatchRunnerDependencies<TInput, TResult> {
  convertItem: (item: TInput, outputName: string) => Promise<TResult>;
  yieldToMain?: () => Promise<void>;
}

const defaultYieldToMain = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

/**
 * Legacy-compatible single-version batch helper used by unit tests and simple flows.
 */
export async function runBatchConversion<
  TInput extends { id: string; name: string; originalSize: number },
  TResult extends { status: 'success' | 'error'; outputName: string }
>(
  items: TInput[],
  outputFormat: OutputFormat,
  onProgress: (processed: number, total: number, currentFileName: string) => void,
  createErrorItem: (item: TInput, outputName: string, errorMessage: string) => TResult,
  deps: BatchRunnerDependencies<TInput, TResult>,
  rename?: BatchRenameConfig
): Promise<TResult[]> {
  const results: TResult[] = [];
  const usedNamesLower = new Set<string>();
  const total = items.length;
  const yieldFn = deps.yieldToMain ?? defaultYieldToMain;

  onProgress(0, total, items[0]?.name ?? '');

  for (let i = 0; i < total; i += 1) {
    const item = items[i];
    const baseName = buildRenamedBaseFilename(item.name, i, rename);
    const uniqueName = deduplicateOutputFilename(baseName, outputFormat, usedNamesLower, true);
    onProgress(i, total, item.name);

    try {
      const converted = await deps.convertItem(item, uniqueName);
      results.push(converted);
    } catch (error) {
      const message =
        error instanceof Error && error.message ? error.message : 'Failed to process image.';
      results.push(createErrorItem(item, uniqueName, message));
    }

    onProgress(i + 1, total, item.name);
    await yieldFn();
  }

  return results;
}

/**
 * Processes an image batch across all active Output Versions.
 * Decodes and transforms each original file ONCE per item so every version renders
 * directly from the crisp source image without chaining lossy compressions.
 */
export async function processImageBatch(
  items: UploadedImageItem[],
  settings: ConversionSettings,
  onProgress: (processed: number, total: number, currentFileName: string) => void,
  animatedFirstFrameWarning?: string,
  userPresets: UserPreset[] = [],
  activePresetName?: string | null,
  originalLabel = 'Original Size'
): Promise<ConvertedImageItem[]> {
  const versions = getActiveOutputVersions(settings, userPresets, activePresetName, originalLabel);
  const totalTasks = items.length * versions.length;
  const results: ConvertedImageItem[] = [];
  const usedNamesByVersion = new Map<string, Set<string>>();

  for (const version of versions) {
    usedNamesByVersion.set(version.id, new Set<string>());
  }

  let completedTasks = 0;
  onProgress(0, totalTasks, items[0]?.name ?? '');

  for (let itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
    const item = items[itemIndex];
    const baseName = buildRenamedBaseFilename(item.name, itemIndex, settings.rename);

    let decodedSource: DecodedImageSource | null = null;
    let transformedSource: DecodedImageSource | null = null;
    let decodeError: string | null = null;

    try {
      decodedSource = await decodeImageFile(item.file);
      transformedSource = applyTransformToDecoded(decodedSource, settings.transform);
    } catch (error) {
      decodeError =
        error instanceof Error && error.message ? error.message : 'Failed to decode image.';
      decodedSource?.cleanup();
      decodedSource = null;
      transformedSource = null;
    }

    try {
      for (const version of versions) {
        const usedSet = usedNamesByVersion.get(version.id) ?? new Set<string>();
        const uniqueName = deduplicateOutputFilename(
          baseName,
          version.outputFormat,
          usedSet,
          true
        );

        onProgress(completedTasks, totalTasks, `${item.name}`);

        if (!transformedSource || decodeError) {
          results.push({
            id: `converted-err-${item.id}-${version.id}`,
            sourceId: item.id,
            versionId: version.id,
            versionName: version.name,
            outputName: uniqueName,
            outputFormat: version.outputFormat,
            outputWidth: item.originalWidth,
            outputHeight: item.originalHeight,
            originalSize: item.originalSize,
            finalSize: 0,
            blob: new Blob(),
            previewUrl: '',
            thumbnailUrl: '',
            status: 'error',
            errorMessage: decodeError ?? 'Failed to decode image.',
          });
        } else {
          try {
            const converted = await convertSourceForVersion(
              item,
              transformedSource,
              version,
              uniqueName,
              animatedFirstFrameWarning
            );
            results.push(converted);
          } catch (error) {
            const message =
              error instanceof Error && error.message
                ? error.message
                : 'Failed to process image.';
            results.push({
              id: `converted-err-${item.id}-${version.id}`,
              sourceId: item.id,
              versionId: version.id,
              versionName: version.name,
              outputName: uniqueName,
              outputFormat: version.outputFormat,
              outputWidth: transformedSource.width,
              outputHeight: transformedSource.height,
              originalSize: item.originalSize,
              finalSize: 0,
              blob: new Blob(),
              previewUrl: '',
              thumbnailUrl: '',
              status: 'error',
              errorMessage: message,
            });
          }
        }

        completedTasks += 1;
        onProgress(completedTasks, totalTasks, item.name);
        await defaultYieldToMain();
      }
    } finally {
      transformedSource?.cleanup();
    }
  }

  return results;
}

export async function createZipFromConvertedImages(
  items: ConvertedImageItem[],
  groupByVersionFolders = false
): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const successfulItems = items.filter((item) => item.status === 'success');

  if (!groupByVersionFolders) {
    const usedRootNames = new Set<string>();
    for (const item of successfulItems) {
      const safeName = item.outputName.replace(/[/\\]/g, '_');
      let entryName = safeName;
      let counter = 1;
      while (usedRootNames.has(entryName.toLowerCase())) {
        const dotIdx = safeName.lastIndexOf('.');
        entryName =
          dotIdx > 0
            ? `${safeName.slice(0, dotIdx)} (${counter})${safeName.slice(dotIdx)}`
            : `${safeName} (${counter})`;
        counter += 1;
      }
      usedRootNames.add(entryName.toLowerCase());
      zip.file(entryName, item.blob, { compression: 'STORE' });
    }
  } else {
    const folderNameByVersionId = new Map<string, string>();
    const usedFolders = new Set<string>();
    const usedFilesInFolder = new Map<string, Set<string>>();

    for (const item of successfulItems) {
      let folder = folderNameByVersionId.get(item.versionId);
      if (!folder) {
        const baseFolder = sanitizeFolderName(item.versionName, 'version');
        folder = baseFolder;
        let idx = 2;
        while (usedFolders.has(folder)) {
          folder = `${baseFolder}-${idx}`;
          idx += 1;
        }
        usedFolders.add(folder);
        folderNameByVersionId.set(item.versionId, folder);
        usedFilesInFolder.set(folder, new Set<string>());
      }

      const usedInFolder = usedFilesInFolder.get(folder)!;
      const safeName = item.outputName.replace(/[/\\]/g, '_');
      let entryName = safeName;
      let counter = 1;
      while (usedInFolder.has(entryName.toLowerCase())) {
        const dotIdx = safeName.lastIndexOf('.');
        entryName =
          dotIdx > 0
            ? `${safeName.slice(0, dotIdx)} (${counter})${safeName.slice(dotIdx)}`
            : `${safeName} (${counter})`;
        counter += 1;
      }
      usedInFolder.add(entryName.toLowerCase());
      zip.file(`${folder}/${entryName}`, item.blob, { compression: 'STORE' });
    }
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'STORE',
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export function revokeUploadedItemUrls(items: UploadedImageItem[]): void {
  for (const item of items) {
    if (item.thumbnailUrl) {
      URL.revokeObjectURL(item.thumbnailUrl);
    }
  }
}

export function revokeConvertedItemUrls(items: ConvertedImageItem[]): void {
  for (const item of items) {
    if (item.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
    if (item.thumbnailUrl && item.thumbnailUrl !== item.previewUrl) {
      URL.revokeObjectURL(item.thumbnailUrl);
    }
  }
}

export function partitionConvertedBySourceId(
  items: ConvertedImageItem[],
  sourceId: string
): { remaining: ConvertedImageItem[]; removed: ConvertedImageItem[] } {
  const remaining: ConvertedImageItem[] = [];
  const removed: ConvertedImageItem[] = [];

  for (const item of items) {
    if (item.sourceId === sourceId) {
      removed.push(item);
    } else {
      remaining.push(item);
    }
  }

  return { remaining, removed };
}
