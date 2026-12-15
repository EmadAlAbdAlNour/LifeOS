// Life OS — Download Filename Helper Tests
// Standards: FR-NOTE-006, NFR-L10N-001

import { describe, it, expect } from 'vitest';
import {
  asciiFilenameFallback,
  contentDispositionAttachment,
  sanitizeDownloadFilename,
} from '../../src/lib/export/filename';

describe('export filename helpers', () => {
  it('keeps an ASCII filename as the fallback', () => {
    expect(asciiFilenameFallback('Architecture_Review.md', 'note.md')).toBe('Architecture_Review.md');
  });

  it('replaces non-Latin characters so the header value stays ISO-8859-1', () => {
    const value = asciiFilenameFallback('ملاحظة_اختبار.md', 'note.md');
    expect(value).toMatch(/^[\x20-\x7E]+$/);
    expect(value.endsWith('.md')).toBe(true);
  });

  it('falls back when the title has no ASCII characters left', () => {
    expect(asciiFilenameFallback('.md', 'note.md')).toBe('note.md');
  });

  it('builds a Content-Disposition header that the Response constructor accepts', () => {
    const header = contentDispositionAttachment('ملاحظة_اختبار.md');
    expect(header).toContain('attachment; filename="');
    expect(header).toContain("filename*=UTF-8''");
    expect(header).toContain(encodeURIComponent('ملاحظة_اختبار.md'));
    expect(() => new Response('x', { headers: { 'Content-Disposition': header } })).not.toThrow();
  });

  it('escapes quotes and backslashes in the fallback parameter', () => {
    const header = contentDispositionAttachment('a"b\\c.md');
    expect(header).toContain('filename="a_b_c.md"');
  });

  it('builds a browser download name that keeps Arabic titles', () => {
    expect(sanitizeDownloadFilename('ملاحظة اختبار')).toBe('ملاحظة-اختبار.md');
  });

  it('collapses punctuation and strips leading or trailing dashes', () => {
    expect(sanitizeDownloadFilename('  Q3 / Review: notes!  ')).toBe('Q3-Review-notes.md');
    expect(sanitizeDownloadFilename('!!!')).toBe('note.md');
  });

  it('caps very long titles', () => {
    expect(sanitizeDownloadFilename('a'.repeat(120)).length).toBe(53);
  });
});
