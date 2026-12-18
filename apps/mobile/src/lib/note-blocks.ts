// Life OS Mobile — the note body as blocks
// Standards: FR-NOTE-001..006, FR-I18N-004
//
// A note is stored as markdown: that is what the web client reads and renders,
// and it does not change. On the phone the body is edited as a list of blocks,
// so the screen shows a heading as a heading, a bullet as a bullet and a
// checkbox as a checkbox while it is being written. Markers never appear in the
// editing surface: the markdown is parsed on the way in and written back on the
// way out, and the toolbar edits the block model rather than the characters.
//
// Everything here is pure, so the round trip is testable without a renderer.

export type BlockType = 'paragraph' | 'heading' | 'bullet' | 'numbered' | 'checklist';

export interface InlineSpan {
  readonly text: string;
  readonly bold?: boolean;
  readonly italic?: boolean;
}

export interface NoteBlock {
  readonly id: string;
  readonly type: BlockType;
  readonly checked: boolean;
  readonly spans: readonly InlineSpan[];
}

export interface InlineRange {
  readonly start: number;
  readonly end: number;
}

let blockCounter = 0;

export function newBlockId(): string {
  blockCounter += 1;
  return `b${blockCounter}`;
}

const HEADING_PREFIX = /^#{1,6}\s+/;
const CHECKLIST_PREFIX = /^[-*+]\s+\[([ xX])\]\s?/;
const BULLET_PREFIX = /^[-*+]\s+/;
const NUMBERED_PREFIX = /^\d+[.)]\s+/;

const INLINE_PATTERN = /(\*\*[^*]+\*\*|__[^_]+__|_[^_]+_)/g;

/** Read the inline markers out of one line of text. */
export function parseInline(text: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      spans.push({ text: text.slice(lastIndex, index) });
    }
    const token = match[0];
    if (token.startsWith('**') || token.startsWith('__')) {
      spans.push({ text: token.slice(2, token.length - 2), bold: true });
    } else {
      spans.push({ text: token.slice(1, token.length - 1), italic: true });
    }
    lastIndex = index + token.length;
  }
  if (lastIndex < text.length || spans.length === 0) {
    spans.push({ text: text.slice(lastIndex) });
  }
  return mergeSpans(spans);
}

export function mergeSpans(spans: readonly InlineSpan[]): InlineSpan[] {
  const merged: InlineSpan[] = [];
  for (const span of spans) {
    if (span.text.length === 0) continue;
    const previous = merged[merged.length - 1];
    if (previous && !!previous.bold === !!span.bold && !!previous.italic === !!span.italic) {
      merged[merged.length - 1] = { ...previous, text: previous.text + span.text };
      continue;
    }
    merged.push({ text: span.text, bold: span.bold, italic: span.italic });
  }
  return merged;
}

export function serializeSpans(spans: readonly InlineSpan[]): string {
  return spans
    .map((span) => {
      if (!span.text) return '';
      const open = `${span.bold ? '**' : ''}${span.italic ? '_' : ''}`;
      const close = `${span.italic ? '_' : ''}${span.bold ? '**' : ''}`;
      return open + span.text + close;
    })
    .join('');
}

export function blockPlainText(block: NoteBlock): string {
  return block.spans.map((span) => span.text).join('');
}

export function blockMarkdown(block: NoteBlock): string {
  const text = serializeSpans(block.spans);
  switch (block.type) {
    case 'heading':
      return text ? `## ${text}` : '';
    case 'bullet':
      return text ? `- ${text}` : '';
    case 'checklist':
      return text ? `- [${block.checked ? 'x' : ' '}] ${text}` : '';
    case 'numbered':
      return text ? `1. ${text}` : '';
    default:
      return text;
  }
}

/** Numbering is positional, so a numbered block writes its own index. */
export function serializeNoteBody(blocks: readonly NoteBlock[]): string {
  let number = 0;
  return blocks
    .map((block) => {
      if (block.type === 'numbered') {
        number += 1;
        const text = serializeSpans(block.spans);
        return text ? `${number}. ${text}` : '';
      }
      number = 0;
      return blockMarkdown(block);
    })
    .join('\n');
}

