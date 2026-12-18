// Life OS Mobile — the note body's markdown round trip
// The editor shows formatted blocks and stores markdown. These tests pin both
// directions: what a stored note parses into, and what an edited note writes back.

import { describe, expect, it } from 'vitest';
import {
  appendParagraph,
  applyInlineStyle,
  blockDirection,
  firstStrongDirection,
  blockPlainText,
  mergeBlockIntoPrevious,
  parseNoteBody,
  replaceBlockText,
  serializeNoteBody,
  setBlockType,
  splitBlock,
  toggleBlockChecked,
  wordRangeAt,
} from '../src/lib/note-blocks';

const roundTrip = (markdown: string) => serializeNoteBody(parseNoteBody(markdown));

describe('parseNoteBody', () => {
  it('reads each block type back out of the markdown', () => {
    const blocks = parseNoteBody('## عنوان\n- نقطة\n1. أول\n- [ ] مهمة\nسطر عادي');
    expect(blocks.map((block) => block.type)).toEqual([
      'heading',
      'bullet',
      'numbered',
      'checklist',
      'paragraph',
    ]);
    expect(blocks.map(blockPlainText)).toEqual(['عنوان', 'نقطة', 'أول', 'مهمة', 'سطر عادي']);
  });

  it('reads a ticked checklist item as checked', () => {
    const blocks = parseNoteBody('- [x] خلصت');
    expect(blocks[0].checked).toBe(true);
    expect(blockPlainText(blocks[0])).toBe('خلصت');
  });

  it('reads bold and italic runs as styled spans, not characters', () => {
    const blocks = parseNoteBody('كلمة **عريضة** و_مائلة_');
    const spans = blocks[0].spans;
    expect(spans.filter((span) => span.bold).map((span) => span.text)).toEqual(['عريضة']);
    expect(spans.filter((span) => span.italic).map((span) => span.text)).toEqual(['مائلة']);
    expect(blockPlainText(blocks[0])).toBe('كلمة عريضة ومائلة');
  });

  it('keeps blank lines as empty blocks', () => {
    const blocks = parseNoteBody('أول\n\nثاني');
    expect(blocks).toHaveLength(3);
    expect(blockPlainText(blocks[1])).toBe('');
  });

  it('gives every block its own id', () => {
    const blocks = parseNoteBody('أ\nب\nج');
    expect(new Set(blocks.map((block) => block.id)).size).toBe(3);
  });
});

describe('serializeNoteBody', () => {
  it('writes the markdown the web client already stores', () => {
    const markdown = '## عنوان\n- نقطة\n1. أول\n- [ ] مهمة\nسطر عادي';
    expect(roundTrip(markdown)).toBe(markdown);
  });

  it('keeps a ticked item ticked', () => {
    expect(roundTrip('- [x] خلصت')).toBe('- [x] خلصت');
  });

  it('renumbers a numbered run from one', () => {
    expect(roundTrip('1. أول\n1. ثاني\n1. ثالث')).toBe('1. أول\n2. ثاني\n3. ثالث');
  });

  it('starts numbering again after another kind of block', () => {
    expect(roundTrip('1. أول\n2. ثاني\nسطر\n1. جديد')).toBe('1. أول\n2. ثاني\nسطر\n1. جديد');
  });

  it('writes bold and italic back as markers', () => {
    expect(roundTrip('كلمة **عريضة** و_مائلة_')).toBe('كلمة **عريضة** و_مائلة_');
  });

  it('survives an empty note', () => {
    expect(roundTrip('')).toBe('');
  });
});

describe('applyInlineStyle', () => {
  it('bolds a selected range and writes the markers on save', () => {
    const blocks = parseNoteBody('كلمة عريضة هنا');
    const next = applyInlineStyle(blocks, blocks[0].id, { start: 5, end: 10 }, 'bold');
    expect(serializeNoteBody(next)).toBe('كلمة **عريضة** هنا');
    expect(blockPlainText(next[0])).toBe('كلمة عريضة هنا');
  });

  it('takes the bold back off when the same range is pressed again', () => {
    const blocks = parseNoteBody('كلمة **عريضة** هنا');
    const next = applyInlineStyle(blocks, blocks[0].id, { start: 5, end: 10 }, 'bold');
    expect(serializeNoteBody(next)).toBe('كلمة عريضة هنا');
  });

  it('formats the word under the caret when nothing is selected', () => {
    const blocks = parseNoteBody('كلمة عريضة هنا');
    const next = applyInlineStyle(blocks, blocks[0].id, { start: 7, end: 7 }, 'italic');
    expect(serializeNoteBody(next)).toBe('كلمة _عريضة_ هنا');
  });

  it('formats the word to the left when the caret sits on the space after it', () => {
    const blocks = parseNoteBody('كلمة هنا');
    const next = applyInlineStyle(blocks, blocks[0].id, { start: 4, end: 4 }, 'bold');
    expect(serializeNoteBody(next)).toBe('**كلمة** هنا');
  });

  it('adds italic to a bold run without losing the bold', () => {
    const blocks = parseNoteBody('**عريض كامل**');
    const next = applyInlineStyle(blocks, blocks[0].id, { start: 0, end: 9 }, 'italic');
    expect(serializeNoteBody(next)).toBe('**_عريض كامل_**');
    expect(next[0].spans.every((span) => span.bold && span.italic)).toBe(true);
  });
});

