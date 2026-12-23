/**
 * Shared HTML escaping and SVG/URL sanitization utilities to prevent
 * DOM XSS / HTML injection when generating printable labels and PDF templates.
 */

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates that an image src (e.g., uploaded signature) is strictly a safe
 * raster data URI (PNG/JPEG/WebP/GIF) or same-origin relative path.
 */
export function sanitizeImageSrc(src: string | null | undefined): string {
  if (!src || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/[a-zA-Z0-9._/-]+$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

/**
 * Strips potentially active script/handler/javascript-URL constructs from embedded SVGs.
 */
export function sanitizeSvgMarkup(svgStr: string): string {
  if (!svgStr) return '';
  return svgStr
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}
