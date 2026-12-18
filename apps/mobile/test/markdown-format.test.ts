// Life OS Mobile — markdown toolbar behaviour
// The toolbar writes the markdown the web client already renders, and toggles it
// back off. These tests pin the exact text it produces.

import { describe, expect, it } from 'vitest';
import {
  applyFormat,
  toggleInlineFormat,
  toggleLineFormat,
  type TextRange,
} from '../src/lib/markdown-format';

const at = (start: number, end: number = start): TextRange => ({ start, end });

describe('toggleInlineFormat', () => {
  it('wraps the selected word in bold and keeps it selected', () => {
    const result = toggleInlineFormat('make this bold', at(5, 9), 'bold');
    expect(result.text).toBe('make **this** bold');
    expect(result.selection).toEqual({ start: 7, end: 11 });
  });

  it('unwraps bold that is already there', () => {
    const result = toggleInlineFormat('make **this** bold', at(7, 11), 'bold');
    expect(result.text).toBe('make this bold');
    expect(result.selection).toEqual({ start: 5, end: 9 });
  });

  it('unwraps when the selection includes the markers themselves', () => {
    const result = toggleInlineFormat('make **this** bold', at(5, 13), 'bold');
    expect(result.text).toBe('make this bold');
  });

  it('drops the markers into an empty selection and puts the caret between them', () => {
    const result = toggleInlineFormat('abc', at(3), 'bold');
    expect(result.text).toBe('abc****');
    expect(result.selection).toEqual({ start: 5, end: 5 });
  });

  it('uses underscores for italic so it never collides with bold', () => {
    const result = applyFormat('a word here', at(2, 6), 'italic');
    expect(result.text).toBe('a _word_ here');
  });

  it('italicises inside a bold run without breaking it', () => {
    const bold = toggleInlineFormat('word', at(0, 4), 'bold');
    const inner = toggleInlineFormat(bold.text, at(2, 4), 'italic');
    expect(inner.text).toBe('**_wo_rd**');
  });
});

describe('toggleLineFormat', () => {
  it('prefixes the caret line with a heading marker', () => {
    const result = toggleLineFormat('title here', at(3), 'heading');
    expect(result.text).toBe('## title here');
    expect(result.selection).toEqual({ start: 6, end: 6 });
  });

  it('removes the heading marker on a second press', () => {
    const result = toggleLineFormat('## title here', at(6), 'heading');
    expect(result.text).toBe('title here');
    expect(result.selection).toEqual({ start: 3, end: 3 });
  });

  it('turns every selected line into a bullet', () => {
    const text = 'one\ntwo\nthree';
    const result = toggleLineFormat(text, at(0, text.length), 'bullet');
    expect(result.text).toBe('- one\n- two\n- three');
  });

  it('removes bullets from every selected line', () => {
    const text = '- one\n- two';
    const result = toggleLineFormat(text, at(0, text.length), 'bullet');
    expect(result.text).toBe('one\ntwo');
  });

  it('numbers a multi-line selection in order', () => {
    const text = 'first\nsecond\nthird';
    const result = toggleLineFormat(text, at(0, text.length), 'numbered');
    expect(result.text).toBe('1. first\n2. second\n3. third');
  });

  it('renumbers rather than stacking when a bullet list becomes a numbered list', () => {
    const text = '- one\n- two';
    const result = toggleLineFormat(text, at(0, text.length), 'numbered');
    expect(result.text).toBe('1. one\n2. two');
  });

  it('turns a numbered list into a checklist', () => {
    const text = '1. one\n2. two';
    const result = toggleLineFormat(text, at(0, text.length), 'checklist');
    expect(result.text).toBe('- [ ] one\n- [ ] two');
  });

  it('only touches the line the caret is on when nothing is selected', () => {
    const text = 'keep\nchange me\nalso keep';
    const result = toggleLineFormat(text, at(10), 'checklist');
    expect(result.text).toBe('keep\n- [ ] change me\nalso keep');
  });

  it('leaves blank lines alone inside a selection', () => {
    const text = 'one\n\ntwo';
    const result = toggleLineFormat(text, at(0, text.length), 'bullet');
    expect(result.text).toBe('- one\n\n- two');
  });

  it('leaves the text untouched when the selection is empty and there is nothing to format', () => {
    const result = toggleLineFormat('', at(0), 'bullet');
    expect(result.text).toBe('');
  });
});
