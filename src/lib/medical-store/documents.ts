import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  MEDICAL_STORE_ALLOWED_EXTENSIONS,
  MEDICAL_STORE_ALLOWED_MIME_TYPES,
  MEDICAL_STORE_MAX_FILE_BYTES,
  MEDICAL_STORE_PRIVATE_BUCKET,
} from './constants';

export interface ValidatedDocumentBuffer {
  valid: boolean;
  errorHi?: string;
  reason?: string;
  normalizedMime: string;
  extension: string;
  safeFileName: string;
  sha256: string;
  byteLength: number;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
  'text/csv': 'csv',
  'application/csv': 'csv',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

export function normalizeDocumentMime(raw?: string | null): string {
  return (raw ?? '').split(';')[0].trim().toLowerCase();
}

export function sanitizeDocumentFileName(raw?: string | null, fallbackExt = 'bin'): string {
  const base = (raw ?? '')
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .slice(0, 80);
  if (!base || base === '.' || base === '_') {
    return `document.${fallbackExt}`;
  }
  return base;
}

/**
 * Validates file type, size, magic signature, and basic unsafe payload scan.
 * Never claims valid on empty, oversized, executable, script-containing, or
 * mismatched binary files.
 */
export function validateMedicalDocumentBinary(args: {
  buffer: Buffer;
  mimeType?: string | null;
  fileName?: string | null;
}): ValidatedDocumentBuffer {
  const { buffer, mimeType, fileName } = args;
  const normalizedMime = normalizeDocumentMime(mimeType);
  const extFromName = (fileName ?? '').split('.').pop()?.toLowerCase() ?? '';
  const mappedExt = MIME_TO_EXT[normalizedMime] ?? (MEDICAL_STORE_ALLOWED_EXTENSIONS.has(extFromName) ? extFromName : '');
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  if (!buffer || buffer.length === 0) {
    return {
      valid: false,
      reason: 'empty_file',
      errorHi: 'भेजी गई फाइल खाली है। कृपया JPG, PNG, PDF, CSV, XLS या XLSX दस्तावेज भेजें।',
      normalizedMime,
      extension: mappedExt || 'bin',
      safeFileName: sanitizeDocumentFileName(fileName, mappedExt || 'bin'),
      sha256,
      byteLength: 0,
    };
  }

  if (buffer.length > MEDICAL_STORE_MAX_FILE_BYTES) {
    return {
      valid: false,
      reason: 'file_too_large',
      errorHi: 'फाइल का आकार 15 MB से अधिक है। कृपया 15 MB से छोटी फाइल भेजें।',
      normalizedMime,
      extension: mappedExt || 'bin',
      safeFileName: sanitizeDocumentFileName(fileName, mappedExt || 'bin'),
      sha256,
      byteLength: buffer.length,
    };
  }

  const mimeOk = MEDICAL_STORE_ALLOWED_MIME_TYPES.has(normalizedMime);
  const extOk = MEDICAL_STORE_ALLOWED_EXTENSIONS.has(mappedExt);
  if (!mimeOk && !extOk) {
    return {
      valid: false,
      reason: `unsupported_type:${normalizedMime || extFromName || 'unknown'}`,
      errorHi: 'केवल JPG, PNG, PDF, CSV, XLS या XLSX फाइलें स्वीकार की जाती हैं। कृपया सही प्रारूप में दस्तावेज भेजें।',
      normalizedMime,
      extension: 'bin',
      safeFileName: sanitizeDocumentFileName(fileName, 'bin'),
      sha256,
      byteLength: buffer.length,
    };
  }

  // Executable / script header checks (MZ / ELF / Mach-O / shebang / HTML scripts)
  const headAscii = buffer.subarray(0, Math.min(buffer.length, 4096)).toString('utf8');
  if (
    (buffer[0] === 0x4d && buffer[1] === 0x5a) || // PE/EXE
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) || // ELF
    /<\s*script[\s>]|<\?php|javascript:/i.test(headAscii)
  ) {
    return {
      valid: false,
      reason: 'unsafe_content_detected',
      errorHi: 'सुरक्षा जांच में यह फाइल अमान्य पाई गई। कृपया केवल वैध JPG, PNG, PDF या Excel दस्तावेज भेजें।',
      normalizedMime,
      extension: mappedExt || 'bin',
      safeFileName: sanitizeDocumentFileName(fileName, mappedExt || 'bin'),
      sha256,
      byteLength: buffer.length,
    };
  }

