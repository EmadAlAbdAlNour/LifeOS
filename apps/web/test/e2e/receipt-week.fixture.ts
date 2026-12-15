// A week for the receipt fixtures: seven days from today forward, and two items
// finished in the week containing today. Dates are fixed so the cells do not
// drift with the clock; nothing asserts them outside receipt-review.spec.ts.
export const WEEK_FIXTURE = {
  weekStart: '2026-12-15',
  weekEnd: '2026-12-21',
  doneThisWeek: 2,
  days: [
    { date: '2026-12-15', dayOfWeek: 2, openCount: 2, isToday: true },
    { date: '2026-12-16', dayOfWeek: 3, openCount: 0, isToday: false },
    { date: '2026-12-17', dayOfWeek: 4, openCount: 1, isToday: false },
    { date: '2026-12-18', dayOfWeek: 5, openCount: 0, isToday: false },
    { date: '2026-12-19', dayOfWeek: 6, openCount: 3, isToday: false },
    { date: '2026-12-20', dayOfWeek: 0, openCount: 0, isToday: false },
    { date: '2026-12-21', dayOfWeek: 1, openCount: 0, isToday: false },
  ],
};
