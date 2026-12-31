import { ActionForm } from "@/components/ActionForm";
import { safeNext } from "@/lib/routes";
import { signIn } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="login">
      <div className="login-sky">
        <h1>やりくり</h1>
        <p>今日あといくら使えるか、すぐわかる。</p>
      </div>
      <ActionForm action={signIn} submit="ログイン" className="form page-body">
        <input type="hidden" name="next" value={safeNext(next)} />
        <label className="field">
          <span>メールアドレス</span>
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field">
          <span>パスワード</span>
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
      </ActionForm>
    </main>
  );
}
