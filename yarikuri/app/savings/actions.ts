"use server";

import { revalidatePath } from "next/cache";
import { parseAmount } from "@/lib/amount";
import { isValidDate, todayJst } from "@/lib/date";
import { clientId } from "@/lib/entry";
import { SAVE_ERROR, text, yen, type FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export async function saveGoal(_prev: FormState, fd: FormData): Promise<FormState> {
  const title = text(fd, "title");
  if (!title || title.length > 30) return { error: "タイトルを30文字までで入力してください" };
  const target = parseAmount(text(fd, "target"));
  if (!target.ok) return { error: target.message };
  const [start_date, deadline] = [text(fd, "start_date"), text(fd, "deadline")];
  if (!isValidDate(start_date) || !isValidDate(deadline)) return { error: "日付を正しく入力してください" };
  if (start_date > todayJst()) return { error: "開始日は今日までの日付にしてください" };
  if (deadline <= start_date) return { error: "期限は開始日より後の日付にしてください" };
  const rawStart = text(fd, "start_amount").normalize("NFKC");
  const start = /^0*円?$/.test(rawStart) ? { ok: true as const, value: 0 } : parseAmount(rawStart);
  if (!start.ok) return { error: start.message };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "ログインし直してください" };
  const { error } = await supabase.from("savings_goal").upsert(
    { user_id: auth.user.id, title, target: target.value, start_date, deadline, start_amount: start.value },
    { onConflict: "user_id" },
  );
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: "目標を保存しました" };
}

export async function addDeposit(_prev: FormState, fd: FormData): Promise<FormState> {
  const amount = parseAmount(text(fd, "amount"));
  if (!amount.ok) return { error: amount.message };
  const deposited_on = text(fd, "deposited_on");
  if (!isValidDate(deposited_on) || deposited_on > todayJst()) return { error: "日付は今日までで入力してください" };
  const out = text(fd, "direction") === "out";
  const supabase = await createClient();
  const { error } = await supabase
    .from("savings_deposits")
    .upsert({ amount: out ? -amount.value : amount.value, deposited_on, ...clientId(fd) }, { onConflict: "user_id,client_id" });
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: `${yen(amount.value)}の${out ? "取り崩し" : "入金"}を記録しました` };
}

export async function deleteDeposit(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("savings_deposits").delete().eq("id", text(fd, "id"));
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return {};
}
