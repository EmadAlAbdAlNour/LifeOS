import { describe, expect, it } from 'vitest';
import { parseSmartCapture } from '../src/smart-capture';

describe('parseSmartCapture', () => {
  const now = new Date(2026, 11, 22, 10, 0);
  it('extracts English relative date and 12-hour time without treating a bill reminder as an expense', () => {
    expect(parseSmartCapture('Tomorrow at 5pm pay the internet bill', 'en', now)).toMatchObject({
      kind:'task', title:'pay the internet bill', dueDate:'2026-12-23', dueTime:'17:00', priority:'P3_MEDIUM',
    });
  });
  it('extracts Arabic relative date and Arabic digits', () => {
    expect(parseSmartCapture('بكرا الساعة ٥ ادفع فاتورة الإنترنت', 'ar', now)).toMatchObject({
      kind:'task', title:'ادفع فاتورة الإنترنت', dueDate:'2026-12-23', dueTime:'05:00',
    });
  });
  it('extracts weekday and urgent priority', () => {
    expect(parseSmartCapture('Call the supplier Friday urgent', 'en', now)).toMatchObject({
      kind:'task', title:'Call the supplier', dueDate:'2026-12-25', priority:'P1_URGENT',
    });
  });
  it('recognizes an explicit expense and preserves exact decimal amount and currency', () => {
    expect(parseSmartCapture('Spent 125.50 EGP on lunch', 'en', now)).toMatchObject({
      kind:'expense', title:'lunch', amount:'125.50', currency:'EGP',
    });
  });
  it('recognizes Arabic income and New Syrian Pound', () => {
    expect(parseSmartCapture('قبضت ٥٠٠٠ ليرة سورية راتب', 'ar', now)).toMatchObject({
      kind:'income', amount:'5000', currency:'SYP',
    });
  });
  it('recognizes notes, habits, goals, and projects', () => {
    expect(parseSmartCapture('Remember that call the dentist', 'en', now)?.kind).toBe('note');
    expect(parseSmartCapture('Start practicing reading every day', 'en', now)?.kind).toBe('habit');
    expect(parseSmartCapture('My goal is save 5000 dollars', 'en', now)?.kind).toBe('goal');
    expect(parseSmartCapture('Start a project for the shop', 'en', now)?.kind).toBe('project');
  });
  it('does not create a draft from empty or metadata-only input', () => {
    expect(parseSmartCapture('   ', 'en', now)).toBeNull();
    expect(parseSmartCapture('tomorrow at 5pm', 'en', now)).toBeNull();
  });
  it('does not infer a time from an ordinary number', () => {
    expect(parseSmartCapture('Read chapter 5', 'en', now)).toMatchObject({
      kind:'task', title:'Read chapter 5', dueDate:null, dueTime:null, priority:'P3_MEDIUM',
    });
  });

  it('understands common Syrian colloquial task phrasing and reminder time', () => {
    expect(parseSmartCapture('ذكّرني بكرا عالساعة ٥ مرق عالسوبرماركت', 'ar', now)).toMatchObject({
      kind:'task', dueDate:'2026-12-23', dueTime:'05:00',
    });
  });
  it('recognizes colloquial habit and goal intent without explicit section names', () => {
    expect(parseSmartCapture('نفسي بلش اتعلم إنجليزي كل يوم', 'ar', now)).toMatchObject({ kind:'habit', habitType:'POSITIVE' });
    expect(parseSmartCapture('بدي اوفر ١٠٠ دولار بالشهر', 'ar', now)?.kind).toBe('goal');
  });
  it('recognizes colloquial expenses and extracts Arabic currency amounts', () => {
    expect(parseSmartCapture('اليوم صرفت ٢٠٠ جنيه عالمشاوير', 'ar', now)).toMatchObject({
      kind:'expense', amount:'200', currency:'EGP',
    });
  });
  it('understands mixed Arabic-English expense capture without losing the explicit amount or currency', () => {
    expect(parseSmartCapture('اليوم دفعت 125.50 EGP for lunch', 'ar', now)).toMatchObject({
      kind: 'expense', amount: '125.50', currency: 'EGP',
    });
  });

  it('keeps only the purchased item in Arabic expense titles across common dialect variants', () => {
    const examples = [
      'اليوم صرفت ١٠ جنيه حق القهوة',
      'دفعت ١٠ جنيه ثمن القهوة',
      'اشتريت قهوة بـ ١٠ جنيه',
      'صرفت ١٠ جنيه على قهوة',
      'النهارده دفعت ١٠ جنيه للقهوة',
      'امبارح صرفت ١٠ جنيه عالمشاوير',
    ];
    for (const input of examples) {
      const draft = parseSmartCapture(input, 'ar', now);
      expect(draft?.kind, input).toBe('expense');
      expect(draft?.title, input).not.toMatch(/^(?:اليوم|النهارده|امبارح|صرف|دفعت|اشتريت|حق|ثمن|سعر|على|للقهوة)/u);
    }
    expect(parseSmartCapture('اليوم صرفت ١٠ جنيه حق القهوة', 'ar', now)).toMatchObject({
      kind: 'expense', title: 'القهوة', amount: '10', currency: 'EGP',
    });
    expect(parseSmartCapture('اليوم صرفت ١٠ جنيه حق قهوة', 'ar', now)).toMatchObject({
      kind: 'expense', title: 'قهوة', amount: '10', currency: 'EGP',
    });
    expect(parseSmartCapture('اليوم صرفت ١٠ جنيه عالمشاوير', 'ar', now)).toMatchObject({
      kind: 'expense', title: 'المشاوير', amount: '10', currency: 'EGP',
    });
  });

  it('cleans English expense titles and retains the actual merchant or item phrase', () => {
    expect(parseSmartCapture('Today I spent 12 USD on coffee', 'en', now)).toMatchObject({
      kind: 'expense', title: 'coffee', amount: '12', currency: 'USD',
    });
    expect(parseSmartCapture('Paid 25 EGP for bus tickets', 'en', now)).toMatchObject({
      kind: 'expense', title: 'bus tickets', amount: '25', currency: 'EGP',
    });
  });

  it('does not invent missing amount or currency for a financial capture', () => {
    expect(parseSmartCapture('صرفت على القهوة', 'ar', now)).toMatchObject({
      kind: 'expense', amount: null, currency: null,
    });
  });

  it('recognizes Egyptian colloquial expense and income phrases', () => {
    expect(parseSmartCapture('دفعت ٥٠ جنيه مواصلات', 'ar', now)).toMatchObject({
      kind: 'expense', amount: '50', currency: 'EGP', title: 'مواصلات',
    });
    expect(parseSmartCapture('قبضت ٥٠٠٠ جنيه مرتب', 'ar', now)).toMatchObject({
      kind: 'income', amount: '5000', currency: 'EGP',
    });
  });

  it('recognizes a colloquial note request', () => {
    expect(parseSmartCapture('خلي ببالي احكي مع الدكتور', 'ar', now)).toMatchObject({ kind:'note' });
  });
});
