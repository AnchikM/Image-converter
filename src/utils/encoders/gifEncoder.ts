/**
 * Encodes RGBA pixel data into a static GIF89a Blob using gifenc (dynamically imported on demand).
 */
export async function encodeRgbaToGifBlob(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Promise<Blob> {
  const { GIFEncoder, applyPalette, quantize } = await import('gifenc');

  let hasTransparency = false;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] < 128) {
      hasTransparency = true;
      break;
    }
  }

  const format = hasTransparency ? 'rgba4444' : 'rgb565';
  const palette = quantize(rgba, 256, {
    format,
    oneBitAlpha: hasTransparency,
    clearAlpha: hasTransparency,
    clearAlphaThreshold: 128,
  });

  const indexed = applyPalette(rgba, palette, format);
  let transparentIndex = 0;
  if (hasTransparency) {
    const idx = palette.findIndex((color) => (color[3] ?? 255) < 128);
    if (idx >= 0) {
      transparentIndex = idx;
    }
  }

  const gif = GIFEncoder();
  gif.writeFrame(indexed, width, height, {
    palette,
    transparent: hasTransparency,
    transparentIndex,
    repeat: -1,
  });
  gif.finish();

  const bytes = new Uint8Array(gif.bytes());
  return new Blob([bytes], { type: 'image/gif' });
}
