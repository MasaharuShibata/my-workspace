import { parseAmount } from "@/lib/amount";
import { badRequest, invalidKey, json, serverError } from "@/lib/api";
import { yen } from "@/lib/form";
import { buildOverview } from "@/lib/overview";
import { createAnonClient } from "@/lib/supabase/server";
import { readBearer } from "@/lib/token";

export async function POST(req: Request) {
  const token = readBearer(req);
  if (!token) return invalidKey();

  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("送信内容を読み取れませんでした");
  const { category, amount: rawAmount, name } = body as Record<string, unknown>;
  const amount = parseAmount(String(rawAmount ?? ""));
  if (!amount.ok) return badRequest(amount.message);
  if (typeof category !== "string" || !category) return badRequest("カテゴリを選んでください");
  const entryName = String(name ?? "");
  if (entryName.trim().length > 100) return badRequest("名称は100文字までにしてください");

  const { data, error } = await createAnonClient().rpc("shortcut_add", {
    p_token: token, p_category: category, p_amount: amount.value, p_name: entryName,
  });
  if (error) return serverError();
  if (!data.ok) return data.reason === "token" ? invalidKey() : badRequest(`カテゴリ「${category}」が見つかりません`);

  const { remaining } = buildOverview(data.inputs).budget.day;
  return json({
    message: remaining < 0 ? `追加しました。今日は${yen(-remaining)}オーバーです` : `追加しました。今日の残り ${yen(remaining)}`,
  });
}
