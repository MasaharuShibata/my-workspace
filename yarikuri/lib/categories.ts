import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntryType } from "./entry";

export type Category = { id: string; name: string; type: EntryType; archived: boolean };

// 住居費と給与は「固定費」「毎月の収入」で登録するため、ここには入れない
const DEFAULTS: [EntryType, string[]][] = [
  ["expense", ["食費", "日用品", "交通費", "水道・光熱費", "通信費", "娯楽・趣味", "交際費", "医療費", "その他"]],
  ["income", ["賞与", "副業・お小遣い", "その他"]],
];

/** カテゴリの一覧。まだ1件も無ければ初期カテゴリを登録する。 */
export async function loadCategories(supabase: SupabaseClient): Promise<Category[]> {
  const select = () =>
    supabase.from("categories").select("id, name, type, archived").order("sort").order("created_at").order("name");
  const { data, error } = await select();
  if (error) throw error;
  if (data.length) return data as Category[];

  const rows = DEFAULTS.flatMap(([type, names]) => names.map((name, sort) => ({ type, name, sort })));
  const seeded = await supabase.from("categories").upsert(rows, { onConflict: "user_id,type,name", ignoreDuplicates: true });
  if (seeded.error) throw seeded.error;
  const again = await select();
  if (again.error) throw again.error;
  return again.data as Category[];
}
