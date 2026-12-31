"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseEntryForm } from "@/lib/entry";
import { SAVE_ERROR, text, type FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export async function addEntry(_prev: FormState, fd: FormData): Promise<FormState> {
  const entry = parseEntryForm(fd);
  if (!entry.ok) return { error: entry.message };
  const supabase = await createClient();
  const { error } = await supabase.from("entries").upsert(entry.value, { onConflict: "user_id,client_id" });
  // 連打や再送で同じ番号が届いたら、増やさずに最後の内容へ更新する
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateEntry(_prev: FormState, fd: FormData): Promise<FormState> {
  const entry = parseEntryForm(fd);
  if (!entry.ok) return { error: entry.message };
  const { client_id: _ignored, ...values } = entry.value;
  const supabase = await createClient();
  const { data, error } = await supabase.from("entries").update(values).eq("id", text(fd, "id")).select("id");
  if (error) return { error: SAVE_ERROR };
  if (!data.length) return { error: "この記録は見つかりません。削除された可能性があります" };
  revalidatePath("/", "layout");
  redirect(`/entries?month=${values.occurred_on.slice(0, 7)}`);
}

export async function deleteEntry(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("entries").delete().eq("id", text(fd, "id"));
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  redirect(`/entries?month=${text(fd, "month")}`);
}
