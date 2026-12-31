import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { EntryForm } from "@/components/EntryForm";
import { loadCategories } from "@/lib/categories";
import { todayJst } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { deleteEntry, updateEntry } from "../actions";

export default async function EditEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: entry, error }, categories] = await Promise.all([
    supabase.from("entries").select("id, type, category_id, amount, name, occurred_on").eq("id", id).maybeSingle(),
    loadCategories(supabase),
  ]);
  if (error && error.code !== "22P02") throw error; // 22P02: IDの形が正しくない
  if (!entry) notFound();
  return (
    <main>
      <h1 className="page-title">記録を編集</h1>
      <div className="page-body form">
        <EntryForm action={updateEntry} submit="変更を保存" categories={categories} today={todayJst()} entry={entry} />
        <ActionForm action={deleteEntry} submit="この記録を削除" danger confirmText="この記録を削除しますか?元には戻せません。">
          <input type="hidden" name="id" value={entry.id} />
          <input type="hidden" name="month" value={entry.occurred_on.slice(0, 7)} />
        </ActionForm>
      </div>
    </main>
  );
}
