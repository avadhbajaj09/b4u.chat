/**
 * Zero-dependency, standards-compliant multi-sheet Excel (.xlsx) generator & parser
 * using Node's built-in `node:zlib` (DEFLATE/INFLATE) and CRC32.
 *
 * Produces real Office Open XML workbooks compatible with Microsoft Excel,
 * Google Sheets, Apple Numbers, and LibreOffice Calc, and parses uploaded .xlsx
 * sheets cleanly so edited Follow-up workbooks can be synced back into B4U.chat.
 */

import zlib from 'node:zlib';

export interface XlsxSheetInput {
  name: string;
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>;
}

export interface ParsedXlsxSheet {
  name: string;
  headers: string[];
  rows: Array<Record<string, string>>;
}

// ---------------------------------------------------------------------------
// Minimal ZIP builder & reader (STORE + DEFLATE)
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  name: string;
  data: Buffer;
}

function buildZip(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const crc = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // central dir header signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // end of central dir signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function readZipEntries(buf: Buffer): Map<string, Buffer> {
  const map = new Map<string, Buffer>();
  // Locate End of Central Directory (EOCD) scanning backwards
  let eocdPos = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) {
    throw new Error('Invalid .xlsx file: ZIP end-of-central-directory not found.');
  }

  const totalEntries = buf.readUInt16LE(eocdPos + 10);
  let pos = buf.readUInt32LE(eocdPos + 16);

  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);

    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    if (localOffset + 30 > buf.length) continue;
    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compressedSize);

    if (method === 0) {
      map.set(name, Buffer.from(rawData));
    } else if (method === 8) {
      map.set(name, zlib.inflateRawSync(rawData));
    }
  }

  return map;
}

// ---------------------------------------------------------------------------
// OOXML helpers
// ---------------------------------------------------------------------------

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip illegal XML 1.0 control chars
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&');
}

function sanitizeSheetName(raw: string, index: number): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31);
  return cleaned || `Sheet${index + 1}`;
}

function colIndexToLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function colLetterToIndex(col: string): number {
  let idx = 0;
  for (let i = 0; i < col.length; i++) {
    idx = idx * 26 + (col.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function buildWorksheetXml(sheet: XlsxSheetInput): string {
  const allRows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>> = [
    sheet.headers,
    ...sheet.rows,
  ];

  // Auto-calculate clean column widths
  const colWidths = sheet.headers.map((h, colIdx) => {
    let maxLen = String(h).length;
    for (const r of sheet.rows) {
      const cell = r[colIdx];
      const len = cell == null ? 0 : String(cell).length;
      if (len > maxLen) maxLen = len;
    }
    return Math.min(48, Math.max(12, maxLen + 3));
  });

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const rowsXml = allRows
    .map((row, rowIdx) => {
      const rNum = rowIdx + 1;
      const isHeader = rowIdx === 0;
      const cellsXml = row
        .map((val, colIdx) => {
          const ref = `${colIndexToLetter(colIdx)}${rNum}`;
          const styleAttr = isHeader ? ' s="1"' : '';
          if (val === null || val === undefined || val === '') {
            return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t></t></is></c>`;
          }
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"${styleAttr}><v>${val}</v></c>`;
          }
          const str = String(val);
          return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(str)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rNum}">${cellsXml}</row>`;
    })
    .join('');

  const lastCol = colIndexToLetter(Math.max(0, sheet.headers.length - 1));
  const lastRow = Math.max(1, allRows.length);

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    `<dimension ref="A1:${lastCol}${lastRow}"/>`,
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>',
    `<cols>${colsXml}</cols>`,
    `<sheetData>${rowsXml}</sheetData>`,
    `<autoFilter ref="A1:${lastCol}${lastRow}"/>`,
    '</worksheet>',
  ].join('');
}

/**
 * Build a multi-sheet .xlsx binary Buffer.
 */
export function buildXlsxWorkbook(sheets: readonly XlsxSheetInput[]): Buffer {
  const safeSheets = sheets.map((s, idx) => ({
    ...s,
    name: sanitizeSheetName(s.name, idx),
  }));

  const contentTypesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    ...safeSheets.map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    ),
    '</Types>',
  ].join('');

  const rootRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
    '</Relationships>',
  ].join('');

  const workbookXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    '<sheets>',
    ...safeSheets.map(
      (s, i) => `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
    ),
    '</sheets>',
    '</workbook>',
  ].join('');

  const workbookRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    ...safeSheets.map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
    ),
    `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    '</Relationships>',
  ].join('');

  // Minimal stylesheet: style 0 = default, style 1 = bold purple header with white text
  const stylesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<fonts count="2">',
    '<font><sz val="11"/><name val="Calibri"/></font>',
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>',
    '</fonts>',
    '<fills count="3">',
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF5E4BF4"/><bgColor indexed="64"/></patternFill></fill>',
    '</fills>',
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
    '<cellXfs count="2">',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>',
    '</cellXfs>',
    '</styleSheet>',
  ].join('');

  const entries: ZipEntryInput[] = [
    { name: '[Content_Types].xml', data: Buffer.from(contentTypesXml, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rootRelsXml, 'utf8') },
    { name: 'xl/workbook.xml', data: Buffer.from(workbookXml, 'utf8') },
    { name: 'xl/_rels/workbook.xml.rels', data: Buffer.from(workbookRelsXml, 'utf8') },
    { name: 'xl/styles.xml', data: Buffer.from(stylesXml, 'utf8') },
    ...safeSheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: Buffer.from(buildWorksheetXml(s), 'utf8'),
    })),
  ];

  return buildZip(entries);
}

