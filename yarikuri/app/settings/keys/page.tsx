import { ActionForm } from "@/components/ActionForm";
import { createClient } from "@/lib/supabase/server";
import { issueKey, revokeKey } from "./actions";

const KEYS = [
  { kind: "widget", title: "ウィジェット用", desc: "貯金の目標と予算の数字を見ることだけができます。" },
  { kind: "shortcut", title: "ショートカット用", desc: "支出の追加だけができます。過去の記録は見られません。" },
];

export default async function KeysPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("access_tokens").select("kind, created_at");
  if (error) throw error;
  return (
    <main>
      <h1 className="page-title">ウィジェットとショートカットの鍵</h1>
      {KEYS.map((k) => {
        const issued = data.find((d) => d.kind === k.kind);
        const date = issued && new Date(issued.created_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" });
        return (
          <section key={k.kind} className="section">
            <h2>{k.title}</h2>
            <p>{k.desc}</p>
            <p className="hint">{date ? `${date}に発行した鍵が有効です。` : "まだ発行していません。"}</p>
            <div className="form" style={{ marginTop: ".75rem" }}>
              <ActionForm
                action={issueKey}
                submit={issued ? "鍵を作り直す" : "鍵を発行"}
                confirmText={issued ? "鍵を作り直しますか?今の鍵は使えなくなります。" : undefined}
              >
                <input type="hidden" name="kind" value={k.kind} />
              </ActionForm>
              {issued && (
                <ActionForm action={revokeKey} submit="鍵を無効にする" danger confirmText="鍵を無効にしますか?設定済みのiPhoneからは使えなくなります。">
                  <input type="hidden" name="kind" value={k.kind} />
                </ActionForm>
              )}
            </div>
          </section>
        );
      })}
    </main>
  );
}