export function parseNoteBody(markdown: string): NoteBlock[] {
  const lines = markdown.length === 0 ? [''] : markdown.split('\n');
  return lines.map((line) => {
    const checklist = line.match(CHECKLIST_PREFIX);
    if (checklist) {
      return {
        id: newBlockId(),
        type: 'checklist' as const,
        checked: checklist[1].toLowerCase() === 'x',
        spans: parseInline(line.slice(checklist[0].length)),
      };
    }
    if (HEADING_PREFIX.test(line)) {
      return {
        id: newBlockId(),
        type: 'heading' as const,
        checked: false,
        spans: parseInline(line.replace(HEADING_PREFIX, '')),
      };
    }
    if (BULLET_PREFIX.test(line)) {
      return {
        id: newBlockId(),
        type: 'bullet' as const,
        checked: false,
        spans: parseInline(line.replace(BULLET_PREFIX, '')),
      };
    }
    if (NUMBERED_PREFIX.test(line)) {
      return {
        id: newBlockId(),
        type: 'numbered' as const,
        checked: false,
        spans: parseInline(line.replace(NUMBERED_PREFIX, '')),
      };
    }
    return { id: newBlockId(), type: 'paragraph' as const, checked: false, spans: parseInline(line) };
  });
}

function withBlock(
  blocks: readonly NoteBlock[],
  blockId: string,
  update: (block: NoteBlock) => NoteBlock
): NoteBlock[] {
  return blocks.map((block) => (block.id === blockId ? update(block) : block));
}

export function replaceBlockText(
  blocks: readonly NoteBlock[],
  blockId: string,
  text: string
): NoteBlock[] {
  return withBlock(blocks, blockId, (block) => ({ ...block, spans: parseInline(text) }));
}

export function setBlockType(
  blocks: readonly NoteBlock[],
  blockId: string,
  type: BlockType
): NoteBlock[] {
  return withBlock(blocks, blockId, (block) => ({
    ...block,
    // Pressing the control a block already has returns it to plain text.
    type: block.type === type ? 'paragraph' : type,
    checked: false,
  }));
}

export function toggleBlockChecked(blocks: readonly NoteBlock[], blockId: string): NoteBlock[] {
  return withBlock(blocks, blockId, (block) => ({ ...block, checked: !block.checked }));
}

/**
 * Turn bold or italic on for a selection inside one block, or off when the whole
 * selection already carries it. The selection is in the block's plain text, which
 * is what the input on screen shows.
 */
/** The word around a caret, so Bold works without selecting text first. */
export function wordRangeAt(text: string, offset: number): InlineRange | null {
  const isSpace = (character: string | undefined) => character === undefined || /\s/.test(character);
  const caret = Math.max(0, Math.min(offset, text.length));
  let start: number;
  let end: number;
  if (caret > 0 && !isSpace(text[caret - 1])) {
    start = caret - 1;
    end = caret;
  } else if (caret < text.length && !isSpace(text[caret])) {
    start = caret;
    end = caret + 1;
  } else {
    return null;
  }
  while (start > 0 && !isSpace(text[start - 1])) start -= 1;
  while (end < text.length && !isSpace(text[end])) end += 1;
  return { start, end };
}

export function applyInlineStyle(
  blocks: readonly NoteBlock[],
  blockId: string,
  range: InlineRange,
  style: 'bold' | 'italic'
): NoteBlock[] {
  return withBlock(blocks, blockId, (block) => {
    const plain = blockPlainText(block);
    const total = plain.length;

    let start = Math.max(0, Math.min(range.start, range.end, total));
    let end = Math.max(0, Math.min(Math.max(range.start, range.end), total));

    if (start === end) {
      const word = wordRangeAt(plain, start);
      if (!word) return block;
      start = word.start;
      end = word.end;
    }

    let allStyled = true;
    let offset = 0;
    for (const span of block.spans) {
      const spanStart = offset;
      const spanEnd = offset + span.text.length;
      offset = spanEnd;
      if (spanEnd <= start || spanStart >= end) continue;
      if (!span[style]) allStyled = false;
    }

    const next: InlineSpan[] = [];
    offset = 0;
    for (const span of block.spans) {
      const spanStart = offset;
      const spanEnd = offset + span.text.length;
      offset = spanEnd;
      if (spanEnd <= start || spanStart >= end) {
        next.push(span);
        continue;
      }
      const localStart = Math.max(start, spanStart) - spanStart;
      const localEnd = Math.min(end, spanEnd) - spanStart;
      const before = span.text.slice(0, localStart);
      const middle = span.text.slice(localStart, localEnd);
      const after = span.text.slice(localEnd);
      if (before) next.push({ ...span, text: before });
      next.push({ ...span, text: middle, [style]: !allStyled });
      if (after) next.push({ ...span, text: after });
    }
    return { ...block, spans: mergeSpans(next) };
  });
}

