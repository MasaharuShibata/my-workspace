// やりくり ウィジェット(Scriptable用・中サイズ)
// このファイルの中身をScriptableに貼り付け、アプリ内で一度実行してURLと鍵を設定する。

const CONFIG_KEY = "yarikuri-config";
const PACE = { sunny: "☀️", cloudy: "☁️", rainy: "☔️" };
const BG = Color.dynamic(new Color("#ffffff"), new Color("#16222e"));
const INK = Color.dynamic(new Color("#1b2c3d"), new Color("#eef3f7"));
const SOFT = Color.dynamic(new Color("#566878"), new Color("#a9b8c5"));
const OVER = Color.dynamic(new Color("#b9301f"), new Color("#ff8f7f"));
const ACTION = Color.dynamic(new Color("#14558f"), new Color("#9bd3f2"));

const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const loadConfig = () => (Keychain.contains(CONFIG_KEY) ? JSON.parse(Keychain.get(CONFIG_KEY)) : null);

function addText(parent, text, font, color) {
  const t = parent.addText(text);
  t.font = font;
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}

/** 最新の数字を取る。取れなければ前回の数字を使う。 */
async function fetchData(conf) {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), "yarikuri-widget.json");
  try {
    const req = new Request(`${conf.url}/api/widget`);
    req.headers = { Authorization: `Bearer ${conf.key}` };
    req.timeoutInterval = 15;
    const data = await req.loadJSON();
    const status = req.response.statusCode;
    if (status === 401) return { error: "鍵が無効です。Scriptableで開いて設定し直してください" };
    if (status !== 200) throw new Error(`status ${status}`);
    fm.writeString(path, JSON.stringify(data));
    return { data, stale: false };
  } catch (e) {
    if (!fm.fileExists(path)) return { error: "データを取得できません" };
    return { data: JSON.parse(fm.readString(path)), stale: true };
  }
}

function messageWidget(text) {
  const w = new ListWidget();
  w.backgroundColor = BG;
  const t = w.addText(text);
  t.font = Font.systemFont(14);
  t.textColor = INK;
  return w;
}

function addGoal(w, goal) {
  const head = w.addStack();
  head.centerAlignContent();
  const until = goal.daysLabel.startsWith("後") ? "まで" : " ";
  addText(head, `${goal.title}${until}${goal.daysLabel}`, Font.boldSystemFont(15), INK);
  head.addSpacer();
  addText(head, PACE[goal.pace], Font.systemFont(17), INK);
  addText(w, `目標 ${num(goal.target)}円  貯金 ${num(goal.saved)}円`, Font.systemFont(12), INK);
  w.addSpacer(5);
}

function addRow(w, label, used, left, fonts, colors) {
  const row = w.addStack();
  row.centerAlignContent();
  if (label) addText(row, label, fonts.label, INK);
  row.addSpacer();
  addText(row, used, fonts.used, colors.used);
  const cell = row.addStack();
  cell.size = new Size(92, 0);
  cell.addSpacer();
  addText(cell, left, fonts.left, colors.left);
}

function buildWidget(conf, { data, stale }) {
  const w = new ListWidget();
  w.backgroundColor = BG;
  w.setPadding(10, 14, 8, 14);
  w.url = `${conf.url}/`;
  if (data.goal) addGoal(w, data.goal);

  const small = Font.systemFont(9);
  addRow(w, null, "使った額 / 予算", "残り", { used: small, left: small }, { used: SOFT, left: SOFT });
  const fonts = { label: Font.boldSystemFont(13), used: Font.systemFont(12), left: Font.boldMonospacedSystemFont(14) };
  for (const [key, label] of [["month", "今月"], ["week", "今週"], ["day", "今日"]]) {
    const l = data.budget[key];
    addRow(w, label, `${num(l.spent)} / ${num(l.budget)}円`, `${num(l.remaining)}円`, fonts, {
      used: SOFT,
      left: l.remaining < 0 ? OVER : INK,
    });
  }

  w.addSpacer(2);
  const foot = w.addStack();
  foot.centerAlignContent();
  if (stale) {
    const d = new Date(data.updatedAt);
    const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
    addText(foot, `${d.getMonth() + 1}/${d.getDate()} ${time}時点`, Font.systemFont(10), SOFT);
  }
  foot.addSpacer();
  const add = foot.addStack();
  add.url = `${conf.url}/add`;
  addText(add, "+ 追加", Font.boldSystemFont(13), ACTION);

  // 更新の間隔は目安で、実際の時刻はiOSが決める
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  return w;
}

async function askConfig(current) {
  const a = new Alert();
  a.title = "やりくりの設定";
  a.message = "アプリのURLと、設定画面で発行した「ウィジェット用」の鍵を入れてください。";
  a.addTextField("https://…", current ? current.url : "");
  a.addSecureTextField("ウィジェット用の鍵");
  a.addAction("保存");
  a.addCancelAction("やめる");
  if ((await a.presentAlert()) === -1) return current;
  const url = a.textFieldValue(0).trim().replace(/\/+$/, "");
  const key = a.textFieldValue(1).trim() || (current ? current.key : "");
  if (!/^https:\/\/[^/]+$/.test(url) || !key) {
    const e = new Alert();
    e.title = "設定を保存できません";
    e.message = "URLは https:// から始まるアプリのトップページ、鍵はコピーしたものをそのまま入れてください。";
    e.addAction("入力し直す");
    await e.presentAlert();
    return askConfig(current);
  }
  const conf = { url, key };
  Keychain.set(CONFIG_KEY, JSON.stringify(conf));
  return conf;
}

let conf = loadConfig();
if (!config.runsInWidget) {
  let edit = !conf;
  if (conf) {
    const menu = new Alert();
    menu.title = "やりくり";
    menu.addAction("ウィジェットを確認");
    menu.addAction("URLと鍵を設定し直す");
    edit = (await menu.presentSheet()) === 1;
  }
  if (edit) conf = await askConfig(conf);
}

let widget;
if (!conf) {
  widget = messageWidget("Scriptableで一度実行して、設定してください");
} else {
  const result = await fetchData(conf);
  widget = result.error ? messageWidget(result.error) : buildWidget(conf, result);
}
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
