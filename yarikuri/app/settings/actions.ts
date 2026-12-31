"use server";

import { revalidatePath } from "next/cache";
import { parseAmount } from "@/lib/amount";
import { addMonths, monthStart, todayJst } from "@/lib/date";
import { SAVE_ERROR, text, type FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

function parse(fd: FormData) {
  const name = text(fd, "name");
  if (!name || name.length > 50) return { ok: false as const, message: "名称を50文字までで入力してください" };
  const amount = parseAmount(text(fd, "amount"));
  return amount.ok ? { ok: true as const, name, amount: amount.value } : amount;
}

export async function addRecurring(_prev: FormState, fd: FormData): Promise<FormState> {
  const v = parse(fd);
  if (!v.ok) return { error: v.message };
  const type = text(fd, "type") === "income" ? "income" : "fixed";
  const supabase = await createClient();
  const { error } = await supabase
    .from("recurring_items")
    .insert({ type, name: v.name, amount: v.amount, from_month: monthStart(todayJst()) });
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: `「${v.name}」を登録しました` };
}

export async function changeRecurring(_prev: FormState, fd: FormData): Promise<FormState> {
  const v = parse(fd);
  if (!v.ok) return { error: v.message };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("change_recurring", { p_id: text(fd, "id"), p_name: v.name, p_amount: v.amount });
  if (error || !data) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: "今月から変更しました" };
}

/** 今月から外す。先月までの分は履歴として残す。 */
export async function endRecurring(_prev: FormState, fd: FormData): Promise<FormState> {
  const id = text(fd, "id");
  const first = monthStart(todayJst());
  const supabase = await createClient();
  const removed = await supabase.from("recurring_items").delete().eq("id", id).gte("from_month", first);
  const ended = await supabase.from("recurring_items").update({ to_month: addMonths(first, -1) }).eq("id", id).lt("from_month", first);
  if (removed.error || ended.error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return {};
}
