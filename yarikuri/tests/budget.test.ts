import { expect, test } from "vitest";
import { calcBudget } from "@/lib/budget";

const base = { income: 300000, fixed: 150000, saving: 50000 };

test("設計書の計算例", () => {
  expect(calcBudget({ ...base, today: "2027-11-17", expenses: [
    { date: "2027-11-01", amount: 44000 }, { date: "2027-11-15", amount: 7000 }, { date: "2027-11-17", amount: 1200 },
  ] })).toEqual({
    month: { budget: 100000, spent: 52200, remaining: 47800 },
    week: { budget: 24500, spent: 8200, remaining: 16300 },
    day: { budget: 3500, spent: 1200, remaining: 2300 },
  });
});
test("月をまたぐ週は今月の日だけで計算する", () => {
  const b = calcBudget({ income: 31000, fixed: 0, saving: 0, today: "2027-12-01", expenses: [{ date: "2027-11-30", amount: 9999 }] });
  expect(b.week).toEqual({ budget: 5000, spent: 0, remaining: 5000 });
  expect(b.month.spent).toBe(0);
});
test("使い切った後の日の予算は0で、残りはマイナスになる", () => {
  const b = calcBudget({ income: 1000, fixed: 0, saving: 0, today: "2027-11-17", expenses: [
    { date: "2027-11-01", amount: 5000 }, { date: "2027-11-17", amount: 1000 } ] });
  expect(b.day).toEqual({ budget: 0, spent: 1000, remaining: -1000 });
  expect(b.week.budget).toBe(0);
});
test("月の予算はマイナスでもそのまま返す", () => {
  expect(calcBudget({ income: 0, fixed: 1000, saving: 0, today: "2027-11-17", expenses: [] }).month.budget).toBe(-1000);
});
test("未来日の支出は月の使用額にだけ入る", () => {
  const b = calcBudget({ ...base, today: "2027-11-17", expenses: [{ date: "2027-11-19", amount: 500 }] });
  expect([b.month.spent, b.week.spent, b.day.spent]).toEqual([500, 0, 0]);
});
test("月末は残り全額がその日の予算になる", () => {
  expect(calcBudget({ income: 3000, fixed: 0, saving: 0, today: "2027-11-30", expenses: [] }).day.budget).toBe(3000);
});
