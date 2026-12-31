import { ActionForm } from "@/components/ActionForm";
import { GoalHeader } from "@/components/GoalHeader";
import { monthStart, todayJst } from "@/lib/date";
import { yen } from "@/lib/form";
import { calcMonthlySaving, type Goal } from "@/lib/goal";
import { buildOverview, type OverviewInputs } from "@/lib/overview";
import { createClient } from "@/lib/supabase/server";
import { addDeposit, deleteDeposit, saveGoal } from "./actions";

function GoalForm({ goal, today }: { goal: Goal | null; today: string }) {
  return (
    <ActionForm action={saveGoal} submit="目標を保存">
      <label className="field"><span>タイトル(例: 沖縄旅行)</span><input name="title" maxLength={30} required autoComplete="off" defaultValue={goal?.title} /></label>
      <label className="field"><span>目標額(円)</span><input name="target" inputMode="numeric" required autoComplete="off" defaultValue={goal?.target} /></label>
      <label className="field"><span>期限</span><input name="deadline" type="date" required defaultValue={goal?.deadline} /></label>
      <label className="field"><span>貯金を始めた日</span><input name="start_date" type="date" required defaultValue={goal?.startDate ?? today} /></label>
      <label className="field"><span>始めた日にすでにあった貯金額(円)</span><input name="start_amount" inputMode="numeric" autoComplete="off" defaultValue={goal?.startAmount ?? 0} /></label>
      <p className="hint">始めた日より前の入金は、この目標の貯金額に数えません。</p>
    </ActionForm>
  );
}

export default async function SavingsPage() {
  const supabase = await createClient();
  const [overview, deposits] = await Promise.all([
    supabase.rpc("overview_inputs"),
    supabase.from("savings_deposits").select("id, amount, deposited_on").order("deposited_on", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  if (overview.error) throw overview.error;
  if (deposits.error) throw deposits.error;
  const inputs = overview.data as OverviewInputs;
  const goal = inputs.goal;
  const today = todayJst();

  if (!goal) {
    return (
      <main>
        <h1 className="page-title">貯金の目標</h1>
        <div className="page-body"><GoalForm goal={null} today={today} /></div>
      </main>
    );
  }

  const view = buildOverview(inputs).goal!;
  const savedAtMonthStart = inputs.deposits
    .filter((d) => d.date >= goal.startDate && d.date < monthStart(inputs.today))
    .reduce((s, d) => s + d.amount, goal.startAmount);
  const monthly = calcMonthlySaving(goal, savedAtMonthStart, inputs.today);

  return (
    <main>
      <GoalHeader goal={view} />
      <p className="section">
        {monthly > 0 && <>今月は<strong>{yen(monthly)}</strong>を貯金に回す計算です。</>}
        {view.daysLabel === "期限を過ぎました" && "期限を過ぎました。下の「目標を変更」で期限を見直してください。"}
      </p>
      <section className="section">
        <h2>貯金を記録</h2>
        <ActionForm action={addDeposit} submit="貯金を記録" resetOnSuccess>
          <input type="hidden" name="client_id" />
          <fieldset>
            <legend>種別</legend>
            <div className="chips">
              <label><input type="radio" name="direction" value="in" defaultChecked /><span>入金</span></label>
              <label><input type="radio" name="direction" value="out" /><span>取り崩し</span></label>
            </div>
          </fieldset>
          <label className="field field-amount"><span>金額(円)</span><input name="amount" inputMode="numeric" required autoComplete="off" /></label>
          <label className="field"><span>日付</span><input name="deposited_on" type="date" required max={today} defaultValue={today} /></label>
        </ActionForm>
      </section>
      {deposits.data.length > 0 && (
        <section className="section">
          <h2>これまでの貯金</h2>
          <ul className="list">
            {deposits.data.map((d) => (
              <li key={d.id}>
                <details className="row-edit">
                  <summary className="row">
                    <span className="row-main">{d.amount > 0 ? "入金" : "取り崩し"}<small>{d.deposited_on.replaceAll("-", "/")}</small></span>
                    <span className="row-amount">{yen(d.amount)}</span>
                  </summary>
                  <ActionForm action={deleteDeposit} submit="削除" danger confirmText="この貯金の記録を削除しますか?元には戻せません。">
                    <input type="hidden" name="id" value={d.id} />
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="section">
        <h2>目標を変更</h2>
        <GoalForm goal={goal} today={today} />
      </section>
    </main>
  );
}
