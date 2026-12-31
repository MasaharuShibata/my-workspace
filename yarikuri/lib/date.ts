// 日付はすべて "YYYY-MM-DD" の文字列で扱う。計算はUTCで行い、実行環境の時差に依存させない。
const DAY = 86_400_000;

const toTime = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day);
};
const toDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/** 日本時間の今日 */
export function todayJst(now: Date = new Date()): string {
  return toDate(now.getTime() + 9 * 3_600_000);
}

export function addDays(d: string, n: number): string {
  return toDate(toTime(d) + n * DAY);
}

export function diffDays(from: string, to: string): number {
  return (toTime(to) - toTime(from)) / DAY;
}

export function monthStart(d: string): string {
  return `${d.slice(0, 7)}-01`;
}

export function addMonths(d: string, n: number): string {
  const [y, m] = d.split("-").map(Number);
  return toDate(Date.UTC(y, m - 1 + n, 1));
}

export function monthEnd(d: string): string {
  return addDays(addMonths(d, 1), -1);
}

/** その週の月曜日 */
export function weekStart(d: string): string {
  return addDays(d, -((new Date(toTime(d)).getUTCDay() + 6) % 7));
}

export function isValidDate(d: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(toTime(d)) && toDate(toTime(d)) === d;
}
