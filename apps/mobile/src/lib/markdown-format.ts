// Life OS Mobile — Markdown formatting for the note editor
// Standards: FR-NOTE-001..006, FR-I18N-004
//
// A note's body is markdown everywhere: the web client stores it and renders it
// with the same syntax. The phone's toolbar therefore does not introduce a
// second storage format. It inserts the characters markdown already means, and
// toggles them back off when the same control is pressed again.
//
// Everything here is a pure function of the text and the caret, so it can be
// tested without a renderer.

export interface TextRange {
  readonly start: number;
  readonly end: number;
}

export interface FormatResult {
  readonly text: string;
  readonly selection: TextRange;
}

export type LineFormat = 'heading' | 'bullet' | 'numbered' | 'checklist';

/** Bold wraps in `**`; italic uses `_` so the two never fight over the same run. */
export const INLINE_MARKERS = { bold: '**', italic: '_' } as const;

export type InlineFormat = keyof typeof INLINE_MARKERS;

const BLOCK_PREFIXES: Record<LineFormat, RegExp> = {
  heading: /^#{1,6}\s+/,
  bullet: /^[-*+]\s+(?!\[[ xX]\])/,
  numbered: /^\d+[.)]\s+/,
  checklist: /^[-*+]\s+\[[ xX]\]\s+/,
};

const BLOCK_PREFIX: Record<LineFormat, string> = {
  heading: '## ',
  bullet: '- ',
  numbered: '1. ',
  checklist: '- [ ] ',
};

function normalise(text: string, range: TextRange): TextRange {
  const start = Math.max(0, Math.min(range.start, range.end, text.length));
  const end = Math.max(0, Math.min(Math.max(range.start, range.end), text.length));
  return { start, end };
}

function replaceRange(text: string, start: number, end: number, insert: string): string {
  return text.slice(0, start) + insert + text.slice(end);
}

/**
 * Wrap or unwrap the selection in an inline marker. With no selection the pair
 * of markers is inserted and the caret placed between them, ready to type.
 */
export function toggleInlineFormat(
  text: string,
  range: TextRange,
  format: InlineFormat
): FormatResult {
  const marker = INLINE_MARKERS[format];
  const width = marker.length;
  const { start, end } = normalise(text, range);

  if (start === end) {
    return {
      text: replaceRange(text, start, end, marker + marker),
      selection: { start: start + width, end: start + width },
    };
  }

  const before = text.slice(Math.max(0, start - width), start);
  const after = text.slice(end, end + width);
  if (before === marker && after === marker) {
    return {
      text: text.slice(0, start - width) + text.slice(start, end) + text.slice(end + width),
      selection: { start: start - width, end: end - width },
    };
  }

  const inner = text.slice(start, end);
  if (inner.length > width * 2 && inner.startsWith(marker) && inner.endsWith(marker)) {
    return {
      text: text.slice(0, start) + inner.slice(width, inner.length - width) + text.slice(end),
      selection: { start, end: end - width * 2 },
    };
  }

  return {
    text: text.slice(0, start) + marker + inner + marker + text.slice(end),
    selection: { start: start + width, end: end + width },
  };
}

/** Drop whatever block marker a line already carries, so formats replace each other. */
function stripBlockPrefix(line: string): string {
  return line
    .replace(BLOCK_PREFIXES.heading, '')
    .replace(BLOCK_PREFIXES.checklist, '')
    .replace(BLOCK_PREFIXES.bullet, '')
    .replace(BLOCK_PREFIXES.numbered, '');
}

function blockBounds(text: string, range: TextRange): { lineStart: number; lineEnd: number } {
  const lineStart = text.lastIndexOf('\n', Math.max(0, range.start - 1)) + 1;
  const found = text.indexOf('\n', range.end);
  return { lineStart, lineEnd: found === -1 ? text.length : found };
}

/**
 * Turn every line the selection touches into a heading, bullet, numbered item or
 * checklist item. Pressing the same control again turns them back into plain
 * lines. Numbered lists are renumbered from 1 so the markdown renders in order.
 */
export function toggleLineFormat(text: string, range: TextRange, format: LineFormat): FormatResult {
  const { start, end } = normalise(text, range);
  const { lineStart, lineEnd } = blockBounds(text, { start, end });
  const block = text.slice(lineStart, lineEnd);
  const lines = block.split('\n');
  const pattern = BLOCK_PREFIXES[format];
  const hasContent = lines.some((line) => line.trim() !== '');
  const alreadyFormatted = hasContent && lines.every((line) => line.trim() === '' || pattern.test(line));

  const nextLines = lines.map((line, index) => {
    if (line.trim() === '') return line;
    const bare = stripBlockPrefix(line);
    if (alreadyFormatted) return bare;
    if (format === 'numbered') return `${index + 1}. ${bare}`;
    return BLOCK_PREFIX[format] + bare;
  });

  const nextBlock = nextLines.join('\n');
  const nextText = text.slice(0, lineStart) + nextBlock + text.slice(lineEnd);

  if (start === end) {
    // Keep the caret where it was in the line, shifted by what the marker added.
    const caret = Math.max(lineStart, start + (nextBlock.length - block.length));
    return { text: nextText, selection: { start: caret, end: caret } };
  }

  // A selection that has just been formatted stays selected, so the next control
  // applies to the same block.
  return { text: nextText, selection: { start: lineStart, end: lineStart + nextBlock.length } };
}

/** The single entry point the toolbar uses. */
export function applyFormat(
  text: string,
  range: TextRange,
  action: InlineFormat | LineFormat
): FormatResult {
  if (action === 'bold' || action === 'italic') {
    return toggleInlineFormat(text, range, action);
  }
  return toggleLineFormat(text, range, action);
}
