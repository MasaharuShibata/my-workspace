// 実行: node --test test/
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../widget/widget.js"), "utf8");
const { widget, parseGoal, parseHabits, stats, dayAt } = new Function("let widget;" + src + ";return { widget, parseGoal, parseHabits, stats, dayAt };")();

const TZ = "Asia/Tokyo", MON = dayAt(2026, 11, 2); // 2026/11/2 は月曜
const make = (text, title = "TOEIC 2027/3/14") => {
  const state = JSON.parse(JSON.stringify(widget.initialState));
  const ctx = day => ({ state, now: (day * 24 + 3) * 3600000, timeZone: TZ, locale: "ja", family: "medium", settings: { title: api.title, text: api.text } });
  const api = { title, text, state, ctx, tap: (day, name) => widget.actions.toggle(ctx(day), { name }), at: day => stats(ctx(day)) };
  return api;
};

test("タイトルから期限を読む", () => {
  assert.deepEqual(parseGoal("TOEIC 800点 2027/3/14", MON), { name: "TOEIC 800点", due: dayAt(2027, 3, 14) });
  assert.deepEqual(parseGoal("減量 ２０２７年３月１４日まで", MON), { name: "減量", due: dayAt(2027, 3, 14) });
  assert.deepEqual(parseGoal("減量 3/14", MON), { name: "減量", due: dayAt(2027, 3, 14) });
  assert.deepEqual(parseGoal("減量", MON), { name: "減量", due: null });
  assert.equal(parseGoal("減量 2027/2/31", MON).due, null);
});

test("習慣の書き方を読む", () => {
  const f = s => parseHabits(s).map(h => [h.name, h.days.join(""), h.weekly]);
  assert.deepEqual(f("単語30分 毎日, ジム 週3, 読書 月水金"), [["単語30分", "0123456", 0], ["ジム", "", 3], ["読書", "135", 0]]);
  assert.deepEqual(f("単語、ジム　週３回，掃除 土・日曜 , ,"), [["単語", "0123456", 0], ["ジム", "", 3], ["掃除", "06", 0]]);
  assert.deepEqual(f("運動 平日,運動 毎日"), [["運動", "12345", 0]]);
  assert.deepEqual(f("運動 週7"), [["運動", "0123456", 0]]);
  assert.deepEqual(f(""), []);
});

test("連続で10ptから1ptずつ増え、20ptで止まる", () => {
  const g = make("単語");
  g.tap(MON, "単語"); assert.equal(g.at(MON).score, 10);
  g.tap(MON + 1, "単語"); assert.equal(g.at(MON + 1).score, 21);
  for (let i = 2; i < 12; i++) g.tap(MON + i, "単語");
  assert.equal(g.at(MON + 11).score, 10 + 11 + 12 + 13 + 14 + 15 + 16 + 17 + 18 + 19 + 20 + 20);
  assert.equal(g.at(MON + 11).run, 12);
});

test("サボっても減らず、連続は翌日に0、加点は10ptへ戻る", () => {
  const g = make("単語");
  g.tap(MON, "単語"); g.tap(MON + 1, "単語");
  assert.equal(g.at(MON + 2).run, 2); // 今日はまだ途中
  assert.equal(g.at(MON + 3).run, 0);
  assert.equal(g.at(MON + 3).score, 21);
  g.tap(MON + 3, "単語");
  assert.equal(g.at(MON + 3).score, 31);
  assert.equal(g.at(MON + 3).rate, 75);
});

test("取り消すと加点も戻る。初日に取り消せば始まっていない", () => {
  const g = make("単語,読書");
  g.tap(MON, "単語"); g.tap(MON, "読書"); g.tap(MON, "単語");
  assert.equal(g.at(MON).score, 10);
  g.tap(MON, "読書");
  assert.equal(g.at(MON).score, 0);
  assert.equal(g.at(MON + 5).rate, null);
});

test("1つでもやれば続く。割合はマス目と継続率に出る", () => {
  const g = make("単語,読書");
  g.tap(MON, "単語");
  assert.equal(g.at(MON).rate, 100); // 今日の残りは数えない
  assert.equal(g.at(MON + 1).run, 1);
  assert.equal(g.at(MON + 1).rate, 50);
  assert.equal(g.at(MON + 1).shares[0], 0.5);
});

test("予定の無い日は連続を切らない", () => {
  const g = make("読書 月水金");
  g.tap(MON, "読書"); assert.equal(g.at(MON + 1).todo.length, 0);
  g.tap(MON + 2, "読書");
  assert.equal(g.at(MON + 3).run, 2); assert.equal(g.at(MON + 3).rate, 100);
  assert.equal(g.at(MON + 5).run, 0);
});

test("週N回は回数まで表示し、不足は週の終わりに数える", () => {
  const g = make("ジム 週2");
  g.tap(MON, "ジム"); assert.equal(g.at(MON).todo.length, 1);
  assert.equal(g.at(MON + 6).run, 1); assert.equal(g.at(MON + 6).rate, 100);
  assert.equal(g.at(MON + 7).run, 1); assert.equal(g.at(MON + 7).rate, 50);
  assert.equal(g.at(MON + 14).run, 0); // 1週間まるごと0回
  const h = make("ジム 週2");
  h.tap(MON, "ジム"); h.tap(MON + 1, "ジム");
  assert.equal(h.at(MON + 1).todo.length, 1); assert.equal(h.at(MON + 2).todo.length, 0);
  assert.equal(h.at(MON + 7).todo.length, 1);
});

test("週の途中で始めたら、残り日数より多くは求めない", () => {
  const g = make("ジム 週5");
  g.tap(MON + 5, "ジム");
  assert.equal(g.at(MON + 7).rate, 50); // 土日の2回分だけ
});

test("習慣を変えても過去の数字は変わらない", () => {
  const g = make("単語");
  g.tap(MON, "単語"); g.tap(MON + 1, "単語");
  const before = g.at(MON + 2);
  g.text = "単語,読書,運動";
  assert.deepEqual([g.at(MON + 2).score, g.at(MON + 2).rate], [before.score, before.rate]);
  g.tap(MON + 2, "読書");
  assert.equal(g.at(MON + 2).rate, 100); assert.equal(g.at(MON + 3).rate, 60);
});

test("期限だけ変えれば引き継ぎ、名前を変えると0から、戻せば元どおり", () => {
  const g = make("単語"); g.tap(MON, "単語");
  g.title = "TOEIC 2027/6/1"; assert.equal(g.at(MON).score, 10);
  g.title = "英検"; assert.equal(g.at(MON).score, 0);
  g.title = "TOEIC"; assert.equal(g.at(MON).score, 10);
});

test("3年続けても数字が合い、保存量が上限に収まる", () => {
  const g = make("a,b,c,d 週3,e 平日");
  for (let i = 0; i < 1100; i++) for (const h of ["a", "b", "c"]) g.tap(MON + i, h);
  const s = g.at(MON + 1099);
  assert.equal(s.run, 1100);
  assert.equal(s.score, 3 * (145 + 20 * 1090));
  assert.ok(JSON.stringify(g.state).length < 32000, String(JSON.stringify(g.state).length));
});

test("今日が期限、過ぎた後、期限なし", () => {
  const g = make("単語", "減量 2026/11/2");
  assert.equal(g.at(MON).left, 0); assert.equal(g.at(MON + 1).left, -1);
  g.title = "減量"; assert.equal(g.at(MON).left, null);
});
