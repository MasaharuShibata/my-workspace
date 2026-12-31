import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const load = () => readFileSync(new URL("../scriptable/yarikuri-widget.js", import.meta.url), "utf8");
const overview = {
  goal: { title: "沖縄旅行", daysLabel: "後 120日", target: 300000, saved: 180000, percent: 60, pace: "sunny" },
  budget: {
    month: { budget: 100000, spent: 52200, remaining: 47800 },
    week: { budget: 24500, spent: 8200, remaining: 16300 },
    day: { budget: 3500, spent: 4000, remaining: -500 },
  },
  updatedAt: "2027-11-17T00:05:00Z",
};

/** Scriptableの代用品の上でウィジェットを実行し、描かれた内容を返す */
async function run(o: { config?: boolean; status?: number; body?: unknown; fail?: boolean; cache?: string } = {}) {
  const texts: { text: string; color?: unknown }[] = [];
  const urls: string[] = [];
  const requests: any[] = [];
  const node = (): any => new Proxy({
    addText(text: string) { const t: any = { text }; texts.push(t); return new Proxy(t, { get: (x, k) => (k in x ? x[k] : () => {}) }); },
    addStack: node,
    set url(u: string) { urls.push(u); },
  } as any, { get: (x, k) => (k in x ? x[k] : () => {}) });
  let widget: any;
  let cache = o.cache;
  const store: Record<string, string> = o.config === false ? {} : { "yarikuri-config": JSON.stringify({ url: "https://y.example", key: "k" }) };
  const env: Record<string, unknown> = {
    ListWidget: function () { return node(); },
    Color: Object.assign(function (this: any, hex: string) { this.hex = hex; }, { dynamic: (a: any) => a }),
    Font: new Proxy({}, { get: () => () => ({}) }),
    Size: function () {},
    Keychain: { contains: (k: string) => k in store, get: (k: string) => store[k], set: (k: string, v: string) => { store[k] = v; } },
    FileManager: { local: () => ({ documentsDirectory: () => "/d", joinPath: (a: string, b: string) => `${a}/${b}`,
      fileExists: () => cache !== undefined, readString: () => cache, writeString: (_: string, s: string) => { cache = s; } }) },
    Request: function (this: any, url: string) {
      requests.push(this); this.url = url; this.response = { statusCode: o.status ?? 200 };
      this.loadJSON = async () => { if (o.fail) throw new Error("offline"); return o.body ?? overview; };
    },
    config: { runsInWidget: true },
    Script: { setWidget: (w: unknown) => { widget = w; }, complete() {} },
  };
  const AsyncFunction = (async () => {}).constructor as any;
  await new AsyncFunction(...Object.keys(env), load())(...Object.values(env));
  return { all: texts.map((t) => t.text), texts, urls, requests, cache: () => cache, widget };
}

test("目標と月・週・日の予算を表示する", async () => {
  const r = await run();
  expect(r.all).toEqual([
    "沖縄旅行まで後 120日", "☀️", "目標 300,000円  貯金 180,000円",
    "使った額 / 予算", "残り",
    "今月", "52,200 / 100,000円", "47,800円",
    "今週", "8,200 / 24,500円", "16,300円",
    "今日", "4,000 / 3,500円", "-500円",
    "+ 追加",
  ]);
  expect(r.widget).toBeTruthy();
  expect(r.urls).toEqual(expect.arrayContaining(["https://y.example/", "https://y.example/add"]));
  expect(r.requests[0].url).toBe("https://y.example/api/widget");
  expect(r.requests[0].headers).toEqual({ Authorization: "Bearer k" });
});
test("残りがマイナスのときだけ色を変える", async () => {
  const color = (r: any, t: string) => (r.texts.find((x: any) => x.text === t) as any).textColor;
  const r = await run();
  expect(color(r, "-500円")).not.toEqual(color(r, "16,300円"));
});
test("期限切れ・達成の表示は「まで」を付けない", async () => {
  const r = await run({ body: { ...overview, goal: { ...overview.goal, daysLabel: "達成!" } } });
  expect(r.all[0]).toBe("沖縄旅行 達成!");
});
test("目標が無ければ予算だけを表示する", async () => {
  const r = await run({ body: { ...overview, goal: null } });
  expect(r.all[0]).toBe("使った額 / 予算");
});
test("通信できなければ前回の数字と取得時刻を出す", async () => {
  const first = await run();
  const r = await run({ fail: true, cache: first.cache() });
  expect(r.all).toContain("47,800円");
  expect(r.all.join()).toMatch(/11\/17 \d+:05時点/);
});
test("サーバー障害でも前回の数字を使う", async () => {
  const r = await run({ status: 500, body: { message: "x" }, cache: JSON.stringify(overview) });
  expect(r.all).toContain("47,800円");
  expect(JSON.parse(r.cache()!)).toEqual(overview);
});
test("前回の数字も無ければ取得できないと伝える", async () => {
  expect((await run({ fail: true })).all).toEqual(["データを取得できません"]);
});
test("鍵が無効なら、古い数字ではなく直し方を出す", async () => {
  const r = await run({ status: 401, body: { message: "鍵が無効です" }, cache: JSON.stringify(overview) });
  expect(r.all).toEqual(["鍵が無効です。Scriptableで開いて設定し直してください"]);
});
test("未設定なら案内を出す", async () => {
  expect((await run({ config: false })).all).toEqual(["Scriptableで一度実行して、設定してください"]);
});
