import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntryRow } from "@/components/EntryList";
import type { Category } from "./categories";

/** 期間内の記録を新しい順に読み、カテゴリ名を添える */
export async function loadEntries(
  supabase: SupabaseClient,
  categories: Category[],
  range: { from: string; to: string; limit?: number },
): Promise<EntryRow[]> {
  const { data, error } = await supabase
    .from("entries")
    .select("id, type, category_id, amount, name, occurred_on")
    .gte("occurred_on", range.from)
    .lte("occurred_on", range.to)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(range.limit ?? 1000);
  if (error) throw error;
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return data.map(({ category_id, ...e }) => ({ ...e, category: names.get(category_id) ?? "" }));
}
