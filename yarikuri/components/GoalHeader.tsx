import Link from "next/link";
import { yen } from "@/lib/form";
import type { Pace } from "@/lib/goal";
import type { Overview } from "@/lib/overview";

const PACE: Record<Pace, { icon: string; label: string }> = {
  sunny: { icon: "☀️", label: "順調" },
  cloudy: { icon: "☁️", label: "少し遅れ" },
  rainy: { icon: "☔️", label: "遅れ" },
};

export function GoalHeader({ goal }: { goal: Overview["goal"] }) {
  if (!goal) {
    return (
      <header className="sky sky-sunny">
        <h1 className="sky-title">貯金の目標を決めましょう</h1>
        <p>目標額と期限から、毎月の貯金額を計算します。</p>
        <p><Link href="/savings">目標を登録する</Link></p>
      </header>
    );
  }
  const pace = PACE[goal.pace];
  const counting = goal.daysLabel.startsWith("後");
  return (
    <header className={`sky sky-${goal.pace}`}>
      <div className="sky-head">
        <h1>
          <span className="sky-title">{goal.title}{counting && "まで"}</span>
          <br />
          <span className="sky-days">{goal.daysLabel}</span>
        </h1>
        <p className="sky-pace"><span aria-hidden="true">{pace.icon}</span>{pace.label}</p>
      </div>
      <dl className="sky-money">
        <div><dt>目標</dt><dd>{yen(goal.target)}</dd></div>
        <div><dt>貯金</dt><dd>{yen(goal.saved)}</dd></div>
      </dl>
      <div className="progress" aria-hidden="true"><span style={{ width: `${goal.percent}%` }} /></div>
      <p className="progress-label">達成度 {goal.percent}%</p>
    </header>
  );
}
