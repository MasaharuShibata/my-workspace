import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cookieOptions } from "./cookie-options";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/** ログイン中の本人として接続する(画面・サーバーアクション用) */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    cookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // 画面の描画中はcookieを書き換えられない。更新はmiddlewareが行うので問題ない。
        }
      },
    },
  });
}

/** ログインなしで接続する(鍵を使うAPI用) */
export function createAnonClient() {
  return createSupabaseClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
