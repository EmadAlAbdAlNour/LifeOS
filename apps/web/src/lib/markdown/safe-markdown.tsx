import React from 'react';
import { sanitizeUrl, escapeHtml } from './sanitize';

export { sanitizeUrl, escapeHtml };

/**
 * Parses markdown inline styles safely on pre-escaped text.
 */
function parseInline(text: string): React.ReactNode[] {
  // Regex tokenization for code, bold, italic, strikethrough, and links
  const tokens: React.ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  while (remaining.length > 0) {
    // Inline code: `code`
    const codeMatch = remaining.match(/^`([^`]+)`/);
    if (codeMatch) {
      tokens.push(
        <code
          key={keyIndex++}
          style={{
            backgroundColor: 'var(--color-bg-elevated)',
            padding: '2px 4px',
            borderRadius: 'var(--radius-sm)',
            fontFamily: 'monospace',
            fontSize: '0.875em',
          }}
        >
          {codeMatch[1]}
        </code>
      );
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    // Bold: **text**
    const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/);
    if (boldMatch) {
      tokens.push(<strong key={keyIndex++}>{parseInline(boldMatch[1])}</strong>);
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // Italic: *text* or _text_
    const italicMatch = remaining.match(/^(\*|_)([^*_]+)\1/);
    if (italicMatch) {
      tokens.push(<em key={keyIndex++}>{parseInline(italicMatch[2])}</em>);
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // Strikethrough: ~~text~~
    const strikeMatch = remaining.match(/^~~([^~]+)~~/);
    if (strikeMatch) {
      tokens.push(<del key={keyIndex++}>{parseInline(strikeMatch[1])}</del>);
      remaining = remaining.slice(strikeMatch[0].length);
      continue;
    }

    // Links: [text](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      const linkText = linkMatch[1];
      const linkUrl = sanitizeUrl(linkMatch[2]);
      tokens.push(
        <a
          key={keyIndex++}
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            color: 'var(--color-accent-primary)',
            textDecoration: 'underline',
          }}
        >
          {linkText}
        </a>
      );
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    // Plain text character
    const nextSpecial = remaining.search(/[`*_~\[]/);
    if (nextSpecial === -1) {
      tokens.push(remaining);
      break;
    } else if (nextSpecial === 0) {
      tokens.push(remaining[0]);
      remaining = remaining.slice(1);
    } else {
      tokens.push(remaining.slice(0, nextSpecial));
      remaining = remaining.slice(nextSpecial);
    }
  }

  return tokens;
}

export interface SafeMarkdownProps {
  content: string;
  className?: string;
  style?: React.CSSProperties;
}

export function SafeMarkdown({ content, className = '', style }: SafeMarkdownProps) {
  if (!content) return null;

  // Split into lines
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];
  let inList = false;
  let listItems: React.ReactNode[] = [];

  const flushList = () => {
    if (inList && listItems.length > 0) {
      elements.push(
        <ul
          key={`ul-${elements.length}`}
          style={{
            margin: 'var(--space-2) 0',
            paddingInlineStart: 'var(--space-6)',
            listStyleType: 'disc',
          }}
        >
          {listItems}
        </ul>
      );
      listItems = [];
      inList = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];

    // Code blocks ```
    if (rawLine.trim().startsWith('```')) {
      flushList();
      if (inCodeBlock) {
        // Closing code block
        elements.push(
          <pre
            key={`code-${i}`}
            style={{
              backgroundColor: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: 'var(--space-3)',
              overflowX: 'auto',
              fontFamily: 'monospace',
              fontSize: '0.85em',
              margin: 'var(--space-3) 0',
            }}
          >
            <code>{codeBlockLines.join('\n')}</code>
          </pre>
        );
        codeBlockLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockLines.push(rawLine);
      continue;
    }

    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushList();
      continue;
    }

    // Headings
    if (trimmed.startsWith('# ')) {
      flushList();
      elements.push(
        <h1
          key={`h1-${i}`}
          style={{
            fontSize: '1.4rem',
            fontWeight: 'var(--font-weight-bold)',
            margin: 'var(--space-4) 0 var(--space-2) 0',
          }}
        >
          {parseInline(trimmed.slice(2))}
        </h1>
      );
      continue;
    }
    if (trimmed.startsWith('## ')) {
      flushList();
      elements.push(
        <h2
          key={`h2-${i}`}
          style={{
            fontSize: '1.2rem',
            fontWeight: 'var(--font-weight-semibold)',
            margin: 'var(--space-3) 0 var(--space-2) 0',
          }}
        >
          {parseInline(trimmed.slice(3))}
        </h2>
      );
      continue;
    }
    if (trimmed.startsWith('### ')) {
      flushList();
      elements.push(
        <h3
          key={`h3-${i}`}
          style={{
            fontSize: '1.05rem',
            fontWeight: 'var(--font-weight-semibold)',
            margin: 'var(--space-2) 0 var(--space-1) 0',
          }}
        >
          {parseInline(trimmed.slice(4))}
        </h3>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      flushList();
      elements.push(
        <blockquote
          key={`quote-${i}`}
          style={{
            borderInlineStart: '3px solid var(--color-accent-primary)',
            paddingInlineStart: 'var(--space-3)',
            margin: 'var(--space-2) 0',
            color: 'var(--color-text-secondary)',
            fontStyle: 'italic',
          }}
        >
          {parseInline(trimmed.slice(2))}
        </blockquote>
      );
      continue;
    }

    // Unordered List (- or *)
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      inList = true;
      listItems.push(
        <li key={`li-${i}`} style={{ marginBottom: 'var(--space-1)' }}>
          {parseInline(trimmed.slice(2))}
        </li>
      );
      continue;
    }

    // Regular paragraph
    flushList();
    elements.push(
      <p
        key={`p-${i}`}
        style={{
          margin: 'var(--space-2) 0',
          lineHeight: 1.6,
        }}
      >
        {parseInline(rawLine)}
      </p>
    );
  }

  flushList();

  return (
    <div
      className={`lifeos-markdown ${className}`}
      style={{
        color: 'var(--color-text-primary)',
        fontSize: 'var(--font-size-sm)',
        wordBreak: 'break-word',
        ...style,
      }}
    >
      {elements}
    </div>
  );
}
