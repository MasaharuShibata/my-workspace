"use server";

import { redirect } from "next/navigation";
import { text, type FormState } from "@/lib/form";
import { safeNext } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: text(fd, "email"),
    password: String(fd.get("password") ?? ""),
  });
  if (error) {
    return {
      error:
        error.code === "invalid_credentials"
          ? "メールアドレスかパスワードが違います"
          : "ログインできませんでした。少し待ってから、もう一度お試しください",
    };
  }
  redirect(safeNext(text(fd, "next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

/** iPhoneをなくしたときなどに、すべての端末のログインを切る */
export async function signOutEverywhere(_prev: FormState, _fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) return { error: "ログアウトできませんでした。通信状況を確認して、もう一度お試しください" };
  redirect("/login");
}
