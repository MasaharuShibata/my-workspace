import { invalidKey, json, serverError } from "@/lib/api";
import { createAnonClient } from "@/lib/supabase/server";
import { readBearer } from "@/lib/token";

export async function GET(req: Request) {
  const token = readBearer(req);
  if (!token) return invalidKey();
  const { data, error } = await createAnonClient().rpc("shortcut_categories", { p_token: token });
  if (error) return serverError();
  if (!data) return invalidKey();
  return json({ categories: data });
}
