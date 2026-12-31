"use server";

import { revalidatePath } from "next/cache";
import { SAVE_ERROR, text, type FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export async function addCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  const name = text(fd, "name");
  const type = text(fd, "type");
  if (!name || name.length > 30) return { error: "カテゴリ名を30文字までで入力してください" };
  if (type !== "expense" && type !== "income") return { error: "種別を選んでください" };
  const supabase = await createClient();
  // 前に削除した同じ名前のカテゴリがあれば、それを元に戻す
  const { error } = await supabase
    .from("categories")
    .upsert({ name, type, archived: false, sort: 100 }, { onConflict: "user_id,type,name" });
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: `「${name}」を追加しました` };
}

export async function archiveCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("categories").update({ archived: true }).eq("id", text(fd, "id"));
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return {};
}
