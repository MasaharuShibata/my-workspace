import { expect, test } from "vitest";
import { parseEntryForm } from "@/lib/entry";
import { todayJst } from "@/lib/date";

const CAT = "10000000-0000-0000-0000-000000000001";
const CID = "20000000-0000-0000-0000-000000000001";
const fd = (o: Record<string, string> = {}) => {
  const f = new FormData();
  Object.entries({ type: "expense", category_id: CAT, amount: "1,200", name: " ランチ ", occurred_on: "2027-02-03", client_id: CID, ...o })
    .forEach(([k, v]) => f.set(k, v));
  return f;
};

test("入力を記録の形に直す", () => {
  expect(parseEntryForm(fd())).toEqual({ ok: true, value: {
    type: "expense", category_id: CAT, amount: 1200, name: "ランチ", occurred_on: "2027-02-03", client_id: CID } });
});
test("名称が空ならnull、日付が空なら今日", () => {
  expect(parseEntryForm(fd({ name: "  ", occurred_on: "" }))).toMatchObject({ ok: true, value: { name: null, occurred_on: todayJst() } });
});
test("client_idが無ければ付けない(DBが採番する)", () => {
  const r = parseEntryForm(fd({ client_id: "" }));
  expect(r.ok && "client_id" in r.value).toBe(false);
});
test.each([
  [{ occurred_on: "2027-02-30" }, "日付"], [{ category_id: "" }, "カテゴリ"], [{ amount: "0" }, "金額"],
  [{ type: "other" }, "種別"], [{ name: "あ".repeat(101) }, "名称"],
])("不正な入力 %o は理由つきで断る", (o, word) => {
  const r = parseEntryForm(fd(o as Record<string, string>));
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.message).toContain(word);
});
