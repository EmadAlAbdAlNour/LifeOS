// Bidi isolation for Arabic strings that carry Latin runs or numbers.
//
// In a right-to-left paragraph the bidi algorithm lays out each run of
// left-to-right characters as its own chunk, ordered right-to-left. So
// "لـ Life OS" comes out as "لـ OS Life", and "خصوصية 100%." puts the percent
// sign on the wrong side of the number once the digits are Latin. Wrapping the
// run in LRI…PDI tells the browser to keep it as one left-to-right token, which
// fixes the product name, the version string, the code, the URL, the date and
// every number-plus-sign in one place instead of one string at a time.
//
// The isolation characters are invisible; they cost nothing in the DOM and they
// travel with the text into clipboard and screen readers.

const LRI = '\u2066'; // LEFT-TO-RIGHT ISOLATE
const PDI = '\u2069'; // POP DIRECTIONAL ISOLATE

// What counts as one left-to-right run: Latin letters, digits, and the
// punctuation that belongs to them (percent, slash, colon, hash, at, plus,
// minus, underscore, comma inside a number), with a dot allowed between
// characters so "1.5" and "next.config.js" stay whole but a sentence-final
// full stop stays outside the run where the paragraph can place it.
const CURRENCY = '$\u20ac\u00a3\u00a5';
const TAIL = `[A-Za-z0-9_%/:+#@,+\\-${CURRENCY}]`;
const WORD = `[+\\-]?[${CURRENCY}]?[A-Za-z0-9${CURRENCY}]${TAIL}*(?:\\.[A-Za-z0-9_%/:+#@,+\\-${CURRENCY}]+)*`;
const LATIN_RUN = new RegExp(`${WORD}(?: ${WORD})*`, 'g');

export function isolateBidiRuns(text: string): string {
  if (!text) return text;
  return text.replace(LATIN_RUN, (run) => `${LRI}${run}${PDI}`);
}
