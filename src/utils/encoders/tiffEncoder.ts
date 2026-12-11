/**
 * Encodes RGBA pixel data into a baseline Little-Endian uncompressed TIFF file.
 * Preserves alpha transparency (RGBA, 4 samples/pixel) when alpha < 255 exists,
 * otherwise stores RGB (3 samples/pixel).
 */
export function encodeRgbaToTiffBytes(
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

  const samplesPerPixel = hasAlpha ? 4 : 3;
  const pixelBytesLen = width * height * samplesPerPixel;

  // Header (8) + pixel data (padded to even) + rational/array payloads + IFD
  const pixelDataOffset = 8;
  const paddedPixelLen = pixelBytesLen % 2 === 0 ? pixelBytesLen : pixelBytesLen + 1;
  const extraOffset = pixelDataOffset + paddedPixelLen;

  // Extra arrays: BitsPerSample (3 or 4 shorts = 6 or 8 bytes), XRes (8), YRes (8)
  const bpsSize = samplesPerPixel * 2;
  const xResOffset = extraOffset + bpsSize;
  const yResOffset = xResOffset + 8;
  const ifdOffset = yResOffset + 8;

  const entryCount = hasAlpha ? 12 : 11;
  const ifdSize = 2 + entryCount * 12 + 4;
  const totalSize = ifdOffset + ifdSize;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  // TIFF Header: Little-endian 'II', magic 42, IFD0 offset
  out[0] = 0x49;
  out[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, ifdOffset, true);

  // Pixel data (top-to-bottom RGB or RGBA)
  if (hasAlpha) {
    out.set(rgba.subarray(0, pixelBytesLen), pixelDataOffset);
  } else {
    let dst = pixelDataOffset;
    for (let i = 0; i < rgba.length; i += 4) {
      out[dst++] = rgba[i];
      out[dst++] = rgba[i + 1];
      out[dst++] = rgba[i + 2];
    }
  }

  // BitsPerSample values (all 8)
  for (let s = 0; s < samplesPerPixel; s += 1) {
    view.setUint16(extraOffset + s * 2, 8, true);
  }

  // XResolution & YResolution (72 / 1)
  view.setUint32(xResOffset, 72, true);
  view.setUint32(xResOffset + 4, 1, true);
  view.setUint32(yResOffset, 72, true);
  view.setUint32(yResOffset + 4, 1, true);

  // Write IFD entries (must be sorted by tag ID ascending!)
  let cursor = ifdOffset;
  view.setUint16(cursor, entryCount, true);
  cursor += 2;

  const writeTag = (tag: number, type: number, count: number, valueOrOffset: number) => {
    view.setUint16(cursor, tag, true);
    view.setUint16(cursor + 2, type, true);
    view.setUint32(cursor + 4, count, true);
    if (type === 3 && count === 1) {
      view.setUint16(cursor + 8, valueOrOffset, true);
      view.setUint16(cursor + 10, 0, true);
    } else {
      view.setUint32(cursor + 8, valueOrOffset, true);
    }
    cursor += 12;
  };

  // Types: 3 = SHORT (2 bytes), 4 = LONG (4 bytes), 5 = RATIONAL (8 bytes)
  writeTag(256, 4, 1, width); // ImageWidth
  writeTag(257, 4, 1, height); // ImageLength
  writeTag(258, 3, samplesPerPixel, extraOffset); // BitsPerSample
  writeTag(259, 3, 1, 1); // Compression = Uncompressed
  writeTag(262, 3, 1, 2); // PhotometricInterpretation = RGB
  writeTag(273, 4, 1, pixelDataOffset); // StripOffsets
  writeTag(277, 3, 1, samplesPerPixel); // SamplesPerPixel
  writeTag(278, 4, 1, height); // RowsPerStrip
  writeTag(279, 4, 1, pixelBytesLen); // StripByteCounts
  writeTag(282, 5, 1, xResOffset); // XResolution
  writeTag(283, 5, 1, yResOffset); // YResolution
  if (hasAlpha) {
    writeTag(338, 3, 1, 2); // ExtraSamples = Unassociated alpha
  }

  // Next IFD offset = 0
  view.setUint32(cursor, 0, true);

  return out;
}

export function encodeRgbaToTiffBlob(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Blob {
  const bytes = encodeRgbaToTiffBytes(rgba, width, height);
  return new Blob([new Uint8Array(bytes)], { type: 'image/tiff' });
}
