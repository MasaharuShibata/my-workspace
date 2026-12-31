import Link from "next/link";
import { yen } from "@/lib/form";

export type EntryRow = { id: string; type: string; amount: number; name: string | null; occurred_on: string; category: string };

const dayLabel = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("ja-JP", { month: "long", day: "numeric", weekday: "short", timeZone: "UTC" });

/** 新しい順に並んだ記録を、日付ごとに区切って表示する */
export function EntryList({ entries }: { entries: EntryRow[] }) {
  const days = [...new Set(entries.map((e) => e.occurred_on))];
  return days.map((day) => (
    <section key={day}>
      <h3 className="day-label">{dayLabel(day)}</h3>
      <ul className="list">
        {entries.filter((e) => e.occurred_on === day).map((e) => (
          <li key={e.id}>
            <Link href={`/entries/${e.id}`} className="row">
              <span className="row-main">
                {e.name ?? e.category}
                {e.name && <small>{e.category}</small>}
              </span>
              <span className="row-amount">{e.type === "income" ? "+" : ""}{yen(e.amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ));
}