/**
 * Split a block where a newline was typed. The caret lands at the start of the
 * new block, and a checklist continues as an unchecked one.
 */
export function splitBlock(
  blocks: readonly NoteBlock[],
  blockId: string,
  offset: number
): { blocks: NoteBlock[]; focusId: string } {
  const index = blocks.findIndex((block) => block.id === blockId);
  const block = blocks[index];
  const text = blockPlainText(block);
  const cut = Math.max(0, Math.min(offset, text.length));
  const head: NoteBlock = { ...block, spans: parseInline(text.slice(0, cut)) };
  const tail: NoteBlock = {
    id: newBlockId(),
    type: block.type === 'heading' ? 'paragraph' : block.type,
    checked: false,
    spans: parseInline(text.slice(cut)),
  };
  const next = [...blocks.slice(0, index), head, tail, ...blocks.slice(index + 1)];
  return { blocks: next, focusId: tail.id };
}

/** Backspace at the start of an empty block folds it back into the one above. */
export function mergeBlockIntoPrevious(
  blocks: readonly NoteBlock[],
  blockId: string
): { blocks: NoteBlock[]; focusId: string } | null {
  const index = blocks.findIndex((block) => block.id === blockId);
  if (index <= 0) return null;
  const previous = blocks[index - 1];
  const current = blocks[index];
  const merged: NoteBlock = {
    ...previous,
    spans: mergeSpans([
      ...previous.spans,
      ...current.spans,
    ]),
  };
  return {
    blocks: [...blocks.slice(0, index - 1), merged, ...blocks.slice(index + 1)],
    focusId: merged.id,
  };
}

/**
 * The direction a block reads in, decided by its first strong character: an
 * Arabic block lays out right to left, an English block left to right, and a
 * mixed block follows whichever came first. Digits, punctuation and spaces are
 * not strong, so they never decide it on their own.
 */
export function firstStrongDirection(text: string): 'rtl' | 'ltr' | null {
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    const isLetter = /\p{L}/u.test(character);
    if (!isLetter) continue;
    const isRtl =
      (code >= 0x0590 && code <= 0x05ff) || // Hebrew
      (code >= 0x0600 && code <= 0x06ff) || // Arabic
      (code >= 0x0750 && code <= 0x077f) || // Arabic supplement
      (code >= 0x08a0 && code <= 0x08ff) || // Arabic extended-A
      (code >= 0xfb50 && code <= 0xfdff) || // Arabic presentation forms-A
      (code >= 0xfe70 && code <= 0xfeff); // Arabic presentation forms-B
    return isRtl ? 'rtl' : 'ltr';
  }
  return null;
}

/** A block's direction, falling back to the app's own direction when it is empty. */
export function blockDirection(block: NoteBlock, fallback: 'rtl' | 'ltr'): 'rtl' | 'ltr' {
  return firstStrongDirection(blockPlainText(block)) ?? fallback;
}

/**
 * A new empty paragraph after the last block. The space under the body is a tap
 * target on a note page, and this is what it opens.
 */
export function appendParagraph(
  blocks: readonly NoteBlock[]
): { blocks: NoteBlock[]; focusId: string } {
  const block: NoteBlock = { id: newBlockId(), type: 'paragraph', checked: false, spans: [] };
  return { blocks: [...blocks, block], focusId: block.id };
}

export function ensureBlocks(blocks: readonly NoteBlock[]): NoteBlock[] {
  if (blocks.length > 0) return [...blocks];
  return [{ id: newBlockId(), type: 'paragraph', checked: false, spans: [{ text: '' }] }];
}
