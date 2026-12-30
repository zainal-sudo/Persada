export interface LinesPdfOptions {
  fileName?: string;
  linesPerPage?: number;
  pageWidth?: number;
  pageHeight?: number;
  fontSize?: number;
  marginLeft?: number;
  marginTop?: number;
  marginBottom?: number;
}

const sanitizePdfText = (value: string): string =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

const sanitizeFileName = (name: string): string =>
  String(name || "cetakan")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim() || "cetakan";

/**
 * Membuat berkas PDF (font Courier, halaman continuous form 9.5" x 5.5")
 * dari baris teks 132 kolom hasil layout cetak dot-matrix.
 */
export const buildLinesPdf = (
  lines: string[],
  options: LinesPdfOptions = {},
): Uint8Array => {
  const linesPerPage = Math.max(1, Number(options.linesPerPage) || 31);
  const pageWidth = Number(options.pageWidth) || 684;
  const pageHeight = Number(options.pageHeight) || 396;
  const fontSize = Number(options.fontSize) || 8;
  const marginLeft = options.marginLeft ?? 18;
  const marginTop = options.marginTop ?? 16;
  const marginBottom = options.marginBottom ?? 14;

  const lineHeight = (pageHeight - marginTop - marginBottom) / linesPerPage;
  const firstBaseline = pageHeight - marginTop - fontSize;

  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([]);

  const objects: string[] = [];
  const addObject = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const pageIds = pages.map((_, idx) => 4 + idx * 2);
  const contentIds = pages.map((_, idx) => 5 + idx * 2);

  addObject(`<< /Type /Catalog /Pages 2 0 R >>`);
  addObject(
    `<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(" ")}] /Count ${pages.length} >>`,
  );
  addObject(
    `<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>`,
  );

  pages.forEach((pageLines, idx) => {
    const content = [
      "q",
      "BT",
      `/F1 ${fontSize} Tf`,
      `${lineHeight.toFixed(2)} TL`,
      `${marginLeft} ${firstBaseline.toFixed(2)} Td`,
      ...pageLines.map((line) => `(${sanitizePdfText(line)}) Tj T*`),
      "ET",
      "Q",
    ].join("\n");

    addObject(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
        `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentIds[idx]} 0 R >>`,
    );
    addObject(
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    );
  });

  const header = "%PDF-1.4\n";
  let pdf = header;
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
};

export const downloadLinesPdf = (
  lines: string[],
  options: LinesPdfOptions = {},
): void => {
  const bytes = buildLinesPdf(lines, options);
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const blob = new Blob([buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const fileName = `${sanitizeFileName(options.fileName || "cetakan")}.pdf`;

  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
