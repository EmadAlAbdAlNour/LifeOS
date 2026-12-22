import { describe, expect, it } from 'vitest';
import { formatNoteSelection } from '../../src/lib/markdown/editor-format';

describe('formatNoteSelection', () => {
  it('wraps a selected phrase in bold markers', () => {
    expect(formatNoteSelection('write this now', 6, 10, 'bold')).toEqual({
      value: 'write **this** now',
      selectionStart: 8,
      selectionEnd: 12,
    });
  });

  it('inserts an editable placeholder when inline formatting has no selection', () => {
    expect(formatNoteSelection('', 0, 0, 'italic')).toEqual({
      value: '_italic_',
      selectionStart: 1,
      selectionEnd: 7,
    });
  });

  it('prefixes every selected line for a checklist', () => {
    expect(formatNoteSelection('first\\nsecond', 0, 12, 'checklist').value).toBe('- [ ] first\\n- [ ] second');
  });

  it('toggles a block prefix off when applied twice', () => {
    const once = formatNoteSelection('item', 0, 4, 'bullet');
    expect(formatNoteSelection(once.value, 0, once.value.length, 'bullet').value).toBe('item');
  });
});
