// Life OS — Download Filename Helpers
// Standards: FR-NOTE-006, NFR-L10N-001, RFC 6266, RFC 5987
//
// HTTP header values are ISO-8859-1. A note title in Arabic (or any non-Latin
// script) placed directly into `Content-Disposition` makes the Response
// constructor throw ("Cannot convert argument to a ByteString"), which
// surfaced as a 500 and a dead per-note export button. Headers therefore carry
// an ASCII fallback plus a UTF-8 `filename*` parameter, and the client-side
// `download` attribute keeps Unicode letters instead of stripping them.

/** ASCII-only stand-in for a header value, used as the legacy `filename` parameter. */
export function asciiFilenameFallback(filename: string, fallback: string): string {
  const ascii = filename
    .replace(/[^\x20-\x7E]/g, '_')
    .replace(/["\\]/g, '_')
    .trim();
  const withoutExtension = ascii.replace(/\.md$/i, '');
  return withoutExtension.trim() === '' ? fallback : ascii;
}

/** `Content-Disposition: attachment` value that is safe for non-Latin filenames. */
export function contentDispositionAttachment(filename: string, fallback = 'note.md'): string {
  return `attachment; filename="${asciiFilenameFallback(filename, fallback)}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

/** Browser-side `download` filename: keeps Unicode letters, drops path/quote characters. */
export function sanitizeDownloadFilename(title: string, fallback = 'note'): string {
  const base = title
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${base || fallback}.md`;
}
