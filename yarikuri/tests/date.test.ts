import { expect, test } from "vitest";
import { addDays, diffDays, isValidDate, monthEnd, monthStart, todayJst, weekStart } from "@/lib/date";

test("日本時間の今日を返す(UTCでは前日の時間帯)", () => {
  expect(todayJst(new Date("2027-01-31T15:30:00Z"))).toBe("2027-02-01");
  expect(todayJst(new Date("2027-01-31T14:59:59Z"))).toBe("2027-01-31");
});
test("週は月曜始まり", () => {
  expect(weekStart("2027-02-07")).toBe("2027-02-01");
  expect(weekStart("2027-02-01")).toBe("2027-02-01");
});
test("月初と月末", () => {
  expect(monthStart("2027-02-10")).toBe("2027-02-01");
  expect(monthEnd("2028-02-10")).toBe("2028-02-29");
  expect(monthEnd("2027-12-10")).toBe("2027-12-31");
});
test("日数の計算", () => {
  expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
  expect(diffDays("2027-01-01", "2027-12-31")).toBe(364);
});
test("存在しない日付を見分ける", () => {
  expect(isValidDate("2028-02-29")).toBe(true);
  expect(isValidDate("2027-02-30")).toBe(false);
  expect(isValidDate("2027/02/03")).toBe(false);
});
