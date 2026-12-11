import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_IMAGE_DIMENSION,
  calculateResizeGeometry,
  deduplicateOutputFilename,
  parseDimensionInput,
} from '../imageGeometry.ts';
import { runBatchConversion } from '../imageProcessor.ts';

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
