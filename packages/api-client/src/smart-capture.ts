/**
 * Offline-first bilingual Smart Capture intent parser.
 * It classifies only clear intents and keeps uncertain details in the title.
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
const isoDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const clean=(v:string)=>v.replace(/\s+/g,' ').replace(/^[,،:؛\-–]+|[,،:؛\-–]+$/g,'').trim();

export function parseSmartCapture(input:string, locale:SmartCaptureLocale, now=new Date()):SmartCaptureDraft|null {
  let text=normalizeDigits(input).trim().replace(/\s+/g,' ');
  if(!text || text.length>240) return null;
  const ar=locale==='ar';
  let kind:SmartCaptureKind='task';
  let habitType:SmartCaptureDraft['habitType']=null;
  const rules:Array<[SmartCaptureKind,RegExp]> = ar ? [
    ['expense',/(?:دفعت|اشتريت|صرف(?:ت)?|مصروف|دفعة)/iu],
    ['income',/(?:قبضت|استلمت|دخل|راتب|ربح)/iu],
    ['habit',/(?:عادة|التزم|أريد أتعلم|بدي اتعلم|أوقف|أبطل|اترك)/iu],
    ['goal',/(?:هدفي|هدف(?:ي)?|أريد أن أصل|بدي أوصل|خلال السنة)/iu],
    ['project',/(?:مشروع|ابدأ مشروع|إطلاق)/iu],
    ['note',/(?:ملاحظة|سجل ملاحظة|دوّن|تذكر أن|لا تنسى أن)/iu],
  ] : [
    ['expense',/\b(?:spent|paid|bought|expense|purchase)\b/i],
    ['income',/\b(?:earned|received|income|salary|got paid)\b/i],
    ['habit',/\b(?:habit|start practicing|stop smoking|quit|build a routine)\b/i],
    ['goal',/\b(?:my goal|goal is|want to achieve|aim to)\b/i],
    ['project',/\b(?:project|launch|start a project)\b/i],
    ['note',/\b(?:note|remember that|write down|save a note)\b/i],
  ];
  for(const [candidate,pattern] of rules){if(pattern.test(text)){kind=candidate;break;}}
  if(kind==='habit') habitType=ar ? (/(?:أوقف|أبطل|اترك)/u.test(text)?'UNWANTED':'POSITIVE') : (/(?:stop smoking|quit)/i.test(text)?'UNWANTED':'POSITIVE');

  let dueDate:string|null=null, dueTime:string|null=null, amount:string|null=null;
  let currency:SmartCaptureDraft['currency']=null;
  const date=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const relative=ar?/(بعد بكرا|اليوم|بكرا|غداً|غدا)/u:/\b(day after tomorrow|today|tomorrow)\b/i;
  const rm=text.match(relative);
  if(rm){const token=rm[0].toLowerCase();const offset=ar?(token==='اليوم'?0:token==='بعد بكرا'?2:1):(token==='today'?0:token==='day after tomorrow'?2:1);date.setDate(date.getDate()+offset);dueDate=isoDate(date);text=text.replace(rm[0],' ');}
  else {
    const wp=ar?/(الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)/u:/\b(sunday|sun|monday|mon|tuesday|tue|wednesday|wed|thursday|thu|friday|fri|saturday|sat)\b/i;
    const wm=text.match(wp);if(wm){const target=WEEKDAYS[wm[0].toLowerCase()]??WEEKDAYS[wm[0]];let offset=(target-date.getDay()+7)%7;if(!offset)offset=7;date.setDate(date.getDate()+offset);dueDate=isoDate(date);text=text.replace(wm[0],' ');}
  }
  const time=text.match(/(?:الساعة\s*|at\s*)(\d{1,2})(?::(\d{2}))?\s*(صباحاً|صباحا|مساءً|مساء|am|pm)?/iu);
  if(time){let h=Number(time[1]);const m=Number(time[2]??0),suffix=(time[3]??'').toLowerCase();if(h<=23&&m<=59){if(['pm','مساء','مساءً'].includes(suffix)&&h<12)h+=12;if(['am','صباحا','صباحاً'].includes(suffix)&&h===12)h=0;dueTime=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;text=text.replace(time[0],' ');}}
  if(kind==='expense'||kind==='income'){
    const money=text.match(/(?:\$\s*|\b(USD|EGP|SYP)\s*|(?:جنيه|جنيهات|دولار|ليرة سورية|ليرة)\s*)(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s*(USD|EGP|SYP|جنيه|جنيهات|دولار|ليرة سورية|ليرة)\b/i);
    if(money){const raw=money[2]??money[3];amount=raw;const cur=(money[1]??money[4]??'').toUpperCase();currency=cur==='USD'||cur==='دولار'?'USD':cur==='SYP'||cur.includes('ليرة')?'SYP':cur==='EGP'||cur.includes('جنيه')?'EGP':null;text=text.replace(money[0],' ');}
  }
  const urgent=ar?/(عاجل|ضروري جداً|مستعجل)/u:/\b(urgent|asap|critical)\b/i;
  const high=ar?/(مهم جداً|أولوية عالية)/u:/\b(high priority|important)\b/i;
  const low=ar?/(منخفض الأولوية|غير مستعجل)/u:/\b(low priority|not urgent)\b/i;
  let priority:SmartCaptureDraft['priority']='P3_MEDIUM';
  const pm=text.match(urgent)??text.match(high)??text.match(low);
  if(pm){priority=urgent.test(pm[0])?'P1_URGENT':high.test(pm[0])?'P2_HIGH':'P4_LOW';text=text.replace(pm[0],' ');}
  text=text.replace(ar?/(?:دفعت|اشتريت|صرف(?:ت)?|مصروف|دفعة|قبضت|استلمت|دخل|راتب|ربح|عادة|هدفي|هدفي هو|ملاحظة|سجل ملاحظة|دوّن|تذكر أن)/giu:/\b(?:spent|paid|bought|expense|purchase|earned|received|income|salary|got paid|my goal|goal is|want to achieve|aim to|habit|note|remember that|write down|save a note)\b/giu,' ');
  const title=clean(text) || (kind==='income' ? (ar?'دخل':'Income') : kind==='expense' ? (ar?'مصروف':'Expense') : '');
  if(!title) return null;
  return {kind,title,dueDate,dueTime,priority,amount,currency,habitType,description:kind==='note'?title:null};
}
