import { addDays, diffDays, monthStart } from "./date";

export type Goal = {
  title: string;
  target: number;
  deadline: string;
  startDate: string;
  startAmount: number;
};
export type Pace = "sunny" | "cloudy" | "rainy";

const monthIndex = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));

/** 期限までに目標へ届くために、今月取り分ける額。期限の月は、期限を過ぎても月末まで取り分けたままにする。 */
export function calcMonthlySaving(g: Goal | null, savedAtMonthStart: number, today: string): number {
  if (!g || monthIndex(today) > monthIndex(g.deadline)) return 0;
  const rest = g.target - savedAtMonthStart;
  if (rest <= 0) return 0;
  return Math.ceil(rest / (monthIndex(g.deadline) - monthIndex(today) + 1));
}

/** 均等に貯めた場合に先月末までに貯まっているはずの額と比べる */
export function calcPace(g: Goal, saved: number, today: string): Pace {
  if (saved >= g.target) return "sunny";
  if (today > g.deadline) return "rainy";
  const elapsed = diffDays(g.startDate, addDays(monthStart(today), -1));
  if (elapsed <= 0) return "sunny";
  // 割り算の誤差を避けるため、両辺に総日数を掛けて比べる
  const actual = (saved - g.startAmount) * diffDays(g.startDate, g.deadline);
  const expected = (g.target - g.startAmount) * elapsed;
  if (actual >= expected) return "sunny";
  return actual * 10 >= expected * 8 ? "cloudy" : "rainy";
}

export function daysLeftLabel(g: Goal, saved: number, today: string): string {
  if (saved >= g.target) return "達成!";
  const days = diffDays(today, g.deadline);
  if (days < 0) return "期限を過ぎました";
  return days === 0 ? "今日まで" : `後 ${days}日`;
}
