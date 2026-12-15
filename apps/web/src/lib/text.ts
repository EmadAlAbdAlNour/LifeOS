/**
 * Text that stays readable inside Arabic layout.
 *
 * A plain hyphen between two letters or digits is a line-break opportunity, so
 * "H-Tech" happily splits into "H-" and "Tech" when the column is narrow. In a
 * heading that reads as a broken word, not as a wrap. A non-breaking hyphen
 * (U+2011) looks identical and cannot be broken at.
 */
export function keepWordHyphens(text: string): string {
  return text.replace(/(?<=[\p{L}\p{N}])-(?=[\p{L}\p{N}])/gu, '\u2011');
}
