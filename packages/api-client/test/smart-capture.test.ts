import { describe, expect, it } from 'vitest';
import { parseSmartCapture } from '../src/smart-capture';

describe('parseSmartCapture', () => {
  const now = new Date(2026, 11, 22, 10, 0);

  it('extracts English relative date and 12-hour time', () => {
    expect(parseSmartCapture('Tomorrow at 5pm pay the internet bill', 'en', now)).toEqual({
      kind: 'task',
      title: 'pay the internet bill',
      dueDate: '2026-12-23',
      dueTime: '17:00',
      priority: 'P3_MEDIUM',
    });
  });

  it('extracts Arabic relative date, Arabic digits, and time', () => {
    expect(parseSmartCapture('بكرا الساعة ٥ ادفع فاتورة الإنترنت', 'ar', now)).toEqual({
      kind: 'task',
      title: 'ادفع فاتورة الإنترنت',
      dueDate: '2026-12-23',
      dueTime: '05:00',
      priority: 'P3_MEDIUM',
    });
  });

  it('extracts weekday and urgent priority', () => {
    expect(parseSmartCapture('Call the supplier Friday urgent', 'en', now)).toEqual({
      kind: 'task',
      title: 'Call the supplier',
      dueDate: '2026-12-25',
      dueTime: null,
      priority: 'P1_URGENT',
    });
  });

  it('does not create a draft from empty or metadata-only input', () => {
    expect(parseSmartCapture('   ', 'en', now)).toBeNull();
    expect(parseSmartCapture('tomorrow at 5pm', 'en', now)).toBeNull();
  });

  it('does not infer a time from an ordinary number', () => {
    expect(parseSmartCapture('Read chapter 5', 'en', now)).toEqual({
      kind: 'task',
      title: 'Read chapter 5',
      dueDate: null,
      dueTime: null,
      priority: 'P3_MEDIUM',
    });
  });
});
