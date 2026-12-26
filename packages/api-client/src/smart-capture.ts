/**
 * Offline-first bilingual Smart Capture parser.
 *
 * This deterministic layer understands common Levantine/Syrian colloquialisms,
 * Modern Standard Arabic and English. It deliberately does not invent missing
 * financial details or claim confidence it cannot establish. A future hosted
 * semantic interpreter can enrich this contract without changing consumers.
 */
export type SmartCaptureLocale = 'en' | 'ar';
export type SmartCaptureKind = 'task' | 'expense' | 'income' | 'note' | 'habit' | 'goal' | 'project';
export interface SmartCaptureDraft {
  kind: SmartCaptureKind;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: 'P1_URGENT' | 'P2_HIGH' | 'P3_MEDIUM' | 'P4_LOW';
  amount: string | null;
  currency: 'USD' | 'EGP' | 'SYP' | null;
  habitType: 'POSITIVE' | 'UNWANTED' | null;
  description: string | null;
}
const WEEKDAYS: Record<string, number> = {
  sunday:0,sun:0,monday:1,mon:1,tuesday:2,tue:2,wednesday:3,wed:3,thursday:4,thu:4,friday:5,fri:5,saturday:6,sat:6,
  'الأحد':0,'الاحد':0,'الاثنين':1,'الإثنين':1,'الثلاثاء':2,'الأربعاء':3,'الاربعاء':3,'الخميس':4,'الجمعة':5,'السبت':6,
};
const normalizeDigits = (v:string) => v.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
const normalizeArabic = (v:string) => v.normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ًٌٍَُِّْـ]/g,'').replace(/[إٱ]/g,'ا');
const isoDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const clean=(v:string)=>v.replace(/\s+/g,' ').replace(/^[,،:؛\-–]+|[,،:؛\-–]+$/g,'').trim();
const strip=(value:string, patterns:RegExp[])=>patterns.reduce((s,p)=>s.replace(p,' '),value);

