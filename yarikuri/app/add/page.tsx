import { EntryForm } from "@/components/EntryForm";
import { loadCategories } from "@/lib/categories";
import { todayJst } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { addEntry } from "../entries/actions";

export default async function AddPage() {
  const categories = await loadCategories(await createClient());
  return (
    <main>
      <h1 className="page-title">記録を追加</h1>
      <div className="page-body">
        <EntryForm action={addEntry} submit="追加" categories={categories} today={todayJst()} />
      </div>
    </main>
  );
}
