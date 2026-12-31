import { expect, test } from "vitest";
import { buildOverview, type OverviewInputs } from "@/lib/overview";

const inputs = (o: Partial<OverviewInputs> = {}): OverviewInputs => ({
  today: "2027-11-17", income: 0, extraIncome: 0, fixed: 0, expenses: [], goal: null, deposits: [], ...o });
const goal = { title: "沖縄旅行", target: 300000, deadline: "2028-02-29", startDate: "2027-09-01", startAmount: 100000 };

test("何も登録していなければすべて0", () => {
  const zero = { budget: 0, spent: 0, remaining: 0 };
  expect(buildOverview(inputs())).toEqual({ goal: null, budget: { month: zero, week: zero, day: zero } });
});
test("目標の表示と、貯金分を引いた月の予算", () => {
  const o = buildOverview(inputs({ income: 300000, extraIncome: 10000, fixed: 150000, goal, deposits: [{ date: "2027-10-05", amount: 80000 }] }));
  expect(o.budget.month.budget).toBe(130000); // 310000 - 150000 - (300000-180000)/4
  expect(o.goal).toEqual({ title: "沖縄旅行", daysLabel: "後 104日", target: 300000, saved: 180000, percent: 60, pace: "sunny" });
});
test("今月入金しても月の予算は変わらない", () => {
  const before = buildOverview(inputs({ income: 300000, goal }));
  const after = buildOverview(inputs({ income: 300000, goal, deposits: [{ date: "2027-11-10", amount: 50000 }] }));
  expect(after.goal!.saved).toBe(150000);
  expect(after.budget).toEqual(before.budget);
});
test("開始日より前の入金は、前の目標のものなので数えない", () => {
  expect(buildOverview(inputs({ goal, deposits: [{ date: "2027-08-31", amount: 999 }] })).goal!.saved).toBe(100000);
});
test("達成度は0から100の整数", () => {
  const pct = (amount: number) => buildOverview(inputs({ goal, deposits: [{ date: "2027-10-01", amount }] })).goal!.percent;
  expect(pct(199999)).toBe(99);
  expect(buildOverview(inputs({ goal: { ...goal, startAmount: 87000 } })).goal!.percent).toBe(29);
  expect(pct(900000)).toBe(100);
  expect(pct(-200000)).toBe(0);
});
