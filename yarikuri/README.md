# やりくり(yarikuri)

「今日あといくら使えるか」をiPhoneのホーム画面で確認できる、自分専用の家計簿です。

- 収入・固定費・貯金目標から、今月・今週・今日の予算を自動で計算
- 貯金目標までの日数、貯金額、ペース(☀️☁️☔️)を表示
- ホーム画面のボタンから、カテゴリ・金額・名称を入れて支出を追加

## 構成

Next.js(App Router)、Supabase、Vercel。ウィジェットはScriptable、入力ボタンはiOSのショートカットを使います。

- 使い始めるまでの手順: [`docs/environment-setup.md`](./docs/environment-setup.md)
- 計算方法などの仕様: [`設計書`](../docs/superpowers/specs/2026-12-31-yarikuri-design.md)

## 開発

`.env.local.example`を`.env.local`にコピーして値を入れ、次を実行します。

```
npm install
npm run dev
npm test
```
