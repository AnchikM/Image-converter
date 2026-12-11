/**
 * Detects whether an uploaded GIF or WebP file contains multiple animation frames
 * by scanning binary structure headers without decoding full pixel buffers.
 */
export async function detectAnimatedImage(file: File): Promise<boolean> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isGif = file.type === 'image/gif' || ext === 'gif';
  const isWebp = file.type === 'image/webp' || ext === 'webp';

  if (!isGif && !isWebp) {
    return false;
  }

  try {
    // Read up to 256 KB to check container animation markers/frames quickly
    const slice = file.slice(0, Math.min(file.size, 262_144));
    const bytes = new Uint8Array(await slice.arrayBuffer());

    if (isWebp) {
      // RIFF....WEBP followed by VP8X flags or ANIM chunk
      const limit = Math.min(bytes.length - 4, 1024);
      for (let i = 12; i <= limit; i += 1) {
        if (
          bytes[i] === 0x41 && // A
          bytes[i + 1] === 0x4e && // N
          bytes[i + 2] === 0x49 && // I
          bytes[i + 3] === 0x4d // M
        ) {
          return true;
        }
      }
      return false;
    }

    // GIF87a / GIF89a: count Graphic Control Extensions (0x21 0xF9 0x04)
    if (bytes.length < 14 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) {
      return false;
    }

    let gceCount = 0;
    for (let i = 13; i < bytes.length - 2; i += 1) {
      if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04) {
        gceCount += 1;
        if (gceCount > 1) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
