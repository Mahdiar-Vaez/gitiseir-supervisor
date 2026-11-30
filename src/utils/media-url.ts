export const MEDIA_ORIGIN = 'https://backend.vaezprojects.ir';
export const MEDIA_BASE_URL = `${MEDIA_ORIGIN}/uploads`;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
] as const;

export const MAX_PROFILE_PHOTO_BYTES = 5 * 1024 * 1024;

/**
 * Resolves a backend relative media path (e.g. "/Picture/1405/04/img.webp")
 * into a full publicly loadable URL under https://backend.vaezprojects.ir/uploads.
 */
export function resolveMediaUrl(path?: string | null): string | null {
  if (!path || typeof path !== 'string') return null;
  const trimmed = path.trim();
  if (!trimmed) return null;

  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('file:')
  ) {
    return trimmed;
  }

  const normalized = `/${trimmed.replace(/^\/+/, '')}`;
  if (normalized.toLowerCase().startsWith('/uploads/')) {
    return `${MEDIA_ORIGIN}${normalized}`;
  }

  return `${MEDIA_BASE_URL}${normalized}`;
}

/**
 * Infers a standard image MIME type from a filename or path extension.
 */
export function inferImageMimeType(
  fileNameOrPath?: string | null,
  fallback = 'image/jpeg'
): string {
  const lower = (fileNameOrPath || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return fallback;
}

export interface ValidateImageInput {
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  maxBytes?: number;
}

export interface ValidateImageResult {
  valid: boolean;
  errorMessage?: string;
}

/**
 * Validates selected image format and file size with clear Persian error messages.
 */
export function validateUploadImageFile({
  mimeType,
  fileName,
  fileSize,
  maxBytes = MAX_PROFILE_PHOTO_BYTES,
}: ValidateImageInput): ValidateImageResult {
  const normalizedMime = (mimeType || '').trim().toLowerCase();
  const normalizedName = (fileName || '').trim().toLowerCase();

  const hasAllowedMime =
    normalizedMime.length > 0 &&
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedMime);
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) =>
    normalizedName.endsWith(ext)
  );

  if (normalizedMime && !hasAllowedMime && !hasAllowedExt) {
    return {
      valid: false,
      errorMessage: 'فرمت تصویر انتخاب‌شده مجاز نیست. لطفاً تصویر معتبر انتخاب کنید.',
    };
  }

  if (!normalizedMime && normalizedName && !hasAllowedExt) {
    return {
      valid: false,
      errorMessage: 'فرمت فایل انتخاب‌شده پشتیبانی نمی‌شود. لطفاً فایل تصویری انتخاب کنید.',
    };
  }

  if (
    typeof fileSize === 'number' &&
    Number.isFinite(fileSize) &&
    fileSize > maxBytes
  ) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      errorMessage: `حجم تصویر انتخاب‌شده زیاد است. حداکثر حجم مجاز ${maxMb} مگابایت است.`,
    };
  }

  return { valid: true };
}
