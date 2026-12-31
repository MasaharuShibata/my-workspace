import { ActionForm } from "@/components/ActionForm";
import { loadCategories } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import { addCategory, archiveCategory } from "./actions";

export default async function CategoriesPage() {
  const categories = (await loadCategories(await createClient())).filter((c) => !c.archived);
  return (
    <main>
      <h1 className="page-title">カテゴリ</h1>
      {(["expense", "income"] as const).map((type) => (
        <section key={type} className="section">
          <h2>{type === "expense" ? "支出" : "臨時収入"}</h2>
          <ul className="list">
            {categories.filter((c) => c.type === type).map((c) => (
              <li key={c.id}>
                <details className="row-edit">
                  <summary className="row"><span className="row-main">{c.name}</span><small className="hint">変更</small></summary>
                  <ActionForm action={archiveCategory} submit="削除" danger confirmText={`「${c.name}」を選択肢から消しますか?これまでの記録は残ります。`}>
                    <input type="hidden" name="id" value={c.id} />
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="section">
        <h2>カテゴリを追加</h2>
        <ActionForm action={addCategory} submit="カテゴリを追加" resetOnSuccess>
          <label className="field"><span>名前</span><input name="name" maxLength={30} required autoComplete="off" /></label>
          <fieldset>
            <legend>種別</legend>
            <div className="chips">
              <label><input type="radio" name="type" value="expense" defaultChecked /><span>支出</span></label>
              <label><input type="radio" name="type" value="income" /><span>臨時収入</span></label>
            </div>
          </fieldset>
        </ActionForm>
      </section>
    </main>
  );
}
