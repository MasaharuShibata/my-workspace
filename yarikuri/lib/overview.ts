import { calcBudget, type Budget, type Dated } from "./budget";
import { monthStart } from "./date";
import { calcMonthlySaving, calcPace, daysLeftLabel, type Goal, type Pace } from "./goal";

/** DBの集計関数(build_inputs)が返す値 */
export type OverviewInputs = {
  today: string;
  income: number;
  extraIncome: number;
  fixed: number;
  expenses: Dated[];
  goal: Goal | null;
  deposits: Dated[];
};

export type Overview = {
  goal: null | { title: string; daysLabel: string; target: number; saved: number; percent: number; pace: Pace };
  budget: Budget;
};

/** ホーム画面とウィジェットに共通の表示内容を作る */
export function buildOverview(i: OverviewInputs): Overview {
  const { goal, today } = i;
  const savedBefore = (end: string | null) =>
    i.deposits.reduce(
      (sum, d) => (goal && d.date >= goal.startDate && (!end || d.date < end) ? sum + d.amount : sum),
      goal?.startAmount ?? 0,
    );
  const saved = savedBefore(null);

  return {
    goal: goal && {
      title: goal.title,
      daysLabel: daysLeftLabel(goal, saved, today),
      target: goal.target,
      saved,
      percent: Math.min(100, Math.max(0, Math.floor((saved / goal.target) * 100))),
      pace: calcPace(goal, saved, today),
    },
    budget: calcBudget({
      today,
      income: i.income + i.extraIncome,
      fixed: i.fixed,
      saving: calcMonthlySaving(goal, savedBefore(monthStart(today)), today),
      expenses: i.expenses,
    }),
  };
}
