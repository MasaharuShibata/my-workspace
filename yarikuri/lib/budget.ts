import { addDays, diffDays, monthEnd, monthStart, weekStart } from "./date";

export type Line = { budget: number; spent: number; remaining: number };
export type Budget = { month: Line; week: Line; day: Line };
export type Dated = { date: string; amount: number };

const line = (budget: number, spent: number): Line => ({ budget, spent, remaining: budget - spent });

/** 月の予算から、残り日数に応じて週と1日の予算を割り出す。incomeは臨時収入込み。 */
export function calcBudget(i: {
  today: string;
  income: number;
  fixed: number;
  saving: number;
  expenses: Dated[];
}): Budget {
  const first = monthStart(i.today);
  const last = monthEnd(i.today);
  const spentBetween = (from: string, to: string) =>
    i.expenses.reduce((sum, e) => (e.date >= from && e.date <= to ? sum + e.amount : sum), 0);

  const monthBudget = i.income - i.fixed - i.saving;

  // fromからtoまでの予算 = from時点の残額を、月末までの日数で均等に割ったもの
  const share = (from: string, to: string) => {
    const left = monthBudget - spentBetween(first, addDays(from, -1));
    const daysLeft = diffDays(from, last) + 1;
    return Math.max(0, Math.floor((left * (diffDays(from, to) + 1)) / daysLeft));
  };

  const monday = weekStart(i.today);
  const weekFrom = monday < first ? first : monday;
  const sunday = addDays(monday, 6);
  const weekTo = sunday > last ? last : sunday;

  return {
    month: line(monthBudget, spentBetween(first, last)),
    week: line(share(weekFrom, weekTo), spentBetween(weekFrom, i.today)),
    day: line(share(i.today, i.today), spentBetween(i.today, i.today)),
  };
}