describe('block editing', () => {
  it('changes a block into a heading and back to a paragraph', () => {
    const blocks = parseNoteBody('عنوان');
    const heading = setBlockType(blocks, blocks[0].id, 'heading');
    expect(serializeNoteBody(heading)).toBe('## عنوان');
    const back = setBlockType(heading, blocks[0].id, 'heading');
    expect(serializeNoteBody(back)).toBe('عنوان');
  });

  it('turns a paragraph into a checklist item and ticks it', () => {
    const blocks = parseNoteBody('مهمة');
    const checklist = setBlockType(blocks, blocks[0].id, 'checklist');
    expect(serializeNoteBody(checklist)).toBe('- [ ] مهمة');
    const ticked = toggleBlockChecked(checklist, blocks[0].id);
    expect(serializeNoteBody(ticked)).toBe('- [x] مهمة');
  });

  it('splits a block where a newline is typed', () => {
    const blocks = parseNoteBody('- بند واحد');
    const split = splitBlock(blocks, blocks[0].id, 4);
    expect(split.blocks).toHaveLength(2);
    expect(serializeNoteBody(split.blocks)).toBe('- بند \n- واحد');
    expect(split.blocks[1].id).toBe(split.focusId);
  });

  it('starts a new block as a paragraph after a heading', () => {
    const blocks = parseNoteBody('## عنوان');
    const split = splitBlock(blocks, blocks[0].id, 5);
    expect(split.blocks[1].type).toBe('paragraph');
  });

  it('folds an empty block back into the one above it', () => {
    const blocks = parseNoteBody('أول\n');
    const merged = mergeBlockIntoPrevious(blocks, blocks[1].id);
    expect(merged).not.toBeNull();
    expect(serializeNoteBody(merged!.blocks)).toBe('أول');
  });

  it('will not fold the first block away', () => {
    const blocks = parseNoteBody('أول');
    expect(mergeBlockIntoPrevious(blocks, blocks[0].id)).toBeNull();
  });

  it('re-reads markers typed by hand', () => {
    const blocks = parseNoteBody('نص');
    const typed = replaceBlockText(blocks, blocks[0].id, 'نص **عريض**');
    expect(typed[0].spans.some((span) => span.bold)).toBe(true);
  });
});

describe('text direction', () => {
  it('reads an Arabic line as right to left', () => {
    expect(firstStrongDirection('ملاحظة عربية')).toBe('rtl');
  });

  it('reads an English line as left to right', () => {
    expect(firstStrongDirection('The API layer lives here')).toBe('ltr');
  });

  it('follows the first strong character in a mixed line', () => {
    expect(firstStrongDirection('شغّل الـ Next.js بعدين')).toBe('rtl');
    expect(firstStrongDirection('Run the CLI ثم ارجع')).toBe('ltr');
  });

  it('is not decided by numbers, punctuation or spaces', () => {
    expect(firstStrongDirection('123 456. - ')).toBeNull();
    expect(firstStrongDirection('2026/12/18 — تقرير')).toBe('rtl');
  });

  it('gives every block its own direction', () => {
    const blocks = parseNoteBody('نص عربي\nEnglish line here');
    expect(blockDirection(blocks[0], 'ltr')).toBe('rtl');
    expect(blockDirection(blocks[1], 'rtl')).toBe('ltr');
  });

  it('falls back to the app direction for an empty block', () => {
    const blocks = parseNoteBody('');
    expect(blockDirection(blocks[0], 'rtl')).toBe('rtl');
    expect(blockDirection(blocks[0], 'ltr')).toBe('ltr');
  });
});

describe('wordRangeAt', () => {
  it('finds the word around the caret', () => {
    expect(wordRangeAt('كلمة عريضة هنا', 8)).toEqual({ start: 5, end: 10 });
  });

  it('takes the word to the left when the caret sits on a space', () => {
    expect(wordRangeAt('كلمة هنا', 4)).toEqual({ start: 0, end: 4 });
  });

  it('returns nothing when the caret sits between two spaces', () => {
    expect(wordRangeAt('a  b', 2)).toBeNull();
  });
});

describe('appendParagraph', () => {
  it('adds one empty paragraph after the last block and says where the caret goes', () => {
    const blocks = parseNoteBody('Hello');
    const appended = appendParagraph(blocks);
    expect(appended.blocks).toHaveLength(2);
    expect(appended.blocks[1].type).toBe('paragraph');
    expect(blockPlainText(appended.blocks[1])).toBe('');
    expect(appended.focusId).toBe(appended.blocks[1].id);
    // The existing block is untouched: the note so far is still what it was.
    expect(appended.blocks[0]).toBe(blocks[0]);
  });

  it('keeps the empty paragraph out of the stored markdown', () => {
    const appended = appendParagraph(parseNoteBody('Hello'));
    expect(serializeNoteBody(appended.blocks)).toBe('Hello\n');
  });
});
