function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Wraps PNG bytes inside an SVG container matching the exact raster dimensions.
 */
export function encodePngBytesToSvgString(
  pngBytes: Uint8Array,
  width: number,
  height: number
): string {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const base64 = uint8ToBase64(pngBytes);

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${safeW}" height="${safeH}" viewBox="0 0 ${safeW} ${safeH}">`,
    `  <image width="${safeW}" height="${safeH}" href="data:image/png;base64,${base64}" />`,
    `</svg>`,
  ].join('\n');
}

export function encodePngBytesToSvgBlob(
  pngBytes: Uint8Array,
  width: number,
  height: number
): Blob {
  const svg = encodePngBytesToSvgString(pngBytes, width, height);
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
}
