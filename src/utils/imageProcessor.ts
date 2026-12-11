import JSZip from 'jszip';
import type {
  ConversionSettings,
  ConvertedImageItem,
  OutputFormat,
  ResizeGeometry,
  UploadedImageItem,
} from '../types/converter';
import {
  calculateResizeGeometry,
  deduplicateOutputFilename,
  extractFormatLabel,
  getMimeTypeForFormat,
  parseDimensionInput,
} from './imageGeometry';

export interface DecodedImageSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

/**
 * Decodes an image File into a CanvasImageSource with EXIF orientation applied.
 * Falls back to HTMLImageElement for formats like SVG where createImageBitmap may not apply.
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
  // Ensure context initialization matches alpha preference
  canvas.getContext('2d', { alpha });
  return canvas;
}

function releaseCanvas(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * Draws a source image into a target canvas using progressive half-step downscaling
 * to avoid aliasing and preserve fine detail and sharpness.
 */
const MAX_CANVAS_PIXELS = 100_000_000;

export function renderResizedCanvas(
  decoded: DecodedImageSource,
  geometry: ResizeGeometry,
  outputFormat: OutputFormat
): HTMLCanvasElement {
  const { outputWidth, outputHeight, sourceX, sourceY, sourceWidth, sourceHeight } = geometry;
  if (outputWidth * outputHeight > MAX_CANVAS_PIXELS) {
    throw new Error('Target image dimensions exceed browser canvas safety limit.');
  }
  const preserveAlpha = outputFormat !== 'jpg';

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
    // Fill solid white background for JPG to replace any transparency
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

/**
 * Generates a lightweight thumbnail ObjectURL (max 160px) so large uploaded batches
 * do not keep full-resolution decoded images in DOM memory.
 */
async function createThumbnailUrlFromDecoded(decoded: DecodedImageSource): Promise<string> {
  const maxDim = 160;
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
    const thumbBlob = await canvasToBlobAsync(thumbCanvas, 'image/webp', 0.82);
    return URL.createObjectURL(thumbBlob);
  } catch {
    const fallbackBlob = await canvasToBlobAsync(thumbCanvas, 'image/png');
    return URL.createObjectURL(fallbackBlob);
  } finally {
    releaseCanvas(thumbCanvas);
  }
}

export async function inspectUploadedFile(file: File): Promise<UploadedImageItem> {
  const decoded = await decodeImageFile(file);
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
    };
  } finally {
    decoded.cleanup();
  }
}

