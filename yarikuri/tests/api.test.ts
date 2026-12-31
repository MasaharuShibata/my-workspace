import { beforeEach, expect, test, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createAnonClient: () => ({ rpc }) }));

import { GET as widget } from "@/app/api/widget/route";
import { GET as categories } from "@/app/api/shortcut/categories/route";
import { POST as add } from "@/app/api/shortcut/entries/route";
import { hashToken, newToken, readBearer } from "@/lib/token";

const inputs = { today: "2027-11-17", income: 100000, extraIncome: 0, fixed: 0, goal: null, deposits: [],
  expenses: [{ date: "2027-11-01", amount: 51000 }, { date: "2027-11-17", amount: 2050 }] };
const req = (body?: string, auth: string | null = "Bearer key") =>
  new Request("http://x/", { method: body === undefined ? "GET" : "POST", body, headers: auth ? { authorization: auth } : {} });
const post = (o: unknown) => add(req(JSON.stringify(o)));

beforeEach(() => rpc.mockReset());

test("鍵が無ければDBに問い合わせず401", async () => {
  for (const res of [await widget(req(undefined, null)), await categories(req(undefined, "Basic x")), await add(req("{}", null))]) {
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: "鍵が無効です" });
  }
  expect(rpc).not.toHaveBeenCalled();
});
test("無効な鍵は401", async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  expect((await widget(req())).status).toBe(401);
  expect((await categories(req())).status).toBe(401);
  rpc.mockResolvedValue({ data: { ok: false, reason: "token" }, error: null });
  expect((await post({ category: "食費", amount: 1 })).status).toBe(401);
});
test("ウィジェットには表示する数字だけを返す", async () => {
  rpc.mockResolvedValue({ data: inputs, error: null });
  const res = await widget(req());
  expect(res.headers.get("cache-control")).toBe("no-store");
  const json = await res.json();
  expect(Object.keys(json).sort()).toEqual(["budget", "goal", "updatedAt"]);
  expect(json.budget.day).toEqual({ budget: 3500, spent: 2050, remaining: 1450 });
  expect(rpc).toHaveBeenCalledWith("widget_inputs", { p_token: "key" });
});
test("カテゴリ名を返す", async () => {
  rpc.mockResolvedValue({ data: ["食費"], error: null });
  expect(await (await categories(req())).json()).toEqual({ categories: ["食費"] });
});
test.each([["850", 850], [850, 850], ["１，２００円", 1200]])("金額 %s で追加して今日の残りを返す", async (amount, value) => {
  rpc.mockResolvedValue({ data: { ok: true, inputs }, error: null });
  const res = await post({ category: "食費", amount, name: "ランチ" });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ message: "追加しました。今日の残り 1,450円" });
  expect(rpc).toHaveBeenCalledWith("shortcut_add", { p_token: "key", p_category: "食費", p_amount: value, p_name: "ランチ" });
});
test("使いすぎのときは超過額を伝える", async () => {
  rpc.mockResolvedValue({ data: { ok: true, inputs: { ...inputs, expenses: [...inputs.expenses, { date: "2027-11-17", amount: 2000 }] } }, error: null });
  expect(await (await post({ category: "食費", amount: 1 })).json()).toEqual({ message: "追加しました。今日は550円オーバーです" });
});
test("不正な入力は記録せず400", async () => {
  for (const body of ["", "x", "null", "[]", JSON.stringify({ category: "食費", amount: 1.5 }), JSON.stringify({ category: "食費" }),
    JSON.stringify({ amount: 100 }), JSON.stringify({ category: "食費", amount: 1, name: "あ".repeat(101) })]) {
    const res = await add(req(body));
    expect(res.status, body).toBe(400);
    expect((await res.json()).message, body).not.toBe("");
  }
  expect(rpc).not.toHaveBeenCalled();
});
test("存在しないカテゴリは400、DBの障害は500", async () => {
  rpc.mockResolvedValue({ data: { ok: false, reason: "category" }, error: null });
  expect((await post({ category: "x", amount: 1 })).status).toBe(400);
  rpc.mockResolvedValue({ data: null, error: { message: "secret detail" } });
  for (const res of [await post({ category: "食費", amount: 1 }), await widget(req()), await categories(req())]) {
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secret");
  }
});
test("鍵の生成とハッシュ", () => {
  expect(newToken()).toMatch(/^[\w-]{43}$/);
  expect(newToken()).not.toBe(newToken());
  expect(hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  expect(readBearer(req(undefined, "bearer abc "))).toBe("abc");
});
