import sanitizeHtml from 'sanitize-html';

const TEXT_SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [],
  allowedAttributes: {},
};

export function sanitizeText(value: string): string {
  return sanitizeHtml(value, TEXT_SANITIZE_OPTIONS).trim();
}

export function sanitizeNullableText(value: string | null | undefined): string | null {
  const sanitized = value ? sanitizeText(value) : '';
  return sanitized || null;
}

export function normalizeCode(value: string): string {
  return sanitizeText(value).toUpperCase();
}
