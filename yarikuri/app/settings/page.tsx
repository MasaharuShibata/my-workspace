import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { yen } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { signOut, signOutEverywhere } from "../login/actions";
import { addRecurring, changeRecurring, endRecurring } from "./actions";

const SECTIONS = [
  { type: "income", title: "毎月の収入", example: "例: 給与", add: "収入を登録" },
  { type: "fixed", title: "固定費", example: "例: 家賃", add: "固定費を登録" },
] as const;

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("recurring_items").select("id, type, name, amount").is("to_month", null).order("created_at");
  if (error) throw error;

  return (
    <main>
      <h1 className="page-title">設定</h1>
      {SECTIONS.map((s) => {
        const items = data.filter((i) => i.type === s.type);
        return (
          <section key={s.type} className="section">
            <h2>{s.title}</h2>
            {items.length > 0 && (
              <ul className="list">
                {items.map((i) => (
                  <li key={i.id}>
                    <details className="row-edit">
                      <summary className="row"><span className="row-main">{i.name}</span><span className="row-amount">{yen(i.amount)}</span></summary>
                      <ActionForm action={changeRecurring} submit="変更を保存">
                        <input type="hidden" name="id" value={i.id} />
                        <label className="field"><span>名称</span><input name="name" maxLength={50} required defaultValue={i.name} /></label>
                        <label className="field"><span>毎月の金額(円)</span><input name="amount" inputMode="numeric" required defaultValue={i.amount} /></label>
                      </ActionForm>
                      <ActionForm action={endRecurring} submit="今月から外す" danger confirmText={`「${i.name}」を今月から外しますか?`}>
                        <input type="hidden" name="id" value={i.id} />
                      </ActionForm>
                    </details>
                  </li>
                ))}
              </ul>
            )}
            <details className="row-edit" open={items.length === 0}>
              <summary className="row" style={{ paddingInline: 0 }}><span className="row-main" style={{ color: "var(--action)" }}>{s.title}を追加</span></summary>
              <ActionForm action={addRecurring} submit={s.add} resetOnSuccess>
                <input type="hidden" name="type" value={s.type} />
                <label className="field"><span>名称({s.example})</span><input name="name" maxLength={50} required autoComplete="off" /></label>
                <label className="field"><span>毎月の金額(円)</span><input name="amount" inputMode="numeric" required autoComplete="off" /></label>
              </ActionForm>
            </details>
          </section>
        );
      })}
      <section className="section">
        <h2>その他</h2>
        <ul className="list">
          <li><Link className="row" href="/settings/categories">カテゴリ</Link></li>
          <li><Link className="row" href="/settings/keys">ウィジェットとショートカットの鍵</Link></li>
        </ul>
      </section>
      <div className="page-body form">
        <form action={signOut} className="form"><button className="button button-danger">ログアウト</button></form>
        <ActionForm action={signOutEverywhere} submit="すべての端末からログアウト" danger confirmText="すべての端末からログアウトしますか?iPhoneをなくしたときなどに使います。" />
      </div>
    </main>
  );
}
