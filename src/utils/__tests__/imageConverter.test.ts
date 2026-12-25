import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_IMAGE_DIMENSION,
  ORIGINAL_COPY_PRESET_ID,
  buildRenamedBaseFilename,
  calculateResizeGeometry,
  createDefaultSettings,
  deduplicateOutputFilename,
  getActiveOutputVersions,
  getConversionSignature,
  getTransformedDimensions,
  parseDimensionInput,
  sanitizeFolderName,
} from '../imageGeometry.ts';
import {
  createZipFromConvertedImages,
  findBestQualityBlob,
  partitionConvertedBySourceId,
  runBatchConversion,
} from '../imageProcessor.ts';
import type { ConvertedImageItem } from '../../types/converter.ts';
import JSZip from 'jszip';
import {
  SUPPORTED_LANG_CODES,
  buildSitemapXml,
  getCanonicalUrlForLanguage,
  getLanguageFromPathname,
  getLanguagePath,
  localizeHtmlDocument,
} from '../seoConfig.ts';
import { SUPPORTED_LANGUAGES } from '../../i18n/index.ts';
import fs from 'node:fs';
import { sanitizeConversionSettings } from '../presetsStorage.ts';
import { encodeRgbaToBmpBytes } from '../encoders/bmpEncoder.ts';
import { encodeRgbaToTiffBytes } from '../encoders/tiffEncoder.ts';
import { encodePngEntriesToIcoBytes } from '../encoders/icoEncoder.ts';
import { encodePngBytesToSvgString } from '../encoders/svgEncoder.ts';
import { encodeJpegBytesToPdfBytes } from '../encoders/pdfEncoder.ts';

test('calculateResizeGeometry: preserves original dimensions when both inputs are null', () => {
  const geo = calculateResizeGeometry(1920, 1080, null, null, 'fit');
  assert.deepEqual(geo, {
    outputWidth: 1920,
    outputHeight: 1080,
    sourceX: 0,
    sourceY: 0,
    sourceWidth: 1920,
    sourceHeight: 1080,
  });
});

test('calculateResizeGeometry: calculates proportional height and width when single dimension is set', () => {
  const wOnly = calculateResizeGeometry(1600, 900, 800, null, 'fit');
  assert.equal(wOnly.outputWidth, 800);
  assert.equal(wOnly.outputHeight, 450);

  const hOnly = calculateResizeGeometry(1000, 2000, null, 500, 'crop');
  assert.equal(hOnly.outputWidth, 250);
  assert.equal(hOnly.outputHeight, 500);
});

test('calculateResizeGeometry: handles stretch, fit, and crop modes accurately', () => {
  const stretch = calculateResizeGeometry(1000, 500, 333, 500, 'stretch');
  assert.deepEqual(stretch, {
    outputWidth: 333,
    outputHeight: 500,
    sourceX: 0,
    sourceY: 0,
    sourceWidth: 1000,
    sourceHeight: 500,
  });

  const fit = calculateResizeGeometry(1000, 1000, 333, 500, 'fit');
  assert.equal(fit.outputWidth, 333);
  assert.equal(fit.outputHeight, 333);

  const cropWide = calculateResizeGeometry(2000, 1000, 300, 600, 'crop');
  assert.equal(cropWide.outputWidth, 300);
  assert.equal(cropWide.outputHeight, 600);
  assert.equal(cropWide.sourceWidth, 500);
  assert.equal(cropWide.sourceX, 750);

  const cropTall = calculateResizeGeometry(1000, 2000, 600, 300, 'crop');
  assert.equal(cropTall.sourceHeight, 500);
  assert.equal(cropTall.sourceY, 750);
});

test('dimension bounds: clamps oversized dimensions to MAX_IMAGE_DIMENSION', () => {
  assert.equal(parseDimensionInput('99999999'), MAX_IMAGE_DIMENSION);
  const clamped = calculateResizeGeometry(1000, 1000, 50000, 50000, 'stretch');
  assert.equal(clamped.outputWidth, MAX_IMAGE_DIMENSION);
  assert.equal(clamped.outputHeight, MAX_IMAGE_DIMENSION);
});

