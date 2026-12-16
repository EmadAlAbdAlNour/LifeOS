// Life OS — Data text isolation and the progress percentage
//
// The bidi algorithm reorders a Latin run inside an Arabic sentence, and an
// Arabic run inside a Latin one, unless that run is isolated from its
// surroundings. These tests pin the two places that do it: the DataText
// wrapper that every user-named value goes through, and the percentage the
// progress bar prints and announces.

import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DataText } from '@/components/ui/data-text';
import { formatPercentLabel, progressAriaLabel } from '@/components/ui/progress-label';

const render = (element: Parameters<typeof renderToStaticMarkup>[0]): string =>
  renderToStaticMarkup(element);

describe('DataText', () => {
  it('isolates a title that starts in Arabic and carries a Latin word', () => {
    const typed = 'كتابة وصف عربي لـ V500PRO';

    // The value is wrapped in the isolation element and is the same string:
    // nothing reversed, nothing rewritten, no characters inserted.
    expect(render(createElement(DataText, null, typed))).toBe(`<bdi>${typed}</bdi>`);
  });

  it('isolates a title that starts in Latin and carries an Arabic word', () => {
    const typed = 'V500PRO وصف عربي';

    expect(render(createElement(DataText, null, typed))).toBe(`<bdi>${typed}</bdi>`);
  });

  it('keeps the order of the two scripts exactly as typed', () => {
    const typed = 'مشروع H-Tech للتصنيع';
    const inner = render(createElement(DataText, null, typed)).replace(/^<bdi>|<\/bdi>$/g, '');

    expect(inner.indexOf('مشروع')).toBe(0);
    expect(inner.indexOf('H-Tech')).toBeGreaterThan(inner.indexOf('مشروع'));
    expect(inner.indexOf('للتصنيع')).toBeGreaterThan(inner.indexOf('H-Tech'));
  });

  it('passes a class name through so a site can keep its own styling', () => {
    // children as a prop, not a third argument: DataText's props type requires
    // it, and createElement's props overload is the one that type-checks.
    // eslint-disable-next-line react/no-children-prop
    const markup = render(createElement(DataText, { className: 'screen-row-title', children: 'عنوان' }));

    expect(markup).toBe('<bdi class="screen-row-title">عنوان</bdi>');
  });
});

describe('progress percentage', () => {
  it('prints the number with the sign after the digits in both languages', () => {
    expect(formatPercentLabel(62, 'en')).toBe('62%');
    expect(formatPercentLabel(62, 'ar')).toBe('62%');
  });

  it('announces the bar in the page language', () => {
    expect(progressAriaLabel(62, 'en')).toContain('62% complete');
    expect(progressAriaLabel(62, 'ar')).toContain('مكتمل');
  });
});
