// 習慣をチェックしてスコアを積み上げるウィジェット。設計は ../docs/design.md
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
// 日付の計算と部品(ウィジェット作成ツールに付属のもの)
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

// ---- 設定を読む ----
// "TOEIC 800点 2027/3/14" → 名前と期限。年が無ければ today 以降で最初に来る日
const parseGoal = (title, today) => {
  const s = String(title ?? "").normalize("NFKC").trim(), m = s.match(/(?:(\d{4})\s*[\/.\-年]\s*)?(\d{1,2})\s*[\/.\-月]\s*(\d{1,2})\s*日?\s*(?:まで)?$/);
  if (!m) return { name: s, due: null };
  const [mo, d] = [+m[2], +m[3]], valid = y => { const day = dayAt(y, mo, d), p = partsOf(day); return p.month === mo && p.n === d ? day : null; };
  let due = null;
  if (m[1]) due = valid(+m[1]);
  else for (let y = partsOf(today).year, i = 0; i < 9 && due === null; i++) { const day = valid(y + i); if (day !== null && day >= today) due = day; }
  return { name: s.slice(0, m.index).trim(), due };
};
// "単語30分 毎日, ジム 週3, 読書 月水金" → [{name, days: 予定の曜日(0=日), weekly: 週の回数}]
const EVERY = [0, 1, 2, 3, 4, 5, 6];
const parseHabits = text => {
  const out = [];
  for (const part of String(text ?? "").normalize("NFKC").split(/[,、;\n]/)) {
    let name = part.trim(), days = EVERY, weekly = 0;
    const m = name.match(/^(.*?)(?:\s*(毎日)|\s*週\s*(\d)\s*回?|\s+(平日|週末)|\s+([日月火水木金土](?:曜日?)?(?:[・\s]*[日月火水木金土](?:曜日?)?)*))$/);
    if (m && m[1].trim()) {
      name = m[1].trim();
      if (m[3] && +m[3] < 7) { weekly = Math.max(1, +m[3]); days = []; }
      else if (m[4]) days = m[4] === "平日" ? [1, 2, 3, 4, 5] : [0, 6];
      else if (m[5]) { const w = m[5].replace(/曜日?/g, ""); days = EVERY.filter(i => w.includes("日月火水木金土"[i])); }
    }
    if (name && out.length < 8 && !out.some(h => h.name === name)) out.push({ name, days, weekly });
  }
  return out;
};