export async function convertSingleImage(
  item: UploadedImageItem,
  settings: ConversionSettings,
  outputName: string
): Promise<ConvertedImageItem> {
  const targetW = parseDimensionInput(settings.widthInput);
  const targetH = parseDimensionInput(settings.heightInput);
  const decoded = await decodeImageFile(item.file);

  let outputCanvas: HTMLCanvasElement | null = null;
  let thumbCanvas: HTMLCanvasElement | null = null;

  try {
    const geometry = calculateResizeGeometry(
      decoded.width,
      decoded.height,
      targetW,
      targetH,
      settings.resizeMode
    );

    outputCanvas = renderResizedCanvas(decoded, geometry, settings.outputFormat);
    const mimeType = getMimeTypeForFormat(settings.outputFormat);
    const qualityArg =
      settings.outputFormat === 'png'
        ? undefined
        : Math.max(0.01, Math.min(1, settings.quality / 100));

    const blob = await canvasToBlobAsync(outputCanvas, mimeType, qualityArg);
    const previewUrl = URL.createObjectURL(blob);

    // Create lightweight thumbnail from the converted output canvas for list display
    const maxThumb = 160;
    const thumbScale = Math.min(1, maxThumb / Math.max(geometry.outputWidth, geometry.outputHeight));
    const thumbW = Math.max(1, Math.round(geometry.outputWidth * thumbScale));
    const thumbH = Math.max(1, Math.round(geometry.outputHeight * thumbScale));

    let thumbnailUrl = previewUrl;
    if (thumbScale < 1) {
      thumbCanvas = createCanvas(thumbW, thumbH, settings.outputFormat !== 'jpg');
      const thumbCtx = thumbCanvas.getContext('2d', {
        alpha: settings.outputFormat !== 'jpg',
      });
      if (thumbCtx) {
        thumbCtx.imageSmoothingEnabled = true;
        thumbCtx.imageSmoothingQuality = 'high';
        thumbCtx.drawImage(outputCanvas, 0, 0, thumbW, thumbH);
        const thumbBlob = await canvasToBlobAsync(thumbCanvas, 'image/webp', 0.84).catch(() =>
          canvasToBlobAsync(thumbCanvas!, 'image/png')
        );
        thumbnailUrl = URL.createObjectURL(thumbBlob);
      }
    }

    return {
      id: `converted-${item.id}`,
      sourceId: item.id,
      outputName,
      outputFormat: settings.outputFormat,
      outputWidth: geometry.outputWidth,
      outputHeight: geometry.outputHeight,
      originalSize: item.originalSize,
      finalSize: blob.size,
      blob,
      previewUrl,
      thumbnailUrl,
      status: 'success',
    };
  } finally {
    releaseCanvas(outputCanvas);
    releaseCanvas(thumbCanvas);
    decoded.cleanup();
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
 * Processes an image batch sequentially with event-loop yields to keep the UI responsive
 * and isolate per-file failures so the rest of the batch continues.
 */
export async function runBatchConversion<
  TInput extends { id: string; name: string; originalSize: number },
  TResult extends { status: 'success' | 'error'; outputName: string }
>(
  items: TInput[],
  outputFormat: OutputFormat,
  onProgress: (processed: number, total: number, currentFileName: string) => void,
  createErrorItem: (item: TInput, outputName: string, errorMessage: string) => TResult,
  deps: BatchRunnerDependencies<TInput, TResult>
): Promise<TResult[]> {
  const results: TResult[] = [];
  const usedNamesLower = new Set<string>();
  const total = items.length;
  const yieldFn = deps.yieldToMain ?? defaultYieldToMain;

  onProgress(0, total, items[0]?.name ?? '');

  for (let i = 0; i < total; i += 1) {
    const item = items[i];
    const uniqueName = deduplicateOutputFilename(item.name, outputFormat, usedNamesLower);
    onProgress(i, total, item.name);

    try {
      const converted = await deps.convertItem(item, uniqueName);
      results.push(converted);
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Failed to process image.';
      results.push(createErrorItem(item, uniqueName, message));
    }

    onProgress(i + 1, total, item.name);
    await yieldFn();
  }

  return results;
}

export async function processImageBatch(
  items: UploadedImageItem[],
  settings: ConversionSettings,
  onProgress: (processed: number, total: number, currentFileName: string) => void
): Promise<ConvertedImageItem[]> {
  return runBatchConversion<UploadedImageItem, ConvertedImageItem>(
    items,
    settings.outputFormat,
    onProgress,
    (item, outputName, errorMessage) => ({
      id: `converted-err-${item.id}`,
      sourceId: item.id,
      outputName,
      outputFormat: settings.outputFormat,
      outputWidth: item.originalWidth,
      outputHeight: item.originalHeight,
      originalSize: item.originalSize,
      finalSize: 0,
      blob: new Blob(),
      previewUrl: '',
      thumbnailUrl: '',
      status: 'error',
      errorMessage,
    }),
    {
      convertItem: (item, outputName) => convertSingleImage(item, settings, outputName),
    }
  );
}

export async function createZipFromConvertedImages(items: ConvertedImageItem[]): Promise<Blob> {
  const zip = new JSZip();
  const successfulItems = items.filter((item) => item.status === 'success');

  for (const item of successfulItems) {
    const safeEntryName = item.outputName.replace(/[/\\]/g, '_');
    zip.file(safeEntryName, item.blob, { compression: 'STORE' });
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
  // Delay revocation slightly so browser initiates download cleanly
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