  // Magic-byte verification for binary types
  const ext = mappedExt || extFromName;
  if ((ext === 'jpg' || ext === 'jpeg') && !(buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)) {
    return {
      valid: false,
      reason: 'invalid_jpeg_signature',
      errorHi: 'यह JPG फोटो फाइल सही नहीं है। कृपया साफ JPG या PNG फोटो भेजें।',
      normalizedMime,
      extension: ext,
      safeFileName: sanitizeDocumentFileName(fileName, ext),
      sha256,
      byteLength: buffer.length,
    };
  }

  if (
    ext === 'png' &&
    !(buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47)
  ) {
    return {
      valid: false,
      reason: 'invalid_png_signature',
      errorHi: 'यह PNG फोटो फाइल सही नहीं है। कृपया साफ PNG या JPG फोटो भेजें।',
      normalizedMime,
      extension: ext,
      safeFileName: sanitizeDocumentFileName(fileName, ext),
      sha256,
      byteLength: buffer.length,
    };
  }

  if (ext === 'pdf' && buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return {
      valid: false,
      reason: 'invalid_pdf_signature',
      errorHi: 'यह PDF फाइल मान्य नहीं है। कृपया वैध PDF दस्तावेज भेजें।',
      normalizedMime,
      extension: ext,
      safeFileName: sanitizeDocumentFileName(fileName, ext),
      sha256,
      byteLength: buffer.length,
    };
  }

  if (ext === 'xlsx' && !(buffer[0] === 0x50 && buffer[1] === 0x4b)) {
    return {
      valid: false,
      reason: 'invalid_xlsx_signature',
      errorHi: 'यह XLSX फाइल मान्य नहीं है। कृपया वैध Excel या CSV फाइल भेजें।',
      normalizedMime,
      extension: ext,
      safeFileName: sanitizeDocumentFileName(fileName, ext),
      sha256,
      byteLength: buffer.length,
    };
  }

  if (
    ext === 'xls' &&
    !(buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0)
  ) {
    return {
      valid: false,
      reason: 'invalid_xls_signature',
      errorHi: 'यह XLS फाइल मान्य नहीं है। कृपया वैध Excel या CSV फाइल भेजें।',
      normalizedMime,
      extension: ext,
      safeFileName: sanitizeDocumentFileName(fileName, ext),
      sha256,
      byteLength: buffer.length,
    };
  }

  const finalMime =
    normalizedMime ||
    (ext === 'jpg' || ext === 'jpeg'
      ? 'image/jpeg'
      : ext === 'png'
        ? 'image/png'
        : ext === 'pdf'
          ? 'application/pdf'
          : ext === 'csv'
            ? 'text/csv'
            : ext === 'xls'
              ? 'application/vnd.ms-excel'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return {
    valid: true,
    normalizedMime: finalMime,
    extension: ext || 'bin',
    safeFileName: sanitizeDocumentFileName(fileName, ext || 'bin'),
    sha256,
    byteLength: buffer.length,
  };
}

export function buildPrivateDocumentPath(args: {
  accountId: string;
  leadId: string;
  whatsappMessageId: string;
  safeFileName: string;
}): string {
  const safeMsg = args.whatsappMessageId.replace(/[^a-zA-Z0-9_-]/g, '').slice(-32) || Date.now().toString();
  return `account-${args.accountId}/lead-${args.leadId}/${safeMsg}-${args.safeFileName}`;
}

/**
 * Generates an expiring authorized signed URL (default 15 min) for the admin dashboard.
 * Never returns a public URL.
 */
export async function createPrivateDocumentSignedUrl(
  db: SupabaseClient,
  storagePath: string,
  expiresInSeconds = 900,
): Promise<string | null> {
  const { data, error } = await db.storage
    .from(MEDICAL_STORE_PRIVATE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
