"use server";

import { revalidatePath } from "next/cache";
import { SAVE_ERROR, text, type FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { hashToken, newToken } from "@/lib/token";

const isKind = (k: string) => k === "widget" || k === "shortcut";

/** 新しい鍵を発行する。同じ用途の古い鍵は使えなくなる。 */
export async function issueKey(_prev: FormState, fd: FormData): Promise<FormState> {
  const kind = text(fd, "kind");
  if (!isKind(kind)) return { error: SAVE_ERROR };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "ログインし直してください" };
  const token = newToken();
  const { error } = await supabase.from("access_tokens").upsert(
    { user_id: auth.user.id, kind, token_hash: hashToken(token), created_at: new Date().toISOString() },
    { onConflict: "user_id,kind" },
  );
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/settings/keys");
  return { token };
}

export async function revokeKey(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("access_tokens").delete().eq("kind", text(fd, "kind"));
  if (error) return { error: SAVE_ERROR };
  revalidatePath("/settings/keys");
  return { ok: "鍵を無効にしました" };
}
