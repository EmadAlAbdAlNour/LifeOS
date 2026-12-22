import type { SmartCaptureDraft, SmartCaptureLocale } from './smart-capture';

export interface LearnedCaptureRecord<TAction> {
  version: 1;
  key: string;
  locale: SmartCaptureLocale;
  actions: TAction[];
  savedAt: string;
}

export interface CaptureLearningStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const STORAGE_KEY = 'lifeos_smart_capture_learned_v1';
const MAX_RECORDS = 100;

export function normalizeCaptureKey(text: string, locale: SmartCaptureLocale): string {
  const digits = text.replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
  const normalized = digits.normalize('NFKC').toLocaleLowerCase(locale === 'ar' ? 'ar' : 'en')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْـ]/g, '').replace(/[\u200f\u200e]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
  return normalized;
}

/** Only learn stable, unambiguous inputs. Relative dates are intentionally not cached as resolved dates. */
export function canLearnCapture(text: string, needsClarification: boolean, actionCount: number): boolean {
  if (needsClarification || actionCount < 1 || text.trim().length > 240) return false;
  return !/(\b(today|tomorrow|day after tomorrow|next week|next month|yesterday)\b|اليوم|بكرا|بكره|غدا|غداً|بعد\s+بكرا|بعد\s+غد|هلق|هلأ)/iu.test(text);
}

export function isLocallyConfidentCapture(text: string, draft: SmartCaptureDraft | null): boolean {
  if (!draft || !draft.title.trim()) return false;
  if (draft.kind !== 'task') return true;
  const value = text.toLocaleLowerCase();
  return /(\b(call|email|send|buy|pay|read|write|finish|meet|visit|submit|review|prepare|book|schedule|remind|do|check|update|fix|create|make|renew|cancel)\b|اتصل|احكي|كلم|ابعت|ارسل|اشتري|ادفع|ادفع|اقرا|اقرأ|اكتب|خلص|قابل|زور|راجع|جهز|احجز|ذكرني|ذكّرني|اعمل|سوي|صلح|حدث|جدّد|الغ|تابع)/iu.test(value)
    || Boolean(draft.dueDate || draft.dueTime || /\b(task|remind|reminder)\b|مهمه|ذكرني|ذكّرني/iu.test(value));
}

export async function readLearnedCapture<TAction>(
  store: CaptureLearningStore,
  text: string,
  locale: SmartCaptureLocale
): Promise<TAction[] | null> {
  const key = normalizeCaptureKey(text, locale);
  if (!key) return null;
  try {
    const raw = await store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const records = JSON.parse(raw) as LearnedCaptureRecord<TAction>[];
    const match = records.find(record => record.version === 1 && record.key === key && record.locale === locale);
    return match?.actions?.length ? match.actions : null;
  } catch {
    return null;
  }
}

export async function rememberCapture<TAction>(
  store: CaptureLearningStore,
  text: string,
  locale: SmartCaptureLocale,
  actions: readonly TAction[],
  needsClarification = false
): Promise<void> {
  if (!canLearnCapture(text, needsClarification, actions.length)) return;
  const key = normalizeCaptureKey(text, locale);
  if (!key) return;
  try {
    const raw = await store.getItem(STORAGE_KEY);
    const records = raw ? JSON.parse(raw) as LearnedCaptureRecord<TAction>[] : [];
    const next: LearnedCaptureRecord<TAction>[] = [
      { version: 1, key, locale, actions: actions.map(action => ({ ...action })), savedAt: new Date().toISOString() },
      ...records.filter(record => record.key !== key || record.locale !== locale),
    ].slice(0, MAX_RECORDS);
    await store.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Learning is an optimization; storage failure must never block capture.
  }
}
