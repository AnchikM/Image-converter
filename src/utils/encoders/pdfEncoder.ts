/**
 * Builds a valid single-page PDF 1.4 wrapping a JPEG (DCTDecode) image stream
 * sized proportionally to the image's pixel dimensions (at 96 DPI -> 72 pt/in, capped to 14400 pt).
 */
export function encodeJpegBytesToPdfBytes(
  jpegBytes: Uint8Array,
  pixelWidth: number,
  pixelHeight: number
): Uint8Array {
  const safeW = Math.max(1, Math.round(pixelWidth));
  const safeH = Math.max(1, Math.round(pixelHeight));

  // Convert px to PDF points (72/96 = 0.75) and clamp within PDF 1.4 14400pt page box limit
  let pageW = safeW * 0.75;
  let pageH = safeH * 0.75;
  const maxPdfPt = 14400;
  if (pageW > maxPdfPt || pageH > maxPdfPt) {
    const scale = maxPdfPt / Math.max(pageW, pageH);
    pageW *= scale;
    pageH *= scale;
  }

  const wStr = Number(pageW.toFixed(2));
  const hStr = Number(pageH.toFixed(2));

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // obj 0 is free
  let byteLength = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteLength += bytes.byteLength;
  };

  const pushText = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  const startObj = (objNum: number) => {
    offsets[objNum] = byteLength;
    pushText(`${objNum} 0 obj\n`);
  };

  // Header + binary comment
  pushText('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // 1: Catalog
  startObj(1);
  pushText('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  startObj(2);
  pushText('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  startObj(3);
  pushText(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wStr} ${hStr}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (DCTDecode JPEG)
  startObj(4);
  pushText(
    `<< /Type /XObject /Subtype /Image /Width ${safeW} /Height ${safeH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText('\nendstream\nendobj\n');

  // 5: Page Content Stream
  const contentStream = `q\n${wStr} 0 0 ${hStr} 0 0 cm\n/Im0 Do\nQ\n`;
  startObj(5);
  pushText(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // xref table
  const xrefStart = byteLength;
  pushText(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i += 1) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushText(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(byteLength);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.byteLength;
  }
  return out;
}

export function encodeJpegBytesToPdfBlob(
  jpegBytes: Uint8Array,
  pixelWidth: number,
  pixelHeight: number
): Blob {
  const bytes = encodeJpegBytesToPdfBytes(jpegBytes, pixelWidth, pixelHeight);
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}