// ---- 集計 ----
// 目標ごとの記録: { first: 開始日, from: logの先頭日, base: それより前の集計, names: [習慣名], plans: [[その日から, 習慣の設定]], log: { 日: [[namesの番号, 加点]] } }
const weekStart = day => day - (partsOf(day).weekday + 6) % 7;
const planner = (g, today, text) => {
  const list = [...(g?.plans ?? []).filter(p => p[0] < today), [today, text]].map(([from, t]) => ({ from, habits: parseHabits(t) }));
  return day => list.filter(p => p.from <= day).at(-1) ?? list[0];
};
// from から to まで1日ずつ数える。today の未達成分は、まだサボりに数えない
const walk = (g, planOf, from, to, today, each) => {
  const a = { ...g.base }, doneOn = d => (g.log[d] ?? []).map(([i]) => g.names[i]);
  for (let d = from; d <= to; d++) {
    const plan = planOf(d), ticks = g.log[d] ?? [], done = doneOn(d), wd = partsOf(d).weekday;
    const open = plan.habits.filter(h => h.days.includes(wd) && !done.includes(h.name)).length;
    each?.(d, done.length ? done.length / (done.length + open) : 0);
    a.score += ticks.reduce((n, [, pt]) => n + pt, 0);
    a.done += done.length;
    if (done.length) a.run++;
    if (d >= today) continue;
    a.missed += open;
    if (open && !done.length) a.run = 0;
    if (wd === 0) {   // 週の終わりに、週N回の不足を確定する
      const start = Math.max(d - 6, g.first, plan.from), week = Array.from({ length: d - start + 1 }, (_, i) => doneOn(start + i));
      const short = plan.habits.reduce((n, h) => n + (h.weekly ? Math.max(0, Math.min(h.weekly, week.length) - week.filter(w => w.includes(h.name)).length) : 0), 0);
      a.missed += short;
      if (short && week.every(w => !w.length)) a.run = 0;
    }
  }
  return a;
};
const stats = ctx => {
  const { title, text } = settingsOf(ctx), today = dayOf(ctx.now, ctx.timeZone), g0 = ctx.state.goals[parseGoal(title, today).name];
  const { name, due } = parseGoal(title, g0?.first ?? today);
  const g = g0 ?? { first: today, from: today, base: { score: 0, done: 0, missed: 0, run: 0 }, names: [], plans: [], log: {} };
  const planOf = planner(g, today, text), habits = planOf(today).habits, shares = [], totals = [];
  const a = walk(g, planOf, g.from, today, today, (d, s) => { shares.push(s); totals.push((totals.at(-1) ?? g.base.score) + (g.log[d] ?? []).reduce((n, [, pt]) => n + pt, 0)); });
  const ticks = (g.log[today] ?? []).map(([i, pt]) => ({ name: g.names[i], pt }));
  const inWeek = n => { let c = 0; for (let d = weekStart(today); d < today; d++) if ((g.log[d] ?? []).some(([i]) => g.names[i] === n)) c++; return c; };
  const todo = habits.map(h => ({ ...h, before: h.weekly ? inWeek(h.name) : 0, pt: ticks.find(t => t.name === h.name)?.pt ?? 0 }))
    .filter(h => h.pt || (h.weekly ? h.before < h.weekly : h.days.includes(partsOf(today).weekday)));
  const done = todo.filter(h => h.pt).length;
  return { name, due, left: due === null ? null : due - today, today, first: g.first, habits, todo, done, all: todo.length > 0 && done === todo.length, last: ticks.at(-1)?.name,
    score: a.score, run: a.run, gain: ticks.reduce((n, t) => n + t.pt, 0), next: Math.min(20, 10 + a.run - (ticks.length ? 1 : 0)), rate: a.done + a.missed ? share(a.done, a.done + a.missed) : null, shares, totals };
};
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));
const toggle = (ctx, { name }) => {
  const { title, text } = settingsOf(ctx), today = dayOf(ctx.now, ctx.timeZone), key = parseGoal(title, today).name, s = stats(ctx), item = s.todo.find(h => h.name === name);
  if (!item) return;
  const goals = ctx.state.goals, g = goals[key] ??= { first: today, from: today, base: { score: 0, done: 0, missed: 0, run: 0 }, names: [], plans: [], log: {} };
  if (item.pt) {
    g.log[today] = g.log[today].filter(([i]) => g.names[i] !== name);
    if (!g.log[today].length) delete g.log[today];
    if (g.first === today && !g.log[today]) delete goals[key];
    return;
  }
  if (g.plans.at(-1)?.[1] !== text) g.plans = [...g.plans.filter(p => p[0] < today), [today, text]];
  if (!g.names.includes(name)) g.names.push(name);
  (g.log[today] ??= []).push([g.names.indexOf(name), s.next]);
  if (today - g.from > 200) {   // 古い記録は合計だけ残す(保存できる量に上限があるため)
    const cut = weekStart(today - 100);
    g.base = walk(g, planner(g, today, text), g.from, cut - 1, today);
    for (const d of Object.keys(g.log)) if (+d < cut) delete g.log[d];
    g.plans = g.plans.filter((p, i, all) => !all[i + 1] || all[i + 1][0] > cut);
    g.from = cut;
  }
};

// ---- 見た目 ----
// 普段は藍色の地、全部終えるとライムの地に変わる
const P = (light, dark) => ({ light, dark });
const DAILY = system({ ground: P("#1B36A8", "#101C52"), well: P("#2C49C4", "#1B2B73"), ink: "#FFFFFF", gray: "#FFFFFFCC", accent: "#C8F169", muted: "#FFFFFFB3" });
const CLEAR = system({ ground: P("#C8F169", "#24450F"), well: P("#B2DE4C", "#335C18"), ink: P("#16280A", "#F0FBDD"), gray: P("#16280ACC", "#F0FBDDCC"), accent: P("#1B36A8", "#C8F169"), muted: P("#16280AB3", "#F0FBDDB3") });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const num = n => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const leftText = s => (s.left === null ? "" : s.left < 0 ? "期限終了" : s.left === 0 ? "今日まで" : "あと" + num(s.left) + "日");

