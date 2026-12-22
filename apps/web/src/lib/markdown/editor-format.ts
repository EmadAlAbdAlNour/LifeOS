export type NoteFormatAction = 'bold' | 'italic' | 'heading' | 'bullet' | 'numbered' | 'checklist';

export interface FormattedNoteSelection {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

const INLINE_MARKS: Record<'bold' | 'italic', string> = {
  bold: '**',
  italic: '_',
};

/** Apply the same Markdown primitives exposed by the native note editor. */
export function formatNoteSelection(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  action: NoteFormatAction
): FormattedNoteSelection {
  const start = Math.max(0, Math.min(selectionStart, selectionEnd, value.length));
  const end = Math.max(start, Math.min(Math.max(selectionStart, selectionEnd), value.length));

  if (action === 'bold' || action === 'italic') {
    const mark = INLINE_MARKS[action];
    const selected = value.slice(start, end);
    const content = selected || (action === 'bold' ? 'bold' : 'italic');
    const replacement = mark + content + mark;
    const next = value.slice(0, start) + replacement + value.slice(end);
    return selected
      ? { value: next, selectionStart: start + mark.length, selectionEnd: start + mark.length + content.length }
      : { value: next, selectionStart: start + mark.length, selectionEnd: start + mark.length + content.length };
  }

  const lineStart = value.lastIndexOf('\\n', Math.max(0, start - 1)) + 1;
  const nextBreak = value.indexOf('\\n', end);
  const lineEnd = nextBreak === -1 ? value.length : nextBreak;
  const selectedLines = value.slice(lineStart, lineEnd);
  const prefix = action === 'heading' ? '## ' : action === 'bullet' ? '- ' : action === 'numbered' ? '1. ' : '- [ ] ';
  const formatted = selectedLines.split('\\n').map((line) => line.startsWith(prefix) ? line.slice(prefix.length) : prefix + line).join('\\n');
  const next = value.slice(0, lineStart) + formatted + value.slice(lineEnd);
  const delta = formatted.length - selectedLines.length;
  return {
    value: next,
    selectionStart: lineStart,
    selectionEnd: Math.max(lineStart, end + delta),
  };
}
