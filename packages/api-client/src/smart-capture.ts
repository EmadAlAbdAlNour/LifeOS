/**
 * Deterministic, offline-first Smart Capture parser.
 * Deliberately extracts only unambiguous task details; uncertain phrases stay
 * as title text and are never silently converted into dates or priorities.
 */
export type SmartCaptureLocale = 'en' | 'ar';

export interface SmartCaptureDraft {
  kind: 'task';
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: 'P1_URGENT' | 'P2_HIGH' | 'P3_MEDIUM' | 'P4_LOW';
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
  'الأحد': 0, 'الاحد': 0, 'الاثنين': 1, 'الإثنين': 1, 'الثلاثاء': 2,
  'الأربعاء': 3, 'الاربعاء': 3, 'الخميس': 4, 'الجمعة': 5, 'السبت': 6,
};

const normalizeDigits = (value: string) => value
  .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
  .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseSmartCapture(input: string, locale: SmartCaptureLocale, now = new Date()): SmartCaptureDraft | null {
  let title = normalizeDigits(input).trim().replace(/\s+/g, ' ');
  if (!title) return null;

  let dueDate: string | null = null;
  let dueTime: string | null = null;
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const relative = locale === 'ar'
    ? /\b(اليوم|بكرا|غداً|غدا|بعد بكرا)\b/iu
    : /\b(today|tomorrow|day after tomorrow)\b/i;
  const relativeMatch = title.match(relative);
  if (relativeMatch) {
    const token = relativeMatch[0].toLocaleLowerCase();
    const offset = locale === 'ar'
      ? (token === 'اليوم' ? 0 : token === 'بعد بكرا' ? 2 : 1)
      : (token === 'today' ? 0 : token === 'day after tomorrow' ? 2 : 1);
    date.setDate(date.getDate() + offset);
    dueDate = isoDate(date);
    title = title.replace(relativeMatch[0], ' ');
  } else {
    const weekdayPattern = locale === 'ar'
      ? /(الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)/u
      : /\b(sunday|sun|monday|mon|tuesday|tue|wednesday|wed|thursday|thu|friday|fri|saturday|sat)\b/i;
    const weekdayMatch = title.match(weekdayPattern);
    if (weekdayMatch) {
      const target = WEEKDAYS[weekdayMatch[0].toLocaleLowerCase()] ?? WEEKDAYS[weekdayMatch[0]];
      let offset = (target - date.getDay() + 7) % 7;
      if (offset === 0) offset = 7;
      date.setDate(date.getDate() + offset);
      dueDate = isoDate(date);
      title = title.replace(weekdayMatch[0], ' ');
    }
  }

  const timeMatch = title.match(/(?:الساعة\s*)?(\d{1,2})(?::(\d{2}))?\s*(صباحاً|صباحا|مساءً|مساء|am|pm)?/iu);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2] ?? '0');
    const suffix = (timeMatch[3] ?? '').toLocaleLowerCase();
    const hasTimeCue = Boolean(timeMatch[2] || timeMatch[3] || /الساعة\s*/iu.test(timeMatch[0]));
    if (hasTimeCue && hour >= 0 && hour <= 23 && minute <= 59) {
      if (['pm', 'مساء', 'مساءً'].includes(suffix) && hour < 12) hour += 12;
      if (['am', 'صباحا', 'صباحاً'].includes(suffix) && hour === 12) hour = 0;
      dueTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      title = title.replace(timeMatch[0], ' ');
    }
  }

  const urgent = locale === 'ar' ? /\b(عاجل|ضروري جداً|مستعجل)\b/iu : /\b(urgent|asap|critical)\b/i;
  const high = locale === 'ar' ? /\b(مهم جداً|أولوية عالية)\b/iu : /\b(high priority|important)\b/i;
  const low = locale === 'ar' ? /\b(منخفض الأولوية|غير مستعجل)\b/iu : /\b(low priority|not urgent)\b/i;
  let priority: SmartCaptureDraft['priority'] = 'P3_MEDIUM';
  const priorityMatch = title.match(urgent) ?? title.match(high) ?? title.match(low);
  if (priorityMatch) {
    priority = urgent.test(priorityMatch[0]) ? 'P1_URGENT' : high.test(priorityMatch[0]) ? 'P2_HIGH' : 'P4_LOW';
    title = title.replace(priorityMatch[0], ' ');
  }

  title = title.replace(/\s+/g, ' ').replace(/^[,،:؛\-–]+|[,،:؛\-–]+$/g, '').trim();
  if (!title) return null;
  return { kind: 'task', title, dueDate, dueTime, priority };
}
