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

/**
 * A short preposition written with a tatweel ("لـ", "بـ", "كـ") belongs to the
 * word after it. A space lets a narrow column break between them, which leaves
 * "لـ" alone at the end of a line. A non-breaking space keeps them together and
 * looks the same.
 */
export function keepArabicPrepositions(text: string): string {
  return text.replace(/([لبك]ـ)\s+/gu, '$1\u00A0');
}

/** Every display-only text fix in one place, for titles shown in tight columns. */
export function displayText(text: string): string {
  return keepArabicPrepositions(keepWordHyphens(text));
}
