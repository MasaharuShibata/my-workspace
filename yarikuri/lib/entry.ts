import { parseAmount } from "./amount";
import { isValidDate, todayJst } from "./date";
import { text } from "./form";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type EntryType = "expense" | "income";
export type EntryInput = {
  type: EntryType;
  category_id: string;
  amount: number;
  name: string | null;
  occurred_on: string;
  client_id?: string;
};

/** 連打による二重登録を防ぐ番号。画面側で付かなかったときはDBに任せる。 */
export function clientId(fd: FormData): { client_id?: string } {
  const id = text(fd, "client_id");
  return UUID.test(id) ? { client_id: id } : {};
}

export function parseEntryForm(fd: FormData): { ok: true; value: EntryInput } | { ok: false; message: string } {
  const type = text(fd, "type");
  if (type !== "expense" && type !== "income") return { ok: false, message: "種別を選んでください" };
  const category_id = text(fd, "category_id");
  if (!UUID.test(category_id)) return { ok: false, message: "カテゴリを選んでください" };
  const amount = parseAmount(text(fd, "amount"));
  if (!amount.ok) return amount;
  const name = text(fd, "name") || null;
  if (name && name.length > 100) return { ok: false, message: "名称は100文字までにしてください" };
  const occurred_on = text(fd, "occurred_on") || todayJst();
  if (!isValidDate(occurred_on)) return { ok: false, message: "日付を正しく入力してください" };
  return { ok: true, value: { type, category_id, amount: amount.value, name, occurred_on, ...clientId(fd) } };
}