test('deduplicateOutputFilename: avoids collisions and strips path traversal characters', () => {
  const used = new Set<string>();
  assert.equal(deduplicateOutputFilename('vacation.png', 'webp', used), 'vacation.webp');
  assert.equal(deduplicateOutputFilename('vacation.jpg', 'webp', used), 'vacation (1).webp');
  assert.equal(deduplicateOutputFilename('Vacation.jpeg', 'webp', used), 'Vacation (2).webp');
  assert.equal(deduplicateOutputFilename('../../etc/passwd.png', 'webp', used), 'passwd.webp');
  assert.equal(deduplicateOutputFilename('..\\..\\evil\x00name.jpg', 'png', used), 'evil_name.png');
});

test('runBatchConversion: tracks progress, deduplicates names, and continues after single-file error', async () => {
  const inputs = [
    { id: '1', name: 'hero.png', originalSize: 1000 },
    { id: '2', name: 'broken.png', originalSize: 500 },
    { id: '3', name: 'hero.jpg', originalSize: 800 },
  ];

  const progressEvents: Array<{ processed: number; total: number; file: string }> = [];

  type MockBatchInput = { id: string; name: string; originalSize: number };
  type MockBatchResult =
    | { id: string; outputName: string; status: 'success' }
    | { id: string; outputName: string; status: 'error'; errorMessage: string };

  const results = await runBatchConversion<MockBatchInput, MockBatchResult>(
    inputs,
    'webp',
    (processed, total, file) => {
      progressEvents.push({ processed, total, file });
    },
    (item, outputName, errorMessage) => ({
      id: `err-${item.id}`,
      outputName,
      status: 'error',
      errorMessage,
    }),
    {
      yieldToMain: async () => {},
      convertItem: async (item, outputName) => {
        if (item.id === '2') {
          throw new Error('Corrupt image header');
        }
        return {
          id: `ok-${item.id}`,
          outputName,
          status: 'success',
        };
      },
    }
  );

  assert.equal(results.length, 3);
  assert.deepEqual(results[0], { id: 'ok-1', outputName: 'hero.webp', status: 'success' });
  assert.equal(results[1].status, 'error');
  assert.equal(results[1].outputName, 'broken.webp');
  assert.deepEqual(results[2], { id: 'ok-3', outputName: 'hero (1).webp', status: 'success' });

  const lastProgress = progressEvents[progressEvents.length - 1];
  assert.deepEqual(lastProgress, { processed: 3, total: 3, file: 'hero.jpg' });
});

test('batch rename and folder sanitization: formats prefix, suffix, sequential padding, and safe folder names', () => {
  const renamed = buildRenamedBaseFilename('deck/fool.png', 4, {
    enabled: true,
    keepOriginalName: true,
    prefix: 'tarot_',
    suffix: '_web',
    sequentialNumbering: true,
    startNumber: 10,
    padding: 3,
  });
  assert.equal(renamed, 'tarot_fool_014_web');

  const noOrig = buildRenamedBaseFilename('photo.jpg', 0, {
    enabled: true,
    keepOriginalName: false,
    prefix: 'card_',
    suffix: '',
    sequentialNumbering: true,
    startNumber: 1,
    padding: 4,
  });
  assert.equal(noOrig, 'card_0001');

  assert.equal(sanitizeFolderName('../My Version 2: Web!'), 'my-version-2-web');
});

test('getTransformedDimensions: swaps width and height for 90 and 270 degree rotations', () => {
  assert.deepEqual(
    getTransformedDimensions(800, 600, { rotate: 90, flipHorizontal: false, flipVertical: false }),
    { width: 600, height: 800 }
  );
  assert.deepEqual(
    getTransformedDimensions(800, 600, { rotate: 180, flipHorizontal: true, flipVertical: false }),
    { width: 800, height: 600 }
  );
  assert.deepEqual(
    getTransformedDimensions(800, 600, { rotate: 270, flipHorizontal: false, flipVertical: true }),
    { width: 600, height: 800 }
  );
});

