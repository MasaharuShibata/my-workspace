import Link from "next/link";
import { BudgetTable } from "@/components/BudgetTable";
import { EntryList } from "@/components/EntryList";
import { GoalHeader } from "@/components/GoalHeader";
import { loadCategories } from "@/lib/categories";
import { loadEntries } from "@/lib/entries";
import { buildOverview, type OverviewInputs } from "@/lib/overview";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const [{ data, error }, categories] = await Promise.all([supabase.rpc("overview_inputs"), loadCategories(supabase)]);
  if (error) throw error;
  const inputs = data as OverviewInputs;
  const { goal, budget } = buildOverview(inputs);
  const recent = await loadEntries(supabase, categories, { from: "2000-01-01", to: "2999-12-31", limit: 5 });

  return (
    <main>
      <GoalHeader goal={goal} />
      <BudgetTable budget={budget} />
      {inputs.income + inputs.extraIncome === 0 ? (
        <p className="section">毎月の収入を登録すると、使える額を計算します。<Link href="/settings">収入と固定費を登録する</Link></p>
      ) : (
        budget.month.budget < 0 && (
          <p className="section over">固定費と貯金の合計が収入を超えています。<Link href="/settings">収入と固定費</Link>か<Link href="/savings">貯金の目標</Link>を見直してください。</p>
        )
      )}
      <section className="section">
        <h2>最近の記録</h2>
        {recent.length ? <EntryList entries={recent} /> : <p>まだ記録がありません。<Link href="/add">最初の記録を追加する</Link></p>}
      </section>
    </main>
  );
}
