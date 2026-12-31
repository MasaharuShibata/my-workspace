import { expect, test } from "vitest";
import { calcMonthlySaving, calcPace, daysLeftLabel, type Goal } from "@/lib/goal";

const g = (o: Partial<Goal> = {}): Goal => ({
  title: "旅行", target: 364000, startDate: "2027-01-01", deadline: "2027-12-31", startAmount: 0, ...o });

test("毎月の貯金額", () => {
  const goal = g({ target: 300000, deadline: "2028-02-29" });
  expect(calcMonthlySaving(goal, 180000, "2027-11-17")).toBe(30000);
  expect(calcMonthlySaving(goal, 179999, "2027-11-17")).toBe(30001);
  expect(calcMonthlySaving(null, 0, "2027-11-17")).toBe(0);
  expect(calcMonthlySaving(goal, 300000, "2027-11-17")).toBe(0);
  expect(calcMonthlySaving(goal, 0, "2028-03-01")).toBe(0);
  expect(calcMonthlySaving(goal, 0, "2028-02-29")).toBe(300000);
});
test("期限が月の途中でも、その月の終わりまで貯金分を取り分けておく", () => {
  const goal = g({ target: 300000, deadline: "2027-12-15" });
  expect(calcMonthlySaving(goal, 250000, "2027-12-15")).toBe(50000);
  expect(calcMonthlySaving(goal, 250000, "2027-12-16")).toBe(50000);
  expect(calcMonthlySaving(goal, 250000, "2028-01-01")).toBe(0);
});
test.each([
  [180000, "sunny"], [179999, "cloudy"], [144000, "cloudy"], [143999, "rainy"], [364000, "sunny"],
])("ペース: %d円は%s", (saved, pace) => {
  expect(calcPace(g(), saved, "2027-07-10")).toBe(pace);
});
test("始めた月は0円でも順調", () => {
  expect(calcPace(g(), 0, "2027-01-31")).toBe("sunny");
  expect(calcPace(g({ startDate: "2027-01-20" }), 0, "2027-01-31")).toBe("sunny");
});
test("期限当日・期限切れ・達成済み", () => {
  expect(calcPace(g(), 364000 * 334 / 364, "2027-12-31")).toBe("sunny");
  expect(calcPace(g(), 363999, "2028-01-01")).toBe("rainy");
  expect(calcPace(g(), 364000, "2028-01-01")).toBe("sunny");
});
test("開始時の貯金額を差し引いて判定する", () => {
  const goal = g({ target: 464000, startAmount: 100000 });
  expect(calcPace(goal, 280000, "2027-07-10")).toBe("sunny");
  expect(calcPace(goal, 180000, "2027-07-10")).toBe("rainy");
});
test("残り日数", () => {
  expect(daysLeftLabel(g(), 0, "2027-09-02")).toBe("後 120日");
  expect(daysLeftLabel(g(), 0, "2027-12-31")).toBe("今日まで");
  expect(daysLeftLabel(g(), 0, "2028-01-01")).toBe("期限を過ぎました");
  expect(daysLeftLabel(g(), 364000, "2028-01-01")).toBe("達成!");
});
