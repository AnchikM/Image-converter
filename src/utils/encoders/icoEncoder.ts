export interface IcoImageEntryInput {
  width: number;
  height: number;
  pngBytes: Uint8Array;
}

/**
 * Packs one or more PNG-encoded icon frames (<= 256x256 each) into a valid Windows/Favicon .ico container.
 */
export function encodePngEntriesToIcoBytes(entries: IcoImageEntryInput[]): Uint8Array {
  if (entries.length === 0) {
    throw new Error('At least one icon entry is required to generate an ICO file.');
  }

  const headerSize = 6;
  const dirEntrySize = 16;
  const dataStart = headerSize + entries.length * dirEntrySize;

  let totalPayloadBytes = 0;
  for (const entry of entries) {
    if (entry.width < 1 || entry.width > 256 || entry.height < 1 || entry.height > 256) {
      throw new Error('ICO entries must be between 1 and 256 pixels.');
    }
    totalPayloadBytes += entry.pngBytes.byteLength;
  }

  const buffer = new ArrayBuffer(dataStart + totalPayloadBytes);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // Reserved (0)
  view.setUint16(2, 1, true); // Type 1 = Icon
  view.setUint16(4, entries.length, true); // Count

  let currentOffset = dataStart;
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const dirPos = headerSize + i * dirEntrySize;

    // 256 is encoded as 0 in ICONDIRENTRY
    out[dirPos] = entry.width === 256 ? 0 : entry.width;
    out[dirPos + 1] = entry.height === 256 ? 0 : entry.height;
    out[dirPos + 2] = 0; // Color palette count (0 = >256 colors)
    out[dirPos + 3] = 0; // Reserved
    view.setUint16(dirPos + 4, 1, true); // Color planes
    view.setUint16(dirPos + 6, 32, true); // Bits per pixel
    view.setUint32(dirPos + 8, entry.pngBytes.byteLength, true);
    view.setUint32(dirPos + 12, currentOffset, true);

    out.set(entry.pngBytes, currentOffset);
    currentOffset += entry.pngBytes.byteLength;
  }

  return out;
}

export function encodePngEntriesToIcoBlob(entries: IcoImageEntryInput[]): Blob {
  const bytes = encodePngEntriesToIcoBytes(entries);
  return new Blob([new Uint8Array(bytes)], { type: 'image/x-icon' });
}