test('sanitizeConversionSettings: preserves Auto empty dimensions instead of falling back to defaults', () => {
  const base = createDefaultSettings();
  const sanitized = sanitizeConversionSettings({
    ...base,
    sizingMode: 'custom',
    widthInput: '800',
    heightInput: '',
    outputFormat: 'avif',
  });
  assert.equal(sanitized.widthInput, '800');
  assert.equal(sanitized.heightInput, '');
  assert.equal(sanitized.outputFormat, 'avif');
});

test('findBestQualityBlob: converges within target size and flags impossible targets', async () => {
  // Simulated encoder where byte size grows linearly with quality (10 KB .. 500 KB)
  const encodeSimulated = async (q: number) => ({
    size: Math.round(10_000 + q * 490_000),
    q,
  });

  const met = await findBestQualityBlob(200_000, encodeSimulated);
  assert.equal(met.targetMet, true);
  assert.ok(met.blob.size <= 200_000);
  assert.ok(met.iterations <= 8);

  const missed = await findBestQualityBlob(5_000, encodeSimulated);
  assert.equal(missed.targetMet, false);
  assert.equal(missed.blob.q, 0.02);
});

test('binary encoders: produce valid BMP, TIFF, ICO, SVG, and PDF headers', () => {
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255, 0, 255, 0, 128,
    0, 0, 255, 255, 255, 255, 255, 255,
  ]);

  const bmp = encodeRgbaToBmpBytes(rgba, 2, 2);
  assert.equal(String.fromCharCode(bmp[0], bmp[1]), 'BM');

  const tiff = encodeRgbaToTiffBytes(rgba, 2, 2);
  assert.equal(String.fromCharCode(tiff[0], tiff[1]), 'II');
  assert.equal(tiff[2], 42);

  const ico = encodePngEntriesToIcoBytes([
    { width: 16, height: 16, pngBytes: new Uint8Array([137, 80, 78, 71]) },
    { width: 32, height: 32, pngBytes: new Uint8Array([137, 80, 78, 71, 13, 10]) },
  ]);
  assert.equal(ico[2], 1); // Icon type
  assert.equal(ico[4], 2); // 2 images

  const svg = encodePngBytesToSvgString(new Uint8Array([1, 2, 3]), 100, 50);
  assert.ok(svg.includes('<svg') && svg.includes('width="100"') && svg.includes('data:image/png;base64,'));

  const pdf = encodeJpegBytesToPdfBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 400, 200);
  const pdfText = new TextDecoder().decode(pdf);
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('/Filter /DCTDecode'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));
});

test('getActiveOutputVersions: resolves preset-linked extra copies and Original Size dynamically', () => {
  const base = createDefaultSettings();
  const savedPreset = {
    id: 'preset-thumb',
    name: 'Thumb PNG',
    updatedAt: 1,
    settings: {
      ...createDefaultSettings(),
      sizingMode: 'custom' as const,
      widthInput: '150',
      heightInput: '',
      outputFormat: 'png' as const,
    },
  };

  const versions = getActiveOutputVersions(
    {
      ...base,
      multipleVersionsEnabled: true,
      extraVersions: [
        {
          ...base,
          id: 'copy-2',
          presetId: 'preset-thumb',
          name: 'Old Name',
        },
        {
          ...base,
          id: 'copy-3',
          presetId: ORIGINAL_COPY_PRESET_ID,
          name: 'Original Size',
        },
      ],
    },
    [savedPreset],
    'Hero Banner',
    'Original Size'
  );

  assert.equal(versions.length, 3);
  assert.equal(versions[0].name, 'Hero Banner');
  assert.equal(versions[1].name, 'Thumb PNG');
  assert.equal(versions[1].widthInput, '150');
  assert.equal(versions[1].outputFormat, 'png');
  assert.equal(versions[2].sizingMode, 'original');
  assert.equal(versions[2].name, 'Original Size');
});