widget = {
  layout: 2,
  settings: {
    title: { title: "タイトル", type: "text", default: "" },
    text: { title: "習慣と頻度", type: "text", default: "" },
  },
  initialState: { goals: {} }, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: { toggle, undo(ctx) { toggle(ctx, { name: stats(ctx).last }); } },
  leftOut: { medium: ["undo"], large: ["undo"], extraLarge: ["undo"] },   // 行をもう一度押せば戻る
  render(ctx) {
    const GAP = Spacer({ minLength: 0 }), f = ctx.family, H = ctx.height, s = stats(ctx), { t, second, root, ink, accent, ground, muted } = s.all ? CLEAR : DAILY, base = { ...root, design: "rounded", spacing: 0, align: "leading" };
    const faint = opacity => ({ color: ink, opacity });
    if (!s.habits.length) return this.setup(f, base, t, second, accent);
    const name = (font, o) => t(s.name || "習慣", font, "semibold", { minScale: 0.8, ...LEFT, ...o });
    const score = font => t(num(s.score) + " pt", font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.6 });
    // 1日=1枚のタイル。達成した割合が高いほど濃い。始めた日を左上に置き、埋まったら流れていく
    const tiles = (n, columns, o) => { const had = s.shares.slice(-n), data = [...had, ...Array(n - had.length).fill(0)];
      return Dots({ data, columns, gap: 0.22, shape: "rounded", color: accent, empty: faint(0.2), today: had.length - 1, label: "直近" + n + "日の達成度", ...o }); };
    const box = h => Icon(h.pt ? "check-square" : "square", { style: h.pt ? "fill" : "regular", font: 20, color: h.pt ? accent : faint(0.7), label: h.pt ? "完了" : "未完了", effect: { value: h.pt } });
    const narrow = f === "small" || f === "medium";   // 狭いサイズで名前が長いときは、名前を優先して右の数字を省く
    const size = narrow && s.todo.some(h => h.name.length > 8) ? 13 : 15;
    const row = height => h => Button({ action: "toggle", args: { name: h.name } }, HStack({ spacing: 8, height, maxWidth: "infinity" }, box(h),
      t(h.name, size, h.pt ? "regular" : "semibold", { color: h.pt ? muted : ink, lineLimit: 2, lineGap: 0, minScale: 0.7, ...LEFT }),
      narrow && h.name.length > 6 ? null : h.pt ? t("+" + h.pt, size, "bold", { color: accent, fixedSize: true, transition: "push:bottom" }) : h.weekly ? t("週" + h.before + "/" + h.weekly, size, "regular", { color: muted, fixedSize: true }) : null));
    const rest = VStack({ ...FULL, spacing: 6 }, Icon("coffee", { font: 28, style: "duotone", color: ink, fill: accent }), t("今日は予定なし", 15, "semibold"));
    const list = (height, head) => (s.todo.length ? List({ id: "todo", spacing: 0 }, head, s.todo.map(row(height))) : rest);
    const stat = (label, value, o) => HStack({ spacing: 8, maxWidth: "infinity" }, second(label, 15, LEFT), t(value, 15, "bold", { contentTransition: "numericText", ...o }));
    const run = o => stat("連続", num(s.run) + "日", o), rate = o => stat("継続率", s.rate === null ? "–" : s.rate + "%", o);

    if (f === "small") {
      const h = s.todo.find(x => !x.pt) ?? s.todo.find(x => x.name === s.last) ?? s.todo.at(-1);
      // 1件ずつ出すので、押し間違いはここで戻す(全部終えた後は、行をもう一度押せば戻る)
      const undo = Button({ action: "undo", hidden: !s.last || s.all }, Icon("arrow-bend-up-left", { label: "取り消す", font: 17, weight: "semibold", color: ink, width: 32, height: 32, frameAlign: "topTrailing" }));
      return VStack(base, HStack({ align: "top", spacing: 0, maxWidth: "infinity", height: 50 }, VStack({ align: "leading", spacing: 0, ...LEFT }, name(13), score(28)), undo), second([leftText(s), num(s.run) + "日連続"].filter(Boolean).join("・"), 13, { minScale: 0.8 }), GAP,
        h ? VStack({ margin: { bottom: -4 }, maxWidth: "infinity" }, row(40)(h)) : t("今日は予定なし", 15, "semibold", { height: 36 }));
    }
    const top = HStack({ spacing: 8, height: 20, maxWidth: "infinity" }, name(15), t(leftText(s), 15, "bold", { color: accent, fixedSize: true }));
    if (f === "medium") return VStack(base, top, HStack({ spacing: 20, padding: { top: 6 }, ...FULL },
      VStack({ align: "leading", spacing: 0, width: 128, maxHeight: "infinity" }, score(28), GAP, VStack({ spacing: 6 }, run(), rate()), GAP, tiles(7, 7, { width: 128, height: 16 })),
      VStack(FULL, list((H - 66) / 3))));
    const hero = HStack({ spacing: 20, maxWidth: "infinity" }, VStack({ align: "leading", spacing: 2, ...LEFT }, score(34), second("今日 +" + s.gain + " pt", 15, { contentTransition: "numericText" })), VStack({ spacing: 6, width: 120 }, run(), rate()));
    const head = Header({ height: 32 }, t(s.all ? "今日は全部達成" : s.todo.length ? "今日 あと" + (s.todo.length - s.done) + "件" : "今日", 15, "semibold", LEFT));
    // 予定が少ない日は、空いた分だけタイルを増やす
    const few = s.todo.length <= (f === "large" ? 2 : 3), days = few ? 56 : 28, wall = few ? 88 : 42;
    const rows = (used, n) => list(Math.min(48, (H - 40 - 20 - 76 - wall - 12 - 32 - used) / n), head);
    if (f === "large") return VStack(base, top, VStack({ height: 76 }, hero), tiles(days, 14, { maxWidth: "infinity", height: wall }), VStack({ ...FULL, padding: { top: 12 } }, rows(0, few ? 2 : 4)));
    // スコアの積み上がり。始めた日はまだ線にならないので、得点の決まりを出す
    const from = s.totals.slice(-30), climb = h => (from.length > 1 ? Chart({ type: "area", data: from, color: { linear: [accent, faint(0.1)] }, xAxis: false, yAxis: false, height: h, maxWidth: "infinity", label: "スコアの推移" })
      : VStack({ spacing: 8, height: h, maxWidth: "infinity" }, stat("1回の達成", "10 pt"), stat("連続すると1日ごとに", "+1 pt"), stat("1回の最大", "20 pt")));
    if (f === "extraWide") return HStack({ ...base, spacing: 32 }, VStack({ ...FULL, spacing: 0 }, top, VStack({ height: 72 }, hero), climb(140), GAP, tiles(28, 14, { maxWidth: "infinity", height: 46 })), VStack(FULL, list((H - 72) / 7, head)));
    return VStack(base, top, VStack({ height: 76 }, hero), climb(110), tiles(days, 14, { maxWidth: "infinity", height: wall, margin: { top: 12 } }), VStack({ ...FULL, padding: { top: 12 } }, rows(122, few ? 3 : 6)));
  },
  extraWide: ctx => widget.render(ctx),
  // 習慣が未登録のとき。登録する場所と書き方、これから埋まるタイルを出す
  setup(f, base, t, second, accent) {
    const small = f === "small", tiles = (n, columns, o) => Dots({ data: Array(n).fill(0), columns, shape: "rounded", gap: 0.22, color: accent, today: 0, label: "まだ記録なし", ...o });
    const head = VStack({ align: "leading", spacing: 6, ...LEFT }, t("目標を追加", small || f === "medium" ? 20 : 28, "bold", { accentable: true }), second("長押しして編集", 15));
    const example = (label, value) => VStack({ align: "leading", spacing: 4, ...LEFT }, second(label, 13), t(value, 15, "semibold", { minScale: 0.7 }));
    const how = [example("タイトルの例", "英語検定 2030/6/2"), example("テキストの例", "単語30分 毎日, ジム 週3, 読書 月水金")];
    if (small) return VStack({ ...base, spacing: 12 }, head, tiles(10, 5, FULL));
    if (f === "medium") return VStack({ ...base, spacing: 6 }, HStack({ align: "top", spacing: 12, maxWidth: "infinity" }, head, tiles(8, 4, { width: 92, height: 44 })), Spacer({ minLength: 0 }), example("タイトルとテキストの例", "英語検定 2030/6/2"), t("単語30分 毎日, ジム 週3, 読書 月水金", 15, "semibold", { minScale: 0.7 }));
    if (f === "extraWide") return HStack({ ...base, spacing: 32 }, VStack({ align: "leading", spacing: 24, ...FULL }, head, how, Spacer({ minLength: 0 })), tiles(49, 7, FULL));
    return VStack({ ...base, spacing: 16 }, head, how, tiles(f === "large" ? 28 : 49, 7, FULL));
  },
  lockScreen: {
    circular: ctx => { const s = stats(ctx), n = s.todo.length; return Gauge({ value: s.done, max: Math.max(1, n), valueLabel: s.done + "/" + n, label: "習慣", style: "circularCapacity" }); },
    rectangular: ctx => { const s = stats(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(s.habits.length ? num(s.score) + " pt" : "目標を追加", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(s.habits.length ? [num(s.run) + "日連続", leftText(s)].filter(Boolean).join("・") : "習慣スコア", { font: 15, lineLimit: 1, minScale: 0.7 }), Progress({ value: s.done, total: Math.max(1, s.todo.length) })); },
    inline: ctx => { const s = stats(ctx); return Text(s.habits.length ? num(s.score) + "pt・" + num(s.run) + "日連続" : "習慣スコア", { lineLimit: 1 }); },
  },
};
