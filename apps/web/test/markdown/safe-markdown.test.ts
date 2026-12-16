import { describe, it, expect } from 'vitest';
import { sanitizeUrl, escapeHtml } from '../../src/lib/markdown/sanitize';

describe('Safe Markdown & XSS Protection (FR-NOTE-001, NFR-SEC-004)', () => {
  describe('sanitizeUrl', () => {
    it('allows valid https and http links', () => {
      expect(sanitizeUrl('https://example.com/docs')).toBe('https://example.com/docs');
      expect(sanitizeUrl('http://example.org')).toBe('http://example.org');
    });

    it('blocks dangerous javascript: URL schemes', () => {
      expect(sanitizeUrl('javascript:alert(document.cookie)')).toBe('#blocked-unsafe-link');
      expect(sanitizeUrl('JAVASCRIPT:alert(1)')).toBe('#blocked-unsafe-link');
      expect(sanitizeUrl('   javascript:void(0)   ')).toBe('#blocked-unsafe-link');
    });

    it('blocks data: URL schemes to prevent XSS payloads', () => {
      expect(sanitizeUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==')).toBe(
        '#blocked-unsafe-link'
      );
    });

    it('blocks vbscript: and file: schemes', () => {
      expect(sanitizeUrl('vbscript:msgbox("hi")')).toBe('#blocked-unsafe-link');
      expect(sanitizeUrl('file:///etc/passwd')).toBe('#blocked-unsafe-link');
    });
  });

  describe('escapeHtml', () => {
    it('escapes script tags and attributes safely', () => {
      const dirty = '<script>alert("xss")</script>';
      expect(escapeHtml(dirty)).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    });

    it('escapes img tags with onerror handlers', () => {
      const dirty = '<img src=x onerror="alert(\'pwned\')">';
      expect(escapeHtml(dirty)).toBe(
        '&lt;img src=x onerror=&quot;alert(&#039;pwned&#039;)&quot;&gt;'
      );
    });
  });
});