export function parseSmartCapture(input:string, locale:SmartCaptureLocale, now=new Date()):SmartCaptureDraft|null {
  let text=normalizeDigits(input).trim().replace(/\s+/g,' ');
  if(!text || text.length>240) return null;
  const ar=locale==='ar';
  const normalized=ar?normalizeArabic(text):text.toLowerCase();
  let kind:SmartCaptureKind='task';
  const rules:Array<[SmartCaptureKind,RegExp]> = ar ? [
    ['expense',/(?:دفعت|دفعنا|اشتريت|شريت|اخدت|اخذت|صرف(?:ت)?|صرفنا|كلفني|كلفتني|مصروف|دفعة|حاسب(?:ت)?|حولت.*(?:ليرة|جنيه|دولار))/u],
    ['income',/(?:قبضت|استلمت|وصلني|اجاني|اجاني|دخل(?:ي)?|راتب|ربح|بعت.*(?:ليرة|جنيه|دولار)|استلمنا)/u],
    ['habit',/(?:عادة|التزم|بدي\s+(?:اتعلم|تعلم|صير|بلش)|نفسي\s+(?:اتعلم|تعلم|بلش)|حابب\s+(?:اتعلم|تعلم|بلش)|كل\s+يوم|يوميا|أوقف|ابطل|اترك|خفف)/u],
    ['goal',/(?:هدفي|هدف(?:ي)?|بدي\s+(?:اوصل|حقق|اجمع|اوفر|وفر|خسر|زيد)|نفسي\s+(?:اوصل|حقق)|حابب\s+(?:اوصل|حقق)|خلال\s+(?:السنه|الشهر|سنه))/u],
    ['project',/(?:مشروع|ابدأ\s+مشروع|بلش\s+مشروع|اطلق|إطلاق|اشتغل\s+على\s+موقع|اعمل\s+تطبيق)/u],
    ['note',/(?:ملاحظه|سجل\s+ملاحظه|دون|تذكر\s+ان|لا\s+تنسى|خلي\s+ببالي|اكتب\s+ملاحظه|سجل\s+عندي)/u],
  ] : [
    ['expense',/\b(?:spent|paid|bought|expense|purchase|cost me|charged)\b/i],
    ['income',/\b(?:earned|received|income|salary|got paid|was paid|sold)\b/i],
    ['habit',/\b(?:habit|start practicing|want to learn|would like to learn|build a routine|every day|daily|quit|stop)\b/i],
    ['goal',/\b(?:my goal|goal is|want to achieve|aim to|save up|reach my target)\b/i],
    ['project',/\b(?:project|launch|start a project|build an app|build a website)\b/i],
    ['note',/\b(?:note|remember that|write down|save a note|don't forget)\b/i],
  ];
  for(const [candidate,pattern] of rules){if(pattern.test(normalized)){kind=candidate;break;}}
  const habitType:SmartCaptureDraft['habitType']=kind==='habit' ? (/(?:أوقف|ابطل|اترك|خفف|quit|stop)/iu.test(text)?'UNWANTED':'POSITIVE') : null;

  let dueDate:string|null=null, dueTime:string|null=null, amount:string|null=null;
  let currency:SmartCaptureDraft['currency']=null;
  const date=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const relative=ar?/(بعد\s+بكرا|بعد\s+غد|اليوم|هلق|هلأ|بكرا|بكره|غدا|غداً)/u:/\b(day after tomorrow|tomorrow|today)\b/i;
  const rm=text.match(relative);
  if(rm){const token=ar?normalizeArabic(rm[0]):rm[0].toLowerCase();const offset=ar?(token==='اليوم'||token==='هلق'||token==='هلأ'?0:token.includes('بعد')?2:1):(token==='today'?0:token==='day after tomorrow'?2:1);date.setDate(date.getDate()+offset);dueDate=isoDate(date);text=text.replace(rm[0],' ');}
  else {
    const wp=ar?/(الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)/u:/\b(sunday|sun|monday|mon|tuesday|tue|wednesday|wed|thursday|thu|friday|fri|saturday|sat)\b/i;
    const wm=text.match(wp);if(wm){const target=WEEKDAYS[wm[0].toLowerCase()]??WEEKDAYS[wm[0]];let offset=(target-date.getDay()+7)%7;if(!offset)offset=7;date.setDate(date.getDate()+offset);dueDate=isoDate(date);text=text.replace(wm[0],' ');}
  }
  const time=text.match(/(?:الساعة\s*|عالساعة\s*|على\s+الساعة\s*|at\s*)(\d{1,2})(?::(\d{2}))?\s*(صباحاً|صباحا|الصبح|مساءً|مساء|بالليل|am|pm)?/iu);
  if(time){let h=Number(time[1]);const m=Number(time[2]??0),suffix=(time[3]??'').toLowerCase();if(h<=23&&m<=59){if(['pm','مساء','مساءً','بالليل'].includes(suffix)&&h<12)h+=12;if(['am','صباحا','صباحاً','الصبح'].includes(suffix)&&h===12)h=0;dueTime=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;text=text.replace(time[0],' ');}}
  if(kind==='expense'||kind==='income'){
    const money=text.match(/(?:\$\s*|(?:USD|EGP|SYP)\s*)(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*(?:USD|EGP|SYP|جنيه(?:ات)?|دولار(?:ات)?|ليرة\s+سورية|ليرة)/i)
      ?? text.match(/(?:جنيه(?:ات)?|دولار(?:ات)?|ليرة\s+سورية|ليرة)\s*(\d+(?:\.\d{1,2})?)/i);
    if(money){amount=money[1]??money[2];const token=money[0].toUpperCase();currency=token.includes('USD')||token.includes('$')||token.includes('دولار')?'USD':token.includes('SYP')||token.includes('ليرة')?'SYP':token.includes('EGP')||token.includes('جنيه')?'EGP':null;text=text.replace(money[0],' ');}
  }
  const urgent=ar?/(عاجل|ضروري جدا|مستعجل|باسرع وقت)/u:/\b(urgent|asap|critical|as soon as possible)\b/i;
  const high=ar?/(مهم جدا|اولوية عالية)/u:/\b(high priority|important)\b/i;
  const low=ar?/(منخفض الاولوية|غير مستعجل|مو مستعجل)/u:/\b(low priority|not urgent)\b/i;
  let priority:SmartCaptureDraft['priority']='P3_MEDIUM';
  const pm=text.match(urgent)??text.match(high)??text.match(low);
  if(pm){priority=urgent.test(pm[0])?'P1_URGENT':high.test(pm[0])?'P2_HIGH':'P4_LOW';text=text.replace(pm[0],' ');}
  const leading=ar?[
    /^(?:بدي|نفسي|حابب|حابة|محتاج|لازم|ضروري)\s+/u,
    /^(?:ادفع|اشتري|اصرف|قبضت|استلمت|وصلني|اجاني|راتب|دخل|مصروف|ملاحظه|سجل|دون|تذكر|لا تنسى|هدفي|هدف|مشروع|عادة|التزم|ابدا|بلش)\s*/u,
  ]:[
    /^(?:please|i need to|i want to|i'd like to|remind me to|remember to|i should|spent|paid|bought|earned|received)\s+/i,
  ];
  text=strip(text,leading);
  // Financial titles describe the purchased/earned item, not the act of spending.
  // Keep the amount and currency in their dedicated fields; remove colloquial
  // action wrappers such as "صرف حق" so "صرف قهوة" becomes simply "قهوة".
  if(kind==='expense'){
    // Colloquial contraction: على + ال… is written عال… (عالمشاوير = على المشاوير),
    // so restore the article instead of stripping عال and losing it.
    if(ar) text=text.replace(/(^|\s)عال(?=[\u0600-\u06FF]{2,})/gu,'$1ال');
    text=strip(text, ar
      ? [/^\s*(?:اليوم|مبارح|امبارح|امس|النهارده|النهاردة)\s*/u, /^\s*(?:انا|أنا)\s*/u, /^\s*(?:صرف(?:ت|نا)?|دفعت|دفعنا|اشتريت|شريت|اخدت|اخذت|حاسبت|كلفني|كلفتني)\s*/u, /^\s*(?:حق|ثمن|سعر|مقابل|على|عال|علي)\s*/u]
      : [/^\s*(?:today|yesterday)\s+/i, /^\s*(?:i\s+)?(?:spent|paid|bought|purchased|got charged)\s+/i, /^\s*(?:for|on|the cost of)\s+/i]);
    text=text.replace(/^\s*(?:حق|ثمن|سعر|مقابل|على|عال|علي|لـ|ل)\s*/u,' ');
    text=text.replace(/^\s*(?:for|on)\s+/i,' ').replace(/\s+(?:بـ|ب)\s*$/u,'');
  } else if(kind==='income'){
    text=strip(text, ar
      ? [/^\s*(?:اليوم|مبارح|امبارح|امس|النهارده|النهاردة)\s*/u, /^\s*(?:قبضت|استلمت|وصلني|اجاني|جاني|ربحت|بعت|دخللي|دخل)\s*/u, /^\s*(?:من|مقابل|ثمن)\s*/u]
      : [/^\s*(?:today|yesterday)\s+/i, /^\s*(?:earned|received|got paid|sold|made)\s+/i, /^\s*(?:from|for)\s+/i]);
  }
  const title=clean(text) || (kind==='income' ? (ar?'دخل':'Income') : kind==='expense' ? (ar?'مصروف':'Expense') : '');
  if(!title) return null;
  return {kind,title,dueDate,dueTime,priority,amount,currency,habitType,description:kind==='note'?title:null};
}

/**
 * Return true only when the deterministic parser found a recognizable intent.
 * The parser's default "task" fallback is intentionally not treated as confidence.
 */
export function isLocallyConfidentCapture(input: string, draft: SmartCaptureDraft | null): draft is SmartCaptureDraft {
  if (!draft || !input.trim()) return false;
  if (draft.kind !== 'task' || draft.dueDate !== null || draft.dueTime !== null) return true;

  const text = normalizeArabic(normalizeDigits(input)).toLocaleLowerCase();
  const explicitTask = /(?:^|\s)(?:لازم|بدي|ضروري|محتاج|ذكّرني|ذكرني|فكرني|اتصل|كلم|ابعث|ارسل|خلص|جهز|راجع|اشتري|اعمل|حضر)(?:\s|$)/u.test(text)
    || /\\b(?:remind me|remember to|i need to|i have to|i must|todo|task|call|email|send|finish|prepare|review|buy|schedule)\\b/i.test(input);
  return explicitTask && draft.title.trim().length > 1;
}