test('getConversionSignature: detects setting changes and matches again when restored', () => {
  const base = createDefaultSettings();
  const baseSig = getConversionSignature(base);

  const changedFormat = { ...base, outputFormat: 'png' as const };
  assert.notEqual(getConversionSignature(changedFormat), baseSig);
  // Restoring format (even if inactive quality was untouched or changed via non-quality format) restores signature
  assert.equal(getConversionSignature({ ...changedFormat, outputFormat: 'webp' }), baseSig);

  const changedDims = { ...base, widthInput: '800' };
  assert.notEqual(getConversionSignature(changedDims), baseSig);
  assert.equal(getConversionSignature({ ...changedDims, widthInput: '' }), baseSig);

  const changedQuality = { ...base, quality: 72 };
  assert.notEqual(getConversionSignature(changedQuality), baseSig);
  assert.equal(getConversionSignature({ ...changedQuality, quality: 100 }), baseSig);

  const changedTargetSize = {
    ...base,
    optimizationMode: 'targetSize' as const,
    targetSizeValue: '200',
  };
  assert.notEqual(getConversionSignature(changedTargetSize), baseSig);
  assert.equal(
    getConversionSignature({
      ...changedTargetSize,
      optimizationMode: 'quality',
      targetSizeValue: '999',
    }),
    baseSig
  );

  const changedRename = {
    ...base,
    rename: { ...base.rename, enabled: true, prefix: 'web_' },
  };
  assert.notEqual(getConversionSignature(changedRename), baseSig);
  assert.equal(
    getConversionSignature({
      ...changedRename,
      rename: { ...changedRename.rename, enabled: false },
    }),
    baseSig
  );

  const changedTransform = {
    ...base,
    transform: { ...base.transform, rotate: 90 as const },
  };
  assert.notEqual(getConversionSignature(changedTransform), baseSig);
  assert.equal(
    getConversionSignature({
      ...changedTransform,
      transform: { ...changedTransform.transform, rotate: 0 },
    }),
    baseSig
  );

  const withCopy = {
    ...base,
    multipleVersionsEnabled: true,
    extraVersions: [
      {
        ...base,
        id: 'copy-a',
        name: 'Mobile',
        widthInput: '640',
      },
    ],
  };
  assert.notEqual(getConversionSignature(withCopy), baseSig);
  // Deleting and re-adding identical copy with a new UUID still matches
  const recreatedCopy = {
    ...base,
    multipleVersionsEnabled: true,
    extraVersions: [
      {
        ...base,
        id: 'copy-b',
        name: 'Mobile',
        widthInput: '640',
      },
    ],
  };
  assert.equal(getConversionSignature(recreatedCopy), getConversionSignature(withCopy));
});

test('partitionConvertedBySourceId and createZipFromConvertedImages: removes only matching sourceId across duplicate filenames and copies', async () => {
  const makeItem = (
    id: string,
    sourceId: string,
    versionId: string,
    versionName: string,
    outputName: string
  ): ConvertedImageItem => ({
    id,
    sourceId,
    versionId,
    versionName,
    outputName,
    outputFormat: 'webp',
    outputWidth: 100,
    outputHeight: 100,
    originalSize: 200,
    finalSize: 100,
    blob: new Blob([id], { type: 'image/webp' }),
    previewUrl: '',
    thumbnailUrl: '',
    status: 'success',
  });

  // Two distinct uploaded images with identical filename "photo.png" and 2 output versions each
  const allConverted: ConvertedImageItem[] = [
    makeItem('c1', 'source-1', 'primary', 'Main', 'photo.webp'),
    makeItem('c2', 'source-1', 'copy-2', 'Thumb', 'photo.webp'),
    makeItem('c3', 'source-2', 'primary', 'Main', 'photo (1).webp'),
    makeItem('c4', 'source-2', 'copy-2', 'Thumb', 'photo (1).webp'),
  ];

  const { remaining, removed } = partitionConvertedBySourceId(allConverted, 'source-1');
  assert.equal(removed.length, 2);
  assert.deepEqual(
    removed.map((r) => r.id),
    ['c1', 'c2']
  );
  assert.equal(remaining.length, 2);
  assert.deepEqual(
    remaining.map((r) => r.id),
    ['c3', 'c4']
  );

  const zipBlob = await createZipFromConvertedImages(remaining, true);
  const loadedZip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
  const fileEntries = Object.keys(loadedZip.files).filter((k) => !loadedZip.files[k].dir);
  assert.deepEqual(fileEntries.sort(), ['main/photo (1).webp', 'thumb/photo (1).webp']);
});

