import type { Budget } from "@/lib/budget";
import { yen } from "@/lib/form";

const ROWS = [["month", "今月"], ["week", "今週"], ["day", "今日"]] as const;

export function BudgetTable({ budget }: { budget: Budget }) {
  return (
    <table className="budget">
      <thead>
        <tr><th scope="col"><span className="hint">予算</span></th><th scope="col">使った額 / 予算</th><th scope="col">残り</th></tr>
      </thead>
      <tbody>
        {ROWS.map(([key, label]) => {
          const l = budget[key];
          return (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td className="used"><span>{l.spent.toLocaleString("ja-JP")}</span> <span>/ {yen(l.budget)}</span></td>
              <td className={l.remaining < 0 ? "left over" : "left"}>{yen(l.remaining)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