// ---------------------------------------------------------------------------
// OOXML Parser (reads both inlineStr and sharedStrings .xlsx files)
// ---------------------------------------------------------------------------

function parseSharedStrings(xml: string): string[] {
  const out: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRegex.exec(xml)) !== null) {
    const inner = m[1];
    const parts: string[] = [];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRegex.exec(inner)) !== null) {
      parts.push(unescapeXml(tm[1]));
    }
    out.push(parts.join(''));
  }
  return out;
}

function parseWorksheetRows(xml: string, sharedStrings: readonly string[]): string[][] {
  const matrix: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;

  while ((rm = rowRegex.exec(xml)) !== null) {
    const rowXml = rm[1];
    const cells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cm: RegExpExecArray | null;
    let sequentialCol = 0;

    while ((cm = cellRegex.exec(rowXml)) !== null) {
      const attrs = cm[1];
      const inner = cm[2];
      const refMatch = /\br="([A-Z]+)\d+"/.exec(attrs);
      const colIdx = refMatch ? colLetterToIndex(refMatch[1]) : sequentialCol;
      sequentialCol = colIdx + 1;

      const typeMatch = /\bt="([^"]+)"/.exec(attrs);
      const cellType = typeMatch ? typeMatch[1] : '';

      let text = '';
      if (cellType === 'inlineStr') {
        const parts: string[] = [];
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm: RegExpExecArray | null;
        while ((tm = tRegex.exec(inner)) !== null) {
          parts.push(unescapeXml(tm[1]));
        }
        text = parts.join('');
      } else if (cellType === 's') {
        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
        const idx = vMatch ? Number(vMatch[1].trim()) : -1;
        text = idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : '';
      } else {
        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
        text = vMatch ? unescapeXml(vMatch[1]) : '';
      }

      while (cells.length <= colIdx) cells.push('');
      cells[colIdx] = text;
    }

    if (cells.some((c) => c.trim() !== '')) {
      matrix.push(cells);
    }
  }

  return matrix;
}

/**
 * Parse an uploaded .xlsx file into named sheets with header-keyed row objects.
 */
export function parseXlsxWorkbook(buffer: Buffer): ParsedXlsxSheet[] {
  const entries = readZipEntries(buffer);
  const workbookBuf = entries.get('xl/workbook.xml');
  if (!workbookBuf) {
    throw new Error('Invalid .xlsx file: xl/workbook.xml missing.');
  }

  const sharedBuf = entries.get('xl/sharedStrings.xml');
  const sharedStrings = sharedBuf ? parseSharedStrings(sharedBuf.toString('utf8')) : [];

  const relsBuf = entries.get('xl/_rels/workbook.xml.rels');
  const relMap = new Map<string, string>();
  if (relsBuf) {
    const relsXml = relsBuf.toString('utf8');
    const relRegex = /<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g;
    let m: RegExpExecArray | null;
    while ((m = relRegex.exec(relsXml)) !== null) {
      relMap.set(m[1], m[2].replace(/^\/+/, ''));
    }
  }

  const workbookXml = workbookBuf.toString('utf8');
  const sheets: ParsedXlsxSheet[] = [];
  const sheetRegex = /<sheet\b([^>]*)\/?>/g;
  let sm: RegExpExecArray | null;
  let sheetIdx = 0;

  while ((sm = sheetRegex.exec(workbookXml)) !== null) {
    sheetIdx += 1;
    const attrs = sm[1];
    const nameMatch = /\bname="([^"]+)"/.exec(attrs);
    const ridMatch = /\br:id="([^"]+)"/.exec(attrs);
    const sheetName = nameMatch ? unescapeXml(nameMatch[1]) : `Sheet${sheetIdx}`;
    const target = ridMatch ? relMap.get(ridMatch[1]) : `worksheets/sheet${sheetIdx}.xml`;
    const entryPath = target?.startsWith('xl/') ? target : `xl/${target ?? `worksheets/sheet${sheetIdx}.xml`}`;

    const sheetBuf = entries.get(entryPath);
    if (!sheetBuf) continue;

    const matrix = parseWorksheetRows(sheetBuf.toString('utf8'), sharedStrings);
    if (matrix.length === 0) {
      sheets.push({ name: sheetName, headers: [], rows: [] });
      continue;
    }

    const headers = matrix[0].map((h) => h.trim());
    const rows: Array<Record<string, string>> = [];
    for (let r = 1; r < matrix.length; r++) {
      const rowObj: Record<string, string> = {};
      for (let c = 0; c < headers.length; c++) {
        if (!headers[c]) continue;
        rowObj[headers[c]] = (matrix[r][c] ?? '').trim();
      }
      rows.push(rowObj);
    }

    sheets.push({ name: sheetName, headers, rows });
  }

  return sheets;
}