test('multilingual SEO routing: SUPPORTED_LANG_CODES matches SUPPORTED_LANGUAGES and maps paths accurately', () => {
  assert.deepEqual(
    [...SUPPORTED_LANG_CODES],
    SUPPORTED_LANGUAGES.map((l) => l.code)
  );
  assert.equal(SUPPORTED_LANG_CODES.length, 14);
  assert.equal(getLanguagePath('en'), '/');
  assert.equal(getLanguagePath('ru'), '/ru/');
  assert.equal(getLanguagePath('ar'), '/ar/');
  assert.equal(getCanonicalUrlForLanguage('en'), 'https://image-converter.anchik.net/');
  assert.equal(getCanonicalUrlForLanguage('pl'), 'https://image-converter.anchik.net/pl/');

  assert.equal(getLanguageFromPathname('/'), null);
  assert.equal(getLanguageFromPathname('/ru'), 'ru');
  assert.equal(getLanguageFromPathname('/ru/'), 'ru');
  assert.equal(getLanguageFromPathname('/ZH/'), 'zh');
  assert.equal(getLanguageFromPathname('/en/'), 'en');
  assert.equal(getLanguageFromPathname('/xx/'), null);
  assert.equal(getLanguageFromPathname('/ru/extra/'), null);
});

test('buildSitemapXml and localizeHtmlDocument: generates reciprocal path-based hreflang and localized prerender HTML', () => {
  const sitemap = buildSitemapXml('2026-12-25');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const alternates = [...sitemap.matchAll(/<xhtml:link /g)];
  assert.equal(locs.length, 14);
  assert.equal(alternates.length, 14 * 15);
  assert.ok(locs.includes('https://image-converter.anchik.net/'));
  assert.ok(locs.includes('https://image-converter.anchik.net/ru/'));
  assert.ok(locs.includes('https://image-converter.anchik.net/ar/'));
  assert.ok(!sitemap.includes('ai.studio'));
  assert.ok(!sitemap.includes('?lang='));

  const template = fs.readFileSync('index.html', 'utf8');
  const ruLocale = JSON.parse(fs.readFileSync('src/locales/ru.json', 'utf8'));
  const ruHtml = localizeHtmlDocument(template, 'ru', ruLocale);
  assert.ok(ruHtml.includes('<html lang="ru" dir="ltr">'));
  assert.ok(ruHtml.includes(`<title>${ruLocale.seo.title}</title>`));
  assert.ok(ruHtml.includes('href="https://image-converter.anchik.net/ru/"'));
  assert.ok(ruHtml.includes('<meta property="og:locale" content="ru_RU" />'));
  assert.ok(ruHtml.includes(ruLocale.hero.tagline));
  assert.ok(!ruHtml.includes('ai.studio'));

  const arLocale = JSON.parse(fs.readFileSync('src/locales/ar.json', 'utf8'));
  const arHtml = localizeHtmlDocument(template, 'ar', arLocale);
  assert.ok(arHtml.includes('<html lang="ar" dir="rtl">'));
  assert.ok(arHtml.includes('href="https://image-converter.anchik.net/ar/"'));
  assert.ok(arHtml.includes('<meta property="og:locale" content="ar_AR" />'));
});
