import 'server-only';

import { hashRateLimitKey } from '@/lib/auth/rate-limit';

/**
 * Build a reusable phrase shape without persisting the user's text.
 * Values such as amounts, dates, times and numeric identifiers become slots.
 * The resulting shape is HMACed before it reaches PostgreSQL.
 */
export function hashCapturePattern(text: string, locale: 'ar' | 'en'): string {
  let value = text.normalize('NFKC').toLocaleLowerCase(locale);
  value = value
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, ' date ')
    .replace(/\b\d{1,2}:\d{2}\b/g, ' time ')
    .replace(/\b\d+(?:[.,]\d{1,2})?\b/g, ' number ')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[\u200e\u200f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().replace(/\s+/g, ' ');
  if (!value) throw new Error('CAPTURE_LEARNING_EMPTY_PATTERN');
  return hashRateLimitKey('capture_learning_pattern_v1', locale + ':' + value);
}

type CaptureFeature = { intent: string; object: string; hasDate: boolean; hasTime: boolean; hasAmount: boolean };

/** Extract only allow-listed semantic classes; never retain free-form user text. */
export function deriveCaptureFeature(text: string, locale: 'ar' | 'en'): CaptureFeature | null {
  const value = text.normalize('NFKC').toLocaleLowerCase(locale).replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ًٌٍَُِّْـ]/g, '').replace(/\s+/g, ' ').trim();
  const intents: Array<[string, RegExp]> = locale === 'ar' ? [
    ['reminder', /(?:ذكرني|فكرني|لا تنسى|ما تنسى|تذكير)/u], ['expense', /(?:دفعت|صرف(?:ت)?|اشتريت|مصروف|كلفني)/u],
    ['income', /(?:قبضت|استلمت|وصلني|راتب|دخل)/u], ['habit', /(?:عادة|التزم|ابطل|اترك|خفف|اوقف)/u],
    ['goal', /(?:هدفي|هدف|اوصل|اجمع|اوفر)/u], ['project', /(?:مشروع|اطلق|ابدأ مشروع|بلش مشروع)/u],
    ['note', /(?:ملاحظه|سجل|دون|اكتب|لا تنسى)/u], ['task', /(?:لازم|بدي|محتاج|ضروري|اعمل|جهز|اتصل|كلم|ابعث|ارسل)/u],
  ] : [
    ['reminder', /\b(?:remind me|reminder|don't forget|do not forget|remember to)\b/i], ['expense', /\b(?:spent|paid|bought|expense|purchase|cost me)\b/i],
    ['income', /\b(?:earned|received|salary|income|got paid)\b/i], ['habit', /\b(?:habit|daily|every day|quit|stop doing|build a routine)\b/i],
    ['goal', /\b(?:my goal|goal is|aim to|save up|reach my target)\b/i], ['project', /\b(?:project|launch|start a project)\b/i],
    ['note', /\b(?:note|write down|save a note|remember that)\b/i], ['task', /\b(?:i need to|i have to|i must|todo|task|please|call|email|send|finish|prepare|review)\b/i],
  ];
  const intent = intents.find(([, rx]) => rx.test(value))?.[0];
  if (!intent) return null;
  const objects: Array<[string, RegExp]> = locale === 'ar' ? [
    ['call', /(?:اتصل|كلم|مكالمة|اتصال)/u], ['meeting', /(?:اجتماع|قابل|موعد|مقابله)/u], ['purchase', /(?:اشتري|شراء|اشتريت)/u],
    ['study', /(?:درس|ادرس|دراسه|امتحان)/u], ['work', /(?:شغل|عمل|دوام|وظيفه)/u], ['appointment', /(?:موعد|دكتور|طبيب|عياده)/u],
    ['bill', /(?:فاتوره|قسط|فواتير)/u], ['transport', /(?:مواصلات|تاكسي|بنزين|وقود)/u], ['meal', /(?:اكل|غدا|عشا|فطور|طعام)/u],
    ['document', /(?:ملف|مستند|اوراق|وثيقه)/u],
  ] : [
    ['call', /\b(?:call|phone|ring)\b/i], ['meeting', /\b(?:meeting|meet|catch up)\b/i], ['purchase', /\b(?:buy|purchase|shopping|order)\b/i],
    ['study', /\b(?:study|learn|exam|course|lesson)\b/i], ['work', /\b(?:work|shift|job|office)\b/i], ['appointment', /\b(?:appointment|doctor|dentist|clinic)\b/i],
    ['bill', /\b(?:bill|invoice|installment)\b/i], ['transport', /\b(?:transport|taxi|fuel|gas)\b/i], ['meal', /\b(?:food|lunch|dinner|breakfast|meal)\b/i],
    ['document', /\b(?:document|file|paperwork|form)\b/i],
  ];
  const object = objects.find(([, rx]) => rx.test(value))?.[0];
  if (!object) return null;
  return {
    intent, object,
    hasDate: /(?:\b\d{4}-\d{1,2}-\d{1,2}\b|\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|اليوم|بكرا|غدا|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعة|السبت|الاحد)/iu.test(value),
    hasTime: /(?:\b\d{1,2}:\d{2}\b|\b(?:at|around)\s+\d{1,2}\b|الساعه|عالساعة|على الساعة)/iu.test(value),
    hasAmount: /(?:\b\d+(?:[.,]\d{1,2})?\s*(?:usd|egp|syp|جنيه|دولار|ليره)\b|[$])/iu.test(value),
  };
}
export function hashCaptureFeature(text: string, locale: 'ar' | 'en'): string | null {
  const feature = deriveCaptureFeature(text, locale);
  return feature ? hashRateLimitKey('capture_learning_feature_v1', locale + ':' + JSON.stringify(feature)) : null;
}

export function hashCaptureContributor(userId: string): string {
  return hashRateLimitKey('capture_learning_contributor_v1', userId);
}
