"use client";

import { useState } from "react";
import type { Category } from "@/lib/categories";
import type { EntryType } from "@/lib/entry";
import type { FormState } from "@/lib/form";
import { ActionForm } from "./ActionForm";

type Props = {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  submit: string;
  categories: Category[];
  today: string;
  entry?: { id: string; type: EntryType; category_id: string; amount: number; name: string | null; occurred_on: string };
};

export function EntryForm({ action, submit, categories, today, entry }: Props) {
  const [type, setType] = useState<EntryType>(entry?.type ?? "expense");
  // 使わなくしたカテゴリも、編集中の記録で使っていれば選べるようにする
  const choices = categories.filter((c) => c.type === type && (!c.archived || c.id === entry?.category_id));

  return (
    <ActionForm action={action} submit={submit}>
      {entry ? <input type="hidden" name="id" value={entry.id} /> : <input type="hidden" name="client_id" />}
      <fieldset>
        <legend>種別</legend>
        <div className="chips">
          {(["expense", "income"] as const).map((t) => (
            <label key={t}>
              <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} />
              <span>{t === "expense" ? "支出" : "臨時収入"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>カテゴリ</legend>
        <div className="chips">
          {choices.map((c) => (
            <label key={c.id}>
              <input type="radio" name="category_id" value={c.id} defaultChecked={c.id === entry?.category_id} />
              <span>{c.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field field-amount">
        <span>金額(円)</span>
        <input name="amount" inputMode="numeric" autoComplete="off" required defaultValue={entry?.amount} />
      </label>
      <label className="field">
        <span>名称(なくてもOK)</span>
        <input name="name" maxLength={100} autoComplete="off" defaultValue={entry?.name ?? ""} />
      </label>
      <label className="field">
        <span>日付</span>
        <input name="occurred_on" type="date" required defaultValue={entry?.occurred_on ?? today} />
      </label>
    </ActionForm>
  );
}
