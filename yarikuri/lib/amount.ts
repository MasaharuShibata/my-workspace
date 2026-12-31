const MAX = 2_147_483_647; // DBのinteger型の上限

export type AmountResult = { ok: true; value: number } | { ok: false; message: string };

/** 「1,200」「１２００円」のような入力を、1以上の整数に直す */
export function parseAmount(raw: string): AmountResult {
  const text = raw.normalize("NFKC").replace(/[,\s¥円]/g, "");
  if (text === "") return { ok: false, message: "金額を入力してください" };
  if (!/^\d+$/.test(text)) return { ok: false, message: "金額は1以上の整数で入力してください" };
  const value = Number(text);
  if (value < 1) return { ok: false, message: "金額は1円以上で入力してください" };
  if (value > MAX) return { ok: false, message: "金額が大きすぎます" };
  return { ok: true, value };
}
