import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, test } from "vitest";
import { addMonths, monthStart, todayJst } from "@/lib/date";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const TABLES = ["categories", "entries", "recurring_items", "savings_goal", "savings_deposits", "access_tokens"];
const schema = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const today = todayJst();
const month = monthStart(today);

let db: PGlite;

/** Supabase上のロールになりきって実行する */
async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${uid ? "authenticated" : "anon"}; set local test.uid = '${uid ?? ""}';`);
    return tx.query<T>(sql, params);
  });
}
const one = async (uid: string | null, sql: string, params: unknown[] = []) =>
  (await as<{ v: any }>(uid, `select (${sql}) as v`, params)).rows[0].v;

beforeAll(async () => {
  db = new PGlite();
  // Supabaseが最初から用意しているものの代用品(既定の権限付与も再現する)
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  await db.exec(schema);
});

beforeEach(async () => {
  await db.exec(`truncate auth.users cascade; insert into auth.users values ('${A}'), ('${B}');`);
  await as(A, "insert into categories (id, name, type) values ('10000000-0000-0000-0000-000000000001', '食費', 'expense'), ('10000000-0000-0000-0000-000000000002', '賞与', 'income')");
  await as(A, "insert into entries (category_id, type, amount, name, occurred_on, client_id) values ('10000000-0000-0000-0000-000000000001', 'expense', 850, 'ランチ', $1, '20000000-0000-0000-0000-000000000001')", [today]);
  await as(A, "insert into entries (category_id, type, amount, occurred_on) values ('10000000-0000-0000-0000-000000000002', 'income', 5000, $1)", [today]);
  await as(A, "insert into recurring_items (type, name, amount, from_month) values ('income', '給与', 300000, $1), ('fixed', '家賃', 80000, $1)", [month]);
  await as(A, "insert into savings_goal (title, target, deadline, start_date, start_amount) values ('旅行', 300000, '2099-12-31', '2026-01-01', 1000)");
  await as(A, "insert into savings_deposits (amount, deposited_on) values (20000, '2026-02-01')");
  await as(A, "insert into access_tokens (kind, token_hash) values ('widget', $1), ('shortcut', $2)", [hash("w-key"), hash("s-key")]);
});

test("他人の行は見えず、変更も削除もできない", async () => {
  for (const t of TABLES) {
    expect((await as(A, `select * from ${t}`)).rows.length, t).toBeGreaterThan(0);
    expect((await as(B, `select * from ${t}`)).rows, t).toEqual([]);
    expect((await as(B, `update ${t} set user_id = user_id`)).affectedRows, t).toBe(0);
    expect((await as(B, `delete from ${t}`)).affectedRows, t).toBe(0);
  }
});
test("他人のuser_idを名乗って追加できない", async () => {
  await expect(as(B, "insert into categories (user_id, name, type) values ($1, 'x', 'expense')", [A])).rejects.toThrow();
});
test("未ログインでは表も本人用の関数も使えない", async () => {
  for (const t of TABLES) await expect(as(null, `select * from ${t}`), t).rejects.toThrow(/permission denied/);
  await expect(one(null, "overview_inputs()")).rejects.toThrow(/permission denied/);
  await expect(one(null, "build_inputs($1::uuid)", [A])).rejects.toThrow(/permission denied/);
});
test("ログイン中でも他人の集計は読めない", async () => {
  expect(await one(B, "build_inputs($1::uuid)", [A])).toMatchObject({ income: 0, goal: null, expenses: [], deposits: [] });
});
test("本人用と鍵用の集計が同じ形で返る", async () => {
  const expected = {
    today, income: 300000, extraIncome: 5000, fixed: 80000,
    expenses: [{ date: today, amount: 850 }],
    goal: { title: "旅行", target: 300000, deadline: "2099-12-31", startDate: "2026-01-01", startAmount: 1000 },
    deposits: [{ date: "2026-02-01", amount: 20000 }],
  };
  expect(await one(A, "overview_inputs()")).toEqual(expected);
  expect(await one(null, "widget_inputs('w-key')")).toEqual(expected);
});
test("何も登録していなければ空の集計になる", async () => {
  expect(await one(B, "overview_inputs()")).toEqual({ today, income: 0, extraIncome: 0, fixed: 0, expenses: [], goal: null, deposits: [] });
});
test("誤った鍵・別用途の鍵・削除した鍵では読めない", async () => {
  expect(await one(null, "widget_inputs('nope')")).toBeNull();
  expect(await one(null, "widget_inputs('s-key')")).toBeNull();
  expect(await one(null, "widget_inputs(null)")).toBeNull();
  expect(await one(null, "shortcut_categories('w-key')")).toBeNull();
  await as(A, "delete from access_tokens where kind = 'widget'");
  expect(await one(null, "widget_inputs('w-key')")).toBeNull();
});
test("ショートカットの鍵で支出を追加できる", async () => {
  expect(await one(null, "shortcut_categories('s-key')")).toEqual(["食費"]);
  const r = await one(null, "shortcut_add('s-key', '食費', 300, '  ')");
  expect(r.ok).toBe(true);
  expect(r.inputs.expenses.map((e: any) => e.amount).sort()).toEqual([300, 850]);
  const { rows } = await as<any>(A, "select type, name, occurred_on::text as d from entries where amount = 300");
  expect(rows).toEqual([{ type: "expense", name: null, d: today }]);
});
test("ウィジェットの鍵や存在しないカテゴリでは追加されない", async () => {
  expect(await one(null, "shortcut_add('w-key', '食費', 300, null)")).toEqual({ ok: false, reason: "token" });
  expect(await one(null, "shortcut_add('s-key', '賞与', 300, null)")).toEqual({ ok: false, reason: "category" });
  await expect(one(null, "shortcut_add('s-key', '食費', 0, null)")).rejects.toThrow();
  expect((await as(A, "select * from entries")).rows.length).toBe(2);
});
test("期間外の収入・固定費と、今月以外の記録は集計しない", async () => {
  const [prev, next] = [addMonths(month, -1), addMonths(month, 1)];
  await as(A, "insert into recurring_items (type, name, amount, from_month, to_month) values ('fixed', '終了', 1, $1, $1)", [prev]);
  await as(A, "insert into recurring_items (type, name, amount, from_month) values ('income', '来月から', 1, $1)", [next]);
  await as(A, "insert into entries (category_id, type, amount, occurred_on) values ('10000000-0000-0000-0000-000000000001', 'expense', 1, $1), ('10000000-0000-0000-0000-000000000001', 'expense', 1, $2)", [prev, next]);
  expect(await one(A, "overview_inputs()")).toMatchObject({ income: 300000, fixed: 80000, expenses: [{ date: today, amount: 850 }] });
});
test("他人のカテゴリや種別の違うカテゴリでは記録できない", async () => {
  const sql = "insert into entries (category_id, type, amount, occurred_on) values ('10000000-0000-0000-0000-000000000001', $1, 1, $2)";
  await expect(as(B, sql, ["expense", today])).rejects.toThrow(/foreign key/);
  await expect(as(A, sql, ["income", today])).rejects.toThrow(/foreign key/);
});
test("同じclient_idで送り直すと、増えずに最後の内容へ更新される", async () => {
  await as(A, "insert into entries (category_id, type, amount, occurred_on, client_id) values ('10000000-0000-0000-0000-000000000001', 'expense', 580, $1, '20000000-0000-0000-0000-000000000001') on conflict (user_id, client_id) do update set amount = excluded.amount", [today]);
  expect((await as<any>(A, "select amount from entries where type = 'expense'")).rows).toEqual([{ amount: 580 }]);
});
test("同じclient_idの2回目の追加は断る", async () => {
  await expect(as(A, "insert into entries (category_id, type, amount, occurred_on, client_id) values ('10000000-0000-0000-0000-000000000001', 'expense', 850, $1, '20000000-0000-0000-0000-000000000001')", [today])).rejects.toThrow(/unique/);
});
test("カテゴリを隠しても記録は残り、選択肢から消える", async () => {
  await as(A, "update categories set archived = true where name = '食費'");
  expect((await as(A, "select * from entries where type = 'expense'")).rows.length).toBe(1);
  expect(await one(null, "shortcut_categories('s-key')")).toEqual([]);
  expect(await one(null, "shortcut_add('s-key', '食費', 1, null)")).toEqual({ ok: false, reason: "category" });
});
test("固定費の変更は今月から効き、先月までの額は残る", async () => {
  const prev = addMonths(month, -1);
  await as(A, "insert into recurring_items (id, type, name, amount, from_month) values ('30000000-0000-0000-0000-000000000001', 'fixed', '通信費', 5000, $1)", [prev]);
  const change = "change_recurring('30000000-0000-0000-0000-000000000001', '通信費', 4000)";
  expect(await one(B, change)).toBe(false);
  expect(await one(A, change)).toBe(true);
  const { rows } = await as<any>(A, "select amount, from_month::text f, to_month::text t from recurring_items where name = '通信費' order by from_month");
  expect(rows).toEqual([{ amount: 5000, f: prev, t: prev }, { amount: 4000, f: month, t: null }]);
  // 今月始まりの行は、その場で書き換える
  const id = (await as<any>(A, "select id from recurring_items where name = '通信費' and to_month is null")).rows[0].id;
  expect(await one(A, "change_recurring($1::uuid, '通信費', 3000)", [id])).toBe(true);
  expect((await as(A, "select * from recurring_items where name = '通信費'")).rows.length).toBe(2);
  expect(await one(A, "overview_inputs()")).toMatchObject({ fixed: 83000 });
  await expect(one(null, change)).rejects.toThrow(/permission denied/);
});
