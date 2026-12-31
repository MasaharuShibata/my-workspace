"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { FormState } from "@/lib/form";
import { Token } from "./Token";

type Props = {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  submit: string;
  children?: ReactNode;
  className?: string;
  /** 指定すると、実行前に確認を出す */
  confirmText?: string;
  danger?: boolean;
  /** 成功したら入力欄を空に戻す */
  resetOnSuccess?: boolean;
};

export function ActionForm({ action, submit, children, className = "form", confirmText, danger, resetOnSuccess }: Props) {
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData): Promise<FormState> => {
    try {
      return await action(prev, fd);
    } catch (e) {
      unstable_rethrow(e); // 画面の移動もここを通るので、そのまま進ませる
      return { error: "送信できませんでした。通信状況を確認して、もう一度押してください。続くときは、ログインし直してください" };
    }
  }, {});
  // 画面の準備が終わる前に押されても、ブラウザ標準の送信をさせない
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const ref = useRef<HTMLFormElement>(null);

  // 画面を開くたび・登録が済むたびに新しい番号を振り、連打による二重登録だけを防ぐ
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
    const id = ref.current?.querySelector<HTMLInputElement>("input[name=client_id]");
    if (id && !state.error) id.value = crypto.randomUUID();
  }, [state, resetOnSuccess]);

  // <form action>に任せると失敗時にも入力が消えるため、自分で送信する
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || (confirmText && !window.confirm(confirmText))) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form ref={ref} className={className} method="post" onSubmit={onSubmit}>
      {children}
      {state.error && <p className="notice notice-error" role="alert">{state.error}</p>}
      {state.ok && <p className="notice" role="status">{state.ok}</p>}
      {state.token && <Token key={state.token} token={state.token} />}
      <button type="submit" className={danger ? "button button-danger" : "button"} disabled={pending || !ready}>
        {pending ? "送信中" : submit}
      </button>
    </form>
  );
}
