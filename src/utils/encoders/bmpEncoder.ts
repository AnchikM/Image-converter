/**
 * Encodes RGBA pixel data into a valid BMP file (32-bit BGRA BITMAPV4HEADER when alpha is present,
 * or 24-bit BGR BITMAPINFOHEADER when opaque for maximum compatibility).
 */
export function encodeRgbaToBmpBytes(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Uint8Array {
  let hasAlpha = false;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] < 255) {
      hasAlpha = true;
      break;
    }
  }

  if (hasAlpha) {
    const fileHeaderSize = 14;
    const dibHeaderSize = 108; // BITMAPV4HEADER
    const pixelOffset = fileHeaderSize + dibHeaderSize;
    const imageBytes = width * height * 4;
    const fileSize = pixelOffset + imageBytes;
    const buffer = new ArrayBuffer(fileSize);
    const view = new DataView(buffer);
    const out = new Uint8Array(buffer);

    // BITMAPFILEHEADER
    out[0] = 0x42; // 'B'
    out[1] = 0x4d; // 'M'
    view.setUint32(2, fileSize, true);
    view.setUint32(10, pixelOffset, true);

    // BITMAPV4HEADER
    view.setUint32(14, dibHeaderSize, true);
    view.setInt32(18, width, true);
    view.setInt32(22, height, true); // bottom-up
    view.setUint16(26, 1, true); // planes
    view.setUint16(28, 32, true); // bpp
    view.setUint32(30, 3, true); // BI_BITFIELDS
    view.setUint32(34, imageBytes, true);
    view.setInt32(38, 2835, true); // 72 DPI
    view.setInt32(42, 2835, true);
    // Masks (BGRA in little endian -> B: 0x000000FF, G: 0x0000FF00, R: 0x00FF0000, A: 0xFF000000)
    view.setUint32(54, 0x00ff0000, true); // Red mask
    view.setUint32(58, 0x0000ff00, true); // Green mask
    view.setUint32(62, 0x000000ff, true); // Blue mask
    view.setUint32(66, 0xff000000, true); // Alpha mask
    view.setUint32(70, 0x73524742, true); // LCS_sRGB ('sRGB')

    let dst = pixelOffset;
    for (let y = height - 1; y >= 0; y -= 1) {
      const rowStart = y * width * 4;
      for (let x = 0; x < width; x += 1) {
        const src = rowStart + x * 4;
        out[dst++] = rgba[src + 2]; // B
        out[dst++] = rgba[src + 1]; // G
        out[dst++] = rgba[src]; // R
        out[dst++] = rgba[src + 3]; // A
      }
    }

    return out;
  }

  // Opaque 24-bit BGR BMP
  const fileHeaderSize = 14;
  const dibHeaderSize = 40;
  const pixelOffset = fileHeaderSize + dibHeaderSize;
  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const imageBytes = rowStride * height;
  const fileSize = pixelOffset + imageBytes;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  out[0] = 0x42; // 'B'
  out[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, pixelOffset, true);

  view.setUint32(14, dibHeaderSize, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(30, 0, true); // BI_RGB
  view.setUint32(34, imageBytes, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);

  for (let y = height - 1; y >= 0; y -= 1) {
    const srcRow = y * width * 4;
    const dstRow = pixelOffset + (height - 1 - y) * rowStride;
    for (let x = 0; x < width; x += 1) {
      const src = srcRow + x * 4;
      const dst = dstRow + x * 3;
      out[dst] = rgba[src + 2]; // B
      out[dst + 1] = rgba[src + 1]; // G
      out[dst + 2] = rgba[src]; // R
    }
  }

  return out;
}

export function encodeRgbaToBmpBlob(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Blob {
  const bytes = encodeRgbaToBmpBytes(rgba, width, height);
  return new Blob([new Uint8Array(bytes)], { type: 'image/bmp' });
}
